import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { GraduationCap, CheckCircle2, User, Phone, Mail, Calendar, MapPin, BookOpen, AlertCircle, Printer, Award, ShieldCheck, FileText, ArrowRight } from 'lucide-react';

export default function AdmissionPage() {
  const [searchParams] = useSearchParams();
  const preselectedCourse = searchParams.get('course') || '';

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    fullName: '',
    fatherName: '',
    email: '',
    phone: '',
    dob: '',
    gender: 'Male',
    courseCode: preselectedCourse,
    qualification: '12th Pass',
    address: '',
    city: 'Patiala',
  });

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await api.getCourses();
        if (res.success) {
          setCourses(res.data);
          if (!preselectedCourse && res.data.length > 0) {
            setFormData(prev => ({ ...prev, courseCode: res.data[0].code }));
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchCourses();
  }, [preselectedCourse]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const selectedCourseObj = courses.find(c => c.code === formData.courseCode);
      const courseTitle = selectedCourseObj ? selectedCourseObj.title : formData.courseCode;

      const payload = {
        fullName: formData.fullName,
        fatherName: formData.fatherName,
        email: formData.email,
        phone: formData.phone,
        dob: formData.dob,
        gender: formData.gender,
        courseId: formData.courseCode,
        courseTitle,
        qualification: formData.qualification,
        address: formData.address,
        city: formData.city
      };

      const res = await api.submitAdmission(payload);
      if (res.success) {
        setSubmittedData({
          ...payload,
          applicationId: res.applicationId,
          submittedAt: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })
        });
      } else {
        setError(res.message || 'Failed to submit admission application.');
      }
    } catch (err) {
      setError(err.message || 'A network error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // If already submitted successfully, show official Guru Nanak Institute admission receipt
  if (submittedData) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
        {/* Top Action Bar (Hidden during Print) */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-6 no-print">
          <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Application Registered & Dispatched Successfully!</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => window.print()}
              className="flex-1 sm:flex-none px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF Receipt</span>
            </button>
            <button
              onClick={() => { setSubmittedData(null); }}
              className="flex-1 sm:flex-none px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold transition-colors"
            >
              New Admission
            </button>
          </div>
        </div>

        {/* Official Printable Admission Slip */}
        <div className="bg-white border-2 border-indigo-900/40 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden printable-area">
          {/* Subtle Watermark */}
          <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none select-none">
            <GraduationCap className="w-96 h-96 text-indigo-950" />
          </div>

          {/* Institute Header */}
          <div className="text-center pb-5 border-b-2 border-dashed border-slate-200">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-indigo-900 text-amber-400 mb-2 shadow-md">
              <Award className="w-7 h-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-black tracking-wide text-slate-950 uppercase">
              Guru Nanak Institute of Computer Education
            </h1>
            <p className="text-xs font-semibold text-indigo-900 font-sans tracking-wide mt-0.5">
              ਗੁਰੂ ਨਾਨਕ ਇੰਸਟੀਚਿਊਟ ਆਫ ਕੰਪਿਊਟਰ ਐਜੂਕੇਸ਼ਨ (ਪਟਿਆਲਾ)
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-1">
              Ranjit Nagar, Seona Road, Patiala - 147001, Punjab | Helpline: <a href="tel:7355687717" className="font-bold text-slate-700">7355687717</a> | Email: gninstitute214@gmail.com
            </p>
            <div className="mt-2.5 inline-block bg-indigo-50 border border-indigo-200 text-indigo-900 text-[10px] sm:text-xs font-bold uppercase tracking-widest px-3.5 py-1 rounded-full">
              ISO 9001:2015 Certified Institute • Student Admission Acknowledgment Slip
            </div>
          </div>

          {/* Reg No Bar */}
          <div className="flex flex-col sm:flex-row justify-between items-center bg-slate-50 border border-slate-200/90 rounded-2xl p-4 my-5 gap-2">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Registration Number</span>
              <span className="text-base sm:text-lg font-mono font-black text-indigo-900">{submittedData.applicationId}</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Registration Date & Time</span>
              <span className="text-xs font-bold text-slate-700">{submittedData.submittedAt || new Date().toLocaleDateString('en-IN')}</span>
            </div>
          </div>

          {/* Student Particulars Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden mb-5 text-xs">
            <div className="bg-slate-100/70 px-4 py-2 font-bold text-slate-700 uppercase tracking-wider text-[11px] border-b border-slate-200 flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-indigo-600" />
              <span>Registered Student Particulars</span>
            </div>
            <table className="w-full divide-y divide-slate-100 text-left">
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-white">
                  <td className="p-3 font-semibold text-slate-500 w-1/3">Student Full Name:</td>
                  <td className="p-3 font-bold text-slate-900 text-sm">{submittedData.fullName}</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="p-3 font-semibold text-slate-500">Father's Name:</td>
                  <td className="p-3 font-medium text-slate-800">{submittedData.fatherName}</td>
                </tr>
                <tr className="bg-white">
                  <td className="p-3 font-semibold text-slate-500">Mobile Phone:</td>
                  <td className="p-3 font-mono font-bold text-indigo-700">{submittedData.phone}</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="p-3 font-semibold text-slate-500">Email Address:</td>
                  <td className="p-3 text-slate-700">{submittedData.email || 'N/A'}</td>
                </tr>
                <tr className="bg-white">
                  <td className="p-3 font-semibold text-slate-500">Course Selected:</td>
                  <td className="p-3 font-bold text-indigo-950 text-sm">{submittedData.courseTitle}</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="p-3 font-semibold text-slate-500">Academic Qualification:</td>
                  <td className="p-3 text-slate-800">{submittedData.qualification}</td>
                </tr>
                <tr className="bg-white">
                  <td className="p-3 font-semibold text-slate-500">Address & City:</td>
                  <td className="p-3 text-slate-700">{submittedData.address ? `${submittedData.address}, ` : ''}{submittedData.city}</td>
                </tr>
                <tr className="bg-emerald-50/40">
                  <td className="p-3 font-semibold text-slate-500">Application Status:</td>
                  <td className="p-3 font-bold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Registered (Pending Batch & Document Verification)</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Student Next Steps Notice */}
          <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl p-4 text-xs text-amber-950 mb-6">
            <h4 className="font-bold mb-1 flex items-center gap-1.5 text-amber-900">
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              <span>ਮਹੱਤਵਪੂਰਨ ਹਦਾਇਤਾਂ (Important Instructions for Student):</span>
            </h4>
            <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-900/90 leading-relaxed">
              <li>Please keep this registration slip safely for your reference during institute verification.</li>
              <li>Our admission coordinator will contact you on your registered phone (<span className="font-bold">{submittedData.phone}</span>) within 24 hours to confirm your preferred batch timing (Morning / Evening).</li>
              <li>Please visit our campus at <strong>Ranjit Nagar, Seona Road, Patiala</strong> with 2 passport-size photos and educational certificates.</li>
            </ul>
          </div>

          {/* Signatures & Seal Box */}
          <div className="pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-center text-xs">
            <div>
              <div className="h-14 flex items-end justify-center">
                <span className="font-mono text-slate-300 text-[10px]">______________________</span>
              </div>
              <p className="font-semibold text-slate-700 mt-1">Student / Guardian Signature</p>
            </div>
            <div>
              <div className="h-14 flex items-end justify-center">
                <div className="text-[10px] text-indigo-900 font-bold border border-indigo-200 bg-indigo-50/50 px-3 py-1 rounded-md">
                  GURU NANAK INSTITUTE (SEAL)
                </div>
              </div>
              <p className="font-bold text-indigo-950 mt-1">Authorized Center Head / Director</p>
              <p className="text-[10px] text-slate-400">Patiala Campus, Punjab</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100">
          Admission Session 2026
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-2">
          Online Student Admission Form
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          ਕੋਰਸ ਵਿੱਚ ਦਾਖਲੇ ਲਈ ਹੇਠਾਂ ਦਿੱਤਾ ਫਾਰਮ ਭਰੋ (Fill the form below to register your seat).
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-md p-6 sm:p-10">
        {error && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-sm text-rose-700">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Personal Details */}
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 mb-4 flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-600" />
              <span>1. Student Particulars</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name (ਵਿਦਿਆਰਥੀ ਦਾ ਪੂਰਾ ਨਾਂ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="fullName"
                  required
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="e.g. Gurpreet Singh"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Father's Name (ਪਿਤਾ ਦਾ ਨਾਂ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="fatherName"
                  required
                  value={formData.fatherName}
                  onChange={handleChange}
                  placeholder="e.g. Harbhajan Singh"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mobile Number (ਮੋਬਾਈਲ ਨੰਬਰ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  name="phone"
                  required
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="10-digit mobile number"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address (ਈਮੇਲ)
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="student@example.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Date of Birth (ਜਨਮ ਮਿਤੀ)
                </label>
                <input
                  type="date"
                  name="dob"
                  value={formData.dob}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Gender (ਲਿੰਗ)
                </label>
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Male">Male (ਪੁਰਸ਼)</option>
                  <option value="Female">Female (ਇਸਤਰੀ)</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Course & Qualification */}
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 mb-4 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>2. Course Selection & Academic Background</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Desired Course <span className="text-rose-500">*</span>
                </label>
                <select
                  name="courseCode"
                  required
                  value={formData.courseCode}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.title} ({c.duration} - ₹{c.fee})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Highest Qualification (ਪੜ੍ਹਾਈ)
                </label>
                <select
                  name="qualification"
                  value={formData.qualification}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="10th Matric">10th Matric</option>
                  <option value="12th Pass">12th Pass (Any Stream)</option>
                  <option value="BA / B.Com / B.Sc">BA / B.Com / B.Sc Graduate</option>
                  <option value="BCA / B.Tech / MCA">BCA / B.Tech / MCA / IT</option>
                  <option value="Post Graduate">Post Graduate / Other</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Residential Address */}
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 mb-4 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-indigo-600" />
              <span>3. Address Details</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Village / Ward / Street Address
                </label>
                <input
                  type="text"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="House No, Street or Village"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  City / District (ਜ਼ਿਲ੍ਹਾ)
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="e.g. Ludhiana, Jalandhar, Amritsar"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Submit CTA */}
          <div className="pt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-600/20 text-sm sm:text-base transition-all disabled:opacity-50"
            >
              {loading ? 'Submitting Application...' : 'Submit Online Admission Form (ਦਾਖਲਾ ਫਾਰਮ ਜਮ੍ਹਾ ਕਰੋ)'}
            </button>
            <p className="text-center text-xs text-slate-400 mt-2">
              By submitting, you agree to receive SMS / WhatsApp admission updates on your phone number.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
