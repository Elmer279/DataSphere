/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Calendar,
  Plus,
  Search,
  Building2,
  Clock,
  Users,
  Pencil,
  Trash2,
  Printer,
  X,
  CheckCircle2
} from 'lucide-react';
import { LearningCenter, AEExamType } from '../../types';

export interface TestingSessionSchedule {
  id: string;
  testingCenter: string;
  district: string;
  examType: AEExamType;
  assessmentDate: string;
  sessionTime: string;
  rooms: number;
  capacity: number;
  coordinator: string;
  status: 'Scheduled' | 'Open for Assignment' | 'Finalized';
}

interface AETestingCentersTabProps {
  learningCenters: LearningCenter[];
  schedules: TestingSessionSchedule[];
  onSaveSchedules: (next: TestingSessionSchedule[]) => void;
}

const EXAM_TYPES: AEExamType[] = [
  'Paper-Based (PBT)',
  'Computer-Based (CBT)',
  'Portfolio Assessment (PPA)'
];

export function AETestingCentersTab({
  learningCenters,
  schedules,
  onSaveSchedules
}: AETestingCentersTabProps) {
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editing, setEditing] = useState<TestingSessionSchedule | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState<Omit<TestingSessionSchedule, 'id'>>({
    testingCenter: '',
    district: '',
    examType: 'Paper-Based (PBT)',
    assessmentDate: '',
    sessionTime: '08:00 AM - 12:00 PM',
    rooms: 1,
    capacity: 25,
    coordinator: '',
    status: 'Open for Assignment'
  });

  const districtSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        district: string;
        clcs: LearningCenter[];
        totalEnrolled: number;
        activeCount: number;
        supervisors: Set<string>;
      }
    >();

    learningCenters.forEach((c) => {
      const dist = c.district?.trim() || 'Unassigned District';
      const entry = map.get(dist) || {
        district: dist,
        clcs: [],
        totalEnrolled: 0,
        activeCount: 0,
        supervisors: new Set<string>()
      };
      entry.clcs.push(c);
      entry.totalEnrolled += Number(c.totalEnrollees ?? c.enrolled ?? 0);
      if (c.status === 'active') entry.activeCount++;
      if (c.psdsSupervisor?.trim()) entry.supervisors.add(c.psdsSupervisor.trim());
      map.set(dist, entry);
    });

    return Array.from(map.values()).sort((a, b) => a.district.localeCompare(b.district));
  }, [learningCenters]);

  const districtNames = useMemo(() => districtSummary.map((d) => d.district), [districtSummary]);

  const filteredCLCs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return learningCenters
      .filter((c) => {
        if (districtFilter !== 'ALL' && (c.district?.trim() || 'Unassigned District') !== districtFilter) {
          return false;
        }
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q) ||
          String(c.teacher || '').toLowerCase().includes(q) ||
          String(c.address || '').toLowerCase().includes(q) ||
          String(c.psdsSupervisor || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
  }, [learningCenters, districtFilter, searchQuery]);

  const filteredSchedules = useMemo(() => {
    return schedules
      .filter((s) => districtFilter === 'ALL' || s.district === districtFilter)
      .sort((a, b) => (a.assessmentDate || '9999').localeCompare(b.assessmentDate || '9999'));
  }, [schedules, districtFilter]);

  const openAdd = (presetCenter?: string, presetDistrict?: string) => {
    setEditing(null);
    setForm({
      testingCenter: presetCenter || '',
      district: presetDistrict || (districtFilter !== 'ALL' ? districtFilter : ''),
      examType: 'Paper-Based (PBT)',
      assessmentDate: '',
      sessionTime: '08:00 AM - 12:00 PM',
      rooms: 1,
      capacity: 25,
      coordinator: '',
      status: 'Open for Assignment'
    });
    setIsModalOpen(true);
  };

  const openEdit = (sched: TestingSessionSchedule) => {
    setEditing(sched);
    setForm({
      testingCenter: sched.testingCenter,
      district: sched.district,
      examType: sched.examType,
      assessmentDate: sched.assessmentDate,
      sessionTime: sched.sessionTime,
      rooms: sched.rooms,
      capacity: sched.capacity,
      coordinator: sched.coordinator,
      status: sched.status
    });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.testingCenter.trim() || !form.district.trim()) return;

    if (editing) {
      onSaveSchedules(
        schedules.map((s) => (s.id === editing.id ? { ...form, id: editing.id } : s))
      );
    } else {
      const newItem: TestingSessionSchedule = {
        ...form,
        id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      };
      onSaveSchedules([...schedules, newItem]);
    }
    setIsModalOpen(false);
    setEditing(null);
  };

  const handleDelete = (id: string) => {
    onSaveSchedules(schedules.filter((s) => s.id !== id));
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-5">
      {/* Schedules Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#002B6D]" />
              Designated Testing Hub Schedules
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Plan room capacities, assessment dates, and exam modalities per district. Schedule presets are saved on this device.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={() => openAdd()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Testing Schedule
            </button>
          </div>
        </div>

        {filteredSchedules.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center space-y-2">
            <Calendar className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No testing hub schedules added yet</p>
            <p className="text-[11px] text-slate-500">
              Click &ldquo;Add Testing Schedule&rdquo; or use &ldquo;Set as Hub&rdquo; on any CLC below to assign dates, rooms, and exam modalities.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredSchedules.map((sched) => (
              <div
                key={sched.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:border-[#002B6D]/40 transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#002B6D]">
                        {sched.district}
                      </p>
                      <h3 className="text-sm font-black text-slate-900 truncate" title={sched.testingCenter}>
                        {sched.testingCenter}
                      </h3>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                        sched.status === 'Finalized'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : sched.status === 'Scheduled'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {sched.status}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-600 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold">
                        {sched.assessmentDate || 'Date TBA'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{sched.sessionTime || 'Time TBA'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {sched.rooms} room{sched.rooms === 1 ? '' : 's'} • {sched.capacity} seats/room (
                        <strong className="text-slate-800">{sched.rooms * sched.capacity} total</strong>)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/80 text-[11px]">
                  <span className="font-bold text-slate-700 truncate">{sched.examType}</span>
                  <div className="flex items-center gap-1 shrink-0 print:hidden">
                    {confirmDeleteId === sched.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(sched.id)}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                        >
                          No
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(sched)}
                          className="p-1 rounded-lg hover:bg-white text-slate-500 hover:text-[#002B6D] cursor-pointer"
                          title="Edit schedule"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(sched.id)}
                          className="p-1 rounded-lg hover:bg-white text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Delete schedule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live CLC Feeder Matrix */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#002B6D]" />
              Participating Tarlac City CLCs ({filteredCLCs.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live feeder directory pulled from the Community Learning Center Profile dataset across {districtSummary.length} districts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search CLC, teacher, PSDS..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-[#002B6D] focus:outline-none w-52"
              />
            </div>
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
            >
              <option value="ALL">All Districts ({districtSummary.length})</option>
              {districtNames.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full min-w-[780px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Community Learning Center</th>
                <th className="py-2.5 px-4">District</th>
                <th className="py-2.5 px-4">ALS Teacher / Facilitator</th>
                <th className="py-2.5 px-4">PSDS Supervisor</th>
                <th className="py-2.5 px-4">Enrollees</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCLCs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No Community Learning Centers match this filter.
                  </td>
                </tr>
              ) : (
                filteredCLCs.map((c) => {
                  const enrolled = Number(c.totalEnrollees ?? c.enrolled ?? 0);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        {c.address && (
                          <div className="text-[10px] text-slate-400 flex items-center gap-1 truncate max-w-[260px]">
                            <MapPin className="w-2.5 h-2.5 shrink-0" />
                            {c.address}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-700 whitespace-nowrap">
                        {c.district}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{c.teacher || '—'}</td>
                      <td className="py-2.5 px-4 text-slate-500">{c.psdsSupervisor || '—'}</td>
                      <td className="py-2.5 px-4 font-bold text-[#002B6D]">
                        {enrolled > 0 ? enrolled : '—'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            c.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {c.status === 'active' && <CheckCircle2 className="w-2.5 h-2.5" />}
                          {c.status === 'active' ? 'Active' : c.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap print:hidden">
                        <button
                          type="button"
                          onClick={() => openAdd(c.name, c.district)}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-[#002B6D] text-[#002B6D] hover:text-white border border-sky-200 text-[10px] font-bold transition cursor-pointer"
                        >
                          Set as Hub
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Schedule Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#002B6D] text-white flex items-center justify-between">
              <h3 className="text-sm font-black">
                {editing ? 'Edit Testing Hub Schedule' : 'Add Testing Hub Schedule'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Testing Center / Venue *
                </label>
                <input
                  type="text"
                  required
                  value={form.testingCenter}
                  onChange={(e) => setForm((p) => ({ ...p, testingCenter: e.target.value }))}
                  placeholder="e.g., Tarlac National High School"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    District *
                  </label>
                  <select
                    required
                    value={form.district}
                    onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    <option value="">Select district...</option>
                    {districtNames.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Exam Type *
                  </label>
                  <select
                    value={form.examType}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, examType: e.target.value as AEExamType }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    {EXAM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Assessment Date
                  </label>
                  <input
                    type="date"
                    value={form.assessmentDate}
                    onChange={(e) => setForm((p) => ({ ...p, assessmentDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Session Time
                  </label>
                  <input
                    type="text"
                    value={form.sessionTime}
                    onChange={(e) => setForm((p) => ({ ...p, sessionTime: e.target.value }))}
                    placeholder="08:00 AM - 12:00 PM"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Rooms</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.rooms}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, rooms: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Seats / Room
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={form.capacity}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        capacity: Math.max(1, Number(e.target.value) || 1)
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        status: e.target.value as TestingSessionSchedule['status']
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    <option value="Open for Assignment">Open for Assignment</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Finalized">Finalized</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Testing Room Coordinator / Examiner
                </label>
                <input
                  type="text"
                  value={form.coordinator}
                  onChange={(e) => setForm((p) => ({ ...p, coordinator: e.target.value }))}
                  placeholder="Optional coordinator name"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white font-bold cursor-pointer"
                >
                  {editing ? 'Save Changes' : 'Add Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
