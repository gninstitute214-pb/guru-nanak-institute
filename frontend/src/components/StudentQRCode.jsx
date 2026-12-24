import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export const getCertificateVerifyId = (cert) => {
  return (cert?.registrationNo || cert?.certificateNo || cert?.rollNo || '').trim();
};

export const getCertificateVerifyUrl = (cert) => {
  const id = getCertificateVerifyId(cert);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://guru-nanak-institute.vercel.app';
  return `${origin}/verify-certificate?id=${encodeURIComponent(id)}`;
};

export const downloadCertificateQR = async (cert) => {
  const url = getCertificateVerifyUrl(cert);
  const id = getCertificateVerifyId(cert).replace(/[^A-Za-z0-9_-]/g, '_') || 'certificate';
  const dataUrl = await QRCode.toDataURL(url, {
    width: 1000,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0f172a',
      light: '#ffffff'
    }
  });

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `QR_${id}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export default function StudentQRCode({ cert, size = 96, className = '', showLabel = false }) {
  const [src, setSrc] = useState('');
  const verifyUrl = getCertificateVerifyUrl(cert);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(verifyUrl, {
      width: Math.max(size * 3, 256),
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc('');
      });

    return () => {
      active = false;
    };
  }, [verifyUrl, size]);

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-lg bg-slate-100 border border-slate-200 animate-pulse ${className}`}
      />
    );
  }

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <div className="p-1.5 bg-white border border-slate-300 rounded-xl shadow-xs">
        <img
          src={src}
          alt={`Verification QR for ${cert?.studentName || 'Student'}`}
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="block"
        />
      </div>
      {showLabel && (
        <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-900 mt-1">
          Scan to Verify
        </span>
      )}
    </div>
  );
}
