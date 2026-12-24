const mongoose = require('mongoose');

const admissionSchema = new mongoose.Schema({
  applicationId: { type: String, required: true, unique: true },
  fullName: { type: String, required: true },
  fatherName: { type: String, required: true },
  email: { type: String, default: '' },
  phone: { type: String, required: true },
  dob: { type: String, default: '' },
  gender: { type: String, enum: ['Male', 'Female', 'Other'], default: 'Male' },
  courseId: { type: String, required: true },
  courseTitle: { type: String, required: true },
  qualification: { type: String, default: '12th' },
  address: { type: String, default: '' },
  city: { type: String, default: 'Patiala' },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  notes: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Admission', admissionSchema);
