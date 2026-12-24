require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB, getIsConnected } = require('./config/db');
const storage = require('./services/storage');
const { securityHeaders, sanitizeInput, createRateLimiter } = require('./middleware/security');

const courseRoutes = require('./routes/courseRoutes');
const admissionRoutes = require('./routes/admissionRoutes');
const certificateRoutes = require('./routes/certificateRoutes');
const inquiryRoutes = require('./routes/inquiryRoutes');
const authRoutes = require('./routes/authRoutes');
const statRoutes = require('./routes/statRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Security hardening
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);

// Strict CORS allowlist
const allowedOrigins = new Set(
  [
    'https://guru-nanak-institute.vercel.app',
    process.env.FRONTEND_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    process.env.VERCEL ? null : 'http://localhost:5173',
    process.env.VERCEL ? null : 'http://127.0.0.1:5173'
  ].filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server requests with no Origin header
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600
  })
);

// Global rate limit for API routes
app.use(
  '/api',
  createRateLimiter({
    windowMs: 60 * 1000,
    max: 120,
    keyPrefix: 'api-global',
    message: 'Too many requests. Please slow down and try again shortly.'
  })
);

// Payload size limit & input sanitization
app.use(express.json({ limit: '100kb' }));
app.use(sanitizeInput);

// Ensure MongoDB connection & seed before API routes on serverless cold starts
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  try {
    const connected = await connectDB();
    if (connected) {
      await storage.seedMongoDBIfNeeded();
    }
  } catch (err) {
    console.warn('[DB Middleware Warning]:', err.message);
  }
  next();
});

// Routes
app.use('/api/courses', courseRoutes);
app.use('/api/admissions', admissionRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/stats', statRoutes);

// Health check (minimal non-sensitive info)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    institute: process.env.INSTITUTE_NAME || 'Guru Nanak Institute of Computer Education',
    database: getIsConnected() ? 'mongodb' : 'local-fallback',
    time: new Date().toISOString()
  });
});

// Unknown API routes -> JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

// Centralized error handler (never leaks stack traces or internal errors)
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request payload too large.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ success: false, message: 'Invalid JSON request body.' });
  }
  console.error('[Unhandled Server Error]:', err ? err.message : 'Unknown error');
  res.status(500).json({ success: false, message: 'Internal server error.' });
});

// Start Server (local / non-serverless)
const startServer = async () => {
  await connectDB();
  await storage.seedMongoDBIfNeeded();

  app.listen(PORT, () => {
    console.log(`===============================================`);
    console.log(`Institute Backend API running on port ${PORT}`);
    console.log(`API Base URL: http://localhost:${PORT}/api`);
    console.log(`Security: headers, CORS allowlist, sanitization & rate-limiting active`);
    console.log(`===============================================`);
  });
};

if (!process.env.VERCEL) {
  startServer();
}

module.exports = app;
