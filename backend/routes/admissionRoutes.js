const express = require('express');
const router = express.Router();
const storage = require('../services/storage');
const authMiddleware = require('../middleware/auth');
const emailService = require('../services/emailService');
const {
  sanitizeString,
  isValidPhone,
  isValidEmail,
  isValidIsoDate,
  isValidIdFormat,
  createRateLimiter
} = require('../middleware/security');

const ALLOWED_GENDERS = ['Male', 'Female', 'Other'];
const ALLOWED_STATUSES = ['Pending', 'Approved', 'Rejected'];

const admissionLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'admission',
  message: 'Too many admission submissions from this network. Please try again after 15 minutes.'
});

// Public: Submit Admission Form
router.post('/apply', admissionLimiter, async (req, res) => {
  try {
    const {
      fullName,
      fatherName,
      email,
      phone,
      dob,
      gender,
      courseId,
      courseTitle,
      qualification,
      address,
      city
    } = req.body || {};

    const cleanName = sanitizeString(fullName, 120);
    const cleanFather = sanitizeString(fatherName, 120);
    const cleanPhone = sanitizeString(phone, 20);
    const cleanEmail = sanitizeString(email, 150);
    const cleanDob = sanitizeString(dob, 10);
    const cleanGender = ALLOWED_GENDERS.includes(gender) ? gender : 'Male';
    const cleanCourseId = sanitizeString(courseId, 40).toUpperCase();
    const cleanCourseTitle = sanitizeString(courseTitle, 150);
    const cleanQual = sanitizeString(qualification, 80) || '12th';
    const cleanAddress = sanitizeString(address, 250);
    const cleanCity = sanitizeString(city, 80) || 'Patiala';

    if (!cleanName || !cleanFather || !cleanPhone || !cleanCourseTitle) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all mandatory fields (Name, Father Name, Phone, Course).'
      });
    }
    if (!isValidPhone(cleanPhone)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid mobile phone number.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }
    if (!isValidIsoDate(cleanDob)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid Date of Birth.' });
    }

    const application = await storage.createAdmission({
      fullName: cleanName,
      fatherName: cleanFather,
      email: cleanEmail,
      phone: cleanPhone,
      dob: cleanDob,
      gender: cleanGender,
      courseId: cleanCourseId,
      courseTitle: cleanCourseTitle,
      qualification: cleanQual,
      address: cleanAddress,
      city: cleanCity
    });

    // Await email notification so serverless runtimes don't drop it before completion
    try {
      await emailService.sendAdmissionEmail(application);
    } catch (err) {
      console.warn('[Admission Notification Error]:', err.message);
    }

    res.status(201).json({
      success: true,
      message: 'Admission form submitted successfully! Note down your Application ID.',
      applicationId: application.applicationId,
      data: application
    });
  } catch (err) {
    console.error('[Admission Apply Error]:', err.message);
    res.status(500).json({ success: false, message: 'Unable to submit admission form right now.' });
  }
});

// Protected (Admin): List all admissions
router.get('/', authMiddleware, async (req, res) => {
  try {
    const list = await storage.getAdmissions();
    res.json({ success: true, count: list.length, data: list });
  } catch (err) {
    console.error('[Get Admissions Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not load admissions.' });
  }
});

// Protected (Admin): Update admission status
router.put('/:applicationId/status', authMiddleware, async (req, res) => {
  try {
    const appId = sanitizeString(req.params.applicationId, 40).toUpperCase();
    const { status, notes } = req.body || {};

    if (!isValidIdFormat(appId)) {
      return res.status(400).json({ success: false, message: 'Invalid Application ID.' });
    }
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be Pending, Approved, or Rejected.' });
    }

    const cleanNotes = notes !== undefined ? sanitizeString(notes, 300) : undefined;
    const updated = await storage.updateAdmissionStatus(appId, status, cleanNotes);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Update Admission Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not update admission status.' });
  }
});

module.exports = router;
