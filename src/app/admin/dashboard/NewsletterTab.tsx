'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Mail, Download, Trash2 } from 'lucide-react';
import { API_BASE_URL } from '../../../lib/api';

interface SubscriberRow {
  id: number;
  email: string;
  categories: string[] | string;
  created_at: string;
}

function parseCategories(raw: string[] | string): string[] {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function NewsletterTab() {
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchSubscribers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/newsletter/subscribers`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setSubscribers(Array.isArray(data.subscribers) ? data.subscribers : []);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscribers();
  }, [fetchSubscribers]);

  const handleRemove = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`${API_BASE_URL}/newsletter/subscribers/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSubscribers((prev) => prev.filter((s) => s.id !== id));
      }
    } catch {
      // ignore
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    const header = ['Email', 'Newsletters', 'Subscribed'];
    const rows = subscribers.map((s) => {
      const cats = parseCategories(s.categories).join('; ');
      const dateStr = s.created_at
        ? new Date(s.created_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : '';
      return `"${s.email.replace(/"/g, '""')}","${cats.replace(/"/g, '""')}","${dateStr}"`;
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'newsletter-subscribers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-5 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#141414]">Newsletter Subscribers</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Emails collected from the Newsletter signup page.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={subscribers.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-gray-300 rounded-md text-[11px] font-bold uppercase tracking-wider text-neutral-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>EXPORT CSV</span>
          </button>
          <span className="px-3 py-1.5 rounded-full bg-gray-100 border border-gray-200 text-xs font-semibold text-neutral-700">
            Total: {subscribers.length}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-neutral-500">Loading subscribers...</div>
      ) : subscribers.length === 0 ? (
        <div className="p-10 text-center">
          <span className="inline-block px-3 py-1 rounded-full bg-gray-100 text-[10px] font-bold uppercase tracking-wider text-neutral-600 mb-3">
            WSN Module Placeholder
          </span>
          <h3 className="text-xl font-bold text-[#141414] mb-2">
            Newsletter &mdash; Coming Soon
          </h3>
          <p className="text-xs text-neutral-500 max-w-md mx-auto leading-relaxed">
            Scheduled reader briefings and WSN editorial newsletter editions. This workspace slot is
            reserved for upcoming WSN Clone enhancements.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/70 text-[10.5px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-3 px-6">Email</th>
                <th className="py-3 px-4">Newsletters</th>
                <th className="py-3 px-4">Subscribed</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {subscribers.map((sub) => {
                const cats = parseCategories(sub.categories);
                const dateStr = sub.created_at
                  ? new Date(sub.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : '—';
                return (
                  <tr key={sub.id} className="hover:bg-gray-50/60">
                    <td className="py-4 px-6 font-medium text-[#141414] whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <span>{sub.email}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {cats.map((cat) => (
                          <span
                            key={cat}
                            className="inline-block px-2 py-0.5 rounded bg-blue-50 text-[#00508f] border border-blue-200 text-[10px] font-bold uppercase tracking-wider"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-xs text-neutral-500 whitespace-nowrap">
                      {dateStr}
                    </td>
                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleRemove(sub.id)}
                        disabled={deletingId === sub.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 border border-red-200 text-[#bb1919] rounded text-[11px] font-bold uppercase tracking-wider hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>REMOVE</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
