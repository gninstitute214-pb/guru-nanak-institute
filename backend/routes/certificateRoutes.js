const express = require('express');
const router = express.Router();
const storage = require('../services/storage');
const authMiddleware = require('../middleware/auth');
const {
  sanitizeString,
  isValidIdFormat,
  isValidIsoDate,
  createRateLimiter
} = require('../middleware/security');

const ALLOWED_GRADES = ['A+', 'A', 'B+', 'B', 'C', 'Distinction', 'First Class', 'Pass'];
const ALLOWED_STATUSES = ['Verified', 'Pending', 'Revoked'];

const verifyLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 40,
  keyPrefix: 'cert-verify',
  message: 'Too many verification lookups. Please wait a minute and try again.'
});

const toPublicCertificate = (cert) => ({
  certificateNo: cert.certificateNo,
  registrationNo: cert.registrationNo || '',
  rollNo: cert.rollNo,
  studentName: cert.studentName,
  fatherName: cert.fatherName || '',
  courseName: cert.courseName,
  duration: cert.duration,
  issueDate: cert.issueDate,
  grade: cert.grade,
  percentage: cert.percentage,
  verificationStatus: cert.verificationStatus || 'Verified'
});

// Public: Verify Certificate by Certificate No., Registration No., or Roll No.
router.get('/verify/:identifier', verifyLimiter, async (req, res) => {
  try {
    const rawId = sanitizeString(req.params.identifier, 40).toUpperCase();
    if (!isValidIdFormat(rawId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid format. Please enter a valid Certificate No., Registration No., or Roll No.'
      });
    }

    const cert = await storage.findCertificate(rawId);
    if (!cert) {
      return res.status(404).json({
        success: false,
        message: 'No record found with this Certificate No., Registration No., or Roll No. Please verify and try again.'
      });
    }

    res.json({
      success: true,
      message: 'Certificate verified successfully!',
      data: toPublicCertificate(cert)
    });
  } catch (err) {
    console.error('[Certificate Verify Error]:', err.message);
    res.status(500).json({ success: false, message: 'Unable to verify certificate right now.' });
  }
});

// Protected (Admin): Preview next auto-generated registration number
router.get('/next-reg-no', authMiddleware, async (req, res) => {
  try {
    const nextRegNo = await storage.generateRegistrationNo();
    res.json({ success: true, registrationNo: nextRegNo });
  } catch (err) {
    console.error('[Next Reg No Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not generate registration number.' });
  }
});

// Protected (Admin): Get all certificates
router.get('/', authMiddleware, async (req, res) => {
  try {
    const certs = await storage.getCertificates();
    res.json({ success: true, count: certs.length, data: certs });
  } catch (err) {
    console.error('[Get Certificates Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not fetch certificates.' });
  }
});

// Protected (Admin): Issue new certificate (supports Manual & Automatic Registration No.)
router.post('/issue', authMiddleware, async (req, res) => {
  try {
    const {
      studentName,
      fatherName,
      courseName,
      duration,
      issueDate,
      grade,
      percentage,
      rollNo,
      certificateNo,
      registrationNo,
      regNoMode
    } = req.body || {};

    const cleanName = sanitizeString(studentName, 120);
    const cleanFather = sanitizeString(fatherName, 120);
    const cleanCourse = sanitizeString(courseName, 150);
    const cleanDuration = sanitizeString(duration, 50) || '6 Months';
    const cleanRoll = sanitizeString(rollNo, 40).toUpperCase();
    const cleanDate = sanitizeString(issueDate, 10) || new Date().toISOString().split('T')[0];
    const cleanGrade = sanitizeString(grade, 20) || 'A';
    const pctNum = Number(percentage === undefined || percentage === '' ? 85 : percentage);
    const mode = regNoMode === 'manual' ? 'manual' : 'auto';

    if (!cleanName || !cleanCourse || !cleanRoll) {
      return res.status(400).json({ success: false, message: 'Student Name, Course, and Roll No. are required.' });
    }
    if (!isValidIdFormat(cleanRoll)) {
      return res.status(400).json({ success: false, message: 'Roll No. can only contain letters, numbers, -, /, or _.' });
    }
    if (!isValidIsoDate(cleanDate)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid Issue Date (YYYY-MM-DD).' });
    }
    if (Number.isNaN(pctNum) || pctNum < 0 || pctNum > 100) {
      return res.status(400).json({ success: false, message: 'Percentage must be between 0 and 100.' });
    }
    if (!ALLOWED_GRADES.includes(cleanGrade)) {
      return res.status(400).json({ success: false, message: 'Please select a valid grade.' });
    }

    let finalCertNo = sanitizeString(certificateNo, 40).toUpperCase();
    if (finalCertNo) {
      if (!isValidIdFormat(finalCertNo)) {
        return res.status(400).json({ success: false, message: 'Certificate No. format is invalid.' });
      }
    } else {
      finalCertNo = await storage.generateCertificateNo();
    }

    let finalRegNo;
    if (mode === 'manual') {
      finalRegNo = sanitizeString(registrationNo, 40).toUpperCase();
      if (!finalRegNo) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a Registration No. or switch mode to Automatic.'
        });
      }
      if (!isValidIdFormat(finalRegNo)) {
        return res.status(400).json({
          success: false,
          message: 'Registration No. can only contain letters, numbers, -, /, or _ (min 2 chars).'
        });
      }
    } else {
      finalRegNo = await storage.generateRegistrationNo();
    }

    // Check duplicates across Certificate No., Roll No., and Registration No.
    const conflict = await storage.findCertificateConflict({
      certificateNo: finalCertNo,
      rollNo: cleanRoll,
      registrationNo: finalRegNo
    });
    if (conflict) {
      return res.status(400).json({ success: false, message: conflict });
    }

    const newCert = await storage.createCertificate({
      certificateNo: finalCertNo,
      registrationNo: finalRegNo,
      regNoMode: mode,
      rollNo: cleanRoll,
      studentName: cleanName,
      fatherName: cleanFather,
      courseName: cleanCourse,
      duration: cleanDuration,
      issueDate: cleanDate,
      grade: cleanGrade,
      percentage: Math.round(pctNum * 100) / 100,
      verificationStatus: 'Verified'
    });

    res.status(201).json({ success: true, message: 'Certificate issued successfully!', data: newCert });
  } catch (err) {
    console.error('[Issue Certificate Error]:', err.message);
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Certificate, Registration, or Roll Number already exists!' });
    }
    res.status(500).json({ success: false, message: 'Could not issue certificate. Please try again.' });
  }
});

// Protected (Admin): Update existing certificate record (including Registration No. Manual/Auto)
router.put('/:certificateNo', authMiddleware, async (req, res) => {
  try {
    const targetCertNo = sanitizeString(req.params.certificateNo, 40).toUpperCase();
    if (!isValidIdFormat(targetCertNo)) {
      return res.status(400).json({ success: false, message: 'Invalid Certificate No.' });
    }

    const existing = await storage.findCertificate(targetCertNo);
    if (!existing || (existing.certificateNo || '').toUpperCase() !== targetCertNo) {
      return res.status(404).json({ success: false, message: 'Certificate record not found.' });
    }

    const {
      studentName,
      fatherName,
      courseName,
      duration,
      issueDate,
      grade,
      percentage,
      rollNo,
      registrationNo,
      regNoMode,
      verificationStatus
    } = req.body || {};

    const updates = {};

    if (studentName !== undefined) {
      const val = sanitizeString(studentName, 120);
      if (!val) return res.status(400).json({ success: false, message: 'Student Name cannot be empty.' });
      updates.studentName = val;
    }
    if (fatherName !== undefined) updates.fatherName = sanitizeString(fatherName, 120);
    if (courseName !== undefined) {
      const val = sanitizeString(courseName, 150);
      if (!val) return res.status(400).json({ success: false, message: 'Course Name cannot be empty.' });
      updates.courseName = val;
    }
    if (duration !== undefined) updates.duration = sanitizeString(duration, 50) || existing.duration;
    if (issueDate !== undefined) {
      if (!isValidIsoDate(issueDate)) {
        return res.status(400).json({ success: false, message: 'Invalid Issue Date format (YYYY-MM-DD).' });
      }
      updates.issueDate = sanitizeString(issueDate, 10);
    }
    if (grade !== undefined) {
      const val = sanitizeString(grade, 20);
      if (!ALLOWED_GRADES.includes(val)) {
        return res.status(400).json({ success: false, message: 'Invalid grade value.' });
      }
      updates.grade = val;
    }
    if (percentage !== undefined) {
      const pctNum = Number(percentage);
      if (Number.isNaN(pctNum) || pctNum < 0 || pctNum > 100) {
        return res.status(400).json({ success: false, message: 'Percentage must be between 0 and 100.' });
      }
      updates.percentage = Math.round(pctNum * 100) / 100;
    }
    if (verificationStatus !== undefined) {
      const val = sanitizeString(verificationStatus, 20);
      if (!ALLOWED_STATUSES.includes(val)) {
        return res.status(400).json({ success: false, message: 'Invalid verification status.' });
      }
      updates.verificationStatus = val;
    }
    if (rollNo !== undefined) {
      const cleanRoll = sanitizeString(rollNo, 40).toUpperCase();
      if (!isValidIdFormat(cleanRoll)) {
        return res.status(400).json({ success: false, message: 'Invalid Roll No. format.' });
      }
      updates.rollNo = cleanRoll;
    }

    // Handle Registration No. update (Manual or Automatic)
    if (regNoMode === 'auto' && (!existing.registrationNo || registrationNo === '__AUTO__' || registrationNo === '')) {
      updates.registrationNo = await storage.generateRegistrationNo();
      updates.regNoMode = 'auto';
    } else if (regNoMode === 'auto' && registrationNo && registrationNo === existing.registrationNo) {
      // Keep existing Registration No. unchanged when editing other fields
      updates.registrationNo = existing.registrationNo;
      updates.regNoMode = 'auto';
    } else if (regNoMode === 'manual' || (registrationNo !== undefined && registrationNo !== '')) {
      const cleanReg = sanitizeString(registrationNo, 40).toUpperCase();
      if (!cleanReg) {
        return res.status(400).json({ success: false, message: 'Registration No. is required in Manual mode.' });
      }
      if (!isValidIdFormat(cleanReg)) {
        return res.status(400).json({
          success: false,
          message: 'Registration No. can only contain letters, numbers, -, /, or _.'
        });
      }
      updates.registrationNo = cleanReg;
      updates.regNoMode = regNoMode === 'auto' ? 'auto' : 'manual';
    }

    // Duplicate check excluding current certificate
    const conflict = await storage.findCertificateConflict({
      rollNo: updates.rollNo,
      registrationNo: updates.registrationNo,
      excludeCertificateNo: targetCertNo
    });
    if (conflict) {
      return res.status(400).json({ success: false, message: conflict });
    }

    const updated = await storage.updateCertificate(targetCertNo, updates);
    res.json({ success: true, message: 'Certificate record updated successfully!', data: updated });
  } catch (err) {
    console.error('[Update Certificate Error]:', err.message);
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Duplicate Registration No. or Roll No.' });
    }
    res.status(500).json({ success: false, message: 'Could not update certificate.' });
  }
});

// Protected (Admin): Delete certificate
router.delete('/:certificateNo', authMiddleware, async (req, res) => {
  try {
    const cleanCertNo = sanitizeString(req.params.certificateNo, 40).toUpperCase();
    if (!isValidIdFormat(cleanCertNo)) {
      return res.status(400).json({ success: false, message: 'Invalid Certificate No.' });
    }

    const deleted = await storage.deleteCertificate(cleanCertNo);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Certificate not found.' });
    }
    res.json({ success: true, message: 'Certificate deleted successfully.' });
  } catch (err) {
    console.error('[Delete Certificate Error]:', err.message);
    res.status(500).json({ success: false, message: 'Could not delete certificate.' });
  }
});

module.exports = router;
