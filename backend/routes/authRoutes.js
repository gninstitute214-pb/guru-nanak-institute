const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const storage = require('../services/storage');
const authMiddleware = require('../middleware/auth');
const { getJwtSecret, isStrongPassword, createRateLimiter } = require('../middleware/security');

// Brute Force Protection: Lockout after 5 failed attempts (15 minutes)
const loginAttempts = new Map();

const checkRateLimit = (key) => {
  const record = loginAttempts.get(key);
  if (!record) return { allowed: true };
  if (record.lockedUntil && Date.now() < record.lockedUntil) {
    const remainingMins = Math.ceil((record.lockedUntil - Date.now()) / 60000);
    return { allowed: false, remainingMins };
  }
  return { allowed: true };
};

const recordFailedAttempt = (key) => {
  const record = loginAttempts.get(key) || { count: 0, lockedUntil: null };
  record.count += 1;
  if (record.count >= 5) {
    record.lockedUntil = Date.now() + 15 * 60 * 1000;
    record.count = 0;
  }
  loginAttempts.set(key, record);
};

const recordSuccessfulLogin = (key) => {
  loginAttempts.delete(key);
};

// Cleanup old lock records periodically
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [k, record] of loginAttempts.entries()) {
    if (record.lockedUntil && now > record.lockedUntil) {
      loginAttempts.delete(k);
    }
  }
}, 5 * 60 * 1000);
if (cleanupTimer.unref) cleanupTimer.unref();

const loginEndpointLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'login',
  message: 'Too many login attempts from this network. Please wait 15 minutes.'
});

// Admin Login - Secure Endpoint (bcrypt + JWT HS256 + Lockout)
router.post('/login', loginEndpointLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const adminEmail = (process.env.ADMIN_EMAIL || 'gninstitute214@gmail.com').toLowerCase().trim();
    const inputEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const inputPassword = typeof password === 'string' ? password : '';

    if (!inputEmail || !inputPassword || inputEmail.length > 150 || inputPassword.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Valid email address and password are required.'
      });
    }

    const clientIp = req.ip || (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const clientKey = `ip:${clientIp}`;

    const rateCheck = checkRateLimit(clientKey);
    if (!rateCheck.allowed) {
      return res.status(429).json({
        success: false,
        message: `Security Lock: Too many failed login attempts. Please try again after ${rateCheck.remainingMins} minute(s).`
      });
    }

    // Always run bcrypt verification to minimize timing side-channels
    const passwordMatches = await storage.verifyAdminPassword(inputPassword);

    if (inputEmail === adminEmail && passwordMatches) {
      recordSuccessfulLogin(clientKey);

      const token = jwt.sign(
        { email: inputEmail, role: 'admin' },
        getJwtSecret(),
        { algorithm: 'HS256', expiresIn: '12h', issuer: 'gnice-patiala' }
      );

      return res.json({
        success: true,
        token,
        user: { name: 'Institute Administrator', email: inputEmail, role: 'admin' }
      });
    }

    recordFailedAttempt(clientKey);
    return res.status(401).json({
      success: false,
      message: 'Access Denied: Invalid email address or password.'
    });
  } catch (err) {
    console.error('[Auth Login Error]:', err.message);
    res.status(500).json({ success: false, message: 'Authentication service temporarily unavailable.' });
  }
});

// Check current user session
router.get('/me', authMiddleware, (req, res) => {
  res.json({
    success: true,
    user: { name: 'Institute Administrator', email: req.user.email, role: req.user.role }
  });
});

// Authenticated Password Change (bcrypt hashed + strong password policy)
router.post('/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current password and new password are required.' });
    }

    const isCurrentValid = await storage.verifyAdminPassword(currentPassword);
    if (!isCurrentValid) {
      return res.status(400).json({ success: false, message: 'Current password does not match.' });
    }

    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters and include both letters and numbers.'
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different from your current password.'
      });
    }

    await storage.setAdminPassword(newPassword);

    res.json({ success: true, message: 'Admin password changed securely!' });
  } catch (err) {
    console.error('[Change Password Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not update password. Please try again.' });
  }
});

module.exports = router;
