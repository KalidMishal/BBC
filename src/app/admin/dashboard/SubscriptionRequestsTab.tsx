'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '@/lib/api';

interface SubscriptionRequest {
  user_id: number;
  name: string | null;
  email: string | null;
  is_subscribed: number;
  subscription_start_date: string | null;
  subscription_end_date: string | null;
  subscription_plan: string | null;
  updated_at: string;
}

export default function SubscriptionRequestsTab() {
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/subscription-requests`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) setRequests(data.requests || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleDelete = async (userId: number) => {
    if (!window.confirm('Remove this subscription record?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/subscription-requests/${userId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setRequests((prev) => prev.filter((r) => r.user_id !== userId));
        showToast('Subscription record removed');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = requests.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.name || '').toLowerCase().includes(q) ||
      (r.email || '').toLowerCase().includes(q) ||
      (r.subscription_plan || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#141414] text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}

      <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-[#141414]">Subscription Requests</h2>
            <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 rounded">
              {filtered.length} {filtered.length === 1 ? 'SUBSCRIBER' : 'SUBSCRIBERS'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Review reader complimentary 1-year and premium subscription activations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, plan..."
            className="h-9 w-56 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
          />
          <button
            type="button"
            onClick={fetchRequests}
            className="h-9 px-3.5 text-xs font-mono font-semibold uppercase tracking-wider border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            REFRESH
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[10.5px] font-mono font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-5">ACTIVATED</th>
              <th className="py-3 px-4">READER</th>
              <th className="py-3 px-4">EMAIL</th>
              <th className="py-3 px-4">PLAN</th>
              <th className="py-3 px-4">EXPIRES</th>
              <th className="py-3 px-4">STATUS</th>
              <th className="py-3 px-5 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400">
                  Loading subscription requests...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-14 text-center">
                  <div className="text-sm font-semibold text-slate-700">No Subscription Requests Found</div>
                  <div className="text-xs text-slate-400 mt-1">
                    Reader activations from the Subscribe tab will appear here.
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((req) => (
                <tr key={req.user_id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3.5 px-5 text-slate-500 whitespace-nowrap">
                    {req.subscription_start_date
                      ? new Date(req.subscription_start_date).toLocaleDateString()
                      : new Date(req.updated_at).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[#141414]">{req.name || `User #${req.user_id}`}</td>
                  <td className="py-3.5 px-4 text-slate-600">{req.email || '—'}</td>
                  <td className="py-3.5 px-4 text-slate-600">{req.subscription_plan || '1 Year Free'}</td>
                  <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                    {req.subscription_end_date ? new Date(req.subscription_end_date).toLocaleDateString() : '—'}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {req.is_subscribed ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(req.user_id)}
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
    </div>
  );
}
