/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Award,
  Search,
  Download,
  Printer,
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Check,
  X,
  RotateCcw
} from 'lucide-react';
import { LearningCenter } from '../types';
import { safeSetJSON } from '../utils/safeStorage';

interface LearnersAndPassersViewProps {
  learningCenters: LearningCenter[];
}

interface PasserSheetRow {
  communityLearningCenter?: string;
  schoolYear?: string;
  programCompleted?: string;
  gender?: string;
}

interface ManualPasserOverride {
  passers2425?: number;
  passers2526?: number;
}

const OVERRIDES_KEY = 'tcsd_personnel_learners_passers_overrides_v1';

function normalizeKey(str?: string): string {
  return String(str || '')
    .toLowerCase()
    .replace(/\b(clc|community learning center|barangay|brgy\.?|tarlac city)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parsePercent(val?: string): number | null {
  const s = String(val || '').trim();
  if (!s) return null;
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const num = parseFloat(m[1]);
  if (Number.isNaN(num)) return null;
  if (num > 0 && num <= 1 && !s.includes('%')) return Math.round(num * 1000) / 10;
  if (num >= 0 && num <= 100) return Math.round(num * 10) / 10;
  return null;
}

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function getRateBadgeClasses(rate: number | null): string {
  if (rate === null) return 'bg-slate-100 text-slate-500 border-slate-200';
  if (rate >= 90) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (rate >= 75) return 'bg-blue-50 text-blue-700 border-blue-200';
  if (rate >= 50) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export function LearnersAndPassersView({ learningCenters }: LearnersAndPassersViewProps) {
  const [passers, setPassers] = useState<PasserSheetRow[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [overrides, setOverrides] = useState<Record<string, ManualPasserOverride>>(() => {
    try {
      const saved = localStorage.getItem(OVERRIDES_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore parse error
    }
    return {};
  });

  useEffect(() => {
    safeSetJSON(OVERRIDES_KEY, overrides);
  }, [overrides]);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [rateFilter, setRateFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'district' | 'learners' | 'passers' | 'rate2526'>('district');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit2425, setEdit2425] = useState<string>('');
  const [edit2526, setEdit2526] = useState<string>('');

  const fetchPassers = useCallback(async () => {
    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const res = await fetch(`/api/passers/fetch?_=${Date.now()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success || !Array.isArray(json.records)) {
        throw new Error(json.error || 'Could not load passers registry.');
      }
      setPassers(json.records);
      setLastSyncedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setSyncNotice(
        err instanceof Error
          ? `Passers live sync notice: ${err.message}. Showing CLC enrollment & sheet passing rates.`
          : 'Unable to sync live passers sheet. Showing CLC enrollment & sheet passing rates.'
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void fetchPassers();
  }, [fetchPassers]);

  // Pre-index passers per normalized CLC key
  const passersIndex = useMemo(() => {
    const map = new Map<
      string,
      { total: number; elem: number; jhs: number; sy2425: number; sy2526: number }
    >();
    passers.forEach((p) => {
      const key = normalizeKey(p.communityLearningCenter);
      if (!key) return;
      const entry = map.get(key) || { total: 0, elem: 0, jhs: 0, sy2425: 0, sy2526: 0 };
      entry.total++;
      const prog = String(p.programCompleted || '').toLowerCase();
      if (prog.includes('elem')) entry.elem++;
      else entry.jhs++;
      const sy = String(p.schoolYear || '');
      if (sy.includes('2024') && sy.includes('2025')) entry.sy2425++;
      if (sy.includes('2025') && sy.includes('2026')) entry.sy2526++;
      map.set(key, entry);
    });
    return map;
  }, [passers]);

  const rows = useMemo(() => {
    return learningCenters.map((c) => {
      const normName = normalizeKey(c.name);
      const matched = passersIndex.get(normName) || { total: 0, elem: 0, jhs: 0, sy2425: 0, sy2526: 0 };
      const override = overrides[c.id];
      const male = Number(c.maleEnrollees ?? 0);
      const female = Number(c.femaleEnrollees ?? 0);
      const totalLearners = Number(c.totalEnrollees ?? (male + female > 0 ? male + female : c.enrolled ?? 0));
      const rate2425 = parsePercent(c.passingRate2425);
      const rate2526 = parsePercent(c.passingRate2526);
      const passers2425 = override?.passers2425 !== undefined ? override.passers2425 : matched.sy2425;
      const passers2526 = override?.passers2526 !== undefined ? override.passers2526 : matched.sy2526;
      const totalPassers =
        override?.passers2425 !== undefined || override?.passers2526 !== undefined
          ? passers2425 + passers2526
          : matched.total;

      return {
        id: c.id,
        teacher: c.teacher || 'Unassigned',
        clcName: c.name,
        district: c.district || 'Unassigned',
        male,
        female,
        totalLearners,
        passersElem: matched.elem,
        passersJhs: matched.jhs,
        passers2425,
        passers2526,
        totalPassers,
        hasManualOverride: Boolean(override),
        rate2425,
        rate2526
      };
    });
  }, [learningCenters, passersIndex, overrides]);

  const districtOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => set.add(r.district));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (districtFilter !== 'ALL' && r.district !== districtFilter) return false;
      if (rateFilter === '90+' && (r.rate2526 === null || r.rate2526 < 90)) return false;
      if (rateFilter === '75-89' && (r.rate2526 === null || r.rate2526 < 75 || r.rate2526 >= 90)) {
        return false;
      }
      if (rateFilter === '<75' && (r.rate2526 === null || r.rate2526 >= 75)) return false;
      if (rateFilter === 'UNSET' && r.rate2526 !== null) return false;
      if (!q) return true;
      return (
        r.teacher.toLowerCase().includes(q) ||
        r.clcName.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'learners') return b.totalLearners - a.totalLearners;
      if (sortBy === 'passers') return b.totalPassers - a.totalPassers;
      if (sortBy === 'rate2526') return (b.rate2526 ?? -1) - (a.rate2526 ?? -1);
      return a.district.localeCompare(b.district) || a.teacher.localeCompare(b.teacher);
    });
  }, [rows, searchQuery, districtFilter, rateFilter, sortBy]);

  const totals = useMemo(() => {
    const totalMale = filteredRows.reduce((s, r) => s + r.male, 0);
    const totalFemale = filteredRows.reduce((s, r) => s + r.female, 0);
    const totalLearners = filteredRows.reduce((s, r) => s + r.totalLearners, 0);
    const totalPassers = filteredRows.reduce((s, r) => s + r.totalPassers, 0);
    const totalP2425 = filteredRows.reduce((s, r) => s + r.passers2425, 0);
    const totalP2526 = filteredRows.reduce((s, r) => s + r.passers2526, 0);

    const rates24 = filteredRows.map((r) => r.rate2425).filter((v): v is number => v !== null);
    const rates25 = filteredRows.map((r) => r.rate2526).filter((v): v is number => v !== null);
    const avg2425 =
      rates24.length > 0 ? Math.round((rates24.reduce((a, b) => a + b, 0) / rates24.length) * 10) / 10 : null;
    const avg2526 =
      rates25.length > 0 ? Math.round((rates25.reduce((a, b) => a + b, 0) / rates25.length) * 10) / 10 : null;

    return {
      totalMale,
      totalFemale,
      totalLearners,
      totalPassers,
      totalP2425,
      totalP2526,
      avg2425,
      avg2526
    };
  }, [filteredRows]);

  const startEdit = (row: (typeof rows)[number]) => {
    setEditingId(row.id);
    setEdit2425(String(row.passers2425));
    setEdit2526(String(row.passers2526));
  };

  const saveEdit = (id: string) => {
    const p24 = Math.max(0, Math.floor(Number(edit2425) || 0));
    const p25 = Math.max(0, Math.floor(Number(edit2526) || 0));
    setOverrides((prev) => ({
      ...prev,
      [id]: { passers2425: p24, passers2526: p25 }
    }));
    setEditingId(null);
  };

  const resetOverride = (id: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleExportCSV = () => {
    const headers = [
      'No.',
      'ALS Teacher / Facilitator',
      'Community Learning Center',
      'District',
      'Male Learners',
      'Female Learners',
      'Total Learners',
      'Passers SY 2024-2025',
      'Passers SY 2025-2026',
      'Total Passers Matched',
      'Passing Rate SY 2024-2025 (%)',
      'Passing Rate SY 2025-2026 (%)'
    ];
    const csvRows = filteredRows.map((r, i) => [
      i + 1,
      csvSafeCell(r.teacher),
      csvSafeCell(r.clcName),
      csvSafeCell(r.district),
      r.male,
      r.female,
      r.totalLearners,
      r.passers2425,
      r.passers2526,
      r.totalPassers,
      r.rate2425 !== null ? r.rate2425 : '',
      r.rate2526 !== null ? r.rate2526 : ''
    ]);
    const content = [headers.map(csvSafeCell).join(','), ...csvRows.map((x) => x.join(','))].join('\n');
    const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TCSD_ALS_Personnel_Learners_and_Passers_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 font-['Inter',sans-serif]">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#002B6D] text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Number of Learners &amp; Passers
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-[#002B6D] border border-indigo-200">
                {filteredRows.length} CLC / Teacher Entries
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Per-facilitator and per-CLC enrollment breakdown paired with A&amp;E passers counts and historical passing rates (SY 2024–2025 &amp; SY 2025–2026).
              {lastSyncedAt && (
                <span className="ml-1.5 text-emerald-700 font-semibold">
                  • Passers synced at {lastSyncedAt}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => void fetchPassers()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Passers'}
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {syncNotice && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs print:hidden">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>{syncNotice}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Total Learners Enrolled
          </p>
          <p className="text-2xl font-black text-[#002B6D] mt-1">
            {totals.totalLearners.toLocaleString()}
          </p>
          <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
            {totals.totalMale.toLocaleString()} Male • {totals.totalFemale.toLocaleString()} Female
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
            <Award className="w-3 h-3" /> Total Passers Matched
          </p>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {totals.totalPassers.toLocaleString()}
          </p>
          <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
            From Passers Registry{Object.keys(overrides).length > 0 ? ' + edits' : ''}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
            Passers (SY 24-25 / 25-26)
          </p>
          <p className="text-2xl font-black text-indigo-900 mt-1">
            {totals.totalP2425} <span className="text-sm text-slate-400">/</span> {totals.totalP2526}
          </p>
          <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Click row pencil to update</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-blue-600" /> Avg Rate SY 24-25
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {totals.avg2425 !== null ? `${totals.avg2425}%` : '—'}
          </p>
          <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Reported CLC average</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs col-span-2 md:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Avg Rate SY 25-26
          </p>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {totals.avg2526 !== null ? `${totals.avg2526}%` : '—'}
          </p>
          <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Reported CLC average</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center gap-3 print:hidden">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ALS teacher, Community Learning Center, or district..."
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-[#002B6D] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
          >
            <option value="ALL">All Districts</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={rateFilter}
            onChange={(e) => setRateFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
          >
            <option value="ALL">All Passing Rates</option>
            <option value="90+">90% and above</option>
            <option value="75-89">75% – 89%</option>
            <option value="<75">Below 75%</option>
            <option value="UNSET">Rate not yet recorded</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
          >
            <option value="district">Sort: District</option>
            <option value="learners">Sort: Total Learners</option>
            <option value="passers">Sort: Total Passers</option>
            <option value="rate2526">Sort: SY 25-26 Rate</option>
          </select>
        </div>
      </div>

      {/* Main Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-10">#</th>
                <th className="py-3 px-4">ALS Teacher / Facilitator</th>
                <th className="py-3 px-4">Assigned CLC</th>
                <th className="py-3 px-4">District</th>
                <th className="py-3 px-3 text-center">Male</th>
                <th className="py-3 px-3 text-center">Female</th>
                <th className="py-3 px-3 text-center bg-blue-50/60 text-[#002B6D]">Total Learners</th>
                <th className="py-3 px-3 text-center">Passers 24-25</th>
                <th className="py-3 px-3 text-center">Passers 25-26</th>
                <th className="py-3 px-3 text-center bg-emerald-50/60 text-emerald-800">Total Passers</th>
                <th className="py-3 px-3 text-center">Rate 24-25</th>
                <th className="py-3 px-3 text-center">Rate 25-26</th>
                <th className="py-3 px-4 text-right print:hidden">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-400">
                    No matching teachers or CLCs found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const isEditing = editingId === row.id;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{row.teacher}</td>
                      <td className="py-3 px-4 text-slate-700 max-w-[210px] truncate" title={row.clcName}>
                        {row.clcName}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-600 whitespace-nowrap">
                        {row.district}
                      </td>
                      <td className="py-3 px-3 text-center text-slate-700">{row.male}</td>
                      <td className="py-3 px-3 text-center text-slate-700">{row.female}</td>
                      <td className="py-3 px-3 text-center bg-blue-50/30 font-black text-[#002B6D]">
                        {row.totalLearners}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={edit2425}
                            onChange={(e) => setEdit2425(e.target.value)}
                            className="w-16 px-1.5 py-1 text-center rounded border border-[#002B6D] text-xs font-bold"
                          />
                        ) : (
                          <span className="font-semibold text-slate-700">{row.passers2425}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={edit2526}
                            onChange={(e) => setEdit2526(e.target.value)}
                            className="w-16 px-1.5 py-1 text-center rounded border border-[#002B6D] text-xs font-bold"
                          />
                        ) : (
                          <span className="font-semibold text-slate-700">{row.passers2526}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center bg-emerald-50/30 font-black text-emerald-800">
                        {row.totalPassers}
                        {row.hasManualOverride && (
                          <span className="ml-1 text-[9px] font-bold text-amber-700" title="Manually adjusted on this device">
                            *
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${getRateBadgeClasses(row.rate2425)}`}>
                          {row.rate2425 !== null ? `${row.rate2425}%` : '—'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${getRateBadgeClasses(row.rate2526)}`}>
                          {row.rate2526 !== null ? `${row.rate2526}%` : '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => saveEdit(row.id)}
                              className="p-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                              title="Save counts"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(row)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#002B6D] hover:bg-blue-50 cursor-pointer"
                              title="Adjust passer counts locally"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {row.hasManualOverride && (
                              <button
                                type="button"
                                onClick={() => resetOverride(row.id)}
                                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 cursor-pointer"
                                title="Reset to synced count"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-200 font-black text-slate-900 text-xs">
                <td className="py-3 px-4" colSpan={4}>
                  DIVISION TOTAL ({filteredRows.length} rows)
                </td>
                <td className="py-3 px-3 text-center">{totals.totalMale.toLocaleString()}</td>
                <td className="py-3 px-3 text-center">{totals.totalFemale.toLocaleString()}</td>
                <td className="py-3 px-3 text-center text-[#002B6D]">
                  {totals.totalLearners.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-center">{totals.totalP2425.toLocaleString()}</td>
                <td className="py-3 px-3 text-center">{totals.totalP2526.toLocaleString()}</td>
                <td className="py-3 px-3 text-center text-emerald-800">
                  {totals.totalPassers.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-center">
                  {totals.avg2425 !== null ? `${totals.avg2425}%` : '—'}
                </td>
                <td className="py-3 px-3 text-center text-emerald-800">
                  {totals.avg2526 !== null ? `${totals.avg2526}%` : '—'}
                </td>
                <td className="print:hidden" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

export default LearnersAndPassersView;
