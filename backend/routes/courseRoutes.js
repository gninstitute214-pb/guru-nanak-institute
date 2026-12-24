const express = require('express');
const router = express.Router();
const storage = require('../services/storage');
const authMiddleware = require('../middleware/auth');
const { sanitizeString, isValidIdFormat } = require('../middleware/security');

const parseList = (val, delimiter) => {
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeString(item, 200)).filter(Boolean).slice(0, 30);
  }
  if (typeof val === 'string') {
    return val.split(delimiter).map((item) => sanitizeString(item, 200)).filter(Boolean).slice(0, 30);
  }
  return [];
};

// Public: Get all courses
router.get('/', async (req, res) => {
  try {
    const courses = await storage.getCourses();
    res.json({ success: true, count: courses.length, data: courses });
  } catch (err) {
    console.error('[Get Courses Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not load courses.' });
  }
});

// Public: Get course by code
router.get('/:code', async (req, res) => {
  try {
    const cleanCode = sanitizeString(req.params.code, 40).toUpperCase();
    if (!isValidIdFormat(cleanCode)) {
      return res.status(400).json({ success: false, message: 'Invalid course code.' });
    }
    const course = await storage.getCourseByCode(cleanCode);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }
    res.json({ success: true, data: course });
  } catch (err) {
    console.error('[Get Course Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not load course details.' });
  }
});

// Protected (Admin): Create course
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, code, category, duration, fee, description, syllabus, eligibility, highlights, badge } = req.body || {};
    const cleanTitle = sanitizeString(title, 150);
    const cleanCode = sanitizeString(code, 40).toUpperCase();
    const cleanDuration = sanitizeString(duration, 50);
    const feeNum = Number(fee);

    if (!cleanTitle || !cleanCode || !cleanDuration || Number.isNaN(feeNum) || feeNum < 0 || feeNum > 1000000) {
      return res.status(400).json({ success: false, message: 'Valid Title, code, duration, and fee are required.' });
    }
    if (!isValidIdFormat(cleanCode)) {
      return res.status(400).json({ success: false, message: 'Invalid course code format.' });
    }

    const existing = await storage.getCourseByCode(cleanCode);
    if (existing) {
      return res.status(400).json({ success: false, message: `Course code ${cleanCode} already exists.` });
    }

    const created = await storage.createCourse({
      title: cleanTitle,
      code: cleanCode,
      category: sanitizeString(category, 60) || 'General',
      duration: cleanDuration,
      fee: Math.round(feeNum),
      description: sanitizeString(description, 1000),
      syllabus: parseList(syllabus, '\n'),
      eligibility: sanitizeString(eligibility, 120) || '10th / 12th Pass',
      highlights: parseList(highlights, ','),
      badge: sanitizeString(badge, 40) || 'New'
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    console.error('[Create Course Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not create course.' });
  }
});

// Protected (Admin): Update course (whitelisted fields only to prevent mass assignment)
router.put('/:code', authMiddleware, async (req, res) => {
  try {
    const cleanCode = sanitizeString(req.params.code, 40).toUpperCase();
    if (!isValidIdFormat(cleanCode)) {
      return res.status(400).json({ success: false, message: 'Invalid course code.' });
    }

    const body = req.body || {};
    const updateData = {};

    if (body.title !== undefined) updateData.title = sanitizeString(body.title, 150);
    if (body.category !== undefined) updateData.category = sanitizeString(body.category, 60);
    if (body.duration !== undefined) updateData.duration = sanitizeString(body.duration, 50);
    if (body.description !== undefined) updateData.description = sanitizeString(body.description, 1000);
    if (body.eligibility !== undefined) updateData.eligibility = sanitizeString(body.eligibility, 120);
    if (body.badge !== undefined) updateData.badge = sanitizeString(body.badge, 40);
    if (body.fee !== undefined) {
      const feeNum = Number(body.fee);
      if (Number.isNaN(feeNum) || feeNum < 0 || feeNum > 1000000) {
        return res.status(400).json({ success: false, message: 'Fee must be a valid non-negative number.' });
      }
      updateData.fee = Math.round(feeNum);
    }
    if (body.syllabus !== undefined) {
      updateData.syllabus = parseList(body.syllabus, '\n');
    }
    if (body.highlights !== undefined) {
      updateData.highlights = parseList(body.highlights, ',');
    }

    const updated = await storage.updateCourse(cleanCode, updateData);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Update Course Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not update course.' });
  }
});

// Protected (Admin): Delete course
router.delete('/:code', authMiddleware, async (req, res) => {
  try {
    const cleanCode = sanitizeString(req.params.code, 40).toUpperCase();
    if (!isValidIdFormat(cleanCode)) {
      return res.status(400).json({ success: false, message: 'Invalid course code.' });
    }
    await storage.deleteCourse(cleanCode);
    res.json({ success: true, message: 'Course deleted successfully.' });
  } catch (err) {
    console.error('[Delete Course Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not delete course.' });
  }
});

module.exports = router;
