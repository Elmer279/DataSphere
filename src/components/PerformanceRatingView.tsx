/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SDO Tarlac City Teacher Performance Rating Registry
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { safeSetJSON } from '../utils/safeStorage';
import {
  Award,
  Search,
  Download,
  TrendingUp,
  CheckCircle,
  ExternalLink,
  Sparkles,
  Layers,
  RefreshCw,
} from 'lucide-react';

const SCHOOL_YEARS = [
  '2022-2023',
  '2023-2024',
  '2024-2025',
  '2025-2026',
  '2026-2027',
  '2027-2028',
] as const;

type SchoolYearKey = (typeof SCHOOL_YEARS)[number];

interface PerformanceRatingMatrixRow {
  id: string;
  no: string;
  employeeId: string;
  teacherName: string;
  ratings: Record<SchoolYearKey, string>;
}

const CACHE_KEY = 'tcsd_performance_rating_matrix_cache';

function extractNumericRating(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return null;
  const match = trimmed.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const parsed = parseFloat(match[1]);
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 5) return null;
  return parsed;
}

function getRatingBadgeClass(num: number): string {
  if (num >= 4.5) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (num >= 3.5) return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (num >= 2.5) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export function PerformanceRatingView() {
  const [rows, setRows] = useState<PerformanceRatingMatrixRow[]>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore cache parse errors
    }
    return [];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSchoolYearFilter, setSelectedSchoolYearFilter] = useState<string>('All');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const fetchMatrixFromSheet = useCallback(async (showSpinner = true) => {
    if (showSpinner) setIsSyncing(true);
    setSyncError(null);
    try {
      const response = await fetch(`/api/sheets/fetch-teacher-performance-rating-matrix?t=${Date.now()}`, {
        cache: 'no-store',
      });
      const json = await response.json();
      if (!response.ok || !json.success || !Array.isArray(json.data)) {
        throw new Error(json.error || 'Failed to fetch performance ratings from Google Sheet');
      }

      const normalized: PerformanceRatingMatrixRow[] = json.data.map((item: any, idx: number) => {
        const ratings = {} as Record<SchoolYearKey, string>;
        SCHOOL_YEARS.forEach((yr) => {
          ratings[yr] = item.ratings && item.ratings[yr] !== undefined ? String(item.ratings[yr]).trim() : '';
        });
        return {
          id: item.id || `pr-matrix-${idx + 1}`,
          no: item.no ? String(item.no).trim() : String(idx + 1),
          employeeId: item.employeeId ? String(item.employeeId).trim() : '',
          teacherName: item.teacherName ? String(item.teacherName).trim() : '',
          ratings,
        };
      });

      setRows(normalized);
      safeSetJSON(CACHE_KEY, normalized);
    } catch (err: any) {
      console.error('Failed to synchronize performance rating matrix:', err);
      setSyncError(err?.message || 'Unable to synchronize with Google Sheet.');
    } finally {
      if (showSpinner) setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    fetchMatrixFromSheet(true);
  }, [fetchMatrixFromSheet]);

  const performanceStats = useMemo(() => {
    const numericValues: number[] = [];
    let outstandingCount = 0;
    let vsCount = 0;

    rows.forEach((row) => {
      const yearsToScan =
        selectedSchoolYearFilter === 'All'
          ? SCHOOL_YEARS
          : SCHOOL_YEARS.filter((y) => y === selectedSchoolYearFilter);

      yearsToScan.forEach((yr) => {
        const num = extractNumericRating(row.ratings[yr] || '');
        if (num !== null) {
          numericValues.push(num);
          if (num >= 4.5) outstandingCount++;
          else if (num >= 3.5) vsCount++;
        }
      });
    });

    const avg =
      numericValues.length > 0
        ? (numericValues.reduce((sum, v) => sum + v, 0) / numericValues.length).toFixed(2)
        : '0.00';

    return {
      avg,
      outstandingCount,
      vsCount,
      totalTeachers: rows.length,
    };
  }, [rows, selectedSchoolYearFilter]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return rows.filter((row) => {
      if (selectedSchoolYearFilter !== 'All') {
        const val = row.ratings[selectedSchoolYearFilter as SchoolYearKey] || '';
        if (!val.trim()) return false;
      }

      if (!q) return true;
      const matchesMeta =
        row.no.toLowerCase().includes(q) ||
        row.employeeId.toLowerCase().includes(q) ||
        row.teacherName.toLowerCase().includes(q);
      const matchesYearValue = SCHOOL_YEARS.some((yr) =>
        (row.ratings[yr] || '').toLowerCase().includes(q)
      );
      return matchesMeta || matchesYearValue;
    });
  }, [rows, searchQuery, selectedSchoolYearFilter]);

  const handleExportCSV = () => {
    const headers = ['No.', 'Employee ID', 'Teacher Name', ...SCHOOL_YEARS];
    const escapeCell = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;

    const csvRows = filteredRows.map((row, idx) => [
      escapeCell(row.no || String(idx + 1)),
      escapeCell(row.employeeId),
      escapeCell(row.teacherName),
      ...SCHOOL_YEARS.map((yr) => escapeCell(row.ratings[yr] || '')),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.map(escapeCell).join(','), ...csvRows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'sdo_tarlac_teacher_performance_ratings.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderYearCell = (rawValue: string) => {
    const value = rawValue.trim();
    if (!value) {
      return <span className="text-slate-300 font-normal">—</span>;
    }

    if (/^https?:\/\//i.test(value)) {
      return (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#1E3A8A] font-bold text-[11px] transition-colors"
          title={value}
        >
          <span>View</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
      );
    }

    const numeric = extractNumericRating(value);
    if (numeric !== null) {
      return (
        <span
          className={`inline-block px-2.5 py-0.5 rounded-lg border font-mono font-bold text-xs ${getRatingBadgeClass(numeric)}`}
        >
          {value}
        </span>
      );
    }

    return <span className="text-slate-700 font-semibold">{value}</span>;
  };

  return (
    <div id="performance-rating-container" className="space-y-6">
      {/* Visual Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-gradient-to-r from-[#1E3A8A] to-[#0D9488] text-white p-6 rounded-3xl shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-emerald-400 text-slate-900 text-[9px] font-black rounded uppercase tracking-wider">
              PR Office
            </span>
            <span className="text-[10px] text-emerald-200 font-mono tracking-wider">
              SDO TARLAC CITY • PERFORMANCE RATINGS
            </span>
          </div>
          <h2 className="text-xl font-black tracking-tight flex items-center gap-2.5">
            <Award className="w-5.5 h-5.5 text-emerald-300" />
            Teacher Performance Rating Registry
          </h2>
          <p className="text-xs text-emerald-100 max-w-3xl font-medium">
            Multi-year IPCRF performance rating registry synchronized directly from Google Sheets across SY 2022-2023 through 2027-2028.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0 self-start md:self-center">
          <button
            type="button"
            onClick={() => fetchMatrixFromSheet(true)}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 transition-all outline-none cursor-pointer"
            title="Sync ratings from Google Sheet"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Ratings'}
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-white/12 hover:bg-white/18 text-white border border-white/15 rounded-xl text-xs font-bold active:scale-95 transition-all outline-none cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download PR Report
          </button>
        </div>
      </div>

      {syncError && (
        <div className="p-4 rounded-2xl text-xs font-semibold border bg-rose-50 border-rose-200 text-rose-800 flex items-center justify-between gap-3">
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => fetchMatrixFromSheet(true)}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Analytics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5.5 h-5.5 text-[#1E3A8A]" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Division Average</span>
            <span className="text-lg font-black text-slate-800">{performanceStats.avg} / 5.00</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
            <CheckCircle className="w-5.5 h-5.5 text-emerald-600" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Outstanding Rated</span>
            <span className="text-lg font-black text-slate-800">{performanceStats.outstandingCount} Entries</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-teal-50 flex items-center justify-center shrink-0">
            <Sparkles className="w-5.5 h-5.5 text-teal-600" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Very Satisfactory</span>
            <span className="text-lg font-black text-slate-800">{performanceStats.vsCount} Entries</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-slate-50 flex items-center justify-center shrink-0">
            <Layers className="w-5.5 h-5.5 text-slate-600" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Teachers Listed</span>
            <span className="text-lg font-black text-slate-800">{performanceStats.totalTeachers} Teachers</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="grow relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder="Search by Teacher Name, Employee ID, No., or rating..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200/90 rounded-xl text-xs font-semibold placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all outline-none"
          />
        </div>

        {/* School Year Filter Control */}
        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            Filter School Year:
          </span>
          <select
            value={selectedSchoolYearFilter}
            onChange={(e) => setSelectedSchoolYearFilter(e.target.value)}
            className="px-3 py-2.5 bg-slate-50 border border-slate-200/95 rounded-xl text-xs font-bold text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
          >
            <option value="All">All School Years</option>
            {SCHOOL_YEARS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TABLE */}
      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/75 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
            <h3 className="text-xs font-black text-indigo-950 uppercase tracking-wider">
              Performance Ratings Matrix Logs
            </h3>
          </div>
          <span className="text-[10px] font-mono text-slate-500 font-bold bg-slate-100 px-2.5 py-1 rounded-full">
            {filteredRows.length} Records displayed
          </span>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[1050px] text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black text-slate-500 uppercase tracking-wider select-none">
                <th className="py-3.5 px-3 text-center w-14">No.</th>
                <th className="py-3.5 px-4 text-center w-36">Employee ID</th>
                <th className="py-3.5 px-4 min-w-[230px]">Teacher Name</th>
                {SCHOOL_YEARS.map((yr) => (
                  <th key={yr} className="py-3.5 px-3 text-center min-w-[115px]">
                    {yr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-semibold">
              {isSyncing && filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-bold font-sans">
                    Fetching Teacher Performance Rating records from Google Sheet...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-bold font-sans">
                    No matching performance ratings found in the SDO database.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-3 text-center font-bold text-slate-400">
                      {row.no || idx + 1}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-black text-indigo-900 whitespace-nowrap">
                      {row.employeeId || <span className="text-slate-300 font-normal">—</span>}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">
                      {row.teacherName}
                    </td>
                    {SCHOOL_YEARS.map((yr) => (
                      <td key={yr} className="py-3.5 px-3 text-center whitespace-nowrap">
                        {renderYearCell(row.ratings[yr] || '')}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
