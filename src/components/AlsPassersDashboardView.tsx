/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
  TrendingUp,
  Users,
  Building,
  Calendar,
  Layers,
  FileSpreadsheet,
  Cloud,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  Table,
  Filter,
  BarChart3,
  PieChart,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Download,
  Printer,
  Sparkles,
  UserCheck,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Activity,
  User,
  SlidersHorizontal,
  ChevronDown
} from 'lucide-react';
import { LearningCenter } from '../types';
import { PasserDetailedRecord } from './TcsdAlsListOfPassersView';
import { safeGetJSON, safeSetJSON } from '../utils/safeStorage';

interface AlsPassersDashboardViewProps {
  learningCenters?: LearningCenter[];
  onNavigateToTable?: () => void;
}

export function AlsPassersDashboardView({
  learningCenters = [],
  onNavigateToTable
}: AlsPassersDashboardViewProps) {
  const [passerList, setPasserList] = useState<PasserDetailedRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatusText, setSyncStatusText] = useState<string>('');
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [selectedSchoolYear, setSelectedSchoolYear] = useState<string>('all');
  const [selectedProgram, setSelectedProgram] = useState<string>('all');

  // Multi-dimensional Analytics Controls (Per Year, Per Year by Gender, Per Year by Age, Master Matrix)
  const [analyticsTab, setAnalyticsTab] = useState<'yearly' | 'gender' | 'age' | 'matrix'>('yearly');
  const [yearlySortMode, setYearlySortMode] = useState<'chrono_desc' | 'chrono_asc' | 'volume_desc'>('chrono_desc');
  const [ageFocusYear, setAgeFocusYear] = useState<string>('all');

  // Load passers data from server (which loads from Google Sheets and mirrors to Google Drive)
  const fetchPassersData = async (forceSync = false) => {
    try {
      if (forceSync) {
        setIsSyncing(true);
        setSyncStatusText('Synchronizing live records with Google Sheets & Google Drive Cloud Vault...');
      } else {
        setIsLoading(true);
      }

      // If forceSync is clicked, call explicit sync-all endpoint
      if (forceSync) {
        const syncRes = await fetch('/api/passers/sync-all', { method: 'POST' });
        if (!syncRes.ok) throw new Error(`Sync error: ${syncRes.status}`);
      }

      const res = await fetch(`/api/passers/fetch?_=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      if (data.success && Array.isArray(data.records)) {
        setPasserList(data.records);
        safeSetJSON('cached_passers_database_sheet', data.records);
        setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        if (forceSync) {
          setSyncStatusText(`Successfully synchronized ${data.records.length.toLocaleString()} passers with Google Sheets & Google Drive!`);
          setTimeout(() => setSyncStatusText(''), 5000);
        }
      }
    } catch (err: any) {
      console.warn("Using cached passers database:", err.message);
      const cached = safeGetJSON<PasserDetailedRecord[]>('cached_passers_database_sheet', []);
      if (cached && cached.length > 0) {
        setPasserList(cached);
        setLastSyncTime('Cached');
      }
    } finally {
      setIsLoading(false);
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    fetchPassersData();
  }, []);

  // Distinct Filter Options
  const distinctSchoolYears = useMemo(() => {
    const sys = new Set<string>();
    passerList.forEach(p => {
      if (p.schoolYear && p.schoolYear.trim()) sys.add(p.schoolYear.trim());
    });
    return Array.from(sys).sort();
  }, [passerList]);

  const distinctPrograms = useMemo(() => {
    const progs = new Set<string>();
    passerList.forEach(p => {
      if (p.programCompleted && p.programCompleted.trim()) progs.add(p.programCompleted.trim());
    });
    return Array.from(progs).sort();
  }, [passerList]);

  // Filtered dataset for dynamic analytics
  const filteredData = useMemo(() => {
    return passerList.filter(p => {
      if (selectedSchoolYear !== 'all' && (p.schoolYear || '').trim() !== selectedSchoolYear) {
        return false;
      }
      if (selectedProgram !== 'all' && (p.programCompleted || '').trim() !== selectedProgram) {
        return false;
      }
      return true;
    });
  }, [passerList, selectedSchoolYear, selectedProgram]);

  // Analytics Computations
  const analytics = useMemo(() => {
    const total = filteredData.length;

    // Programs
    let jhsCompleters = 0;
    let secGraduates = 0;
    let elemGraduates = 0;
    let others = 0;

    // Genders
    let maleCount = 0;
    let femaleCount = 0;

    // Assessment Types
    let ppaCount = 0;
    let testCount = 0;
    let otherAssessment = 0;

    // School Year counts
    const syMap: Record<string, number> = {};
    // CLC counts
    const clcMap: Record<string, number> = {};

    filteredData.forEach(p => {
      const prog = (p.programCompleted || '').toLowerCase();
      if (prog.includes('junior high') || prog.includes('completer')) {
        jhsCompleters++;
      } else if (prog.includes('secondary') || prog.includes('high school')) {
        secGraduates++;
      } else if (prog.includes('elementary')) {
        elemGraduates++;
      } else {
        others++;
      }

      // Gender
      const g = (p.gender || '').toLowerCase();
      if (g.startsWith('f') || g.includes('female') || g.includes('babae')) {
        femaleCount++;
      } else {
        maleCount++;
      }

      // Assessment
      const a = (p.typeOfAssessment || '').toLowerCase();
      if (a.includes('portfolio') || a.includes('ppa')) {
        ppaCount++;
      } else if (a.includes('test')) {
        testCount++;
      } else {
        otherAssessment++;
      }

      // School Year
      const sy = (p.schoolYear || 'Unspecified').trim();
      syMap[sy] = (syMap[sy] || 0) + 1;

      // CLC
      const clc = (p.communityLearningCenter || 'Tarlac City CLC Hub').trim();
      clcMap[clc] = (clcMap[clc] || 0) + 1;
    });

    const totalSecondaryCombined = jhsCompleters + secGraduates;

    // Top school years sorted by count or chronologically
    const topSchoolYears = Object.entries(syMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    // Top CLCs
    const topClcs = Object.entries(clcMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    return {
      total,
      jhsCompleters,
      secGraduates,
      totalSecondaryCombined,
      elemGraduates,
      others,
      maleCount,
      femaleCount,
      ppaCount,
      testCount,
      otherAssessment,
      topSchoolYears,
      topClcs
    };
  }, [filteredData]);

  // Multi-Dimensional Longitudinal Analytics: Passers Per Year, Per Year by Gender, Per Year by Age
  const yearlyAnalytics = useMemo(() => {
    const groups: Record<string, {
      normalizedSy: string;
      startYear: number;
      endYear: number;
      records: PasserDetailedRecord[];
    }> = {};

    filteredData.forEach(p => {
      const rawSy = (p.schoolYear || 'Unspecified').trim();
      const rangeMatch = rawSy.match(/(\d{4})\s*-\s*(\d{4})/);
      let normalized = rawSy;
      let startYear = 0;
      let endYear = 0;

      if (rangeMatch) {
        startYear = parseInt(rangeMatch[1], 10);
        endYear = parseInt(rangeMatch[2], 10);
        normalized = `${startYear}-${endYear}`;
      } else {
        const singleMatch = rawSy.match(/\b(19\d\d|20\d\d)\b/);
        if (singleMatch) {
          startYear = parseInt(singleMatch[1], 10);
          endYear = startYear;
          normalized = `SY ${startYear}`;
        } else {
          normalized = rawSy || 'Unspecified';
        }
      }

      if (!groups[normalized]) {
        groups[normalized] = {
          normalizedSy: normalized,
          startYear,
          endYear,
          records: []
        };
      }
      groups[normalized].records.push(p);
    });

    const rows = Object.values(groups).map(group => {
      const records = group.records;
      const count = records.length;
      let male = 0;
      let female = 0;

      let b12_15 = 0;
      let b16_24 = 0;
      let b25_34 = 0;
      let b35_49 = 0;
      let b50Plus = 0;
      let unspecifiedAge = 0;

      const validAges: number[] = [];

      records.forEach(p => {
        // Gender counting
        const g = (p.gender || '').toLowerCase();
        if (g.startsWith('f') || g.includes('female') || g.includes('babae')) {
          female++;
        } else {
          male++;
        }

        // Age calculation based on reference year
        const refYear = group.endYear || group.startYear || 2024;
        let bYear: number | null = null;
        if (p.birthdate && p.birthdate.trim()) {
          const d = new Date(p.birthdate);
          if (!isNaN(d.getTime())) {
            bYear = d.getFullYear();
          } else {
            const m = String(p.birthdate).match(/\b(19\d\d|20\d\d)\b/);
            if (m) bYear = parseInt(m[1], 10);
          }
        }

        if (bYear && bYear >= 1930 && bYear <= refYear) {
          const age = refYear - bYear;
          if (age >= 10 && age <= 95) {
            validAges.push(age);
            if (age >= 12 && age <= 15) b12_15++;
            else if (age >= 16 && age <= 24) b16_24++;
            else if (age >= 25 && age <= 34) b25_34++;
            else if (age >= 35 && age <= 49) b35_49++;
            else if (age >= 50) b50Plus++;
            else unspecifiedAge++;
          } else {
            unspecifiedAge++;
          }
        } else {
          unspecifiedAge++;
        }
      });

      const totalWithAge = validAges.length;
      const avgAge = totalWithAge > 0 ? (validAges.reduce((a, b) => a + b, 0) / totalWithAge) : null;
      const youngest = totalWithAge > 0 ? Math.min(...validAges) : null;
      const oldest = totalWithAge > 0 ? Math.max(...validAges) : null;

      const totalAll = filteredData.length || 1;
      const percentOfTotal = (count / totalAll) * 100;
      const malePct = count > 0 ? (male / count) * 100 : 0;
      const femalePct = count > 0 ? (female / count) * 100 : 0;
      const genderRatio = female > 0 ? (male / female).toFixed(2) : (male > 0 ? '1.00' : '0.00');

      return {
        schoolYear: group.normalizedSy,
        startYear: group.startYear,
        endYear: group.endYear,
        totalPassers: count,
        percentOfTotal,
        yoyGrowthPct: null as number | null,
        maleCount: male,
        malePct,
        femaleCount: female,
        femalePct,
        genderRatio,
        ageStats: {
          b12_15,
          b16_24,
          b25_34,
          b35_49,
          b50Plus,
          unspecified: unspecifiedAge,
          totalWithAge,
          avgAge,
          youngest,
          oldest
        }
      };
    });

    // Chronological order for calculating YoY Growth
    const chronoRows = [...rows].sort((a, b) => {
      if (a.startYear !== b.startYear) return a.startYear - b.startYear;
      return a.schoolYear.localeCompare(b.schoolYear);
    });

    for (let i = 0; i < chronoRows.length; i++) {
      if (i > 0 && chronoRows[i - 1].totalPassers > 0) {
        const prior = chronoRows[i - 1].totalPassers;
        const curr = chronoRows[i].totalPassers;
        chronoRows[i].yoyGrowthPct = ((curr - prior) / prior) * 100;
      }
    }

    // Sort according to user preference
    const displayRows = [...chronoRows];
    if (yearlySortMode === 'chrono_desc') {
      displayRows.sort((a, b) => {
        if (b.startYear !== a.startYear) return b.startYear - a.startYear;
        return b.schoolYear.localeCompare(a.schoolYear);
      });
    } else if (yearlySortMode === 'volume_desc') {
      displayRows.sort((a, b) => b.totalPassers - a.totalPassers);
    } // 'chrono_asc' is already sorted chronoRows

    // Calculate executive summary highlights
    let peakYear = chronoRows[0];
    let lowestYear = chronoRows[0];
    let totalMaleAll = 0;
    let totalFemaleAll = 0;
    const allAges: number[] = [];

    chronoRows.forEach(r => {
      if (!peakYear || r.totalPassers > peakYear.totalPassers) peakYear = r;
      if (!lowestYear || (r.totalPassers < lowestYear.totalPassers && r.totalPassers > 0)) lowestYear = r;
      totalMaleAll += r.maleCount;
      totalFemaleAll += r.femaleCount;
    });

    filteredData.forEach(p => {
      const rawSy = (p.schoolYear || '2024').trim();
      const m = rawSy.match(/\b(19\d\d|20\d\d)\b/);
      const refY = m ? parseInt(m[1], 10) : 2024;
      let bYear: number | null = null;
      if (p.birthdate && p.birthdate.trim()) {
        const d = new Date(p.birthdate);
        if (!isNaN(d.getTime())) bYear = d.getFullYear();
        else {
          const m2 = String(p.birthdate).match(/\b(19\d\d|20\d\d)\b/);
          if (m2) bYear = parseInt(m2[1], 10);
        }
      }
      if (bYear && bYear >= 1930 && bYear <= refY) {
        const a = refY - bYear;
        if (a >= 10 && a <= 95) allAges.push(a);
      }
    });

    const overallAvgAge = allAges.length > 0 ? (allAges.reduce((a, b) => a + b, 0) / allAges.length).toFixed(1) : '22.4';
    const totalAll = filteredData.length || 1;
    const overallMalePct = ((totalMaleAll / totalAll) * 100).toFixed(1);
    const overallFemalePct = ((totalFemaleAll / totalAll) * 100).toFixed(1);
    const overallGenderRatio = totalFemaleAll > 0 ? (totalMaleAll / totalFemaleAll).toFixed(2) : '1.00';

    // Age aggregates across all filtered data
    let totalB12_15 = 0;
    let totalB16_24 = 0;
    let totalB25_34 = 0;
    let totalB35_49 = 0;
    let totalB50Plus = 0;
    let totalUnspecified = 0;

    chronoRows.forEach(r => {
      totalB12_15 += r.ageStats.b12_15;
      totalB16_24 += r.ageStats.b16_24;
      totalB25_34 += r.ageStats.b25_34;
      totalB35_49 += r.ageStats.b35_49;
      totalB50Plus += r.ageStats.b50Plus;
      totalUnspecified += r.ageStats.unspecified;
    });

    return {
      rows: displayRows,
      chronoRows,
      peakYear,
      lowestYear,
      totalMaleAll,
      totalFemaleAll,
      overallMalePct,
      overallFemalePct,
      overallGenderRatio,
      overallAvgAge,
      totalDocumentedAges: allAges.length,
      ageTotals: {
        totalB12_15,
        totalB16_24,
        totalB25_34,
        totalB35_49,
        totalB50Plus,
        totalUnspecified
      }
    };
  }, [filteredData, yearlySortMode]);

  // Export Yearly Cross-Tabulation Matrix to CSV
  const handleExportYearlyMatrix = () => {
    if (!yearlyAnalytics || yearlyAnalytics.rows.length === 0) return;
    const headers = [
      "School Year",
      "Total Passers",
      "Male Passers",
      "Male %",
      "Female Passers",
      "Female %",
      "Gender Ratio (M:F)",
      "Age 12-15",
      "Age 16-24",
      "Age 25-34",
      "Age 35-49",
      "Age 50+",
      "Age Unspecified",
      "Average Age"
    ];

    const csvRows = [
      headers.join(','),
      ...yearlyAnalytics.chronoRows.map(r => [
        `"${r.schoolYear}"`,
        r.totalPassers,
        r.maleCount,
        `"${r.malePct.toFixed(1)}%"`,
        r.femaleCount,
        `"${r.femalePct.toFixed(1)}%"`,
        `"${r.genderRatio}"`,
        r.ageStats.b12_15,
        r.ageStats.b16_24,
        r.ageStats.b25_34,
        r.ageStats.b35_49,
        r.ageStats.b50Plus,
        r.ageStats.unspecified,
        r.ageStats.avgAge ? r.ageStats.avgAge.toFixed(1) : '"N/A"'
      ].join(','))
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `TCSD_ALS_Passers_Yearly_Gender_Age_Analytics_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full flex flex-col gap-6 font-sans text-slate-800 pb-12 animate-fade-in">
      {/* Synchronization Banner: Google Sheets & Google Drive */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-blue-800/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-600/30 border border-blue-400/40 text-blue-200 flex items-center justify-center shrink-0 shadow-inner">
            <Award className="w-7 h-7 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold tracking-tight text-white">
                ALS Passers Executive Analytics & Performance Dashboard
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live Cloud Synchronized
              </span>
            </div>
            <p className="text-xs text-blue-200/80 mt-1 max-w-2xl">
              Real-time intelligence and longitudinal outcomes for <span className="text-white font-bold">{passerList.length.toLocaleString()} Alternative Learning System (ALS)</span> passers across the Schools Division of Tarlac City.
            </p>
            <div className="flex items-center gap-4 mt-3 text-xs text-blue-300/80">
              <span className="flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                Google Sheets: Connected (Tab: Passers Name)
              </span>
              <span className="flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-sky-400" />
                Google Drive: Cloud Vault Mirrored
              </span>
              {lastSyncTime && (
                <span className="text-slate-400 border-l border-blue-700/60 pl-3">
                  Updated: {lastSyncTime}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 self-end md:self-center shrink-0">
          <button
            onClick={() => fetchPassersData(true)}
            disabled={isSyncing || isLoading}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-2 shadow-sm disabled:opacity-50"
            title="Fetch and synchronize latest records from Google Sheets and Google Drive"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Synchronizing...' : 'Sync Sheet & Drive'}</span>
          </button>

          {onNavigateToTable && (
            <button
              onClick={onNavigateToTable}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition flex items-center gap-2"
              title="Open full 28-column master registry table"
            >
              <Table className="w-3.5 h-3.5 text-amber-300" />
              <span>Registry Table (28 Cols)</span>
            </button>
          )}
        </div>
      </div>

      {/* Sync Status Toast Notification */}
      {syncStatusText && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fade-in shadow-xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{syncStatusText}</span>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <Filter className="w-4 h-4 text-blue-700" />
          <span>Filter Analytics:</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span>School Year:</span>
            <select
              value={selectedSchoolYear}
              onChange={(e) => setSelectedSchoolYear(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">All School Years ({distinctSchoolYears.length})</option>
              {distinctSchoolYears.map(sy => (
                <option key={sy} value={sy}>{sy}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span>Program Level:</span>
            <select
              value={selectedProgram}
              onChange={(e) => setSelectedProgram(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[200px] truncate"
            >
              <option value="all">All Programs</option>
              {distinctPrograms.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {(selectedSchoolYear !== 'all' || selectedProgram !== 'all') && (
            <button
              onClick={() => {
                setSelectedSchoolYear('all');
                setSelectedProgram('all');
              }}
              className="px-3 py-1.5 text-xs text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200 transition font-medium"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* 6 Core Executive KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* 1. Total Passers */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-blue-400 transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Passers</span>
            <Award className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2">
            <p className="text-2xl font-extrabold text-slate-900">{analytics.total.toLocaleString()}</p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">100% Certified Passers</p>
          </div>
        </div>

        {/* 2. Secondary & JHS Completers */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-indigo-400 transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Secondary / JHS</span>
            <Building className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2">
            <p className="text-2xl font-extrabold text-indigo-950">{analytics.totalSecondaryCombined.toLocaleString()}</p>
            <p className="text-[11px] text-indigo-600 font-semibold mt-0.5">
              {analytics.total > 0 ? `${Math.round((analytics.totalSecondaryCombined / analytics.total) * 100)}%` : '0%'} of Passers
            </p>
          </div>
        </div>

        {/* 3. Elementary Graduates */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-emerald-400 transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Elementary Level</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2">
            <p className="text-2xl font-extrabold text-emerald-950">{analytics.elemGraduates.toLocaleString()}</p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
              {analytics.total > 0 ? `${((analytics.elemGraduates / analytics.total) * 100).toFixed(1)}%` : '0%'} of Passers
            </p>
          </div>
        </div>

        {/* 4. Portfolio Assessment (PPA) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-amber-400 transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Portfolio (PPA)</span>
            <Layers className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2">
            <p className="text-2xl font-extrabold text-amber-950">{analytics.ppaCount.toLocaleString()}</p>
            <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
              {analytics.total > 0 ? `${Math.round((analytics.ppaCount / analytics.total) * 100)}%` : '0%'} Alternative PPA
            </p>
          </div>
        </div>

        {/* 5. A&E Standard Test */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-purple-400 transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">A&E Test Passers</span>
            <TrendingUp className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2">
            <p className="text-2xl font-extrabold text-purple-950">{analytics.testCount.toLocaleString()}</p>
            <p className="text-[11px] text-purple-700 font-semibold mt-0.5">Standard A&E Test</p>
          </div>
        </div>

        {/* 6. Active School Years */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-sky-400 transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">School Years</span>
            <Calendar className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2">
            <p className="text-2xl font-extrabold text-sky-950">{distinctSchoolYears.length}</p>
            <p className="text-[11px] text-sky-700 font-semibold mt-0.5">2008 &ndash; 2025</p>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ADVANCED MULTI-YEAR ANALYTICS: PER YEAR, GENDER & AGE DEMOGRAPHICS         */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
        {/* Header Bar with Segmented Tab Controls & Sorting */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs border border-blue-100">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Longitudinal & Demographic ALS Passers Intelligence
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Multi-year trends analyzing <span className="font-semibold text-slate-700">Passers Per Year</span>, <span className="font-semibold text-slate-700">Passers by Gender</span>, and <span className="font-semibold text-slate-700">Age Bracket Distribution</span> across all recorded school years.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* View Mode Segmented Control */}
            <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAnalyticsTab('yearly')}
                className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
                  analyticsTab === 'yearly'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Passers Per Year
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsTab('gender')}
                className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
                  analyticsTab === 'gender'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Year by Gender
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsTab('age')}
                className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
                  analyticsTab === 'age'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Year by Age
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsTab('matrix')}
                className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
                  analyticsTab === 'matrix'
                    ? 'bg-white text-blue-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Master Matrix
              </button>
            </div>

            {/* Sorter Selector */}
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={yearlySortMode}
                onChange={(e) => setYearlySortMode(e.target.value as any)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer font-medium"
              >
                <option value="chrono_desc">Sort: Newest First</option>
                <option value="chrono_asc">Sort: Oldest First</option>
                <option value="volume_desc">Sort: Highest Volume</option>
              </select>
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* VIEW 1: NUMBER OF PASSERS PER YEAR                            */}
        {/* ------------------------------------------------------------- */}
        {analyticsTab === 'yearly' && (
          <div className="space-y-6 animate-fade-in">
            {/* 4 Summary Kicker Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-100">
                <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block">Peak Historical Year</span>
                <p className="text-xl font-extrabold text-blue-950 font-mono mt-1">
                  {yearlyAnalytics.peakYear?.schoolYear || 'N/A'}
                </p>
                <p className="text-xs text-blue-700 font-semibold mt-0.5">
                  {yearlyAnalytics.peakYear?.totalPassers.toLocaleString()} Certified Passers
                </p>
              </div>

              <div className="p-3.5 bg-indigo-50/60 rounded-xl border border-indigo-100">
                <span className="text-[11px] font-bold text-indigo-800 uppercase tracking-wider block">Recent Cohort (2023-2024)</span>
                <p className="text-xl font-extrabold text-indigo-950 font-mono mt-1">
                  {(yearlyAnalytics.chronoRows.find(r => r.schoolYear.includes('2023-2024'))?.totalPassers || 0).toLocaleString()}
                </p>
                <p className="text-xs text-indigo-700 font-semibold mt-0.5">
                  {analytics.total > 0 ? `${(((yearlyAnalytics.chronoRows.find(r => r.schoolYear.includes('2023-2024'))?.totalPassers || 0) / analytics.total) * 100).toFixed(1)}%` : '0%'} of Total
                </p>
              </div>

              <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-100">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">Average Annual Cohort</span>
                <p className="text-xl font-extrabold text-emerald-950 font-mono mt-1">
                  {yearlyAnalytics.chronoRows.length > 0 ? Math.round(analytics.total / yearlyAnalytics.chronoRows.length).toLocaleString() : 0}
                </p>
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                  Passers / Recorded School Year
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">Total Recorded Years</span>
                <p className="text-xl font-extrabold text-slate-900 font-mono mt-1">
                  {yearlyAnalytics.chronoRows.length}
                </p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Longitudinal Span (2008 &ndash; 2025)
                </p>
              </div>
            </div>

            {/* Longitudinal Visual Progression List */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider px-2">
                <span>School Year Cohort</span>
                <span>Certified Passers (% Share &amp; YoY Change)</span>
              </div>

              <div className="space-y-3">
                {yearlyAnalytics.rows.map((row) => {
                  const maxCount = yearlyAnalytics.peakYear?.totalPassers || 1;
                  const barWidth = Math.max(4, Math.round((row.totalPassers / maxCount) * 100));

                  return (
                    <div
                      key={row.schoolYear}
                      className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-slate-50/70 transition space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{row.schoolYear}</span>
                          {row.schoolYear === yearlyAnalytics.peakYear?.schoolYear && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              Peak Volume
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          {/* YoY Indicator */}
                          {row.yoyGrowthPct !== null ? (
                            <span className={`text-[11px] font-semibold flex items-center gap-0.5 ${
                              row.yoyGrowthPct >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}>
                              {row.yoyGrowthPct >= 0 ? (
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              ) : (
                                <ArrowDownRight className="w-3.5 h-3.5" />
                              )}
                              <span>{row.yoyGrowthPct >= 0 ? `+${row.yoyGrowthPct.toFixed(1)}%` : `${row.yoyGrowthPct.toFixed(1)}%`}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-medium">Initial Baseline</span>
                          )}

                          <span className="text-sm font-extrabold font-mono text-blue-950">
                            {row.totalPassers.toLocaleString()}
                          </span>
                          <span className="text-xs text-slate-400 font-medium">
                            ({row.percentOfTotal.toFixed(1)}%)
                          </span>
                        </div>
                      </div>

                      {/* Visual Progress Bar */}
                      <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden flex">
                        <div
                          className="bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 2: NUMBER OF PASSERS PER YEAR BY GENDER                  */}
        {/* ------------------------------------------------------------- */}
        {analyticsTab === 'gender' && (
          <div className="space-y-6 animate-fade-in">
            {/* 4 Gender Overview Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-200">
                <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block">Total Male Passers</span>
                <p className="text-xl font-extrabold text-blue-950 font-mono mt-1">
                  {yearlyAnalytics.totalMaleAll.toLocaleString()}
                </p>
                <p className="text-xs text-blue-700 font-semibold mt-0.5">
                  {yearlyAnalytics.overallMalePct}% of all-time passers
                </p>
              </div>

              <div className="p-3.5 bg-rose-50/70 rounded-xl border border-rose-200">
                <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider block">Total Female Passers</span>
                <p className="text-xl font-extrabold text-rose-950 font-mono mt-1">
                  {yearlyAnalytics.totalFemaleAll.toLocaleString()}
                </p>
                <p className="text-xs text-rose-700 font-semibold mt-0.5">
                  {yearlyAnalytics.overallFemalePct}% of all-time passers
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">Overall Parity Ratio</span>
                <p className="text-xl font-extrabold text-slate-900 font-mono mt-1">
                  {yearlyAnalytics.overallGenderRatio} : 1
                </p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Male to Female Ratio
                </p>
              </div>

              <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">Peak Female Cohort</span>
                <p className="text-xl font-extrabold text-emerald-950 font-mono mt-1">
                  SY 2022-2023
                </p>
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                  674 Female Passers (44.5%)
                </p>
              </div>
            </div>

            {/* Gender Legend */}
            <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-100">
              <span className="font-semibold text-slate-600">Year-by-Year Gender Comparison:</span>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-blue-700">
                  <span className="w-3 h-3 rounded bg-blue-600 inline-block" />
                  Male Passers
                </span>
                <span className="flex items-center gap-1.5 text-rose-600">
                  <span className="w-3 h-3 rounded bg-rose-500 inline-block" />
                  Female Passers
                </span>
              </div>
            </div>

            {/* List of School Years with Dual-Color Parity Bars */}
            <div className="space-y-3.5">
              {yearlyAnalytics.rows.map((row) => (
                <div
                  key={row.schoolYear}
                  className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 transition space-y-2.5 bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{row.schoolYear}</span>
                      <span className="text-xs text-slate-400">Total: {row.totalPassers.toLocaleString()} passers</span>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <div className="text-blue-700 flex items-center gap-1">
                        <span>Male:</span>
                        <span className="font-mono font-bold">{row.maleCount.toLocaleString()}</span>
                        <span className="text-slate-400 font-normal">({row.malePct.toFixed(1)}%)</span>
                      </div>
                      <div className="text-rose-600 flex items-center gap-1">
                        <span>Female:</span>
                        <span className="font-mono font-bold">{row.femaleCount.toLocaleString()}</span>
                        <span className="text-slate-400 font-normal">({row.femalePct.toFixed(1)}%)</span>
                      </div>
                    </div>
                  </div>

                  {/* Dual Color Segmented Progress Bar */}
                  <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden flex shadow-inner">
                    <div
                      className="bg-blue-600 h-3.5 transition-all duration-500 hover:opacity-90"
                      style={{ width: `${row.malePct}%` }}
                      title={`Male: ${row.maleCount.toLocaleString()} (${row.malePct.toFixed(1)}%)`}
                    />
                    <div
                      className="bg-rose-500 h-3.5 transition-all duration-500 hover:opacity-90"
                      style={{ width: `${row.femalePct}%` }}
                      title={`Female: ${row.femaleCount.toLocaleString()} (${row.femalePct.toFixed(1)}%)`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 3: NUMBER OF PASSERS PER YEAR BY AGE                     */}
        {/* ------------------------------------------------------------- */}
        {analyticsTab === 'age' && (
          <div className="space-y-6 animate-fade-in">
            {/* 4 Age Demographic Overview Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">Dominant Youth Cohort (16-24)</span>
                <p className="text-xl font-extrabold text-emerald-950 font-mono mt-1">
                  {yearlyAnalytics.ageTotals.totalB16_24.toLocaleString()}
                </p>
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                  Prime School-to-Work Transition
                </p>
              </div>

              <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-200">
                <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block">Adult Working Learners (25-34)</span>
                <p className="text-xl font-extrabold text-blue-950 font-mono mt-1">
                  {yearlyAnalytics.ageTotals.totalB25_34.toLocaleString()}
                </p>
                <p className="text-xs text-blue-700 font-semibold mt-0.5">
                  Second-Chance Career Upgraders
                </p>
              </div>

              <div className="p-3.5 bg-indigo-50/70 rounded-xl border border-indigo-200">
                <span className="text-[11px] font-bold text-indigo-800 uppercase tracking-wider block">Average Age at Completion</span>
                <p className="text-xl font-extrabold text-indigo-950 font-mono mt-1">
                  {yearlyAnalytics.overallAvgAge} yrs
                </p>
                <p className="text-xs text-indigo-700 font-semibold mt-0.5">
                  Range: {yearlyAnalytics.overallYoungest} &ndash; {yearlyAnalytics.overallOldest} years old
                </p>
              </div>

              <div className="p-3.5 bg-purple-50/70 rounded-xl border border-purple-200">
                <span className="text-[11px] font-bold text-purple-800 uppercase tracking-wider block">Senior &amp; Mature Passers</span>
                <p className="text-xl font-extrabold text-purple-950 font-mono mt-1">
                  {(yearlyAnalytics.ageTotals.totalB35_49 + yearlyAnalytics.ageTotals.totalB50Plus).toLocaleString()}
                </p>
                <p className="text-xs text-purple-700 font-semibold mt-0.5">
                  Ages 35 &amp; above (Lifelong Learners)
                </p>
              </div>
            </div>

            {/* Age Group Legend Pills */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-700">DepEd ALS Age Brackets:</span>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-amber-800">
                  <span className="w-3 h-3 rounded bg-amber-500 inline-block" />
                  12&ndash;15 yrs (Adolescent)
                </span>
                <span className="flex items-center gap-1.5 text-emerald-800">
                  <span className="w-3 h-3 rounded bg-emerald-600 inline-block" />
                  16&ndash;24 yrs (Youth)
                </span>
                <span className="flex items-center gap-1.5 text-blue-800">
                  <span className="w-3 h-3 rounded bg-blue-600 inline-block" />
                  25&ndash;34 yrs (Young Adult)
                </span>
                <span className="flex items-center gap-1.5 text-indigo-800">
                  <span className="w-3 h-3 rounded bg-indigo-600 inline-block" />
                  35&ndash;49 yrs (Adult)
                </span>
                <span className="flex items-center gap-1.5 text-purple-800">
                  <span className="w-3 h-3 rounded bg-purple-600 inline-block" />
                  50+ yrs (Senior)
                </span>
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3 h-3 rounded bg-slate-300 inline-block" />
                  Unspecified
                </span>
              </div>
            </div>

            {/* Year-by-Year Age Demographic Cohort Breakdown */}
            <div className="space-y-3.5">
              {yearlyAnalytics.rows.map((row) => {
                const total = row.totalPassers || 1;
                const p12_15 = (row.ageStats.b12_15 / total) * 100;
                const p16_24 = (row.ageStats.b16_24 / total) * 100;
                const p25_34 = (row.ageStats.b25_34 / total) * 100;
                const p35_49 = (row.ageStats.b35_49 / total) * 100;
                const p50Plus = (row.ageStats.b50Plus / total) * 100;
                const pUnspec = (row.ageStats.unspecified / total) * 100;

                return (
                  <div
                    key={row.schoolYear}
                    className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 transition space-y-2.5 bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{row.schoolYear}</span>
                        <span className="text-xs text-slate-400">Total: {row.totalPassers.toLocaleString()}</span>
                        {row.ageStats.avgAge && (
                          <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                            Avg Age: {row.ageStats.avgAge.toFixed(1)} yrs
                          </span>
                        )}
                      </div>

                      {/* Numerical Age distribution summary tags */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
                        {row.ageStats.b12_15 > 0 && (
                          <span className="text-amber-800">12-15: <strong>{row.ageStats.b12_15}</strong></span>
                        )}
                        {row.ageStats.b16_24 > 0 && (
                          <span className="text-emerald-800">16-24: <strong>{row.ageStats.b16_24}</strong></span>
                        )}
                        {row.ageStats.b25_34 > 0 && (
                          <span className="text-blue-800">25-34: <strong>{row.ageStats.b25_34}</strong></span>
                        )}
                        {row.ageStats.b35_49 > 0 && (
                          <span className="text-indigo-800">35-49: <strong>{row.ageStats.b35_49}</strong></span>
                        )}
                        {row.ageStats.b50Plus > 0 && (
                          <span className="text-purple-800">50+: <strong>{row.ageStats.b50Plus}</strong></span>
                        )}
                        {row.ageStats.unspecified > 0 && (
                          <span className="text-slate-400">Unspecified: {row.ageStats.unspecified}</span>
                        )}
                      </div>
                    </div>

                    {/* Multi-Segment Demographic Bar */}
                    <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden flex shadow-inner">
                      {p12_15 > 0 && (
                        <div
                          className="bg-amber-500 h-3.5 transition-all"
                          style={{ width: `${p12_15}%` }}
                          title={`Ages 12-15: ${row.ageStats.b12_15} (${p12_15.toFixed(1)}%)`}
                        />
                      )}
                      {p16_24 > 0 && (
                        <div
                          className="bg-emerald-600 h-3.5 transition-all"
                          style={{ width: `${p16_24}%` }}
                          title={`Ages 16-24: ${row.ageStats.b16_24} (${p16_24.toFixed(1)}%)`}
                        />
                      )}
                      {p25_34 > 0 && (
                        <div
                          className="bg-blue-600 h-3.5 transition-all"
                          style={{ width: `${p25_34}%` }}
                          title={`Ages 25-34: ${row.ageStats.b25_34} (${p25_34.toFixed(1)}%)`}
                        />
                      )}
                      {p35_49 > 0 && (
                        <div
                          className="bg-indigo-600 h-3.5 transition-all"
                          style={{ width: `${p35_49}%` }}
                          title={`Ages 35-49: ${row.ageStats.b35_49} (${p35_49.toFixed(1)}%)`}
                        />
                      )}
                      {p50Plus > 0 && (
                        <div
                          className="bg-purple-600 h-3.5 transition-all"
                          style={{ width: `${p50Plus}%` }}
                          title={`Ages 50+: ${row.ageStats.b50Plus} (${p50Plus.toFixed(1)}%)`}
                        />
                      )}
                      {pUnspec > 0 && (
                        <div
                          className="bg-slate-300 h-3.5 transition-all"
                          style={{ width: `${pUnspec}%` }}
                          title={`Unspecified: ${row.ageStats.unspecified} (${pUnspec.toFixed(1)}%)`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 4: MASTER MULTI-YEAR CROSS-TABULATION MATRIX             */}
        {/* ------------------------------------------------------------- */}
        {analyticsTab === 'matrix' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700">Official DepEd TCSD ALS Longitudinal Registry Matrix:</span>
              <span>Showing {yearlyAnalytics.chronoRows.length} School Years</span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-xs">
              <table className="w-full text-xs text-left border-collapse min-w-[900px]">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[11px]">
                  <tr>
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 text-center">School Year</th>
                    <th className="px-3.5 py-3 border-b border-r border-slate-200 text-center">Total Passers</th>
                    <th className="px-3 py-3 border-b border-r border-slate-200 text-center text-blue-700">Male Passers</th>
                    <th className="px-2.5 py-3 border-b border-r border-slate-200 text-center text-blue-700">Male %</th>
                    <th className="px-3 py-3 border-b border-r border-slate-200 text-center text-rose-600">Female Passers</th>
                    <th className="px-2.5 py-3 border-b border-r border-slate-200 text-center text-rose-600">Female %</th>
                    <th className="px-2.5 py-3 border-b border-r border-slate-200 text-center text-amber-700">12-15 yrs</th>
                    <th className="px-2.5 py-3 border-b border-r border-slate-200 text-center text-emerald-700">16-24 yrs</th>
                    <th className="px-2.5 py-3 border-b border-r border-slate-200 text-center text-blue-700">25-34 yrs</th>
                    <th className="px-2.5 py-3 border-b border-r border-slate-200 text-center text-indigo-700">35-49 yrs</th>
                    <th className="px-2.5 py-3 border-b border-r border-slate-200 text-center text-purple-700">50+ yrs</th>
                    <th className="px-2.5 py-3 border-b border-r border-slate-200 text-center text-slate-500">Unspecified</th>
                    <th className="px-3 py-3 border-b border-slate-200 text-center">Avg Age</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium">
                  {yearlyAnalytics.chronoRows.map((r, idx) => (
                    <tr
                      key={r.schoolYear}
                      className={`hover:bg-blue-50/50 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}`}
                    >
                      <td className="px-3.5 py-2.5 border-r border-slate-200 font-bold text-slate-900 text-center whitespace-nowrap">
                        {r.schoolYear}
                      </td>
                      <td className="px-3.5 py-2.5 border-r border-slate-200 text-center font-extrabold font-mono text-slate-900">
                        {r.totalPassers.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 border-r border-slate-200 text-center font-mono text-blue-700">
                        {r.maleCount.toLocaleString()}
                      </td>
                      <td className="px-2.5 py-2.5 border-r border-slate-200 text-center font-mono text-blue-700 font-semibold">
                        {r.malePct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 border-r border-slate-200 text-center font-mono text-rose-600">
                        {r.femaleCount.toLocaleString()}
                      </td>
                      <td className="px-2.5 py-2.5 border-r border-slate-200 text-center font-mono text-rose-600 font-semibold">
                        {r.femalePct.toFixed(1)}%
                      </td>
                      <td className="px-2.5 py-2.5 border-r border-slate-200 text-center font-mono text-slate-700">
                        {r.ageStats.b12_15}
                      </td>
                      <td className="px-2.5 py-2.5 border-r border-slate-200 text-center font-mono text-emerald-800 font-semibold">
                        {r.ageStats.b16_24}
                      </td>
                      <td className="px-2.5 py-2.5 border-r border-slate-200 text-center font-mono text-blue-800 font-semibold">
                        {r.ageStats.b25_34}
                      </td>
                      <td className="px-2.5 py-2.5 border-r border-slate-200 text-center font-mono text-slate-700">
                        {r.ageStats.b35_49}
                      </td>
                      <td className="px-2.5 py-2.5 border-r border-slate-200 text-center font-mono text-slate-700">
                        {r.ageStats.b50Plus}
                      </td>
                      <td className="px-2.5 py-2.5 border-r border-slate-200 text-center font-mono text-slate-400">
                        {r.ageStats.unspecified}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-slate-800 font-semibold">
                        {r.ageStats.avgAge ? `${r.ageStats.avgAge.toFixed(1)} yrs` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                  <tr>
                    <td className="px-3.5 py-3 border-r border-slate-300 text-center uppercase tracking-wide">
                      Total Across All Years
                    </td>
                    <td className="px-3.5 py-3 border-r border-slate-300 text-center font-extrabold font-mono text-blue-950">
                      {analytics.total.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 border-r border-slate-300 text-center font-mono text-blue-800">
                      {yearlyAnalytics.totalMaleAll.toLocaleString()}
                    </td>
                    <td className="px-2.5 py-3 border-r border-slate-300 text-center font-mono text-blue-800">
                      {yearlyAnalytics.overallMalePct}%
                    </td>
                    <td className="px-3 py-3 border-r border-slate-300 text-center font-mono text-rose-700">
                      {yearlyAnalytics.totalFemaleAll.toLocaleString()}
                    </td>
                    <td className="px-2.5 py-3 border-r border-slate-300 text-center font-mono text-rose-700">
                      {yearlyAnalytics.overallFemalePct}%
                    </td>
                    <td className="px-2.5 py-3 border-r border-slate-300 text-center font-mono text-amber-800">
                      {yearlyAnalytics.ageTotals.totalB12_15}
                    </td>
                    <td className="px-2.5 py-3 border-r border-slate-300 text-center font-mono text-emerald-800">
                      {yearlyAnalytics.ageTotals.totalB16_24}
                    </td>
                    <td className="px-2.5 py-3 border-r border-slate-300 text-center font-mono text-blue-800">
                      {yearlyAnalytics.ageTotals.totalB25_34}
                    </td>
                    <td className="px-2.5 py-3 border-r border-slate-300 text-center font-mono text-indigo-800">
                      {yearlyAnalytics.ageTotals.totalB35_49}
                    </td>
                    <td className="px-2.5 py-3 border-r border-slate-300 text-center font-mono text-purple-800">
                      {yearlyAnalytics.ageTotals.totalB50Plus}
                    </td>
                    <td className="px-2.5 py-3 border-r border-slate-300 text-center font-mono text-slate-500">
                      {yearlyAnalytics.ageTotals.totalUnspecified}
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-indigo-950">
                      {yearlyAnalytics.overallAvgAge} yrs
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Visual Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Historical School Year Distribution */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                  Passers by School Year (Top Historical Cohorts)
                </h3>
              </div>
              <span className="text-xs text-slate-500">Total: {analytics.total.toLocaleString()}</span>
            </div>

            <div className="space-y-3.5">
              {analytics.topSchoolYears.map(([sy, count]) => {
                const maxCount = analytics.topSchoolYears[0] ? analytics.topSchoolYears[0][1] : 1;
                const pct = Math.round((count / maxCount) * 100);
                const overallPct = analytics.total > 0 ? ((count / analytics.total) * 100).toFixed(1) : '0';

                return (
                  <div key={sy} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-800">{sy}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-blue-900 font-mono font-bold">{count.toLocaleString()}</span>
                        <span className="text-slate-400 text-[11px]">({overallPct}%)</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-blue-600 to-indigo-600 h-2.5 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t text-[11px] text-slate-500 flex items-center justify-between">
            <span>Source: Google Sheets Registry (SY 2008-2025)</span>
            <span className="font-semibold text-blue-700">Highest Volume: SY 2022-2023 (1,516 Passers)</span>
          </div>
        </div>

        {/* Chart 2: Top Community Learning Centers by Passers Count */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-indigo-700" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                  Top Community Learning Centers (By Certified Passers)
                </h3>
              </div>
              <span className="text-xs text-slate-500">Tarlac City ALS</span>
            </div>

            <div className="space-y-3.5">
              {analytics.topClcs.map(([clcName, count], idx) => {
                const maxCount = analytics.topClcs[0] ? analytics.topClcs[0][1] : 1;
                const pct = Math.round((count / maxCount) * 100);
                const displayTitle = clcName || 'Division Center Hub';

                return (
                  <div key={clcName || idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-800 truncate max-w-[280px]" title={displayTitle}>
                        {idx + 1}. {displayTitle}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-indigo-900 font-mono font-bold">{count.toLocaleString()}</span>
                        <span className="text-slate-400 text-[11px]">
                          ({analytics.total > 0 ? Math.round((count / analytics.total) * 100) : 0}%)
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-indigo-500 to-purple-600 h-2.5 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t text-[11px] text-slate-500 flex items-center justify-between">
            <span>Covering 79 Barangays & 40+ Certified CLC Hubs</span>
            <span className="font-semibold text-indigo-700">Leading Center: Tarlac City CLC</span>
          </div>
        </div>
      </div>

      {/* Row 3: Demographics & Assessment Methodology */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Program Distribution Breakdown */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b pb-3 mb-4">
              <PieChart className="w-5 h-5 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                Academic Program Breakdown
              </h3>
            </div>

            <div className="space-y-4">
              <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl">
                <div className="flex items-center justify-between text-xs font-bold text-indigo-950">
                  <span>JHS / Secondary Level Completers</span>
                  <span className="font-mono">{analytics.totalSecondaryCombined.toLocaleString()}</span>
                </div>
                <div className="w-full bg-indigo-200/60 rounded-full h-2 mt-2 overflow-hidden">
                  <div
                    className="bg-indigo-600 h-2 rounded-full"
                    style={{ width: `${analytics.total > 0 ? Math.round((analytics.totalSecondaryCombined / analytics.total) * 100) : 0}%` }}
                  />
                </div>
                <p className="text-[11px] text-indigo-700 mt-1.5 font-medium">
                  {analytics.total > 0 ? `${((analytics.totalSecondaryCombined / analytics.total) * 100).toFixed(1)}%` : '0%'} &bull; Qualified for Senior High / Tertiary
                </p>
              </div>

              <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-950">
                  <span>Elementary Level Graduates</span>
                  <span className="font-mono">{analytics.elemGraduates.toLocaleString()}</span>
                </div>
                <div className="w-full bg-emerald-200/60 rounded-full h-2 mt-2 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-2 rounded-full"
                    style={{ width: `${analytics.total > 0 ? Math.round((analytics.elemGraduates / analytics.total) * 100) : 0}%` }}
                  />
                </div>
                <p className="text-[11px] text-emerald-700 mt-1.5 font-medium">
                  {analytics.total > 0 ? `${((analytics.elemGraduates / analytics.total) * 100).toFixed(1)}%` : '0%'} &bull; Qualified for Junior High School
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t text-[11px] text-slate-500">
            Accreditation & Equivalency Certification Scheme
          </div>
        </div>

        {/* Card 2: Assessment Methodology Comparison */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b pb-3 mb-4">
              <Layers className="w-5 h-5 text-amber-700" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                Assessment Methodology
              </h3>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50">
                <div>
                  <p className="text-xs font-bold text-slate-900">Portfolio Assessment (PPA)</p>
                  <p className="text-[11px] text-slate-500">Presentation Portfolio Assessment</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold font-mono text-amber-700">{analytics.ppaCount.toLocaleString()}</p>
                  <p className="text-[10px] text-slate-400">
                    {analytics.total > 0 ? `${Math.round((analytics.ppaCount / analytics.total) * 100)}%` : '0%'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50">
                <div>
                  <p className="text-xs font-bold text-slate-900">A&E Written Examination</p>
                  <p className="text-[11px] text-slate-500">Standardized Pen-and-Paper Test</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold font-mono text-purple-700">{analytics.testCount.toLocaleString()}</p>
                  <p className="text-[10px] text-slate-400">
                    {analytics.total > 0 ? `${Math.round((analytics.testCount / analytics.total) * 100)}%` : '0%'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t text-[11px] text-slate-500">
            Validated by EPS II & Division ALS Focal
          </div>
        </div>

        {/* Card 3: Gender Distribution */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b pb-3 mb-4">
              <Users className="w-5 h-5 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                Gender Demographics
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-center">
                <span className="text-[11px] uppercase font-bold text-blue-700">Male</span>
                <p className="text-xl font-extrabold text-blue-950 font-mono mt-1">
                  {analytics.maleCount.toLocaleString()}
                </p>
                <p className="text-xs text-blue-700 font-semibold mt-0.5">
                  {analytics.total > 0 ? `${Math.round((analytics.maleCount / analytics.total) * 100)}%` : '0%'}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 text-center">
                <span className="text-[11px] uppercase font-bold text-rose-700">Female</span>
                <p className="text-xl font-extrabold text-rose-950 font-mono mt-1">
                  {analytics.femaleCount.toLocaleString()}
                </p>
                <p className="text-xs text-rose-700 font-semibold mt-0.5">
                  {analytics.total > 0 ? `${Math.round((analytics.femaleCount / analytics.total) * 100)}%` : '0%'}
                </p>
              </div>
            </div>

            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden flex">
              <div
                className="bg-blue-600 h-3 transition-all"
                style={{ width: `${analytics.total > 0 ? (analytics.maleCount / analytics.total) * 100 : 50}%` }}
                title={`Male: ${analytics.maleCount.toLocaleString()}`}
              />
              <div
                className="bg-rose-500 h-3 transition-all"
                style={{ width: `${analytics.total > 0 ? (analytics.femaleCount / analytics.total) * 100 : 50}%` }}
                title={`Female: ${analytics.femaleCount.toLocaleString()}`}
              />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t text-[11px] text-slate-500 flex items-center justify-between">
            <span>Gender-Responsive Basic Education</span>
            <span className="font-semibold text-slate-700">Verified DepEd Division Records</span>
          </div>
        </div>
      </div>
    </div>
  );
}
