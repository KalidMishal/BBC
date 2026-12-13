'use client';

import React, { useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { API_BASE_URL } from '@/lib/api';

const INTERESTED_OPTIONS = [
  'Publish Company Article',
  'Publish CEO Profile',
  'Report News',
  'Washington States News Magazine',
];

export default function AdvertisePage() {
  const [form, setForm] = useState({
    name: '',
    companyName: '',
    email: '',
    interestedOption: 'Publish Company Article',
    phone: '',
    whatsapp: '',
    detail: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/advertise-leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error('Failed to submit');
      setSubmitted(true);
    } catch (error) {
      console.error(error);
      alert('Failed to submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white font-sans text-gray-900">
      <Header />

      {/* Main Hero & Content Section with Background */}
      <main
        className="flex-1 w-full bg-cover bg-no-repeat bg-right-top pt-6 md:pt-10 pb-12 relative overflow-hidden"
        style={{ backgroundImage: "url('/advertise-hero-bg.jpg')" }}
      >
        <div className="absolute inset-0 bg-white/70 lg:bg-transparent pointer-events-none z-0" />

        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16 relative z-10">
          <div className="flex flex-col lg:flex-row items-start justify-between gap-8 lg:gap-8 xl:gap-10">
            {/* Left Column: Heading, Stats & Advertising Services */}
            <div className="w-full lg:w-[44%] xl:w-[43%] flex-shrink-0 pb-4 lg:pb-8">
              <span className="text-[12px] font-sans font-bold tracking-[0.2em] text-[#555] uppercase block mb-2.5">
                ADVERTISE WITH US
              </span>
              <div className="w-8 h-[2.5px] bg-[#E3120B] mb-6" />

              <h1 className="text-4xl sm:text-5xl lg:text-[50px] font-serif font-bold text-[#0f0f0f] leading-[1.08] mb-5 tracking-tight">
                Reach a Global
                <br className="hidden sm:inline" /> Influential Audience
              </h1>

              <p className="text-[15px] sm:text-[16px] text-[#444] font-sans leading-relaxed max-w-xl mb-9">
                Washington States News connects your brand with corporate executives, investors, policy makers, and thought leaders through trusted journalism and global reporting.
              </p>

              {/* 4 Stats in a Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-6 gap-x-4 max-w-2xl pb-4 border-b border-gray-200/60 lg:border-none">
                <div className="flex flex-col">
                  <span className="text-[12px] sm:text-[13px] text-[#555] font-sans leading-snug mb-1">
                    Global
                    <br />
                    Audience
                  </span>
                  <span className="text-2xl sm:text-3xl font-serif font-bold text-[#E3120B]">
                    10M+
                  </span>
                </div>

                <div className="flex flex-col sm:border-l sm:border-gray-300/80 sm:pl-5">
                  <span className="text-[12px] sm:text-[13px] text-[#555] font-sans leading-snug mb-1">
                    Monthly
                    <br />
                    Page Views
                  </span>
                  <span className="text-2xl sm:text-3xl font-serif font-bold text-[#E3120B]">
                    25M+
                  </span>
                </div>

                <div className="flex flex-col sm:border-l sm:border-gray-300/80 sm:pl-5">
                  <span className="text-[12px] sm:text-[13px] text-[#555] font-sans leading-snug mb-1">
                    Countries
                    <br />
                    Reaching
                  </span>
                  <span className="text-2xl sm:text-3xl font-serif font-bold text-[#E3120B]">
                    180+
                  </span>
                </div>

                <div className="flex flex-col sm:border-l sm:border-gray-300/80 sm:pl-5">
                  <span className="text-[12px] sm:text-[13px] text-[#555] font-sans leading-snug mb-1">
                    Trusted
                    <br />
                    Journalism
                  </span>
                  <span className="text-2xl sm:text-3xl font-serif font-bold text-[#E3120B]">
                    100%
                  </span>
                </div>
              </div>

              {/* Services Section Heading */}
              <div className="mt-10 mb-6">
                <h2 className="text-2xl sm:text-[28px] font-serif font-bold text-[#0f0f0f] mb-2.5">
                  Our Advertising Services
                </h2>
                <div className="w-8 h-[2.5px] bg-[#E3120B]" />
              </div>

              {/* 2x2 Services Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                <div className="bg-white/95 backdrop-blur-sm border border-gray-200/90 rounded-sm p-5 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3.5">
                  <span className="text-[17px] font-serif font-bold text-[#E3120B] shrink-0 pt-0.5">
                    01
                  </span>
                  <div className="w-[1px] h-9 bg-gray-200 shrink-0 mt-0.5" />
                  <div className="flex flex-col">
                    <h3 className="text-[15px] font-serif font-bold text-[#0f0f0f] mb-1">
                      Publish Company Article
                    </h3>
                    <p className="text-[12.5px] text-gray-500 font-sans leading-relaxed">
                      Feature your brand&apos;s growth, announcement, or milestone with our premium editorial formatting.
                    </p>
                  </div>
                </div>

                <div className="bg-white/95 backdrop-blur-sm border border-gray-200/90 rounded-sm p-5 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3.5">
                  <span className="text-[17px] font-serif font-bold text-[#E3120B] shrink-0 pt-0.5">
                    02
                  </span>
                  <div className="w-[1px] h-9 bg-gray-200 shrink-0 mt-0.5" />
                  <div className="flex flex-col">
                    <h3 className="text-[15px] font-serif font-bold text-[#0f0f0f] mb-1">
                      Publish CEO Profile
                    </h3>
                    <p className="text-[12.5px] text-gray-500 font-sans leading-relaxed">
                      Exclusive leadership interviews and executive profiles positioned for industry decision-makers.
                    </p>
                  </div>
                </div>

                <div className="bg-white/95 backdrop-blur-sm border border-gray-200/90 rounded-sm p-5 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3.5">
                  <span className="text-[17px] font-serif font-bold text-[#E3120B] shrink-0 pt-0.5">
                    03
                  </span>
                  <div className="w-[1px] h-9 bg-gray-200 shrink-0 mt-0.5" />
                  <div className="flex flex-col">
                    <h3 className="text-[15px] font-serif font-bold text-[#0f0f0f] mb-1">
                      Report News
                    </h3>
                    <p className="text-[12.5px] text-gray-500 font-sans leading-relaxed">
                      Sponsored news coverage and press releases distributed across our global newsroom channels.
                    </p>
                  </div>
                </div>

                <div className="bg-white/95 backdrop-blur-sm border border-gray-200/90 rounded-sm p-5 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3.5">
                  <span className="text-[17px] font-serif font-bold text-[#E3120B] shrink-0 pt-0.5">
                    04
                  </span>
                  <div className="w-[1px] h-9 bg-gray-200 shrink-0 mt-0.5" />
                  <div className="flex flex-col">
                    <h3 className="text-[15px] font-serif font-bold text-[#0f0f0f] mb-1">
                      Magazine &amp; Print
                    </h3>
                    <p className="text-[12.5px] text-gray-500 font-sans leading-relaxed">
                      Full-page and special-edition placements in our flagship digital and print publications.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Client Inquiry Lead Form */}
            <div className="w-full lg:w-[50%] xl:w-[48%]">
              <div className="bg-white/95 backdrop-blur-sm border border-gray-200 rounded-sm shadow-xl p-6 sm:p-8">
                <div className="mb-6">
                  <span className="text-[11px] font-sans font-bold uppercase tracking-[0.18em] text-[#E3120B] block mb-1">
                    CLIENT INQUIRY LEAD
                  </span>
                  <h2 className="text-2xl sm:text-[26px] font-serif font-bold text-[#0f0f0f]">
                    Start Your Campaign
                  </h2>
                  <p className="text-[13px] text-gray-500 mt-1">
                    Fill out the form below and our commercial partnerships team will get back to you within 24 hours.
                  </p>
                </div>

                {submitted ? (
                  <div className="bg-[#f2fcf5] border border-[#d6f0e0] p-8 text-center flex flex-col items-center justify-center rounded-sm">
                    <div className="w-12 h-12 bg-[#00c853] rounded-full flex items-center justify-center mb-4">
                      <svg
                        className="w-6 h-6 text-white"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                    <h3 className="text-[#006633] text-[20px] font-serif font-bold mb-2">
                      Inquiry Submitted!
                    </h3>
                    <p className="text-[13px] text-gray-600 max-w-md mb-6">
                      Thank you for your interest in advertising with Washington States News. Our commercial team will contact you shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setForm({
                          name: '',
                          companyName: '',
                          email: '',
                          interestedOption: 'Publish Company Article',
                          phone: '',
                          whatsapp: '',
                          detail: '',
                        });
                      }}
                      className="bg-[#E3120B] hover:bg-[#c00f09] text-white text-[13px] font-bold px-6 py-2.5 transition-colors rounded-sm cursor-pointer shadow-sm"
                    >
                      Submit Another Request
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Row 1: Name + Company Name */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-sans font-bold text-gray-700 tracking-wider uppercase mb-1">
                          YOUR NAME <span className="text-[#E3120B]">*</span>
                        </label>
                        <input
                          type="text"
                          name="name"
                          value={form.name}
                          onChange={handleChange}
                          placeholder="John Doe"
                          required
                          className="w-full border border-gray-300 rounded-sm px-3.5 py-2 text-[13.5px] font-sans focus:outline-none focus:border-[#E3120B] transition-colors placeholder:text-gray-400 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-sans font-bold text-gray-700 tracking-wider uppercase mb-1">
                          COMPANY NAME <span className="text-[#E3120B]">*</span>
                        </label>
                        <input
                          type="text"
                          name="companyName"
                          value={form.companyName}
                          onChange={handleChange}
                          placeholder="Company LLC"
                          required
                          className="w-full border border-gray-300 rounded-sm px-3.5 py-2 text-[13.5px] font-sans focus:outline-none focus:border-[#E3120B] transition-colors placeholder:text-gray-400 bg-white"
                        />
                      </div>
                    </div>

                    {/* Row 2: Email + Interested Option */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-sans font-bold text-gray-700 tracking-wider uppercase mb-1">
                          YOUR EMAIL <span className="text-[#E3120B]">*</span>
                        </label>
                        <input
                          type="email"
                          name="email"
                          value={form.email}
                          onChange={handleChange}
                          placeholder="john.doe@example.com"
                          required
                          className="w-full border border-gray-300 rounded-sm px-3.5 py-2 text-[13.5px] font-sans focus:outline-none focus:border-[#E3120B] transition-colors placeholder:text-gray-400 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-sans font-bold text-gray-700 tracking-wider uppercase mb-1">
                          INTERESTED OPTION{' '}
                          <span className="text-[#E3120B]">*</span>
                        </label>
                        <select
                          name="interestedOption"
                          value={form.interestedOption}
                          onChange={handleChange}
                          required
                          className="w-full border border-gray-300 rounded-sm px-3 py-2 text-[13.5px] font-sans bg-white focus:outline-none focus:border-[#E3120B] transition-colors cursor-pointer"
                        >
                          {INTERESTED_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Row 3: Phone + WhatsApp Number */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-sans font-bold text-gray-700 tracking-wider uppercase mb-1">
                          PHONE NUMBER <span className="text-[#E3120B]">*</span>
                        </label>
                        <input
                          type="tel"
                          name="phone"
                          value={form.phone}
                          onChange={handleChange}
                          placeholder="+1 (555) 000-0000"
                          required
                          className="w-full border border-gray-300 rounded-sm px-3.5 py-2 text-[13.5px] font-sans focus:outline-none focus:border-[#E3120B] transition-colors placeholder:text-gray-400 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-sans font-bold text-gray-700 tracking-wider uppercase mb-1">
                          WHATSAPP NUMBER{' '}
                          <span className="text-[#E3120B]">*</span>
                        </label>
                        <input
                          type="tel"
                          name="whatsapp"
                          value={form.whatsapp}
                          onChange={handleChange}
                          placeholder="+1 (555) 000-0000"
                          required
                          className="w-full border border-gray-300 rounded-sm px-3.5 py-2 text-[13.5px] font-sans focus:outline-none focus:border-[#E3120B] transition-colors placeholder:text-gray-400 bg-white"
                        />
                      </div>
                    </div>

                    {/* Row 4: Details */}
                    <div>
                      <label className="block text-[11px] font-sans font-bold text-gray-700 tracking-wider uppercase mb-1">
                        TELL US ABOUT YOUR BRAND / INQUIRY DETAILS{' '}
                        <span className="text-[#E3120B]">*</span>
                      </label>
                      <textarea
                        name="detail"
                        value={form.detail}
                        onChange={handleChange}
                        placeholder="Please enter details of your advertising requirements, budget, or preferred dates..."
                        required
                        rows={3}
                        className="w-full border border-gray-300 rounded-sm px-3.5 py-2 text-[13.5px] font-sans focus:outline-none focus:border-[#E3120B] transition-colors resize-none placeholder:text-gray-400 bg-white"
                      />
                    </div>

                    {/* Submit Button */}
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full flex items-center justify-center gap-2 bg-[#E3120B] hover:bg-[#c00f09] text-white font-sans font-bold text-[13.5px] uppercase tracking-wider py-3.5 rounded-sm transition-colors disabled:opacity-60 cursor-pointer shadow-md"
                      >
                        {submitting ? (
                          <>
                            <svg
                              className="animate-spin w-4 h-4 text-white"
                              fill="none"
                              viewBox="0 0 24 24"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                              />
                            </svg>
                            <span>Submitting...</span>
                          </>
                        ) : (
                          <>
                            <svg
                              width="15"
                              height="15"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <line x1="22" y1="2" x2="11" y2="13" />
                              <polygon points="22 2 15 22 11 13 2 9 22 2" />
                            </svg>
                            <span>SUBMIT REQUEST</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Security Disclaimer */}
                    <div className="flex items-center justify-center gap-1.5 pt-1 text-[11.5px] text-gray-500">
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-gray-400"
                      >
                        <rect
                          x="3"
                          y="11"
                          width="18"
                          height="11"
                          rx="2"
                          ry="2"
                        />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      <span>
                        Your information is secure and will only be used for advertising and partnership communication.
                      </span>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
