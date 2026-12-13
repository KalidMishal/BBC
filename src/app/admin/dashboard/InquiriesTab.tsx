'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { API_BASE_URL } from '../../../lib/api';
import { authHeaders } from '../../../lib/auth';

interface AdvertiseLead {
  id: number;
  full_name: string;
  work_email: string;
  company_name?: string | null;
  budget_tier?: string | null;
  interested_option?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  details?: string | null;
  created_at: string;
}

interface ContactSubmission {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  whatsapp?: string | null;
  company?: string | null;
  inquiry_type?: string | null;
  subject: string;
  message: string;
  created_at: string;
}

const IconSearch = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const IconEye = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const IconTrash = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return (
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    ', ' +
    d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  );
}

function truncateText(text?: string | null, max = 45) {
  if (!text) return '—';
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

export default function InquiriesTab({
  mode,
}: {
  mode: 'advertiseLeads' | 'contactSubmissions';
}) {
  const [leads, setLeads] = useState<AdvertiseLead[]>([]);
  const [submissions, setSubmissions] = useState<ContactSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [viewLead, setViewLead] = useState<AdvertiseLead | null>(null);
  const [viewSubmission, setViewSubmission] = useState<ContactSubmission | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const endpoint =
        mode === 'advertiseLeads'
          ? `${API_BASE_URL}/admin/advertise-leads`
          : `${API_BASE_URL}/admin/contact-submissions`;
      const res = await fetch(endpoint, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Failed to load records.');
        return;
      }
      if (mode === 'advertiseLeads') {
        setLeads(Array.isArray(data.leads) ? data.leads : []);
      } else {
        setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
      }
    } catch {
      setError('Network error while loading records.');
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    setSearch('');
    setTypeFilter('ALL');
    setViewLead(null);
    setViewSubmission(null);
    loadData();
  }, [loadData]);

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this record?')) return;
    const endpoint =
      mode === 'advertiseLeads'
        ? `${API_BASE_URL}/admin/advertise-leads/${id}`
        : `${API_BASE_URL}/admin/contact-submissions/${id}`;
    try {
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        if (mode === 'advertiseLeads') {
          setLeads((prev) => prev.filter((l) => l.id !== id));
          if (viewLead?.id === id) setViewLead(null);
        } else {
          setSubmissions((prev) => prev.filter((s) => s.id !== id));
          if (viewSubmission?.id === id) setViewSubmission(null);
        }
      }
    } catch {
      // ignore
    }
  };

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (typeFilter !== 'ALL' && (l.interested_option || '') !== typeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        l.full_name.toLowerCase().includes(q) ||
        l.work_email.toLowerCase().includes(q) ||
        (l.company_name || '').toLowerCase().includes(q) ||
        (l.details || '').toLowerCase().includes(q)
      );
    });
  }, [leads, search, typeFilter]);

  const filteredSubmissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (typeFilter !== 'ALL' && (s.inquiry_type || s.subject || '') !== typeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.company || '').toLowerCase().includes(q) ||
        (s.message || '').toLowerCase().includes(q)
      );
    });
  }, [submissions, search, typeFilter]);

  return (
    <>
      {/* View Modal: Advertise Lead */}
      {viewLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[600px] overflow-hidden flex flex-col">
            <div className="px-6 pt-6 pb-4 relative border-b border-gray-100">
              <button
                type="button"
                onClick={() => setViewLead(null)}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
              <div className="inline-block bg-[#e6f0ff] text-[#0047b3] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-3">
                {viewLead.interested_option || viewLead.budget_tier || 'Advertising'}
              </div>
              <h2 className="text-2xl font-bold text-[#0B1E36]">Client Lead Details</h2>
              <p className="text-xs text-gray-500 mt-1">Submitted on {formatDate(viewLead.created_at)}</p>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Name</div>
                  <div className="font-semibold text-gray-900 mt-0.5">{viewLead.full_name}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Company</div>
                  <div className="font-semibold text-gray-900 mt-0.5">{viewLead.company_name || '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Email</div>
                  <div className="font-medium text-[#1a65d6] mt-0.5 break-all">{viewLead.work_email}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Phone / WhatsApp</div>
                  <div className="font-medium text-gray-800 mt-0.5">
                    {viewLead.phone || '—'} {viewLead.whatsapp ? ` / WA: ${viewLead.whatsapp}` : ''}
                  </div>
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Campaign Details
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-gray-800 whitespace-pre-wrap leading-relaxed">
                  {viewLead.details || 'No additional details provided.'}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setViewLead(null)}
                className="px-5 py-2 bg-[#0B1E36] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer hover:bg-black"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Modal: Contact Submission */}
      {viewSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[600px] overflow-hidden flex flex-col">
            <div className="px-6 pt-6 pb-4 relative border-b border-gray-100">
              <button
                type="button"
                onClick={() => setViewSubmission(null)}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
              <div className="inline-block bg-[#ffeee6] text-[#e35a1a] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-3">
                {viewSubmission.inquiry_type || viewSubmission.subject || 'General Inquiry'}
              </div>
              <h2 className="text-2xl font-bold text-[#0B1E36]">Query Detail Submission</h2>
              <p className="text-xs text-gray-500 mt-1">Submitted on {formatDate(viewSubmission.created_at)}</p>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Name</div>
                  <div className="font-semibold text-gray-900 mt-0.5">{viewSubmission.full_name}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Company</div>
                  <div className="font-semibold text-gray-900 mt-0.5">{viewSubmission.company || '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Email</div>
                  <div className="font-medium text-[#1a65d6] mt-0.5 break-all">{viewSubmission.email}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Phone / WhatsApp</div>
                  <div className="font-medium text-gray-800 mt-0.5">
                    {viewSubmission.phone || '—'} {viewSubmission.whatsapp ? ` / WA: ${viewSubmission.whatsapp}` : ''}
                  </div>
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  Message
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-gray-800 whitespace-pre-wrap leading-relaxed">
                  {viewSubmission.message}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setViewSubmission(null)}
                className="px-5 py-2 bg-[#0B1E36] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer hover:bg-black"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#141414]">
              {mode === 'advertiseLeads' ? 'Advertise Leads' : 'Contact Us Submissions'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {mode === 'advertiseLeads'
                ? 'Client inquiry leads submitted from /advertise-with-us.'
                : 'Reader and newsroom queries submitted from /contact-us.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <IconSearch />
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, company..."
                className="pl-9 pr-3 py-1.5 text-xs border border-gray-300 rounded focus:outline-none focus:border-black"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:border-black"
            >
              <option value="ALL">
                {mode === 'advertiseLeads' ? 'All Service Options' : 'All Inquiry Types'}
              </option>
              {mode === 'advertiseLeads' ? (
                <>
                  <option value="Publish Company Article">Publish Company Article</option>
                  <option value="Publish CEO Profile">Publish CEO Profile</option>
                  <option value="Report News">Report News</option>
                  <option value="Washington States News Magazine">Washington States News Magazine</option>
                </>
              ) : (
                <>
                  <option value="General Inquiry">General Inquiry</option>
                  <option value="Advertising">Advertising</option>
                  <option value="Press / Media">Press / Media</option>
                  <option value="Editorial">Editorial</option>
                  <option value="Technical Support">Technical Support</option>
                  <option value="Subscriptions">Subscriptions</option>
                  <option value="Careers">Careers</option>
                  <option value="Other">Other</option>
                </>
              )}
            </select>
            <button
              type="button"
              onClick={loadData}
              className="px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider border border-gray-300 rounded hover:bg-gray-50 cursor-pointer"
            >
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="m-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-8 text-center text-sm text-neutral-500">Loading...</div>
        ) : mode === 'advertiseLeads' ? (
          filteredLeads.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-500">No advertising inquiries found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    <th className="py-3 px-4">Client / Contact</th>
                    <th className="py-3 px-4">Company &amp; Option</th>
                    <th className="py-3 px-4">Details</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                  {filteredLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-gray-50/60">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#141414]">{lead.full_name}</div>
                        <div className="text-xs text-neutral-500">{lead.work_email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-neutral-800">{lead.company_name || '—'}</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#e6f0ff] text-[#0047b3]">
                          {lead.interested_option || lead.budget_tier || 'Advertising'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-neutral-600 max-w-xs">
                        {truncateText(lead.details)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-neutral-500 whitespace-nowrap">
                        {formatDate(lead.created_at)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setViewLead(lead)}
                            title="View Lead Details"
                            className="p-1.5 text-gray-500 hover:text-[#1a65d6] hover:bg-blue-50 rounded transition-colors cursor-pointer"
                          >
                            <IconEye />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(lead.id)}
                            title="Delete Lead"
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                          >
                            <IconTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredSubmissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500">No contact submissions found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 px-4">Sender</th>
                  <th className="py-3 px-4">Inquiry Type &amp; Company</th>
                  <th className="py-3 px-4">Message</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredSubmissions.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/60">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#141414]">{item.full_name}</div>
                      <div className="text-xs text-neutral-500">{item.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ffeee6] text-[#e35a1a]">
                        {item.inquiry_type || item.subject}
                      </span>
                      {item.company && (
                        <div className="text-xs text-neutral-500 mt-1">{item.company}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-600 max-w-xs">
                      {truncateText(item.message)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-500 whitespace-nowrap">
                      {formatDate(item.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewSubmission(item)}
                          title="View Submission"
                          className="p-1.5 text-gray-500 hover:text-[#1a65d6] hover:bg-blue-50 rounded transition-colors cursor-pointer"
                        >
                          <IconEye />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          title="Delete Submission"
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                        >
                          <IconTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
