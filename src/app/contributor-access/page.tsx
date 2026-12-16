'use client';

import React, { useState, useRef } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { API_BASE_URL } from '@/lib/api';

const COUNTRY_CODES = [
  { id: 'US', code: '+1', label: 'us +1' },
  { id: 'GB', code: '+44', label: 'gb +44' },
  { id: 'CA', code: '+1', label: 'ca +1' },
  { id: 'LK', code: '+94', label: 'lk +94' },
  { id: 'IN', code: '+91', label: 'in +91' },
  { id: 'AU', code: '+61', label: 'au +61' },
  { id: 'DE', code: '+49', label: 'de +49' },
  { id: 'FR', code: '+33', label: 'fr +33' },
  { id: 'AE', code: '+971', label: 'ae +971' },
  { id: 'SG', code: '+65', label: 'sg +65' },
  { id: 'JP', code: '+81', label: 'jp +81' },
  { id: 'CN', code: '+86', label: 'cn +86' },
  { id: 'ZA', code: '+27', label: 'za +27' },
  { id: 'BR', code: '+55', label: 'br +55' },
  { id: 'OTHER', code: 'Other', label: 'Other' },
];

const REFERRAL_OPTIONS = [
  'Select an option...',
  'Social Media (LinkedIn, X, Instagram)',
  'Google / Search Engine',
  'News Article or Byline',
  'Professional Recommendation / Colleague',
  'University / Journalism School',
  'Advertisement / Newsletter',
  'Other',
];

export default function ContributorAccessPage() {
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneCountryId, setPhoneCountryId] = useState('US');
  const [customPhoneCountry, setCustomPhoneCountry] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappCountryId, setWhatsappCountryId] = useState('US');
  const [customWhatsappCountry, setCustomWhatsappCountry] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [referralSource, setReferralSource] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validExtensions = ['.pdf', '.doc', '.docx', '.txt'];
      const fileExt = '.' + (file.name.split('.').pop()?.toLowerCase() || '');

      if (!validExtensions.includes(fileExt)) {
        setSubmitError('Invalid file type. Please upload a PDF, DOC, DOCX, or TXT document.');
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setSubmitError('File size exceeds the 10MB limit.');
        return;
      }
      setCvFile(file);
      setSubmitError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!firstName.trim()) {
      setSubmitError('Please enter your first name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setSubmitError('Please enter a valid email address.');
      return;
    }
    if (!phoneNumber.trim()) {
      setSubmitError('Please enter your phone number.');
      return;
    }

    const selectedPhone = COUNTRY_CODES.find((c) => c.id === phoneCountryId);
    let finalPhoneCode = selectedPhone?.code || '+1';
    if (phoneCountryId === 'OTHER') {
      const customTrim = customPhoneCountry.trim();
      if (!customTrim || customTrim === '+') {
        setSubmitError('Please enter your custom country code for the phone number (e.g. +351).');
        return;
      }
      finalPhoneCode = customTrim.startsWith('+') ? customTrim : `+${customTrim}`;
    }

    if (!whatsappNumber.trim()) {
      setSubmitError('Please enter your WhatsApp number.');
      return;
    }

    const selectedWhatsapp = COUNTRY_CODES.find((c) => c.id === whatsappCountryId);
    let finalWhatsappCode = selectedWhatsapp?.code || '+1';
    if (whatsappCountryId === 'OTHER') {
      const customTrim = customWhatsappCountry.trim();
      if (!customTrim || customTrim === '+') {
        setSubmitError('Please enter your custom country code for the WhatsApp number (e.g. +351).');
        return;
      }
      finalWhatsappCode = customTrim.startsWith('+') ? customTrim : `+${customTrim}`;
    }

    if (!referralSource || referralSource === 'Select an option...') {
      setSubmitError('Please select how you heard about the Contributor Program.');
      return;
    }
    if (!cvFile) {
      setSubmitError('Please upload your CV / Cover Letter.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('first_name', firstName.trim());
      formData.append('email', email.trim());
      formData.append('phone', `${finalPhoneCode} ${phoneNumber.trim()}`);
      formData.append('whatsapp', `${finalWhatsappCode} ${whatsappNumber.trim()}`);
      formData.append('referral_source', referralSource);
      formData.append('resume', cvFile);

      const res = await fetch(`${API_BASE_URL}/contributor-applications`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to submit application.');
      }

      setSubmitSuccess(true);
      setFirstName('');
      setEmail('');
      setPhoneNumber('');
      setWhatsappNumber('');
      setReferralSource('');
      setCvFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      setSubmitError(err.message || 'An error occurred while submitting your application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <Header />

      <main className="flex-1 w-full max-w-[680px] mx-auto px-4 sm:px-6 py-12">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#141414] mb-8">
          Apply To Contributor Program
        </h1>

        {submitSuccess ? (
          <div className="border border-emerald-200 bg-emerald-50 text-emerald-900 rounded-md p-6 mb-8">
            <h2 className="text-lg font-bold mb-1">Application Submitted</h2>
            <p className="text-sm text-emerald-800 mb-4">
              Thank you for applying to the Contributor Program. Our editorial team will review your submission and reach out soon.
            </p>
            <button
              type="button"
              onClick={() => setSubmitSuccess(false)}
              className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-wider cursor-pointer hover:bg-neutral-800"
            >
              Submit Another Application
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {submitError && (
              <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded">
                {submitError}
              </div>
            )}

            {/* First name */}
            <div>
              <label className="block text-sm font-medium text-[#141414] mb-1.5">
                First name <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full h-11 px-3 border border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                required
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-[#141414] mb-1.5">
                Email <span className="text-red-600">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3 border border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                required
              />
            </div>

            {/* Phone Number */}
            <div>
              <label className="block text-sm font-medium text-[#141414] mb-1.5">
                Phone Number <span className="text-red-600">*</span>
              </label>
              <div className="flex">
                <select
                  value={phoneCountryId}
                  onChange={(e) => setPhoneCountryId(e.target.value)}
                  className="h-11 px-2.5 border border-r-0 border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                {phoneCountryId === 'OTHER' && (
                  <input
                    type="text"
                    placeholder="+Code"
                    value={customPhoneCountry}
                    onChange={(e) => setCustomPhoneCountry(e.target.value)}
                    className="w-20 h-11 px-2 border border-r-0 border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                  />
                )}
                <input
                  type="tel"
                  placeholder="Enter phone number"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="flex-1 h-11 px-3 border border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                  required
                />
              </div>
            </div>

            {/* Whatsapp Number */}
            <div>
              <label className="block text-sm font-medium text-[#141414] mb-1.5">
                Whatsapp Number <span className="text-red-600">*</span>
              </label>
              <div className="flex">
                <select
                  value={whatsappCountryId}
                  onChange={(e) => setWhatsappCountryId(e.target.value)}
                  className="h-11 px-2.5 border border-r-0 border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                {whatsappCountryId === 'OTHER' && (
                  <input
                    type="text"
                    placeholder="+Code"
                    value={customWhatsappCountry}
                    onChange={(e) => setCustomWhatsappCountry(e.target.value)}
                    className="w-20 h-11 px-2 border border-r-0 border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                  />
                )}
                <input
                  type="tel"
                  placeholder="Enter WhatsApp number"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="flex-1 h-11 px-3 border border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                  required
                />
              </div>
            </div>

            {/* Referral Source */}
            <div>
              <label className="block text-sm font-medium text-[#141414] mb-1.5">
                How did you know about the Contributor Program? <span className="text-red-600">*</span>
              </label>
              <select
                value={referralSource}
                onChange={(e) => setReferralSource(e.target.value)}
                className="w-full h-11 px-3 border border-neutral-300 bg-white text-sm text-[#141414] focus:outline-none focus:border-black"
                required
              >
                {REFERRAL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt === 'Select an option...' ? '' : opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* CV/Cover Letter */}
            <div>
              <label className="block text-sm font-medium text-[#141414] mb-1.5">
                CV/Cover Letter <span className="text-red-600">*</span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-2.5 border border-neutral-400 bg-white text-sm font-medium text-[#141414] hover:bg-neutral-50 cursor-pointer"
                >
                  + Upload File
                </button>
                <span className="text-xs text-neutral-500">
                  {cvFile ? cvFile.name : 'PDF, DOC, DOCX or TXT (Max 10MB)'}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 bg-black text-white text-sm font-semibold hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-neutral-500 mt-8">
          Contributor inquiries:{' '}
          <a href="mailto:news@washingtonstatesnews.com" className="text-red-600 underline">
            news@washingtonstatesnews.com
          </a>
        </p>
      </main>

      <Footer />
    </div>
  );
}
