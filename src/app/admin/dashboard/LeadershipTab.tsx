'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE_URL, resolveMediaUrl } from '../../../lib/api';
import { authHeaders } from '../../../lib/auth';

interface LeadershipSection {
  id: number;
  slug: string;
  name: string;
  display_order: number;
}

interface LeadershipMember {
  id: number;
  name: string;
  position: string;
  section: string;
  image_url: string | null;
  display_order: number;
}

export default function LeadershipTab() {
  const [sections, setSections] = useState<LeadershipSection[]>([]);
  const [members, setMembers] = useState<LeadershipMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<string>('all');
  const [toast, setToast] = useState('');

  // Member Modal
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberPosition, setMemberPosition] = useState('');
  const [memberSection, setMemberSection] = useState('executive');
  const [memberImageUrl, setMemberImageUrl] = useState('');
  const [memberOrder, setMemberOrder] = useState(0);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingMember, setSavingMember] = useState(false);
  const [memberError, setMemberError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Section Modal
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [addingSection, setAddingSection] = useState(false);
  const [sectionError, setSectionError] = useState('');
  const [editingSectionId, setEditingSectionId] = useState<number | null>(null);
  const [editingSectionName, setEditingSectionName] = useState('');
  const [draggedSectionIdx, setDraggedSectionIdx] = useState<number | null>(null);
  const [draggedMemberId, setDraggedMemberId] = useState<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchLeadership = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/leadership`);
      const data = await res.json();
      if (res.ok && data.success) {
        setSections(Array.isArray(data.sections) ? data.sections : []);
        setMembers(Array.isArray(data.members) ? data.members : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeadership();
  }, [fetchLeadership]);

  const filteredMembers = useMemo(() => {
    if (activeSubTab === 'all') return members;
    return members.filter((m) => m.section === activeSubTab);
  }, [members, activeSubTab]);

  const getSectionName = (slug: string) => {
    return sections.find((s) => s.slug === slug)?.name || slug;
  };

  const openAddMember = () => {
    setEditingMemberId(null);
    setMemberName('');
    setMemberPosition('');
    setMemberSection(
      activeSubTab !== 'all' ? activeSubTab : sections[0]?.slug || 'executive'
    );
    setMemberImageUrl('');
    setMemberOrder(members.length);
    setMemberError('');
    setIsMemberModalOpen(true);
  };

  const openEditMember = (m: LeadershipMember) => {
    setEditingMemberId(m.id);
    setMemberName(m.name);
    setMemberPosition(m.position);
    setMemberSection(m.section);
    setMemberImageUrl(m.image_url || '');
    setMemberOrder(m.display_order || 0);
    setMemberError('');
    setIsMemberModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setMemberError('');
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('folder', 'avatars');
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers: authHeaders(),
        body: form,
      });
      const data = await res.json();
      if (res.ok && data.success && data.url) {
        setMemberImageUrl(data.url);
      } else {
        setMemberError(data.message || 'Image upload failed');
      }
    } catch {
      setMemberError('Network error uploading image');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim() || !memberPosition.trim()) {
      setMemberError('Name and position are required.');
      return;
    }
    setSavingMember(true);
    setMemberError('');
    try {
      const isEdit = editingMemberId !== null;
      const endpoint = isEdit
        ? `${API_BASE_URL}/admin/leadership/members/${editingMemberId}`
        : `${API_BASE_URL}/admin/leadership/members`;
      const res = await fetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          name: memberName.trim(),
          position: memberPosition.trim(),
          section: memberSection,
          image_url: memberImageUrl.trim() || null,
          display_order: memberOrder,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setMemberError(data.message || 'Failed to save member');
        return;
      }
      setIsMemberModalOpen(false);
      showToast(isEdit ? 'Member updated.' : 'Member added.');
      fetchLeadership();
    } catch {
      setMemberError('Network error saving member');
    } finally {
      setSavingMember(false);
    }
  };

  const handleDeleteMember = async (id: number) => {
    if (!window.confirm('Delete this leadership member?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/leadership/members/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        setMembers((prev) => prev.filter((m) => m.id !== id));
        showToast('Member deleted.');
      }
    } catch {
      // ignore
    }
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionName.trim()) return;
    setAddingSection(true);
    setSectionError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/leadership/sections`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name: newSectionName.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setSectionError(data.message || 'Failed to add section');
        return;
      }
      setNewSectionName('');
      showToast('Leadership section added.');
      fetchLeadership();
    } catch {
      setSectionError('Network error adding section');
    } finally {
      setAddingSection(false);
    }
  };

  const handleRenameSection = async (id: number) => {
    if (!editingSectionName.trim()) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/leadership/sections/${id}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name: editingSectionName.trim() }),
      });
      if (res.ok) {
        setEditingSectionId(null);
        setEditingSectionName('');
        fetchLeadership();
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteSection = async (id: number) => {
    if (!window.confirm('Delete this section and all members inside it?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/leadership/sections/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        if (activeSubTab !== 'all') setActiveSubTab('all');
        fetchLeadership();
      }
    } catch {
      // ignore
    }
  };

  const persistSectionOrder = async (nextSections: LeadershipSection[]) => {
    setSections(nextSections);
    try {
      await fetch(`${API_BASE_URL}/admin/leadership/sections/reorder`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ orderedIds: nextSections.map((s) => s.id) }),
      });
      showToast('Section order updated.');
    } catch {
      // ignore
    }
  };

  const persistMemberOrder = async (nextMembers: LeadershipMember[]) => {
    setMembers(nextMembers);
    try {
      await fetch(`${API_BASE_URL}/admin/leadership/members/reorder`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ orderedIds: nextMembers.map((m) => m.id) }),
      });
      showToast('Member order updated.');
    } catch {
      // ignore
    }
  };

  return (
    <>
      {toast && (
        <div className="fixed bottom-5 right-5 z-[300] bg-neutral-900 text-white text-xs font-bold px-4 py-2.5 rounded shadow-lg">
          {toast}
        </div>
      )}

      {/* Add/Edit Member Modal */}
      {isMemberModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[520px] overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#141414]">
                {editingMemberId !== null ? 'Edit Member' : 'Add Leadership Member'}
              </h3>
              <button
                type="button"
                onClick={() => setIsMemberModalOpen(false)}
                className="text-gray-400 hover:text-black cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveMember} className="p-6 space-y-4">
              {memberError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
                  {memberError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Position / Title *
                </label>
                <input
                  type="text"
                  required
                  value={memberPosition}
                  onChange={(e) => setMemberPosition(e.target.value)}
                  placeholder="Editor-in-Chief"
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Leadership Section *
                </label>
                <select
                  value={memberSection}
                  onChange={(e) => setMemberSection(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:border-black"
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Profile Photo
                </label>
                <div className="flex items-center gap-3">
                  {memberImageUrl && (
                    <img
                      src={resolveMediaUrl(memberImageUrl)}
                      alt="Preview"
                      className="w-12 h-12 rounded-full object-cover border border-gray-200"
                    />
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 text-xs font-bold border border-gray-300 rounded hover:bg-gray-50 cursor-pointer"
                  >
                    {uploadingImage ? 'Uploading...' : 'Upload Photo'}
                  </button>
                  <input
                    type="text"
                    value={memberImageUrl}
                    onChange={(e) => setMemberImageUrl(e.target.value)}
                    placeholder="Or paste image URL..."
                    className="flex-1 border border-gray-300 rounded px-3 py-2 text-xs focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsMemberModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider border border-gray-300 rounded hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="px-5 py-2 text-xs font-bold uppercase tracking-wider bg-[#18256d] hover:bg-[#111b52] text-white rounded cursor-pointer disabled:opacity-60"
                >
                  {savingMember ? 'Saving...' : 'Save Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Sections Modal */}
      {isSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[540px] overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#141414]">
                Manage Leadership Sections
              </h3>
              <button
                type="button"
                onClick={() => setIsSectionModalOpen(false)}
                className="text-gray-400 hover:text-black cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-5">
              {sectionError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
                  {sectionError}
                </div>
              )}

              <form onSubmit={handleAddSection} className="flex gap-2">
                <input
                  type="text"
                  value={newSectionName}
                  onChange={(e) => setNewSectionName(e.target.value)}
                  placeholder="New section name (e.g. Editorial Board)..."
                  className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-black"
                />
                <button
                  type="submit"
                  disabled={addingSection}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#18256d] text-white rounded hover:bg-[#111b52] cursor-pointer disabled:opacity-60"
                >
                  {addingSection ? 'Adding...' : 'Add Section'}
                </button>
              </form>

              <div className="divide-y divide-gray-200 border border-gray-200 rounded-lg max-h-[300px] overflow-y-auto">
                {sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    draggable={editingSectionId !== sec.id}
                    onDragStart={() => setDraggedSectionIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedSectionIdx === null || draggedSectionIdx === idx) return;
                      const next = [...sections];
                      const [moved] = next.splice(draggedSectionIdx, 1);
                      next.splice(idx, 0, moved);
                      setDraggedSectionIdx(null);
                      persistSectionOrder(next);
                    }}
                    onDragEnd={() => setDraggedSectionIdx(null)}
                    className="px-4 py-3 flex items-center justify-between gap-2 bg-white cursor-grab active:cursor-grabbing"
                  >
                    {editingSectionId === sec.id ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingSectionName}
                          onChange={(e) => setEditingSectionName(e.target.value)}
                          className="flex-1 border border-gray-300 rounded px-2.5 py-1 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSection(sec.id)}
                          className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSectionId(null)}
                          className="text-xs font-bold text-gray-500 hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <span
                            className="text-gray-400 select-none text-sm leading-none"
                            title="Drag to reorder section"
                          >
                            ⋮⋮
                          </span>
                          <div>
                            <div className="font-bold text-sm text-[#141414]">
                              {sec.name}
                            </div>
                            <div className="text-[11px] text-gray-400">
                              slug: {sec.slug}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSectionId(sec.id);
                              setEditingSectionName(sec.name);
                            }}
                            className="text-xs font-bold text-[#1a65d6] hover:underline cursor-pointer"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(sec.id)}
                            className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#141414]">Leadership</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Manage leadership sections and team members displayed on /leadership.
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setIsSectionModalOpen(true)}
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider border border-gray-300 rounded hover:bg-gray-50 cursor-pointer"
            >
              Add Leadership Section
            </button>
            <button
              type="button"
              onClick={openAddMember}
              className="px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#18256d] hover:bg-[#111b52] text-white rounded cursor-pointer"
            >
              + Add Member
            </button>
          </div>
        </div>

        {/* Section Filter Tabs */}
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveSubTab('all')}
            className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
              activeSubTab === 'all'
                ? 'bg-[#141414] text-white'
                : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
            }`}
          >
            All ({members.length})
          </button>
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSubTab(s.slug)}
              className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                activeSubTab === s.slug
                  ? 'bg-[#141414] text-white'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
              }`}
            >
              {s.name} ({members.filter((m) => m.section === s.slug).length})
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-neutral-500">Loading...</div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500">
            No leadership members in this section yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Position</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredMembers.map((m) => (
                  <tr
                    key={m.id}
                    draggable
                    onDragStart={() => setDraggedMemberId(m.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedMemberId === null || draggedMemberId === m.id) return;
                      const fromIdx = members.findIndex((x) => x.id === draggedMemberId);
                      const toIdx = members.findIndex((x) => x.id === m.id);
                      if (fromIdx === -1 || toIdx === -1) return;
                      const next = [...members];
                      const [moved] = next.splice(fromIdx, 1);
                      next.splice(toIdx, 0, moved);
                      setDraggedMemberId(null);
                      persistMemberOrder(next);
                    }}
                    onDragEnd={() => setDraggedMemberId(null)}
                    className="hover:bg-gray-50/60 cursor-grab active:cursor-grabbing"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <span className="text-gray-400 select-none text-xs" title="Drag to reorder">⋮⋮</span>
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-[#18256d] text-white flex items-center justify-center font-bold text-sm shrink-0">
                          {m.image_url ? (
                            <img
                              src={resolveMediaUrl(m.image_url)}
                              alt={m.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            m.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <span className="font-bold text-[#141414]">{m.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-neutral-700">{m.position}</td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#18256d] border border-blue-200">
                        {getSectionName(m.section)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => openEditMember(m)}
                        className="text-xs font-bold text-[#1a65d6] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMember(m.id)}
                        className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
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
