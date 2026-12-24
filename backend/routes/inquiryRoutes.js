const express = require('express');
const router = express.Router();
const storage = require('../services/storage');
const authMiddleware = require('../middleware/auth');
const { sendInquiryEmail } = require('../services/emailService');
const { sanitizeString, isValidPhone, isValidEmail, createRateLimiter } = require('../middleware/security');

const ALLOWED_STATUSES = ['New', 'Contacted', 'Closed'];

const inquiryLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'inquiry',
  message: 'Too many inquiries submitted. Please try again after 15 minutes.'
});

// Public: Submit inquiry
router.post('/', inquiryLimiter, async (req, res) => {
  try {
    const { name, phone, email, courseInterested, message } = req.body || {};
    const cleanName = sanitizeString(name, 120);
    const cleanPhone = sanitizeString(phone, 20);
    const cleanEmail = sanitizeString(email, 150);
    const cleanCourse = sanitizeString(courseInterested, 120) || 'General Inquiry';
    const cleanMessage = sanitizeString(message, 1000);

    if (!cleanName || !cleanPhone || !cleanMessage) {
      return res.status(400).json({ success: false, message: 'Name, phone number, and message are required.' });
    }
    if (!isValidPhone(cleanPhone)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid phone number.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }

    const inquiry = await storage.createInquiry({
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      courseInterested: cleanCourse,
      message: cleanMessage
    });

    try {
      await sendInquiryEmail({
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        courseInterested: cleanCourse,
        message: cleanMessage
      });
    } catch (err) {
      console.warn('[Inquiry Email Error]:', err.message);
    }

    res.status(201).json({
      success: true,
      message: 'ਤੁਹਾਡਾ ਸੁਨੇਹਾ ਪ੍ਰਾਪਤ ਹੋ ਗਿਆ ਹੈ! ਸਾਡੀ ਟੀਮ (gninstitute214@gmail.com) ਜਲਦੀ ਸੰਪਰਕ ਕਰੇਗੀ।',
      data: inquiry
    });
  } catch (err) {
    console.error('[Submit Inquiry Error]:', err.message);
    res.status(500).json({ success: false, message: 'Unable to submit inquiry right now.' });
  }
});

// Protected: Get all inquiries
router.get('/', authMiddleware, async (req, res) => {
  try {
    const inquiries = await storage.getInquiries();
    res.json({ success: true, count: inquiries.length, data: inquiries });
  } catch (err) {
    console.error('[Get Inquiries Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not load inquiries.' });
  }
});

// Protected: Update inquiry status
router.put('/:id/status', authMiddleware, async (req, res) => {
  try {
    const id = sanitizeString(req.params.id, 60);
    const { status } = req.body || {};
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid inquiry status.' });
    }

    const updated = await storage.updateInquiryStatus(id, status);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Update Inquiry Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not update inquiry status.' });
  }
});

module.exports = router;
