const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('./security');

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authorization token required.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 2048) {
    return res.status(401).json({ success: false, message: 'Invalid authorization token.' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'gnice-patiala'
    });

    const expectedEmail = (process.env.ADMIN_EMAIL || 'gninstitute214@gmail.com').toLowerCase().trim();
    if (!decoded || decoded.role !== 'admin' || (decoded.email || '').toLowerCase().trim() !== expectedEmail) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    req.user = { email: decoded.email, role: decoded.role };
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired session token. Please log in again.' });
  }
};

module.exports = authMiddleware;
