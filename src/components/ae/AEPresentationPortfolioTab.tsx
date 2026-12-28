/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FolderCheck,
  Search,
  RefreshCw,
  Download,
  Printer,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  ClipboardCheck,
  Calendar,
  Award,
  UserCheck,
  X,
  Pencil,
  ShieldCheck,
  BookOpen
} from 'lucide-react';
import { AETestRegistration, LearningCenter } from '../../types';
import { safeSetJSON } from '../../utils/safeStorage';

interface AEPresentationPortfolioTabProps {
  registrations: AETestRegistration[];
  learningCenters: LearningCenter[];
  isSignedIn: boolean;
  onSignIn: () => Promise<void> | void;
  onAddPPACandidate: () => void;
}

interface HistoricalPasserRow {
  recordId?: string;
  completeName?: string;
  surname?: string;
  firstName?: string;
  middleName?: string;
  gender?: string;
  lrn?: string;
  programCompleted?: string;
  schoolYear?: string;
  typeOfAssessment?: string;
  portfolioCertificateNumber?: string;
  placeOfAssessment?: string;
  dateOfAssessment?: string;
  communityLearningCenter?: string;
  remarks?: string;
}

type PPAValidationStatus =
  | 'Not Submitted'
  | 'Under Review'
  | 'For Revalida'
  | 'Validated / Passed'
  | 'Needs Revision';

interface PPAEvaluation {
  workSamples: boolean;
  reflectionJournals: boolean;
  rplArtifacts: boolean;
  facilitatorAttestation: boolean;
  revalidaDate: string;
  validatorName: string;
  portfolioScore: string;
  validationStatus: PPAValidationStatus;
  notes: string;
}

const PPA_EVAL_STORAGE_KEY = 'tcsd_ae_ppa_evaluations_v1';

const DEFAULT_EVAL: PPAEvaluation = {
  workSamples: false,
  reflectionJournals: false,
  rplArtifacts: false,
  facilitatorAttestation: false,
  revalidaDate: '',
  validatorName: '',
  portfolioScore: '',
  validationStatus: 'Not Submitted',
  notes: ''
};

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function getEvalStatusBadge(status: PPAValidationStatus): string {
  switch (status) {
    case 'Validated / Passed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'For Revalida':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Under Review':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'Needs Revision':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'Not Submitted':
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

export function AEPresentationPortfolioTab({
  registrations,
  learningCenters,
  isSignedIn,
  onSignIn,
  onAddPPACandidate
}: AEPresentationPortfolioTabProps) {
  const [innerTab, setInnerTab] = useState<'candidates' | 'historical'>(
    isSignedIn ? 'candidates' : 'historical'
  );

  // Live historical PPA passers from Google Sheets (/api/passers/fetch)
  const [historicalAll, setHistoricalAll] = useState<HistoricalPasserRow[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Local PPA evaluation checklist/tracker (keyed by registration ID; non-PII)
  const [evaluations, setEvaluations] = useState<Record<string, PPAEvaluation>>(() => {
    try {
      const saved = localStorage.getItem(PPA_EVAL_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore parse error
    }
    return {};
  });

  useEffect(() => {
    safeSetJSON(PPA_EVAL_STORAGE_KEY, evaluations);
  }, [evaluations]);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [schoolYearFilter, setSchoolYearFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Evaluation modal
  const [editingCandidate, setEditingCandidate] = useState<AETestRegistration | null>(null);
  const [draftEval, setDraftEval] = useState<PPAEvaluation>(DEFAULT_EVAL);

  const fetchHistoricalPPA = useCallback(async () => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch(`/api/passers/fetch?_=${Date.now()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success || !Array.isArray(json.records)) {
        throw new Error(json.error || 'Could not load passers registry.');
      }
      setHistoricalAll(json.records);
      setLastSyncedAt(new Date().toLocaleTimeString());
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Unable to sync historical Presentation Portfolio data from Google Sheets.'
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void fetchHistoricalPPA();
  }, [fetchHistoricalPPA]);

  // Filter historical passers strictly to Portfolio Assessment (PPA)
  const historicalPPA = useMemo(() => {
    return historicalAll.filter((r) => {
      const typeStr = String(r.typeOfAssessment || '').toLowerCase();
      const certStr = String(r.portfolioCertificateNumber || '').trim();
      return typeStr.includes('portfolio') || typeStr.includes('ppa') || Boolean(certStr);
    });
  }, [historicalAll]);

  // Registered PPA candidates from Firestore registrations
  const ppaCandidates = useMemo(
    () => registrations.filter((r) => r.examType === 'Portfolio Assessment (PPA)'),
    [registrations]
  );

  // Summary KPIs
  const metrics = useMemo(() => {
    const elemHist = historicalPPA.filter((r) =>
      String(r.programCompleted || '').toLowerCase().includes('elem')
    ).length;
    const jhsHist = historicalPPA.length - elemHist;

    let validated = 0;
    let revalida = 0;
    ppaCandidates.forEach((c) => {
      const ev = evaluations[c.id];
      if (ev?.validationStatus === 'Validated / Passed') validated++;
      if (ev?.validationStatus === 'For Revalida') revalida++;
    });

    return {
      historicalTotal: historicalPPA.length,
      elemHist,
      jhsHist,
      registeredCandidates: ppaCandidates.length,
      validated,
      revalida
    };
  }, [historicalPPA, ppaCandidates, evaluations]);

  // School years in historical PPA
  const schoolYearOptions = useMemo(() => {
    const set = new Set<string>();
    historicalPPA.forEach((r) => {
      if (r.schoolYear?.trim()) set.add(r.schoolYear.trim());
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [historicalPPA]);

  // Top CLCs with historical PPA passers
  const topCLCs = useMemo(() => {
    const counts = new Map<string, number>();
    historicalPPA.forEach((r) => {
      const clc = String(r.communityLearningCenter || '').trim() || 'Unspecified CLC';
      counts.set(clc, (counts.get(clc) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [historicalPPA]);

  const maxCLC = Math.max(...topCLCs.map((x) => x[1]), 1);

  // Filtered candidates
  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ppaCandidates.filter((c) => {
      const ev = evaluations[c.id] || DEFAULT_EVAL;
      if (levelFilter !== 'ALL' && c.assessmentLevel !== levelFilter) return false;
      if (statusFilter !== 'ALL' && ev.validationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.registrationNo.toLowerCase().includes(q) ||
        String(c.lrn || '').toLowerCase().includes(q) ||
        c.clcName.toLowerCase().includes(q) ||
        c.district.toLowerCase().includes(q)
      );
    });
  }, [ppaCandidates, evaluations, searchQuery, levelFilter, statusFilter]);

  // Filtered historical
  const filteredHistorical = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return historicalPPA.filter((r) => {
      if (schoolYearFilter !== 'ALL' && String(r.schoolYear || '').trim() !== schoolYearFilter) {
        return false;
      }
      if (levelFilter === 'A&E Elementary' && !String(r.programCompleted || '').toLowerCase().includes('elem')) {
        return false;
      }
      if (levelFilter === 'A&E Junior High School' && String(r.programCompleted || '').toLowerCase().includes('elem')) {
        return false;
      }
      if (!q) return true;
      const name = String(r.completeName || `${r.surname || ''}, ${r.firstName || ''}`).toLowerCase();
      return (
        name.includes(q) ||
        String(r.lrn || '').toLowerCase().includes(q) ||
        String(r.communityLearningCenter || '').toLowerCase().includes(q) ||
        String(r.portfolioCertificateNumber || '').toLowerCase().includes(q)
      );
    });
  }, [historicalPPA, searchQuery, schoolYearFilter, levelFilter]);

  const openEvalModal = (cand: AETestRegistration) => {
    setEditingCandidate(cand);
    setDraftEval(evaluations[cand.id] ? { ...evaluations[cand.id] } : { ...DEFAULT_EVAL });
  };

  const saveEval = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCandidate) return;
    setEvaluations((prev) => ({ ...prev, [editingCandidate.id]: draftEval }));
    setEditingCandidate(null);
  };

  const handleExportCSV = () => {
    if (innerTab === 'candidates') {
      const headers = [
        'Registration No.',
        'LRN',
        'Examinee Name',
        'Assessment Level',
        'District',
        'CLC',
        'Work Samples',
        'Reflection Journals',
        'RPL Artifacts',
        'Facilitator Attestation',
        'Revalida Date',
        'Validator',
        'Score',
        'Validation Status',
        'Notes'
      ];
      const rows = filteredCandidates.map((c) => {
        const ev = evaluations[c.id] || DEFAULT_EVAL;
        return [
          csvSafeCell(c.registrationNo),
          csvSafeCell(c.lrn || ''),
          csvSafeCell(c.fullName),
          csvSafeCell(c.assessmentLevel),
          csvSafeCell(c.district),
          csvSafeCell(c.clcName),
          ev.workSamples ? 'Yes' : 'No',
          ev.reflectionJournals ? 'Yes' : 'No',
          ev.rplArtifacts ? 'Yes' : 'No',
          ev.facilitatorAttestation ? 'Yes' : 'No',
          csvSafeCell(ev.revalidaDate),
          csvSafeCell(ev.validatorName),
          csvSafeCell(ev.portfolioScore),
          csvSafeCell(ev.validationStatus),
          csvSafeCell(ev.notes)
        ];
      });
      const csv = [headers.map(csvSafeCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TCSD_ALS_Presentation_Portfolio_Candidates_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const headers = [
        'Record ID',
        'Name',
        'Gender',
        'LRN',
        'Program Completed',
        'School Year',
        'Portfolio Certificate No.',
        'CLC',
        'Place of Assessment',
        'Date of Assessment',
        'Remarks'
      ];
      const rows = filteredHistorical.map((r) => [
        csvSafeCell(r.recordId || ''),
        csvSafeCell(r.completeName || `${r.surname || ''}, ${r.firstName || ''}`),
        csvSafeCell(r.gender || ''),
        csvSafeCell(r.lrn || ''),
        csvSafeCell(r.programCompleted || ''),
        csvSafeCell(r.schoolYear || ''),
        csvSafeCell(r.portfolioCertificateNumber || ''),
        csvSafeCell(r.communityLearningCenter || ''),
        csvSafeCell(r.placeOfAssessment || ''),
        csvSafeCell(r.dateOfAssessment || ''),
        csvSafeCell(r.remarks || '')
      ]);
      const csv = [headers.map(csvSafeCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TCSD_ALS_Historical_PPA_Data_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-purple-700 text-white flex items-center justify-center shrink-0">
            <FolderCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Data on Presentation Portfolio (PPA)
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
                Alternative Assessment Pathway
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Tracks registered Presentation Portfolio Assessment (PPA) candidates, portfolio validation checklists, revalida schedules, and historical PPA passers synced from Google Sheets.
              {lastSyncedAt && (
                <span className="ml-1.5 text-emerald-700 font-semibold">
                  • Synced at {lastSyncedAt}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => void fetchHistoricalPPA()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync PPA Data'}
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={onAddPPACandidate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Register PPA Candidate
          </button>
        </div>
      </div>

      {syncError && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs print:hidden">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>Historical PPA sheet notice: {syncError}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
            Historical PPA Passers
          </p>
          <p className="text-2xl font-black text-purple-900 mt-1">
            {isSyncing && historicalAll.length === 0 ? '…' : metrics.historicalTotal.toLocaleString()}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Live from Passers Sheet</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Elem / JHS (PPA)
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {metrics.elemHist} <span className="text-sm text-slate-400">/</span> {metrics.jhsHist}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Certified PPA records</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#002B6D]">
            Registered Candidates
          </p>
          <p className="text-2xl font-black text-[#002B6D] mt-1">
            {isSignedIn ? metrics.registeredCandidates : '—'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            {isSignedIn ? 'Current PPA applicants' : 'Sign in to view'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            Validated / Passed
          </p>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {isSignedIn ? metrics.validated : '—'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Portfolios cleared</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs col-span-2 md:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
            For Revalida
          </p>
          <p className="text-2xl font-black text-blue-800 mt-1">
            {isSignedIn ? metrics.revalida : '—'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Oral presentation stage</p>
        </div>
      </div>

      {/* Rubric + Top CLCs Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-purple-700" />
            Presentation Portfolio Assessment (PPA) Components
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
            {[
              { title: '1. Work Samples', desc: 'Outputs across Learning Strands 1–6 demonstrating competencies.' },
              { title: '2. Reflection Journals', desc: 'Learner self-assessments on growth, goals, and applied skills.' },
              { title: '3. RPL Artifacts', desc: 'Certificates, training proofs, and work experience documentation.' },
              { title: '4. Facilitator Attestation', desc: 'Signed validation confirming learner authenticity & attendance.' },
              { title: '5. Revalida / Oral Check', desc: 'District/division interview verifying mastery of portfolio work.' },
              { title: '6. Final COR / Decision', desc: 'Official pass/revise rating forwarded for A&E certification.' }
            ].map((item) => (
              <div key={item.title} className="p-3 rounded-xl bg-purple-50/50 border border-purple-100">
                <p className="font-bold text-purple-950">{item.title}</p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-purple-700" />
            Top CLCs (Historical PPA)
          </h3>
          {topCLCs.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isSyncing ? 'Loading PPA records…' : 'No historical PPA records found.'}
            </p>
          ) : (
            <div className="space-y-2">
              {topCLCs.map(([clc, count]) => (
                <div key={clc} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-700 truncate pr-2" title={clc}>
                      {clc}
                    </span>
                    <span className="font-black text-purple-800 shrink-0">{count}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-700 to-indigo-500 rounded-full"
                      style={{ width: `${Math.max(8, Math.round((count / maxCLC) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inner View Switcher + Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setInnerTab('candidates')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                innerTab === 'candidates'
                  ? 'bg-[#002B6D] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Registered PPA Candidates ({isSignedIn ? ppaCandidates.length : '—'})
            </button>
            <button
              type="button"
              onClick={() => setInnerTab('historical')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                innerTab === 'historical'
                  ? 'bg-[#002B6D] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Historical PPA Passers ({historicalPPA.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, LRN, CLC, cert no..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-[#002B6D] focus:outline-none w-52"
              />
            </div>

            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
            >
              <option value="ALL">All Levels</option>
              <option value="A&E Elementary">A&amp;E Elementary</option>
              <option value="A&E Junior High School">A&amp;E Junior High School</option>
              {innerTab === 'candidates' && (
                <option value="A&E Senior High School">A&amp;E Senior High School</option>
              )}
            </select>

            {innerTab === 'historical' ? (
              <select
                value={schoolYearFilter}
                onChange={(e) => setSchoolYearFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
              >
                <option value="ALL">All School Years</option>
                {schoolYearOptions.map((sy) => (
                  <option key={sy} value={sy}>
                    {sy}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
              >
                <option value="ALL">All Validation Statuses</option>
                <option value="Not Submitted">Not Submitted</option>
                <option value="Under Review">Under Review</option>
                <option value="For Revalida">For Revalida</option>
                <option value="Validated / Passed">Validated / Passed</option>
                <option value="Needs Revision">Needs Revision</option>
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Table Area */}
      {innerTab === 'candidates' ? (
        !isSignedIn ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto shadow-2xs space-y-3">
            <ShieldCheck className="w-8 h-8 text-[#002B6D] mx-auto" />
            <h3 className="text-base font-extrabold text-slate-900">
              Sign in to manage registered PPA candidates
            </h3>
            <p className="text-xs text-slate-600">
              Registered examinee records are stored in Cloud Firestore and protected behind Google Sign-In. Switch to <strong>Historical PPA Passers</strong> above to explore synced portfolio records anytime.
            </p>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Reg. No.</th>
                    <th className="py-3 px-4">Candidate</th>
                    <th className="py-3 px-4">Level</th>
                    <th className="py-3 px-4">CLC / District</th>
                    <th className="py-3 px-4 text-center">Checklist</th>
                    <th className="py-3 px-4">Revalida &amp; Validator</th>
                    <th className="py-3 px-4 text-center">Score</th>
                    <th className="py-3 px-4">Validation Status</th>
                    <th className="py-3 px-4 text-right print:hidden">Evaluate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        No Presentation Portfolio (PPA) candidates registered yet. Click{' '}
                        <strong>Register PPA Candidate</strong> to enroll an examinee with exam type{' '}
                        <em>Portfolio Assessment (PPA)</em>.
                      </td>
                    </tr>
                  ) : (
                    filteredCandidates.map((cand) => {
                      const ev = evaluations[cand.id] || DEFAULT_EVAL;
                      const doneDocs = [
                        ev.workSamples,
                        ev.reflectionJournals,
                        ev.rplArtifacts,
                        ev.facilitatorAttestation
                      ].filter(Boolean).length;
                      return (
                        <tr key={cand.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-4 font-mono text-[11px] font-bold text-[#002B6D] whitespace-nowrap">
                            {cand.registrationNo}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{cand.fullName}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {cand.lrn || 'No LRN'}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                            {cand.assessmentLevel}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800 max-w-[190px] truncate">
                              {cand.clcName}
                            </div>
                            <div className="text-[10px] text-slate-500">{cand.district}</div>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                doneDocs === 4
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              <ClipboardCheck className="w-3 h-3" />
                              {doneDocs}/4
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-700 flex items-center gap-1 text-[11px]">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {ev.revalidaDate || 'TBA'}
                            </div>
                            {ev.validatorName && (
                              <div className="text-[10px] text-slate-500">{ev.validatorName}</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center font-bold text-slate-800">
                            {ev.portfolioScore || '—'}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getEvalStatusBadge(
                                ev.validationStatus
                              )}`}
                            >
                              {ev.validationStatus === 'Validated / Passed' ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              {ev.validationStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                            <button
                              type="button"
                              onClick={() => openEvalModal(cand)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-700 text-purple-800 hover:text-white border border-purple-200 text-[10px] font-bold transition cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Evaluate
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
        )
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 w-10">#</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">LRN</th>
                  <th className="py-3 px-4">Program Completed</th>
                  <th className="py-3 px-4">School Year</th>
                  <th className="py-3 px-4">Portfolio Cert. No.</th>
                  <th className="py-3 px-4">Community Learning Center</th>
                  <th className="py-3 px-4">Date &amp; Place</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isSyncing && historicalPPA.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-purple-700" />
                      Syncing historical Presentation Portfolio Assessment records…
                    </td>
                  </tr>
                ) : filteredHistorical.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No historical Presentation Portfolio records match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredHistorical.slice(0, 200).map((r, idx) => (
                    <tr key={`${r.recordId || idx}-${idx}`} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900">
                          {r.completeName || [r.surname, r.firstName, r.middleName].filter(Boolean).join(', ')}
                        </div>
                        <div className="text-[10px] text-slate-400">{r.gender || ''}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {r.lrn || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        {r.programCompleted || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-700 whitespace-nowrap">
                        {r.schoolYear || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-purple-800 whitespace-nowrap">
                        {r.portfolioCertificateNumber || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 max-w-[210px] truncate" title={r.communityLearningCenter || ''}>
                        {r.communityLearningCenter || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-[11px] text-slate-500">
                        <div>{r.dateOfAssessment || '—'}</div>
                        {r.placeOfAssessment && (
                          <div className="text-[10px] text-slate-400 truncate max-w-[160px]">
                            {r.placeOfAssessment}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {filteredHistorical.length > 200 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 text-center">
              Showing first 200 of {filteredHistorical.length.toLocaleString()} historical PPA records. Use search or School Year filter to narrow results, or Export CSV for the full set.
            </div>
          )}
        </div>
      )}

      {/* Evaluate Candidate Portfolio Modal */}
      {editingCandidate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-purple-800 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black">Evaluate Presentation Portfolio</h3>
                <p className="text-[11px] text-purple-200 truncate">
                  {editingCandidate.fullName} • {editingCandidate.registrationNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCandidate(null)}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={saveEval} className="p-5 space-y-4 text-xs">
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-slate-700">Portfolio Components Checklist</p>
                {[
                  { key: 'workSamples' as const, label: 'Work Samples (Learning Strands 1–6)' },
                  { key: 'reflectionJournals' as const, label: 'Reflection Journals' },
                  { key: 'rplArtifacts' as const, label: 'RPL Artifacts / Prior Learning Proofs' },
                  { key: 'facilitatorAttestation' as const, label: 'Facilitator Attestation & Sign-Off' }
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-purple-50/40"
                  >
                    <input
                      type="checkbox"
                      checked={draftEval[item.key]}
                      onChange={(e) =>
                        setDraftEval((p) => ({ ...p, [item.key]: e.target.checked }))
                      }
                      className="accent-purple-700 w-4 h-4"
                    />
                    <span className="font-semibold text-slate-800">{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Validation Status
                  </label>
                  <select
                    value={draftEval.validationStatus}
                    onChange={(e) =>
                      setDraftEval((p) => ({
                        ...p,
                        validationStatus: e.target.value as PPAValidationStatus
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-purple-700 focus:outline-none"
                  >
                    <option value="Not Submitted">Not Submitted</option>
                    <option value="Under Review">Under Review</option>
                    <option value="For Revalida">For Revalida</option>
                    <option value="Validated / Passed">Validated / Passed</option>
                    <option value="Needs Revision">Needs Revision</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Portfolio Score / Rating
                  </label>
                  <input
                    type="text"
                    value={draftEval.portfolioScore}
                    onChange={(e) => setDraftEval((p) => ({ ...p, portfolioScore: e.target.value }))}
                    placeholder="e.g., 92 / Passed"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-purple-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Revalida / Oral Check Date
                  </label>
                  <input
                    type="date"
                    value={draftEval.revalidaDate}
                    onChange={(e) => setDraftEval((p) => ({ ...p, revalidaDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-purple-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Validator Name
                  </label>
                  <input
                    type="text"
                    value={draftEval.validatorName}
                    onChange={(e) => setDraftEval((p) => ({ ...p, validatorName: e.target.value }))}
                    placeholder="Division / District Validator"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-purple-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Evaluation Remarks / Feedback
                </label>
                <textarea
                  rows={2}
                  value={draftEval.notes}
                  onChange={(e) => setDraftEval((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Optional strengths, required revisions, or revalida notes..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-purple-700 focus:outline-none resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingCandidate(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold cursor-pointer"
                >
                  Save Evaluation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AEPresentationPortfolioTab;
