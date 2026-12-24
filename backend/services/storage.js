const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { getIsConnected } = require('../config/db');
const Course = require('../models/Course');
const Admission = require('../models/Admission');
const Certificate = require('../models/Certificate');
const Inquiry = require('../models/Inquiry');
const Admin = require('../models/Admin');
const { escapeRegex } = require('../middleware/security');
const { initialCourses, initialCertificates, initialAdmissions, initialInquiries } = require('../data/seedData');

const defaultStoreFilePath = path.join(__dirname, '..', 'data', 'store.json');

const getStoreFilePath = () => {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const tmpStorePath = path.join(os.tmpdir(), 'gnice_store.json');
    if (!fs.existsSync(tmpStorePath)) {
      try {
        if (fs.existsSync(defaultStoreFilePath)) {
          const content = fs.readFileSync(defaultStoreFilePath, 'utf-8');
          fs.writeFileSync(tmpStorePath, content, 'utf-8');
        } else {
          const defaultData = {
            courses: initialCourses,
            certificates: initialCertificates,
            admissions: initialAdmissions,
            inquiries: initialInquiries
          };
          fs.writeFileSync(tmpStorePath, JSON.stringify(defaultData, null, 2), 'utf-8');
        }
      } catch (err) {
        console.error('[Storage] Error copying store to /tmp:', err.message);
      }
    }
    return tmpStorePath;
  }
  return defaultStoreFilePath;
};

const initJsonStore = () => {
  const filePath = getStoreFilePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (e) {
      console.warn('[Storage] mkdir warning:', e.message);
    }
  }
  if (!fs.existsSync(filePath)) {
    const defaultData = {
      courses: initialCourses,
      certificates: initialCertificates,
      admissions: initialAdmissions,
      inquiries: initialInquiries
    };
    try {
      fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2), 'utf-8');
    } catch (e) {
      console.error('[Storage] initJsonStore write failed:', e.message);
    }
  }
};

initJsonStore();

const readStore = () => {
  try {
    initJsonStore();
    const filePath = getStoreFilePath();
    const data = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(data);
    // Ensure legacy plaintext adminPassword is never exposed via reads
    if (parsed && typeof parsed === 'object') {
      return {
        courses: Array.isArray(parsed.courses) ? parsed.courses : [],
        certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
        admissions: Array.isArray(parsed.admissions) ? parsed.admissions : [],
        inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
        adminPasswordHash: parsed.adminPasswordHash || null
      };
    }
    return { courses: [], certificates: [], admissions: [], inquiries: [], adminPasswordHash: null };
  } catch (err) {
    console.error('[Storage] Error reading store.json:', err.message);
    return { courses: [], certificates: [], admissions: [], inquiries: [], adminPasswordHash: null };
  }
};

const writeStore = (data) => {
  try {
    const filePath = getStoreFilePath();
    const safeData = {
      courses: data.courses || [],
      certificates: data.certificates || [],
      admissions: data.admissions || [],
      inquiries: data.inquiries || [],
      ...(data.adminPasswordHash ? { adminPasswordHash: data.adminPasswordHash } : {})
    };
    fs.writeFileSync(filePath, JSON.stringify(safeData, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Storage] Error writing store.json:', err.message);
  }
};

// Track whether MongoDB seed has run in this instance (promise lock prevents race conditions)
let mongoSeeded = false;
let seedPromise = null;

const dedupeCoursesByCode = async () => {
  const allCourses = await Course.find().sort({ createdAt: 1, _id: 1 }).lean();
  const seen = new Set();
  const duplicateIds = [];
  for (const c of allCourses) {
    const key = (c.code || '').trim().toUpperCase();
    if (!key) continue;
    if (seen.has(key)) {
      duplicateIds.push(c._id);
    } else {
      seen.add(key);
    }
  }
  if (duplicateIds.length > 0) {
    await Course.deleteMany({ _id: { $in: duplicateIds } });
    console.log(`[Seed] Removed ${duplicateIds.length} duplicate course record(s).`);
  }
};

const seedMongoDBIfNeeded = async () => {
  if (!getIsConnected() || mongoSeeded) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      // Heal any duplicate courses created by concurrent cold-start seeding
      await dedupeCoursesByCode();

      const courseCount = await Course.countDocuments();
      if (courseCount === 0) {
        console.log('[Seed] Seeding default courses into MongoDB...');
        for (const c of initialCourses) {
          await Course.updateOne({ code: c.code }, { $setOnInsert: c }, { upsert: true });
        }
      }

      const certCount = await Certificate.countDocuments();
      if (certCount === 0) {
        console.log('[Seed] Seeding default certificates into MongoDB...');
        for (const cert of initialCertificates) {
          await Certificate.updateOne({ certificateNo: cert.certificateNo }, { $setOnInsert: cert }, { upsert: true });
        }
      }

      const admCount = await Admission.countDocuments();
      if (admCount === 0) {
        console.log('[Seed] Seeding default admissions into MongoDB...');
        for (const adm of initialAdmissions) {
          await Admission.updateOne({ applicationId: adm.applicationId }, { $setOnInsert: adm }, { upsert: true });
        }
      }

      const inqCount = await Inquiry.countDocuments();
      if (inqCount === 0) {
        console.log('[Seed] Seeding default inquiries into MongoDB...');
        for (const { id, ...rest } of initialInquiries) {
          await Inquiry.updateOne(
            { phone: rest.phone, message: rest.message },
            { $setOnInsert: rest },
            { upsert: true }
          );
        }
      }

      mongoSeeded = true;
    } catch (err) {
      console.error('[Seed Error]:', err.message);
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
};

// Unique ID generators for Certificates & Registration Numbers
const generateCertificateNo = async () => {
  const year = new Date().getFullYear();
  for (let i = 0; i < 20; i++) {
    const rand = crypto.randomInt(100, 1000);
    const candidate = `GNICE-${year}-${rand}`;
    const existing = await storage.findCertificate(candidate);
    if (!existing) return candidate;
  }
  return `GNICE-${year}-${Date.now().toString().slice(-5)}`;
};

const generateRegistrationNo = async () => {
  const year = new Date().getFullYear();
  const certs = await storage.getCertificates();
  const prefix = `GNICE-REG-${year}-`;

  let maxNum = 0;
  for (const c of certs) {
    const reg = (c.registrationNo || '').toUpperCase();
    if (reg.startsWith(prefix)) {
      const suffix = parseInt(reg.slice(prefix.length), 10);
      if (!Number.isNaN(suffix) && suffix > maxNum && suffix < 100000) {
        maxNum = suffix;
      }
    }
  }

  for (let offset = 1; offset <= 25; offset++) {
    const nextNum = String(maxNum + offset).padStart(3, '0');
    const candidate = `${prefix}${nextNum}`;
    const existing = await storage.findCertificate(candidate);
    if (!existing) return candidate;
  }
  return `${prefix}${crypto.randomInt(1000, 9999)}`;
};

// Cache for env-derived bcrypt hash so login doesn't re-hash every call
let cachedEnvPass = null;
let cachedEnvHash = null;

// Data Layer APIs
const storage = {
  seedMongoDBIfNeeded,
  generateCertificateNo,
  generateRegistrationNo,

  // COURSES
  async getCourses() {
    if (getIsConnected()) {
      return await Course.find().sort({ createdAt: -1 }).lean();
    }
    const store = readStore();
    return store.courses;
  },

  async getCourseByCode(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (getIsConnected()) {
      return await Course.findOne({ code: cleanCode }).lean();
    }
    const store = readStore();
    return store.courses.find(c => (c.code || '').toUpperCase() === cleanCode || c._id === code);
  },

  async createCourse(courseData) {
    if (getIsConnected()) {
      const course = new Course(courseData);
      return await course.save();
    }
    const store = readStore();
    const newCourse = { ...courseData, _id: 'course_' + Date.now(), createdAt: new Date().toISOString() };
    store.courses.unshift(newCourse);
    writeStore(store);
    return newCourse;
  },

  async updateCourse(code, updateData) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (getIsConnected()) {
      return await Course.findOneAndUpdate({ code: cleanCode }, updateData, { new: true }).lean();
    }
    const store = readStore();
    const idx = store.courses.findIndex(c => (c.code || '').toUpperCase() === cleanCode || c._id === code);
    if (idx !== -1) {
      store.courses[idx] = { ...store.courses[idx], ...updateData };
      writeStore(store);
      return store.courses[idx];
    }
    return null;
  },

  async deleteCourse(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (getIsConnected()) {
      return await Course.findOneAndDelete({ code: cleanCode });
    }
    const store = readStore();
    const before = store.courses.length;
    store.courses = store.courses.filter(c => (c.code || '').toUpperCase() !== cleanCode && c._id !== code);
    writeStore(store);
    return store.courses.length < before;
  },

  // CERTIFICATES
  async getCertificates() {
    if (getIsConnected()) {
      return await Certificate.find().sort({ createdAt: -1 }).lean();
    }
    const store = readStore();
    return store.certificates;
  },

  async findCertificate(identifier) {
    const cleanId = (identifier || '').trim().toUpperCase();
    if (!cleanId) return null;

    if (getIsConnected()) {
      const safePattern = new RegExp(`^${escapeRegex(cleanId)}$`, 'i');
      return await Certificate.findOne({
        $or: [
          { certificateNo: safePattern },
          { registrationNo: safePattern },
          { rollNo: safePattern }
        ]
      }).lean();
    }
    const store = readStore();
    return store.certificates.find(
      c =>
        (c.certificateNo || '').toUpperCase() === cleanId ||
        (c.registrationNo || '').toUpperCase() === cleanId ||
        (c.rollNo || '').toUpperCase() === cleanId
    );
  },

  async findCertificateConflict({ certificateNo, rollNo, registrationNo, excludeCertificateNo } = {}) {
    const norm = (v) => (v || '').trim().toUpperCase();
    const excl = norm(excludeCertificateNo);
    const certN = norm(certificateNo);
    const rollN = norm(rollNo);
    const regN = norm(registrationNo);

    const certs = await this.getCertificates();
    for (const c of certs) {
      const cCert = norm(c.certificateNo);
      if (excl && cCert === excl) continue;
      if (certN && cCert === certN) return `Certificate No. ${certN} already exists.`;
      if (rollN && norm(c.rollNo) === rollN) return `Roll No. ${rollN} is already assigned to ${cCert}.`;
      if (regN && norm(c.registrationNo) === regN) return `Registration No. ${regN} is already assigned to ${cCert}.`;
    }
    return null;
  },

  async createCertificate(certData) {
    const normalized = {
      ...certData,
      certificateNo: String(certData.certificateNo).trim().toUpperCase(),
      registrationNo: certData.registrationNo ? String(certData.registrationNo).trim().toUpperCase() : undefined,
      rollNo: String(certData.rollNo).trim().toUpperCase()
    };

    if (getIsConnected()) {
      const cert = new Certificate(normalized);
      return await cert.save();
    }
    const store = readStore();
    const newCert = { ...normalized, _id: 'cert_' + Date.now(), createdAt: new Date().toISOString() };
    store.certificates.unshift(newCert);
    writeStore(store);
    return newCert;
  },

  async updateCertificate(certificateNo, updateData) {
    const cleanCertNo = String(certificateNo || '').trim().toUpperCase();
    if (!cleanCertNo) return null;

    if (getIsConnected()) {
      return await Certificate.findOneAndUpdate(
        { certificateNo: new RegExp(`^${escapeRegex(cleanCertNo)}$`, 'i') },
        { $set: updateData },
        { new: true, runValidators: true }
      ).lean();
    }

    const store = readStore();
    const idx = store.certificates.findIndex(c => (c.certificateNo || '').toUpperCase() === cleanCertNo);
    if (idx !== -1) {
      store.certificates[idx] = { ...store.certificates[idx], ...updateData };
      writeStore(store);
      return store.certificates[idx];
    }
    return null;
  },

  async deleteCertificate(certificateNo) {
    const cleanCertNo = String(certificateNo || '').trim().toUpperCase();
    if (getIsConnected()) {
      return await Certificate.findOneAndDelete({
        certificateNo: new RegExp(`^${escapeRegex(cleanCertNo)}$`, 'i')
      });
    }
    const store = readStore();
    const before = store.certificates.length;
    store.certificates = store.certificates.filter(c => (c.certificateNo || '').toUpperCase() !== cleanCertNo);
    writeStore(store);
    return store.certificates.length < before;
  },

  // ADMISSIONS
  async getAdmissions() {
    if (getIsConnected()) {
      return await Admission.find().sort({ createdAt: -1 }).lean();
    }
    const store = readStore();
    return store.admissions;
  },

  async createAdmission(admissionData) {
    const applicationId = 'GNICE-REG-' + new Date().getFullYear() + '-' + crypto.randomInt(1000, 9999);
    const fullData = { ...admissionData, applicationId, status: 'Pending' };

    if (getIsConnected()) {
      const adm = new Admission(fullData);
      return await adm.save();
    }
    const store = readStore();
    const newAdmission = { ...fullData, _id: 'adm_' + Date.now(), createdAt: new Date().toISOString() };
    store.admissions.unshift(newAdmission);
    writeStore(store);
    return newAdmission;
  },

  async updateAdmissionStatus(applicationId, status, notes) {
    const cleanId = String(applicationId || '').trim().toUpperCase();
    if (getIsConnected()) {
      return await Admission.findOneAndUpdate(
        { applicationId: cleanId },
        { status, ...(notes !== undefined ? { notes } : {}) },
        { new: true }
      ).lean();
    }
    const store = readStore();
    const idx = store.admissions.findIndex(
      a => (a.applicationId || '').toUpperCase() === cleanId || a._id === applicationId
    );
    if (idx !== -1) {
      store.admissions[idx].status = status;
      if (notes !== undefined) store.admissions[idx].notes = notes;
      writeStore(store);
      return store.admissions[idx];
    }
    return null;
  },

  // INQUIRIES
  async getInquiries() {
    if (getIsConnected()) {
      return await Inquiry.find().sort({ createdAt: -1 }).lean();
    }
    const store = readStore();
    return store.inquiries;
  },

  async createInquiry(inquiryData) {
    if (getIsConnected()) {
      const inq = new Inquiry(inquiryData);
      return await inq.save();
    }
    const store = readStore();
    const newInquiry = {
      ...inquiryData,
      id: 'inq_' + Date.now(),
      status: 'New',
      createdAt: new Date().toISOString()
    };
    store.inquiries.unshift(newInquiry);
    writeStore(store);
    return newInquiry;
  },

  async updateInquiryStatus(id, status) {
    if (getIsConnected()) {
      return await Inquiry.findByIdAndUpdate(id, { status }, { new: true }).lean();
    }
    const store = readStore();
    const idx = store.inquiries.findIndex(i => i.id === id || i._id === id);
    if (idx !== -1) {
      store.inquiries[idx].status = status;
      writeStore(store);
      return store.inquiries[idx];
    }
    return null;
  }
};

// Secure Admin Password Management (bcrypt hashed — never stored plaintext in code or JSON)
const getAdminPasswordHash = async () => {
  const adminEmail = (process.env.ADMIN_EMAIL || 'gninstitute214@gmail.com').toLowerCase().trim();

  // 1. Check MongoDB Admin collection first if connected
  if (getIsConnected()) {
    try {
      const adminDoc = await Admin.findOne({ email: adminEmail }).lean();
      if (adminDoc && adminDoc.password && adminDoc.password.startsWith('$2')) {
        return adminDoc.password;
      }
    } catch (err) {
      console.warn('[Auth] Could not read Admin doc from MongoDB:', err.message);
    }
  }

  // 2. Check hashed password in JSON store (if admin changed password locally)
  const store = readStore();
  if (store.adminPasswordHash && store.adminPasswordHash.startsWith('$2')) {
    return store.adminPasswordHash;
  }

  // 3. Environment variable ADMIN_PASSWORD_HASH (recommended for Vercel production)
  if (process.env.ADMIN_PASSWORD_HASH && process.env.ADMIN_PASSWORD_HASH.startsWith('$2')) {
    return process.env.ADMIN_PASSWORD_HASH;
  }

  // 4. Environment variable ADMIN_PASSWORD (hashed in memory, never written plaintext)
  if (process.env.ADMIN_PASSWORD) {
    if (cachedEnvPass !== process.env.ADMIN_PASSWORD || !cachedEnvHash) {
      cachedEnvPass = process.env.ADMIN_PASSWORD;
      cachedEnvHash = await bcrypt.hash(cachedEnvPass, 10);
    }
    return cachedEnvHash;
  }

  return null;
};

const verifyAdminPassword = async (candidatePassword) => {
  const hash = await getAdminPasswordHash();
  if (!hash) {
    // Perform dummy bcrypt compare to avoid timing attacks
    await bcrypt.compare(candidatePassword || '', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8lS6R0U1b9H/m6jT2u0C1jW/H4p8w2');
    return false;
  }
  return await bcrypt.compare(String(candidatePassword || ''), hash);
};

const setAdminPassword = async (newPassword) => {
  const hash = await bcrypt.hash(String(newPassword), 12);
  const adminEmail = (process.env.ADMIN_EMAIL || 'gninstitute214@gmail.com').toLowerCase().trim();

  if (getIsConnected()) {
    await Admin.findOneAndUpdate(
      { email: adminEmail },
      { name: 'Institute Administrator', email: adminEmail, password: hash, role: 'admin' },
      { upsert: true, new: true }
    );
  }

  const store = readStore();
  store.adminPasswordHash = hash;
  writeStore(store);
  return true;
};

module.exports = {
  ...storage,
  getAdminPasswordHash,
  verifyAdminPassword,
  setAdminPassword
};
