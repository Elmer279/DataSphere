/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FileText,
  Printer,
  Download,
  Search,
  Award,
  CheckCircle,
  Calendar,
  Building,
  User,
  ShieldCheck,
  FileSpreadsheet,
  Layers,
  Users,
  Clock,
  ExternalLink,
  ChevronRight,
  Filter,
  X
} from 'lucide-react';
import { PasserDetailedRecord } from './TcsdAlsListOfPassersView';
import { LearningCenter } from '../types';
import { formatSignatoryName } from '../data/clcDetailsData';

interface TcsdAlsDocumentsAndReportsViewProps {
  passerList: PasserDetailedRecord[];
  learningCenters?: LearningCenter[];
  onNavigateToTable?: () => void;
  initialSearchQuery?: string;
  initialSelectedPasser?: PasserDetailedRecord | null;
}

type ReportType = 'division_transmittal' | 'longitudinal_report' | 'master_annex' | 'verification_slip';

function matchesReportPasserQuery(p: PasserDetailedRecord, rawQuery: string): boolean {
  const raw = rawQuery.toLowerCase().trim();
  if (!raw) return true;

  if (raw.includes(',')) {
    const parts = raw.split(',').map(part => part.trim());
    const qSurname = parts[0] || '';
    const qFirst = parts[1] || '';
    const qMiddle = parts[2] || '';

    const surname = (p.surname || '').toLowerCase();
    const firstName = (p.firstName || '').toLowerCase();
    const middleName = (p.middleName || '').toLowerCase();
    const firstAndMiddle = `${firstName} ${middleName}`.trim();

    const matchSurname = !qSurname || surname.includes(qSurname);
    const matchFirst = !qFirst || (qMiddle ? firstName.includes(qFirst) : (firstName.includes(qFirst) || firstAndMiddle.includes(qFirst)));
    const matchMiddle = !qMiddle || middleName.includes(qMiddle);
    return matchSurname && matchFirst && matchMiddle;
  }

  const tokens = raw.split(/\s+/).filter(Boolean);
  const combinedName = `${(p.surname || '').toLowerCase()} ${(p.firstName || '').toLowerCase()} ${(p.middleName || '').toLowerCase()} ${(p.completeName || '').toLowerCase()}`.trim();
  const matchesTokens = tokens.length > 0 && tokens.every(t => combinedName.includes(t));
  const matchesIds =
    (p.lrn || '').toLowerCase().includes(raw) ||
    (p.recordId || '').toLowerCase().includes(raw) ||
    (p.qrCode || p.barcode || '').toLowerCase().includes(raw) ||
    (p.portfolioCertificateNumber || '').toLowerCase().includes(raw);

  return matchesTokens || matchesIds;
}

export function TcsdAlsDocumentsAndReportsView({
  passerList,
  learningCenters = [],
  onNavigateToTable,
  initialSearchQuery = '',
  initialSelectedPasser = null
}: TcsdAlsDocumentsAndReportsViewProps) {
  const [selectedReportType, setSelectedReportType] = useState<ReportType>('division_transmittal');
  const [selectedPasserId, setSelectedPasserId] = useState<string>(initialSelectedPasser?.recordId || '');
  const [passerSearchQuery, setPasserSearchQuery] = useState<string>(initialSearchQuery || '');
  const [filterSchoolYear, setFilterSchoolYear] = useState<string>('all');
  const [filterProgram, setFilterProgram] = useState<string>('all');

  useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setPasserSearchQuery(initialSearchQuery);
    }
    if (initialSelectedPasser?.recordId) {
      setSelectedPasserId(initialSelectedPasser.recordId);
    } else if (!initialSearchQuery) {
      setSelectedPasserId('');
    }
  }, [initialSearchQuery, initialSelectedPasser?.recordId]);

  const printAreaRef = useRef<HTMLDivElement>(null);

  // Distinct School Years and Programs
  const distinctSchoolYears = useMemo(() => {
    const set = new Set<string>();
    passerList.forEach(p => {
      if (p.schoolYear && p.schoolYear.trim()) set.add(p.schoolYear.trim());
    });
    return Array.from(set).sort().reverse();
  }, [passerList]);

  const distinctPrograms = useMemo(() => {
    const set = new Set<string>();
    passerList.forEach(p => {
      if (p.programCompleted && p.programCompleted.trim()) set.add(p.programCompleted.trim());
    });
    return Array.from(set).sort();
  }, [passerList]);

  // Filtered Passers for search selector
  const searchedPassers = useMemo(() => {
    if (!passerSearchQuery.trim()) return passerList.slice(0, 15);
    return passerList
      .filter(p => matchesReportPasserQuery(p, passerSearchQuery))
      .slice(0, 30);
  }, [passerList, passerSearchQuery]);

  // Selected passer for Verification Slip & active Registry highlight
  const currentPasser: PasserDetailedRecord | null = useMemo(() => {
    if (selectedPasserId) {
      const inSearched = searchedPassers.find(p => p.recordId === selectedPasserId);
      if (inSearched) return inSearched;
      if (!passerSearchQuery.trim()) {
        const found = passerList.find(p => p.recordId === selectedPasserId);
        if (found) return found;
      }
    }
    if (searchedPassers.length > 0) return searchedPassers[0];
    return passerList.length > 0 ? passerList[0] : null;
  }, [passerList, selectedPasserId, searchedPassers, passerSearchQuery]);

  // Filtered dataset for Master Annex / Transmittal
  const filteredAnnexPassers = useMemo(() => {
    return passerList.filter(p => {
      if (filterSchoolYear !== 'all' && (p.schoolYear || '').trim() !== filterSchoolYear) return false;
      if (filterProgram !== 'all' && (p.programCompleted || '').trim() !== filterProgram) return false;
      if (passerSearchQuery.trim() && !matchesReportPasserQuery(p, passerSearchQuery)) return false;
      return true;
    });
  }, [passerList, filterSchoolYear, filterProgram, passerSearchQuery]);

  // Summary statistics for Transmittal & Longitudinal Report
  const reportStats = useMemo(() => {
    const total = filteredAnnexPassers.length;
    let secCount = 0;
    let elemCount = 0;
    let ppaCount = 0;
    let testCount = 0;
    let maleCount = 0;
    let femaleCount = 0;

    filteredAnnexPassers.forEach(p => {
      const prog = (p.programCompleted || '').toLowerCase();
      if (prog.includes('secondary') || prog.includes('junior high') || prog.includes('completer')) {
        secCount++;
      } else if (prog.includes('elementary')) {
        elemCount++;
      }

      const assess = (p.typeOfAssessment || '').toLowerCase();
      if (assess.includes('portfolio') || assess.includes('ppa')) {
        ppaCount++;
      } else {
        testCount++;
      }

      const g = (p.gender || '').toLowerCase();
      if (g.startsWith('f') || g.includes('female')) {
        femaleCount++;
      } else {
        maleCount++;
      }
    });

    return {
      total,
      secCount,
      elemCount,
      ppaCount,
      testCount,
      maleCount,
      femaleCount,
      malePct: total > 0 ? ((maleCount / total) * 100).toFixed(1) : '0',
      femalePct: total > 0 ? ((femaleCount / total) * 100).toFixed(1) : '0'
    };
  }, [filteredAnnexPassers]);

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  // Export Annex Table to CSV
  const handleExportAnnexCSV = () => {
    if (filteredAnnexPassers.length === 0) return;
    const headers = [
      "No.",
      "Record ID",
      "LRN",
      "Surname",
      "First Name",
      "Middle Name",
      "Gender",
      "Program Completed",
      "School Year",
      "Type of Assessment",
      "Certificate Number",
      "Community Learning Center",
      "Document Control No."
    ];

    const rows = filteredAnnexPassers.map((p, idx) => [
      idx + 1,
      `"${p.recordId || ''}"`,
      `"${p.lrn || ''}"`,
      `"${p.surname || ''}"`,
      `"${p.firstName || ''}"`,
      `"${p.middleName || ''}"`,
      `"${p.gender || ''}"`,
      `"${p.programCompleted || ''}"`,
      `"${p.schoolYear || ''}"`,
      `"${p.typeOfAssessment || ''}"`,
      `"${p.portfolioCertificateNumber || ''}"`,
      `"${p.communityLearningCenter || ''}"`,
      `"${p.documentControlNo || ''}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `TCSD_ALS_Passers_Official_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full flex flex-col gap-6 font-sans text-slate-800 pb-12 animate-fade-in">
      {/* Print Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #official-print-document, #official-print-document * {
            visibility: visible;
          }
          #official-print-document {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 20px;
            background: white !important;
            color: black !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-blue-800/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 no-print">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-600/30 border border-blue-400/40 text-blue-200 flex items-center justify-center shrink-0 shadow-inner">
            <FileSpreadsheet className="w-7 h-7 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold tracking-tight text-white">
                ALS Form 5 (AF-5) &amp; Transmittal Reports Hub
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                DepEd AF-5 Certified
              </span>
            </div>
            <p className="text-xs text-blue-200/80 mt-1 max-w-2xl">
              Official DepEd ALS Form 5 (AF-5) Masterlist of Certified Passers, Division Memorandum Transmittals, and Demographic Assessment Outcomes for TCSD.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 self-end md:self-center shrink-0">
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
            title="Print the active official document"
          >
            <Printer className="w-4 h-4" />
            <span>Print Official Document</span>
          </button>

          {onNavigateToTable && (
            <button
              type="button"
              onClick={onNavigateToTable}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition flex items-center gap-2 cursor-pointer"
            >
              <Award className="w-4 h-4 text-amber-300" />
              <span>Back to Master Table</span>
            </button>
          )}
        </div>
      </div>

      {/* Template Selector Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <FileSpreadsheet className="w-4 h-4 text-blue-700" />
          <span>Select Document / Report Type:</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSelectedReportType('division_transmittal')}
            className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
              selectedReportType === 'division_transmittal'
                ? 'bg-white text-blue-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            1. Division Master Transmittal
          </button>
          <button
            type="button"
            onClick={() => setSelectedReportType('longitudinal_report')}
            className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
              selectedReportType === 'longitudinal_report'
                ? 'bg-white text-blue-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            2. Longitudinal Outcomes Report
          </button>
          <button
            type="button"
            onClick={() => setSelectedReportType('master_annex')}
            className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
              selectedReportType === 'master_annex'
                ? 'bg-white text-blue-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            3. Master Registry Transmittal Annex
          </button>
          <button
            type="button"
            onClick={() => setSelectedReportType('verification_slip')}
            className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
              selectedReportType === 'verification_slip'
                ? 'bg-white text-blue-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            4. Verification Slip
          </button>
        </div>
      </div>

      {/* Contextual Toolbar depending on Report Type */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs no-print">
        {selectedReportType === 'verification_slip' && (
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={passerSearchQuery}
                onChange={(e) => {
                  setPasserSearchQuery(e.target.value);
                  setSelectedPasserId('');
                }}
                placeholder="Search passer by Surname, First Name, or LRN to generate verification slip..."
                className="w-full pl-9 pr-8 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50 hover:bg-white transition"
              />
              {passerSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setPasserSearchQuery('');
                    setSelectedPasserId('');
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick Picker dropdown from searched results */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 shrink-0">Active Learner:</span>
              <select
                value={selectedPasserId || (currentPasser?.recordId || '')}
                onChange={(e) => setSelectedPasserId(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[280px] truncate"
              >
                {searchedPassers.map(p => (
                  <option key={p.recordId} value={p.recordId}>
                    {p.surname}, {p.firstName} {p.middleName || ''} ({p.lrn || p.recordId})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {(selectedReportType === 'division_transmittal' || selectedReportType === 'master_annex') && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[240px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={passerSearchQuery}
                    onChange={(e) => {
                      setPasserSearchQuery(e.target.value);
                      setSelectedPasserId('');
                    }}
                    placeholder="Filter by learner name or LRN..."
                    className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 hover:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  {passerSearchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setPasserSearchQuery('');
                        setSelectedPasserId('');
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">School Year:</span>
                  <select
                    value={filterSchoolYear}
                    onChange={(e) => setFilterSchoolYear(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="all">All School Years ({passerList.length.toLocaleString()} total)</option>
                    {distinctSchoolYears.map(sy => (
                      <option key={sy} value={sy}>{sy}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Program Level:</span>
                  <select
                    value={filterProgram}
                    onChange={(e) => setFilterProgram(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[220px] truncate"
                  >
                    <option value="all">All Programs</option>
                    {distinctPrograms.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium">
                  Showing <strong>{filteredAnnexPassers.length.toLocaleString()}</strong> certified passers
                </span>
              </div>
            </div>

            {passerSearchQuery.trim() && currentPasser && (
              <div className="px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
                <span>
                  Synced Registry Search: <strong>{currentPasser.surname}, {currentPasser.firstName} {currentPasser.middleName || ''}</strong> ({currentPasser.lrn || currentPasser.recordId})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedReportType('verification_slip')}
                  className="px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-semibold text-[11px] transition cursor-pointer"
                >
                  Open Verification Slip
                </button>
              </div>
            )}
          </div>
        )}

        {selectedReportType === 'longitudinal_report' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>Historical analysis covering all <strong>{distinctSchoolYears.length}</strong> recorded school years (2008 &ndash; 2025).</span>
            <div className="flex items-center gap-3">
              {passerSearchQuery.trim() && currentPasser && (
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-semibold">
                  Searched: {currentPasser.surname}, {currentPasser.firstName} {currentPasser.middleName || ''}
                </span>
              )}
              <span className="font-semibold text-blue-700">Total Validated Passers: {passerList.length.toLocaleString()}</span>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================= */}
      {/* PRINTABLE OFFICIAL DOCUMENT CONTAINER                          */}
      {/* ============================================================= */}
      <div
        id="official-print-document"
        ref={printAreaRef}
        className="bg-white rounded-2xl border border-slate-200 shadow-md p-8 md:p-12 text-slate-900 max-w-5xl mx-auto w-full transition-all"
      >
        {/* DepEd Official Header */}
        <div className="text-center pb-6 border-b-2 border-slate-900 space-y-1">
          <p className="text-[11px] font-serif uppercase tracking-widest text-slate-600">Republic of the Philippines</p>
          <p className="text-base font-serif font-bold uppercase tracking-wider text-slate-900">Department of Education</p>
          <p className="text-xs font-serif text-slate-700">Region III &bull; Central Luzon</p>
          <p className="text-sm font-serif font-bold uppercase tracking-wide text-slate-900">Schools Division of Tarlac City</p>
          <p className="text-xs font-serif text-slate-700">Curriculum Implementation Division (CID) &bull; Alternative Learning System</p>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* TEMPLATE 1: OFFICIAL VERIFICATION SLIP                        */}
        {/* ------------------------------------------------------------- */}
        {selectedReportType === 'verification_slip' && currentPasser && (
          <div className="pt-8 space-y-8 animate-fade-in">
            <div className="text-center space-y-1">
              <h3 className="text-lg font-serif font-extrabold uppercase tracking-wide text-slate-900">
                Official ALS Rating &amp; Completion Verification Slip
              </h3>
              <p className="text-xs text-slate-500 font-serif italic">
                DepEd Order No. 27, s. 2022 &bull; Alternative Learning System (ALS) Certification
              </p>
            </div>

            {/* Control & Tracking Bar */}
            <div className="p-3 bg-slate-50 border border-slate-300 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <div>
                <span className="text-slate-500">Record ID:</span>{' '}
                <strong className="text-slate-900">{currentPasser.recordId || 'REC-TCSD-ALS'}</strong>
              </div>
              <div>
                <span className="text-slate-500">QR Code:</span>{' '}
                <strong className="text-slate-900">{currentPasser.qrCode || currentPasser.barcode || 'N/A'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Document Control No:</span>{' '}
                <strong className="text-blue-900 font-bold">{currentPasser.documentControlNo || 'DCN-PENDING'}</strong>
              </div>
            </div>

            {/* Learner & Assessment Particulars Grid */}
            <div className="border border-slate-300 rounded-xl overflow-hidden divide-y divide-slate-200 text-xs">
              <div className="bg-slate-100 px-4 py-2 font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                I. Learner Identification
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-4 space-y-2">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Learner Complete Name</span>
                    <span className="text-base font-bold text-slate-900">
                      {currentPasser.surname}, {currentPasser.firstName} {currentPasser.middleName || ''} {currentPasser.middleInitial ? `(${currentPasser.middleInitial})` : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Learner Reference No. (LRN)</span>
                      <span className="font-mono font-bold text-slate-900">{currentPasser.lrn || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Gender</span>
                      <span className="font-medium text-slate-900">{currentPasser.gender || 'N/A'}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Date of Birth</span>
                    <span className="font-medium text-slate-900">{currentPasser.birthdate || 'Not Indicated'}</span>
                  </div>
                  <div className="pt-2">
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Curriculum Framework</span>
                    <span className="font-medium text-slate-900">{currentPasser.curriculum || 'ALS K-to-12 Basic Education Curriculum'}</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-100 px-4 py-2 font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                II. Academic Completion &amp; Assessment Details
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-4 space-y-2">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Program Completed</span>
                    <span className="text-sm font-bold text-blue-950">{currentPasser.programCompleted || 'ALS Secondary Level'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">School Year</span>
                    <span className="font-bold text-slate-900">{currentPasser.schoolYear || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Type of Assessment</span>
                    <span className="font-medium text-slate-900">{currentPasser.typeOfAssessment || 'Accreditation & Equivalency Test'}</span>
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Portfolio Certificate Number</span>
                    <span className="font-mono font-bold text-slate-900">{currentPasser.portfolioCertificateNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Community Learning Center (CLC)</span>
                    <span className="font-medium text-slate-900">{currentPasser.communityLearningCenter || 'Tarlac City CLC'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Assessment Venue &amp; Date</span>
                    <span className="font-medium text-slate-900">
                      {currentPasser.placeOfAssessment || 'Tarlac City'} &bull; {currentPasser.dateOfAssessment || 'N/A'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-100 px-4 py-2 font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                III. Verification Status &amp; Sign-Off
              </div>
              <div className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">Official Remarks</span>
                  <span className="text-sm font-bold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    {currentPasser.remarks || 'Certified Passer'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">Date Accomplished</span>
                  <span className="font-medium text-slate-900">{currentPasser.dateAccomplished || new Date().toISOString().split('T')[0]}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">Issued To</span>
                  <span className="font-medium text-slate-900">{currentPasser.issuedTo || currentPasser.firstName + ' ' + currentPasser.surname}</span>
                </div>
              </div>
            </div>

            {/* Official Signatures */}
            <div className="pt-12 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="space-y-1">
                <p className="font-bold text-slate-900 tracking-wider border-b border-slate-900 pb-1 mx-8">
                  {formatSignatoryName(currentPasser.verifiedBy || 'ELMER V. FABROS')}
                </p>
                <p className="text-[11px] text-slate-600">Education Program Specialist II - ALS</p>
                <p className="text-[10px] text-slate-500">Division ALS Focal Person</p>
              </div>

              <div className="space-y-1">
                <p className="font-bold text-slate-900 uppercase tracking-wider border-b border-slate-900 pb-1 mx-8">
                  DR. MARIA CELINA L. VEGA
                </p>
                <p className="text-[11px] text-slate-600">Chief, Curriculum Implementation Division (CID)</p>
                <p className="text-[10px] text-slate-500">Schools Division of Tarlac City</p>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TEMPLATE 2: DIVISION MASTER TRANSMITTAL REPORT                */}
        {/* ------------------------------------------------------------- */}
        {selectedReportType === 'division_transmittal' && (
          <div className="pt-8 space-y-6 animate-fade-in">
            <div className="text-center space-y-1">
              <h3 className="text-base font-serif font-extrabold uppercase tracking-wide text-slate-900">
                Division Memorandum Transmittal &amp; Accomplishment Report
              </h3>
              <p className="text-xs text-slate-600 font-serif">
                Consolidated Master Registry of Certified ALS Passers &bull; {filterSchoolYear === 'all' ? 'All School Years' : filterSchoolYear}
              </p>
            </div>

            {/* Memorandum Header Particulars */}
            <div className="border-t border-b border-slate-300 py-3 text-xs space-y-1 font-serif">
              <div className="flex gap-4">
                <span className="w-24 font-bold uppercase text-slate-700">FOR:</span>
                <span className="font-bold text-slate-900">THE SCHOOLS DIVISION SUPERINTENDENT</span>
              </div>
              <div className="flex gap-4">
                <span className="w-24 font-bold uppercase text-slate-700">ATTN:</span>
                <span className="text-slate-800">REGIONAL DIRECTOR, DEPED REGION III</span>
              </div>
              <div className="flex gap-4">
                <span className="w-24 font-bold uppercase text-slate-700">FROM:</span>
                <span className="text-slate-800">CID &ndash; Alternative Learning System (ALS) Program Management Unit</span>
              </div>
              <div className="flex gap-4">
                <span className="w-24 font-bold uppercase text-slate-700">SUBJECT:</span>
                <span className="font-bold text-slate-900">Official Master Transmittal of Certified A&amp;E and PPA Passers</span>
              </div>
              <div className="flex gap-4">
                <span className="w-24 font-bold uppercase text-slate-700">DATE:</span>
                <span className="text-slate-800">{new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
              </div>
              {passerSearchQuery.trim() && currentPasser && (
                <div className="flex gap-4">
                  <span className="w-24 font-bold uppercase text-blue-800">PASSER:</span>
                  <span className="font-bold text-blue-950">
                    {currentPasser.surname}, {currentPasser.firstName} {currentPasser.middleName || ''} &bull; LRN: {currentPasser.lrn || currentPasser.recordId}
                  </span>
                </div>
              )}
            </div>

            {/* Executive Summary Narrative */}
            <div className="text-xs text-slate-700 leading-relaxed space-y-3 font-serif">
              <p>
                1. Respectfully transmitted herewith is the official master registry of certified completers and passers under the Alternative Learning System (ALS) of the Schools Division of Tarlac City, verified in compliance with existing DepEd guidelines and standards.
              </p>
              <p>
                2. A total of <strong className="text-slate-900">{reportStats.total.toLocaleString()} certified passers</strong> are officially confirmed for the selected period ({filterSchoolYear === 'all' ? 'Comprehensive Registry' : filterSchoolYear}), representing successful candidates who satisfied either the Accreditation and Equivalency (A&amp;E) Standardized Test or the Presentation Portfolio Assessment (PPA) validation scheme.
              </p>
            </div>

            {/* Statistical Matrix Table */}
            <div className="border border-slate-300 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100 font-bold text-slate-800 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5 border-b border-r border-slate-300">Category Indicator</th>
                    <th className="px-4 py-2.5 border-b border-r border-slate-300 text-center">Certified Passers</th>
                    <th className="px-4 py-2.5 border-b border-slate-300 text-center">% Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-4 py-2 border-r border-slate-200 font-medium">Secondary Level / Junior High School Completers</td>
                    <td className="px-4 py-2 border-r border-slate-200 text-center font-mono font-bold text-slate-900">{reportStats.secCount.toLocaleString()}</td>
                    <td className="px-4 py-2 text-center font-mono">{reportStats.total > 0 ? ((reportStats.secCount / reportStats.total) * 100).toFixed(1) : 0}%</td>
                  </tr>
                  <tr className="bg-slate-50/50">
                    <td className="px-4 py-2 border-r border-slate-200 font-medium">Elementary Level Graduates</td>
                    <td className="px-4 py-2 border-r border-slate-200 text-center font-mono font-bold text-slate-900">{reportStats.elemCount.toLocaleString()}</td>
                    <td className="px-4 py-2 text-center font-mono">{reportStats.total > 0 ? ((reportStats.elemCount / reportStats.total) * 100).toFixed(1) : 0}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 border-r border-slate-200 font-medium">Male Passers</td>
                    <td className="px-4 py-2 border-r border-slate-200 text-center font-mono font-bold text-blue-800">{reportStats.maleCount.toLocaleString()}</td>
                    <td className="px-4 py-2 text-center font-mono">{reportStats.malePct}%</td>
                  </tr>
                  <tr className="bg-slate-50/50">
                    <td className="px-4 py-2 border-r border-slate-200 font-medium">Female Passers</td>
                    <td className="px-4 py-2 border-r border-slate-200 text-center font-mono font-bold text-rose-800">{reportStats.femaleCount.toLocaleString()}</td>
                    <td className="px-4 py-2 text-center font-mono">{reportStats.femalePct}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 border-r border-slate-200 font-medium">Presentation Portfolio Assessment (PPA)</td>
                    <td className="px-4 py-2 border-r border-slate-200 text-center font-mono font-bold text-amber-900">{reportStats.ppaCount.toLocaleString()}</td>
                    <td className="px-4 py-2 text-center font-mono">{reportStats.total > 0 ? ((reportStats.ppaCount / reportStats.total) * 100).toFixed(1) : 0}%</td>
                  </tr>
                  <tr className="bg-slate-50/50">
                    <td className="px-4 py-2 border-r border-slate-200 font-medium">A&amp;E Standardized Pen-and-Paper Test</td>
                    <td className="px-4 py-2 border-r border-slate-200 text-center font-mono font-bold text-purple-900">{reportStats.testCount.toLocaleString()}</td>
                    <td className="px-4 py-2 text-center font-mono">{reportStats.total > 0 ? ((reportStats.testCount / reportStats.total) * 100).toFixed(1) : 0}%</td>
                  </tr>
                </tbody>
                <tfoot className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                  <tr>
                    <td className="px-4 py-2.5 border-r border-slate-300">Total Validated Passers in Transmittal</td>
                    <td className="px-4 py-2.5 border-r border-slate-300 text-center font-mono text-base font-extrabold text-blue-950">{reportStats.total.toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-center font-mono">100.0%</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Sign-off */}
            <div className="pt-10 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="space-y-1">
                <p className="font-bold text-slate-900 uppercase tracking-wider border-b border-slate-900 pb-1 mx-8">
                  ELMER V. FABROS
                </p>
                <p className="text-[11px] text-slate-600">Education Program Specialist II - ALS</p>
                <p className="text-[10px] text-slate-500">Transmittal Prepared By</p>
              </div>

              <div className="space-y-1">
                <p className="font-bold text-slate-900 uppercase tracking-wider border-b border-slate-900 pb-1 mx-8">
                  DR. MARIA CELINA L. VEGA
                </p>
                <p className="text-[11px] text-slate-600">Chief, Curriculum Implementation Division</p>
                <p className="text-[10px] text-slate-500">Official Endorsement</p>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TEMPLATE 3: LONGITUDINAL OUTCOMES REPORT                      */}
        {/* ------------------------------------------------------------- */}
        {selectedReportType === 'longitudinal_report' && (
          <div className="pt-8 space-y-6 animate-fade-in">
            <div className="text-center space-y-1">
              <h3 className="text-base font-serif font-extrabold uppercase tracking-wide text-slate-900">
                Longitudinal ALS Passers &amp; Demographic Outcomes Report
              </h3>
              <p className="text-xs text-slate-600 font-serif">
                Multi-Year Analysis of Enrollment Outcomes &bull; SY 2008-2009 to SY 2024-2025
              </p>
            </div>

            <div className="text-xs text-slate-700 leading-relaxed space-y-2 font-serif">
              <p>
                This longitudinal report provides an executive summary of the historical performance of the Alternative Learning System in Tarlac City across <strong>{passerList.length.toLocaleString()} total certified passers</strong>.
              </p>
            </div>

            {/* Longitudinal Summary Table */}
            <div className="border border-slate-300 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100 font-bold text-slate-800 uppercase text-[11px]">
                  <tr>
                    <th className="px-3 py-2.5 border-b border-r border-slate-300 text-center">School Year</th>
                    <th className="px-3 py-2.5 border-b border-r border-slate-300 text-center">Total Passers</th>
                    <th className="px-3 py-2.5 border-b border-r border-slate-300 text-center text-blue-800">Male</th>
                    <th className="px-3 py-2.5 border-b border-slate-300 text-center text-rose-800">Female</th>
                    <th className="px-3 py-2.5 border-b border-slate-300 text-center">Dominant Assessment Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {distinctSchoolYears.slice(0, 12).map((sy, idx) => {
                    const cohort = passerList.filter(p => (p.schoolYear || '').trim() === sy);
                    const males = cohort.filter(p => (p.gender || '').toLowerCase().startsWith('m')).length;
                    const females = cohort.length - males;
                    const ppa = cohort.filter(p => (p.typeOfAssessment || '').toLowerCase().includes('portfolio')).length;
                    const mode = ppa > cohort.length / 2 ? 'Presentation Portfolio (PPA)' : 'A&E Standard Test';

                    return (
                      <tr key={sy} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                        <td className="px-3 py-2 border-r border-slate-200 font-bold text-slate-900 text-center">{sy}</td>
                        <td className="px-3 py-2 border-r border-slate-200 text-center font-mono font-bold text-slate-900">{cohort.length.toLocaleString()}</td>
                        <td className="px-3 py-2 border-r border-slate-200 text-center font-mono text-blue-700">{males.toLocaleString()}</td>
                        <td className="px-3 py-2 border-r border-slate-200 text-center font-mono text-rose-600">{females.toLocaleString()}</td>
                        <td className="px-3 py-2 text-center text-[11px] text-slate-600 font-medium">{mode}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-8 text-center text-xs">
              <p className="font-bold text-slate-900 uppercase tracking-wider border-b border-slate-900 pb-1 max-w-xs mx-auto">
                OFFICIAL DIVISION ALS REGISTRY
              </p>
              <p className="text-[11px] text-slate-600 mt-1">Verified with DepEd Learner Information System (LIS)</p>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TEMPLATE 4: MASTER REGISTRY TRANSMITTAL ANNEX (BATCH LIST)    */}
        {/* ------------------------------------------------------------- */}
        {selectedReportType === 'master_annex' && (
          <div className="pt-8 space-y-6 animate-fade-in">
            <div className="text-center space-y-1">
              <h3 className="text-base font-serif font-extrabold uppercase tracking-wide text-slate-900">
                Annex A: Master Registry of Certified ALS Passers
              </h3>
              <p className="text-xs text-slate-600 font-serif">
                Official Listing &bull; {filterSchoolYear === 'all' ? 'All School Years' : filterSchoolYear} &bull; {filteredAnnexPassers.length.toLocaleString()} Total Records
              </p>
            </div>

            {/* Printable Table */}
            <div className="border border-slate-300 rounded-xl overflow-x-auto text-[11px]">
              <table className="w-full text-left border-collapse min-w-[750px]">
                <thead className="bg-slate-100 font-bold text-slate-800 uppercase text-[10px]">
                  <tr>
                    <th className="px-2.5 py-2 border-b border-r border-slate-300 text-center">No.</th>
                    <th className="px-3 py-2 border-b border-r border-slate-300">Learner Full Name</th>
                    <th className="px-3 py-2 border-b border-r border-slate-300 text-center">LRN</th>
                    <th className="px-2.5 py-2 border-b border-r border-slate-300 text-center">Gender</th>
                    <th className="px-3 py-2 border-b border-r border-slate-300">Program Completed</th>
                    <th className="px-2.5 py-2 border-b border-r border-slate-300 text-center">SY</th>
                    <th className="px-3 py-2 border-b border-r border-slate-300">CLC Hub</th>
                    <th className="px-2.5 py-2 border-b border-slate-300 text-center">Control No.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredAnnexPassers.slice(0, 100).map((p, idx) => (
                    <tr key={p.recordId || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                      <td className="px-2.5 py-1.5 border-r border-slate-200 text-center text-slate-500 font-mono">{idx + 1}</td>
                      <td className="px-3 py-1.5 border-r border-slate-200 font-semibold text-slate-900">
                        {p.surname}, {p.firstName} {p.middleName || ''}
                      </td>
                      <td className="px-3 py-1.5 border-r border-slate-200 text-center font-mono text-slate-700">{p.lrn || '-'}</td>
                      <td className="px-2.5 py-1.5 border-r border-slate-200 text-center text-slate-700">{p.gender || '-'}</td>
                      <td className="px-3 py-1.5 border-r border-slate-200 text-slate-800">{p.programCompleted || '-'}</td>
                      <td className="px-2.5 py-1.5 border-r border-slate-200 text-center font-medium text-slate-700">{p.schoolYear || '-'}</td>
                      <td className="px-3 py-1.5 border-r border-slate-200 text-slate-700 truncate max-w-[150px]">{p.communityLearningCenter || 'Tarlac City CLC'}</td>
                      <td className="px-2.5 py-1.5 text-center font-mono text-[10px] text-blue-900">{p.documentControlNo || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredAnnexPassers.length > 100 && (
              <p className="text-[11px] text-slate-500 italic text-center no-print">
                Showing first 100 entries for print preview out of {filteredAnnexPassers.length.toLocaleString()} total records.
              </p>
            )}

            <div className="pt-6 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-300">
              <span>DepEd Schools Division of Tarlac City &bull; ALS CID</span>
              <span>Official Registry &bull; Total Passers: {filteredAnnexPassers.length.toLocaleString()}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
