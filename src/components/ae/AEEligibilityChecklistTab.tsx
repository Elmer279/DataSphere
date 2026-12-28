/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  Calculator,
  Printer,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Monitor,
  FolderCheck,
  FileText
} from 'lucide-react';
import { AEAssessmentLevel } from '../../types';
import { safeSetJSON } from '../../utils/safeStorage';

const CHECKLIST_STORAGE_KEY = 'tcsd_ae_doc_checklist_v1';

interface DocRequirement {
  id: string;
  label: string;
  description: string;
  requiredFor: AEAssessmentLevel[];
}

const DOC_REQUIREMENTS: DocRequirement[] = [
  {
    id: 'psa-birth',
    label: 'PSA / NSO Birth Certificate (or LCR Copy)',
    description: 'Confirms legal name and age eligibility for the target A&E assessment level.',
    requiredFor: ['A&E Elementary', 'A&E Junior High School', 'A&E Senior High School']
  },
  {
    id: 'valid-id',
    label: 'Valid Government, Barangay, or School ID',
    description: 'Presented during registration verification and on examination day.',
    requiredFor: ['A&E Elementary', 'A&E Junior High School', 'A&E Senior High School']
  },
  {
    id: 'id-photos',
    label: 'Two (2) Recent 2×2 ID Photos (white background)',
    description: 'Attached to the official A&E Registration Form and Admission Slip.',
    requiredFor: ['A&E Elementary', 'A&E Junior High School', 'A&E Senior High School']
  },
  {
    id: 'lrn-lis',
    label: 'Verified Learner Reference Number (LRN / LIS Profile)',
    description: 'Matched against the DepEd Learner Information System (LIS) database.',
    requiredFor: ['A&E Elementary', 'A&E Junior High School', 'A&E Senior High School']
  },
  {
    id: 'af2-af3',
    label: 'Accomplished AF-2 Enrollment & AF-3 Attendance Records',
    description: 'Confirms active ALS program participation and minimum learning intervention hours.',
    requiredFor: ['A&E Elementary', 'A&E Junior High School', 'A&E Senior High School']
  },
  {
    id: 'sf10-form137',
    label: 'SF10 / Form 137 or Previous Certificate of Completion',
    description: 'Proof of last grade level completed or Elementary/JHS A&E pass certificate.',
    requiredFor: ['A&E Junior High School', 'A&E Senior High School']
  },
  {
    id: 'flt-pis',
    label: 'Functional Literacy Test (FLT) & Individual Learning Agreement',
    description: 'Diagnostic assessment confirming learner readiness for the target A&E level.',
    requiredFor: ['A&E Elementary', 'A&E Junior High School', 'A&E Senior High School']
  },
  {
    id: 'ppa-portfolio',
    label: 'Learning Portfolio & Work Samples (for PPA applicants)',
    description: 'Validated reflection journals, projects, and recognition of prior learning artifacts.',
    requiredFor: ['A&E Elementary', 'A&E Junior High School', 'A&E Senior High School']
  }
];

const LEVEL_RULES: Record<
  AEAssessmentLevel,
  { minAge: number; prerequisite: string; summary: string }
> = {
  'A&E Elementary': {
    minAge: 11,
    prerequisite: 'Did not complete Grade 6 / Elementary education',
    summary: 'Open to out-of-school youth and adults at least 11 years old upon test registration.'
  },
  'A&E Junior High School': {
    minAge: 15,
    prerequisite: 'Elementary graduate or A&E Elementary passer',
    summary: 'Open to learners at least 15 years old seeking Grade 10 Junior High School equivalency.'
  },
  'A&E Senior High School': {
    minAge: 17,
    prerequisite: 'Junior High School completer or A&E JHS passer',
    summary: 'Open to learners at least 17 years old seeking Senior High School equivalency.'
  }
};

export function AEEligibilityChecklistTab() {
  const [targetLevel, setTargetLevel] = useState<AEAssessmentLevel>('A&E Junior High School');
  const [birthDate, setBirthDate] = useState<string>('');
  const [examDate, setExamDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore parse error
    }
    return {};
  });

  useEffect(() => {
    safeSetJSON(CHECKLIST_STORAGE_KEY, checkedIds);
  }, [checkedIds]);

  const ageCheck = useMemo(() => {
    if (!birthDate) return null;
    const dob = new Date(birthDate);
    const ref = examDate ? new Date(examDate) : new Date();
    if (Number.isNaN(dob.getTime()) || Number.isNaN(ref.getTime())) return null;

    let age = ref.getFullYear() - dob.getFullYear();
    const m = ref.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && ref.getDate() < dob.getDate())) age--;

    const rule = LEVEL_RULES[targetLevel];
    return {
      age,
      minAge: rule.minAge,
      eligible: age >= rule.minAge
    };
  }, [birthDate, examDate, targetLevel]);

  const visibleDocs = useMemo(
    () => DOC_REQUIREMENTS.filter((d) => d.requiredFor.includes(targetLevel)),
    [targetLevel]
  );

  const completedCount = visibleDocs.filter((d) => checkedIds[d.id]).length;
  const pct = visibleDocs.length > 0 ? Math.round((completedCount / visibleDocs.length) * 100) : 0;

  const toggleDoc = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Age Eligibility Calculator */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#002B6D]" />
              Age &amp; Level Eligibility Checker
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Quickly screen examinee age eligibility against DepEd A&amp;E target level thresholds.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Target Assessment Level
              </label>
              <select
                value={targetLevel}
                onChange={(e) => setTargetLevel(e.target.value as AEAssessmentLevel)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold focus:border-[#002B6D] focus:outline-none"
              >
                <option value="A&E Elementary">A&amp;E Elementary (min. age 11)</option>
                <option value="A&E Junior High School">A&amp;E Junior High School (min. age 15)</option>
                <option value="A&E Senior High School">A&amp;E Senior High School (min. age 17)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Examinee Date of Birth
              </label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#002B6D] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Reference Assessment Date
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#002B6D] focus:outline-none"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <p className="font-bold text-slate-800">Prerequisite Note</p>
            <p className="text-slate-600">{LEVEL_RULES[targetLevel].prerequisite}</p>
            <p className="text-[11px] text-slate-500">{LEVEL_RULES[targetLevel].summary}</p>
          </div>

          {ageCheck && (
            <div
              className={`p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
                ageCheck.eligible
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {ageCheck.eligible ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-black text-sm">
                  {ageCheck.eligible ? 'Age Eligible' : 'Below Minimum Age'}
                </p>
                <p className="mt-0.5">
                  Computed age on test date: <strong>{ageCheck.age} yrs old</strong> (minimum for{' '}
                  {targetLevel} is <strong>{ageCheck.minAge} yrs old</strong>).
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Documentary Requirements Checklist */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#002B6D]" />
                Documentary Requirements Checklist ({targetLevel})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Use this pre-screening checklist when verifying an examinee&rsquo;s folder prior to A&amp;E registration approval.
              </p>
            </div>
            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setCheckedIds({})}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Checklist
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-700">
                Verification Readiness: {completedCount} / {visibleDocs.length} documents
              </span>
              <span className={pct === 100 ? 'text-emerald-700' : 'text-[#002B6D]'}>{pct}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  pct === 100 ? 'bg-emerald-500' : 'bg-[#002B6D]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {visibleDocs.map((doc) => {
              const checked = Boolean(checkedIds[doc.id]);
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => toggleDoc(doc.id)}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition cursor-pointer ${
                    checked ? 'bg-emerald-50/60 hover:bg-emerald-50' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold ${
                        checked ? 'text-emerald-900 line-through decoration-emerald-400' : 'text-slate-900'
                      }`}
                    >
                      {doc.label}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{doc.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Assessment Modalities Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#002B6D] flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-black text-slate-900">Paper-Based Test (PBT)</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Standardized printed test booklets and machine-scannable answer sheets administered in designated DepEd testing centers across Tarlac City.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
          <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-800 flex items-center justify-center">
            <Monitor className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-black text-slate-900">Computer-Based Test (CBT)</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Digital examination modality conducted in computer laboratories with reliable LAN/power backup and verified examinee login credentials.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-800 flex items-center justify-center">
            <FolderCheck className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-black text-slate-900">Portfolio Assessment (PPA)</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Presentation and evaluation of documented learner work samples, journals, and recognition of prior learning (RPL) artifacts by division validators.
          </p>
        </div>
      </div>
    </div>
  );
}
