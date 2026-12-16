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
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#141414]">Contributor Application</h3>
              <button
                type="button"
                onClick={() => setViewApp(null)}
                className="text-xs font-semibold text-slate-500 hover:text-black cursor-pointer"
              >
                CLOSE
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div><span className="font-semibold text-slate-500">First Name:</span> {viewApp.first_name}</div>
              <div><span className="font-semibold text-slate-500">Email:</span> {viewApp.email}</div>
              <div><span className="font-semibold text-slate-500">Phone:</span> {viewApp.phone}</div>
              <div><span className="font-semibold text-slate-500">WhatsApp:</span> {viewApp.whatsapp}</div>
              <div><span className="font-semibold text-slate-500">Referral Source:</span> {viewApp.referral_source}</div>
              <div><span className="font-semibold text-slate-500">Submitted:</span> {new Date(viewApp.created_at).toLocaleString()}</div>
              {viewApp.resume_url && (
                <div>
                  <span className="font-semibold text-slate-500">CV / Resume:</span>{' '}
                  <a
                    href={resolveMediaUrl(viewApp.resume_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 underline"
                  >
                    {viewApp.resume_filename || 'Download File'}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
