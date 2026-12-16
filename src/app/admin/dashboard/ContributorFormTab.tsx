'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL, resolveMediaUrl } from '@/lib/api';

export interface ContributorApplication {
  id: number;
  first_name: string;
  email: string;
  phone: string;
  whatsapp: string;
  referral_source: string;
  resume_url: string | null;
  resume_filename: string | null;
  status: string;
  created_at: string;
}

const STATUS_BADGES: Record<string, string> = {
  new: 'bg-blue-50 text-blue-700 border-blue-200',
  reviewing: 'bg-amber-50 text-amber-700 border-amber-200',
  contacted: 'bg-purple-50 text-purple-700 border-purple-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

export default function ContributorFormTab() {
  const [applications, setApplications] = useState<ContributorApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewApp, setViewApp] = useState<ContributorApplication | null>(null);
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (search.trim()) query.append('search', search.trim());
      if (statusFilter && statusFilter !== 'all') query.append('status', statusFilter);

      const res = await fetch(`${API_BASE_URL}/admin/contributor-applications?${query.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setApplications(data.applications || []);
        }
      }
    } catch (error) {
      console.error('Failed to fetch contributor applications:', error);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to permanently delete this contributor application?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/contributor-applications/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setApplications((prev) => prev.filter((app) => app.id !== id));
        if (viewApp && viewApp.id === id) setViewApp(null);
        showToast('Application deleted successfully');
      }
    } catch (error) {
      console.error('Failed to delete contributor application:', error);
    }
  };

  const handleUpdateStatus = async (id: number, newStatus: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/contributor-applications/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setApplications((prev) =>
          prev.map((app) => (app.id === id ? { ...app, status: newStatus } : app))
        );
        if (viewApp && viewApp.id === id) {
          setViewApp({ ...viewApp, status: newStatus });
        }
        showToast('Status updated');
      }
    } catch (error) {
      console.error('Failed to update status:', error);
    }
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#141414] text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-[#141414]">Contributor Form Submissions</h2>
            <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 rounded">
              {applications.length} {applications.length === 1 ? 'APPLICANT' : 'APPLICANTS'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            View and manage candidate submissions received through the Contributor Program application form.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone..."
              className="h-9 w-56 pl-3 pr-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-slate-400 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="new">New</option>
            <option value="reviewing">Reviewing</option>
            <option value="contacted">Contacted</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
          </select>
          <button
            type="button"
            onClick={fetchApplications}
            className="h-9 px-3.5 text-xs font-mono font-semibold uppercase tracking-wider border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            REFRESH
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[10.5px] font-mono font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-5">DATE</th>
              <th className="py-3 px-4">FIRST NAME</th>
              <th className="py-3 px-4">EMAIL</th>
              <th className="py-3 px-4">PHONE & WHATSAPP</th>
              <th className="py-3 px-4">HOW DID YOU KNOW</th>
              <th className="py-3 px-4">CV / RESUME</th>
              <th className="py-3 px-4">STATUS</th>
              <th className="py-3 px-5 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-400">
                  Loading applications...
                </td>
              </tr>
            ) : applications.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-14 text-center">
                  <div className="text-sm font-semibold text-slate-700">No Applications Found</div>
                  <div className="text-xs text-slate-400 mt-1">
                    No contributor submissions match your current search or filter criteria.
                  </div>
                </td>
              </tr>
            ) : (
              applications.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3.5 px-5 text-slate-500 whitespace-nowrap">
                    {new Date(app.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[#141414]">{app.first_name}</td>
                  <td className="py-3.5 px-4 text-slate-600">{app.email}</td>
                  <td className="py-3.5 px-4 text-slate-600">
                    <div>P: {app.phone}</div>
                    <div className="text-[11px] text-slate-400">W: {app.whatsapp}</div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 max-w-[180px] truncate">
                    {app.referral_source}
                  </td>
                  <td className="py-3.5 px-4">
                    {app.resume_url ? (
                      <a
                        href={resolveMediaUrl(app.resume_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline font-medium"
                      >
                        {app.resume_filename || 'View CV'}
                      </a>
                    ) : (
                      <span className="text-slate-400">No file</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      value={app.status}
                      onChange={(e) => handleUpdateStatus(app.id, e.target.value)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer focus:outline-none ${
                        STATUS_BADGES[app.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <option value="new">New</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="contacted">Contacted</option>
                      <option value="accepted">Accepted</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => setViewApp(app)}
                      className="px-2.5 py-1 text-[11px] font-semibold border border-slate-200 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      VIEW
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(app.id)}
                      className="px-2.5 py-1 text-[11px] font-semibold border border-red-200 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                    >
                      DELETE
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* View Modal */}
      {viewApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[600px] overflow-hidden flex flex-col">
            <div className="px-6 pt-6 pb-4 relative border-b border-gray-100">
              <button
                type="button"
                onClick={() => setViewApp(null)}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
              <div className="inline-block bg-[#e6f0ff] text-[#0047b3] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-3">
                {viewApp.status || 'new'}
              </div>
              <h2 className="text-2xl font-bold text-[#0B1E36]">Contributor Application Details</h2>
              <p className="text-xs text-gray-500 mt-1">
                Submitted on {new Date(viewApp.created_at).toLocaleString()}
              </p>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">First Name</div>
                  <div className="font-semibold text-gray-900 mt-0.5">{viewApp.first_name}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Email</div>
                  <div className="font-medium text-[#1a65d6] mt-0.5 break-all">{viewApp.email}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Phone</div>
                  <div className="font-medium text-gray-800 mt-0.5">{viewApp.phone || '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">WhatsApp</div>
                  <div className="font-medium text-gray-800 mt-0.5">{viewApp.whatsapp || '—'}</div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">How Did You Know</div>
                  <div className="font-medium text-gray-800 mt-0.5">{viewApp.referral_source || '—'}</div>
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                  CV / Resume
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-gray-800 flex items-center justify-between">
                  {viewApp.resume_url ? (
                    <>
                      <span className="text-xs font-medium truncate mr-3">
                        {viewApp.resume_filename || 'Uploaded Document'}
                      </span>
                      <a
                        href={resolveMediaUrl(viewApp.resume_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-[#1a65d6] text-white text-[11px] font-bold uppercase tracking-wider rounded hover:bg-blue-700 flex-shrink-0"
                      >
                        Download / View
                      </a>
                    </>
                  ) : (
                    <span className="text-xs text-gray-500">No file uploaded.</span>
                  )}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setViewApp(null)}
                className="px-5 py-2 bg-[#0B1E36] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer hover:bg-black"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
