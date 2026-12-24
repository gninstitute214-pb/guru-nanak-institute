// Security middleware & validation utilities for GNICE Portal

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const stripHeaderInjection = (str = '') =>
  String(str).replace(/[\r\n]+/g, ' ').trim();

const sanitizeString = (val, maxLen = 200) => {
  if (val === null || val === undefined) return '';
  return String(val).trim().slice(0, maxLen);
};

const isValidIdFormat = (val = '') => {
  const clean = String(val).trim();
  return /^[A-Za-z0-9][A-Za-z0-9\-/_]{1,39}$/.test(clean);
};

const isValidPhone = (val = '') => {
  const clean = String(val).trim();
  const digits = clean.replace(/\D/g, '');
  return /^[0-9+\-\s()]{7,20}$/.test(clean) && digits.length >= 10 && digits.length <= 15;
};

const isValidEmail = (val = '') => {
  const clean = String(val).trim();
  if (!clean) return true; // optional where checked separately
  return clean.length <= 150 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
};

const isValidIsoDate = (val = '') => {
  if (!val) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(val))) return false;
  const d = new Date(val);
  return !Number.isNaN(d.getTime());
};

const isStrongPassword = (password = '') => {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    password.length <= 128 &&
    /[A-Za-z]/.test(password) &&
    /[0-9]/.test(password)
  );
};

// Recursively remove dangerous keys ($ operators, dotted keys, prototype pollution keys)
const deepSanitizeObject = (obj) => {
  if (Array.isArray(obj)) {
    return obj.map((item) => deepSanitizeObject(item));
  }
  if (obj && typeof obj === 'object') {
    const clean = {};
    for (const key of Object.keys(obj)) {
      if (
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype' ||
        key.startsWith('$') ||
        key.includes('.')
      ) {
        continue;
      }
      clean[key] = deepSanitizeObject(obj[key]);
    }
    return clean;
  }
  return obj;
};

const sanitizeInput = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = deepSanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = deepSanitizeObject(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = deepSanitizeObject(req.params);
  }
  next();
};

const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  res.setHeader('Cache-Control', 'no-store');
  next();
};

// Lightweight zero-dependency rate limiter
const createRateLimiter = ({
  windowMs = 60 * 1000,
  max = 100,
  message = 'Too many requests. Please try again later.',
  keyPrefix = 'rl'
} = {}) => {
  const hits = new Map();

  // Periodic cleanup to avoid unbounded memory growth
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [k, record] of hits.entries()) {
      if (now > record.resetAt) hits.delete(k);
    }
  }, Math.max(windowMs, 60 * 1000));
  if (cleanupInterval.unref) cleanupInterval.unref();

  return (req, res, next) => {
    const ip = req.ip || (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    let record = hits.get(key);
    if (!record || now > record.resetAt) {
      record = { count: 0, resetAt: now + windowMs };
    }
    record.count += 1;
    hits.set(key, record);

    const remaining = Math.max(0, max - record.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (record.count > max) {
      const retryAfterSec = Math.ceil((record.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message
      });
    }
    next();
  };
};

// Central JWT secret resolver (never expose a weak static default in production)
let ephemeralDevSecret = null;
const getJwtSecret = () => {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    throw new Error('Server misconfiguration: JWT_SECRET must be set with at least 16 characters.');
  }
  if (!ephemeralDevSecret) {
    const crypto = require('crypto');
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
    console.warn('[Security Warning] JWT_SECRET not set in .env; using ephemeral dev secret.');
  }
  return ephemeralDevSecret;
};

module.exports = {
  escapeRegex,
  escapeHtml,
  stripHeaderInjection,
  sanitizeString,
  isValidIdFormat,
  isValidPhone,
  isValidEmail,
  isValidIsoDate,
  isStrongPassword,
  sanitizeInput,
  securityHeaders,
  createRateLimiter,
  getJwtSecret
};
