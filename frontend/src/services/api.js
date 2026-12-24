const API_BASE = '/api';

const getHeaders = (includeAuth = true) => {
  const headers = { 'Content-Type': 'application/json' };
  if (includeAuth) {
    const token = localStorage.getItem('institute_admin_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return headers;
};

const parseJsonSafe = async (res) => {
  try {
    return await res.json();
  } catch {
    return { success: false, message: 'Unexpected server response.' };
  }
};

export const api = {
  // Courses
  async getCourses() {
    const res = await fetch(`${API_BASE}/courses`);
    return await parseJsonSafe(res);
  },
  async getCourse(code) {
    const res = await fetch(`${API_BASE}/courses/${encodeURIComponent(code)}`);
    return await parseJsonSafe(res);
  },
  async createCourse(data) {
    const res = await fetch(`${API_BASE}/courses`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify(data)
    });
    return await parseJsonSafe(res);
  },
  async updateCourse(code, data) {
    const res = await fetch(`${API_BASE}/courses/${encodeURIComponent(code)}`, {
      method: 'PUT',
      headers: getHeaders(true),
      body: JSON.stringify(data)
    });
    return await parseJsonSafe(res);
  },
  async deleteCourse(code) {
    const res = await fetch(`${API_BASE}/courses/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      headers: getHeaders(true)
    });
    return await parseJsonSafe(res);
  },

  // Admissions
  async submitAdmission(data) {
    const res = await fetch(`${API_BASE}/admissions/apply`, {
      method: 'POST',
      headers: getHeaders(false),
      body: JSON.stringify(data)
    });
    return await parseJsonSafe(res);
  },
  async getAdmissions() {
    const res = await fetch(`${API_BASE}/admissions`, {
      headers: getHeaders(true)
    });
    return await parseJsonSafe(res);
  },
  async updateAdmissionStatus(appId, status, notes) {
    const res = await fetch(`${API_BASE}/admissions/${encodeURIComponent(appId)}/status`, {
      method: 'PUT',
      headers: getHeaders(true),
      body: JSON.stringify({ status, notes })
    });
    return await parseJsonSafe(res);
  },

  // Certificates
  async verifyCertificate(identifier) {
    const res = await fetch(`${API_BASE}/certificates/verify/${encodeURIComponent(identifier)}`);
    return await parseJsonSafe(res);
  },
  async getNextRegNo() {
    const res = await fetch(`${API_BASE}/certificates/next-reg-no`, {
      headers: getHeaders(true)
    });
    return await parseJsonSafe(res);
  },
  async getCertificates() {
    const res = await fetch(`${API_BASE}/certificates`, {
      headers: getHeaders(true)
    });
    return await parseJsonSafe(res);
  },
  async issueCertificate(data) {
    const res = await fetch(`${API_BASE}/certificates/issue`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify(data)
    });
    return await parseJsonSafe(res);
  },
  async updateCertificate(certificateNo, data) {
    const res = await fetch(`${API_BASE}/certificates/${encodeURIComponent(certificateNo)}`, {
      method: 'PUT',
      headers: getHeaders(true),
      body: JSON.stringify(data)
    });
    return await parseJsonSafe(res);
  },
  async deleteCertificate(certificateNo) {
    const res = await fetch(`${API_BASE}/certificates/${encodeURIComponent(certificateNo)}`, {
      method: 'DELETE',
      headers: getHeaders(true)
    });
    return await parseJsonSafe(res);
  },

  // Inquiries
  async submitInquiry(data) {
    const res = await fetch(`${API_BASE}/inquiries`, {
      method: 'POST',
      headers: getHeaders(false),
      body: JSON.stringify(data)
    });
    return await parseJsonSafe(res);
  },
  async getInquiries() {
    const res = await fetch(`${API_BASE}/inquiries`, {
      headers: getHeaders(true)
    });
    return await parseJsonSafe(res);
  },
  async updateInquiryStatus(id, status) {
    const res = await fetch(`${API_BASE}/inquiries/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      headers: getHeaders(true),
      body: JSON.stringify({ status })
    });
    return await parseJsonSafe(res);
  },

  // Auth & Stats
  async login(email, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return await parseJsonSafe(res);
  },
  async changePassword(currentPassword, newPassword) {
    const res = await fetch(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({ currentPassword, newPassword })
    });
    return await parseJsonSafe(res);
  },
  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getHeaders(true)
    });
    return await parseJsonSafe(res);
  },
  async getDashboardStats() {
    const res = await fetch(`${API_BASE}/stats/dashboard`, {
      headers: getHeaders(true)
    });
    return await parseJsonSafe(res);
  }
};
