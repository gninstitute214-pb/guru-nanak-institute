const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema({
  certificateNo: { type: String, required: true, unique: true, trim: true, uppercase: true }, // e.g. "GNICE-2026-001"
  registrationNo: { type: String, unique: true, sparse: true, trim: true, uppercase: true }, // e.g. "GNICE-REG-2026-001"
  regNoMode: { type: String, enum: ['auto', 'manual'], default: 'auto' },
  rollNo: { type: String, required: true, unique: true, trim: true, uppercase: true },
  studentName: { type: String, required: true, trim: true },
  fatherName: { type: String, default: '', trim: true },
  courseName: { type: String, required: true, trim: true },
  duration: { type: String, required: true, trim: true },
  issueDate: { type: String, required: true },
  grade: { type: String, required: true }, // e.g. "A+", "A", "Distinction"
  percentage: { type: Number, required: true, min: 0, max: 100 },
  verificationStatus: { type: String, enum: ['Verified', 'Pending', 'Revoked'], default: 'Verified' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Certificate', certificateSchema);
