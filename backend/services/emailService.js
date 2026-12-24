const fs = require('fs');
const path = require('path');
const { escapeHtml, stripHeaderInjection } = require('../middleware/security');

const logFilePath = path.join(__dirname, '..', 'data', 'email_notifications.log');

const appendLog = (content) => {
  // Never attempt writing log files on read-only serverless filesystems
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return;
  }
  try {
    if (!fs.existsSync(path.dirname(logFilePath))) {
      fs.mkdirSync(path.dirname(logFilePath), { recursive: true });
    }
    fs.appendFileSync(logFilePath, content + '\n', 'utf-8');
  } catch (err) {
    console.error('Failed to write to notification log:', err.message);
  }
};

const sendInquiryEmail = async ({ name, phone, email, courseInterested, message }) => {
  const recipient = process.env.INSTITUTE_EMAIL || 'gninstitute214@gmail.com';
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  const safeName = escapeHtml(name);
  const safePhone = escapeHtml(phone);
  const safeEmail = escapeHtml(email || 'N/A');
  const safeCourse = escapeHtml(courseInterested || 'General Inquiry');
  const safeMessage = escapeHtml(message);
  const safePhoneHref = escapeHtml(String(phone || '').replace(/[^0-9+]/g, ''));

  const emailSubject = stripHeaderInjection(`New Student Inquiry: ${name} (${courseInterested || 'General'})`);
  const logSummary = `[${timestamp}] Inquiry notification queued for ${recipient} | Name: ${stripHeaderInjection(name)} | Course: ${stripHeaderInjection(courseInterested)}`;
  console.log(logSummary);
  appendLog(logSummary);

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      });

      await transporter.sendMail({
        from: `"Guru Nanak Institute Portal" <${process.env.SMTP_USER}>`,
        to: recipient,
        subject: emailSubject,
        text: `Student Name: ${name}\nPhone: ${phone}\nEmail: ${email || 'N/A'}\nCourse: ${courseInterested}\n\nMessage:\n${message}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px;">
            <h2 style="color: #312e81;">Guru Nanak Institute of Computer Education</h2>
            <h3 style="color: #059669;">New Student Inquiry Received</h3>
            <p><strong>Student Name:</strong> ${safeName}</p>
            <p><strong>Phone:</strong> <a href="tel:${safePhoneHref}">${safePhone}</a></p>
            <p><strong>Email:</strong> ${safeEmail}</p>
            <p><strong>Course:</strong> ${safeCourse}</p>
            <p><strong>Message:</strong></p>
            <blockquote style="background: #f8fafc; padding: 10px; border-left: 4px solid #6366f1;">${safeMessage}</blockquote>
          </div>
        `
      });
      return { success: true, liveEmailSent: true };
    } catch (err) {
      console.warn(`[Email Service Notice] Could not send inquiry via live SMTP: ${err.message}`);
      return { success: false, liveEmailSent: false };
    }
  }

  return { success: true, liveEmailSent: false, reason: 'SMTP not configured' };
};

const sendAdmissionEmail = async (admission) => {
  const recipient = process.env.INSTITUTE_EMAIL || 'gninstitute214@gmail.com';
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  const safeAppId = escapeHtml(admission.applicationId);
  const safeName = escapeHtml(admission.fullName);
  const safeFather = escapeHtml(admission.fatherName);
  const safePhone = escapeHtml(admission.phone);
  const safePhoneHref = escapeHtml(String(admission.phone || '').replace(/[^0-9+]/g, ''));
  const safeEmail = escapeHtml(admission.email || 'N/A');
  const safeCourse = escapeHtml(admission.courseTitle);
  const safeQual = escapeHtml(admission.qualification);
  const safeAddress = escapeHtml(admission.address ? `${admission.address}, ${admission.city}` : admission.city);

  const emailSubject = stripHeaderInjection(
    `New Online Admission: ${admission.fullName} - ${admission.courseTitle} [${admission.applicationId}]`
  );
  const logSummary = `[${timestamp}] Admission notification queued for ${recipient} | App ID: ${stripHeaderInjection(admission.applicationId)} | Student: ${stripHeaderInjection(admission.fullName)}`;
  console.log(logSummary);
  appendLog(logSummary);

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      });

      const portalUrl = escapeHtml(process.env.FRONTEND_URL || 'https://guru-nanak-institute.vercel.app');

      await transporter.sendMail({
        from: `"Guru Nanak Institute Admissions" <${process.env.SMTP_USER}>`,
        to: recipient,
        subject: emailSubject,
        text: `New Admission Form Submitted:\n\nStudent: ${admission.fullName}\nFather: ${admission.fatherName}\nPhone: ${admission.phone}\nCourse: ${admission.courseTitle}\nRegistration No: ${admission.applicationId}\nQualification: ${admission.qualification}\nCity: ${admission.city}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 24px; border: 2px solid #4338ca; border-radius: 12px; max-width: 600px; margin: auto; background-color: #ffffff;">
            <div style="text-align: center; border-bottom: 2px solid #e0e7ff; padding-bottom: 16px; margin-bottom: 20px;">
              <h2 style="color: #1e1b4b; margin: 0 0 6px 0;">Guru Nanak Institute of Computer Education</h2>
              <p style="color: #64748b; font-size: 13px; margin: 0;">Ranjit Nagar, Seona Road, Patiala -147001, Punjab | Helpline: 7355687717</p>
              <div style="margin-top: 10px;">
                <span style="display: inline-block; background-color: #ecfdf5; color: #047857; font-weight: bold; font-size: 12px; padding: 4px 14px; border-radius: 9999px; border: 1px solid #a7f3d0;">New Student Online Admission</span>
              </div>
            </div>

            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin-bottom: 20px;">
              <p style="margin: 6px 0; font-size: 14px;"><strong>Application / Reg No:</strong> <span style="font-family: monospace; font-weight: bold; color: #4338ca; font-size: 15px;">${safeAppId}</span></p>
              <p style="margin: 6px 0; font-size: 14px;"><strong>Student Full Name:</strong> <span style="color: #0f172a; font-weight: bold;">${safeName}</span></p>
              <p style="margin: 6px 0; font-size: 14px;"><strong>Father's Name:</strong> ${safeFather}</p>
              <p style="margin: 6px 0; font-size: 14px;"><strong>Student Mobile:</strong> <a href="tel:${safePhoneHref}" style="color: #2563eb; font-weight: bold; text-decoration: none;">${safePhone}</a></p>
              <p style="margin: 6px 0; font-size: 14px;"><strong>Email Address:</strong> ${safeEmail}</p>
              <p style="margin: 6px 0; font-size: 14px;"><strong>Selected Course:</strong> <span style="color: #1e1b4b; font-weight: bold;">${safeCourse}</span></p>
              <p style="margin: 6px 0; font-size: 14px;"><strong>Highest Qualification:</strong> ${safeQual}</p>
              <p style="margin: 6px 0; font-size: 14px;"><strong>Address:</strong> ${safeAddress}</p>
              <p style="margin: 6px 0; font-size: 14px;"><strong>Status:</strong> <span style="color: #d97706; font-weight: bold;">Pending Approval</span></p>
            </div>

            <div style="text-align: center; margin-top: 15px;">
              <a href="${portalUrl}/admin/dashboard" style="display: inline-block; background-color: #4338ca; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px;">Open Staff Admin Dashboard</a>
            </div>
            <p style="text-align: center; font-size: 11px; color: #94a3b8; margin-top: 15px;">Automated notification from Guru Nanak Institute of Computer Education Portal</p>
          </div>
        `
      });
      console.log(`[Email Service] Live admission notification sent to ${recipient}`);
      return { success: true, liveEmailSent: true };
    } catch (err) {
      console.warn(`[Email Service Notice] Could not send admission email via SMTP: ${err.message}`);
      return { success: false, liveEmailSent: false };
    }
  }

  return { success: true, liveEmailSent: false, reason: 'SMTP not configured' };
};

module.exports = { sendInquiryEmail, sendAdmissionEmail };
