/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { Download, Printer, BarChart3, ShieldAlert } from 'lucide-react';
import { LearningCenter, AETestRegistration } from '../../types';

interface AEDistrictReportTabProps {
  learningCenters: LearningCenter[];
  registrations: AETestRegistration[];
  isSignedIn: boolean;
  onSignIn: () => Promise<void> | void;
}

interface DistrictRow {
  district: string;
  clcCount: number;
  enrolledLearners: number;
  registeredTotal: number;
  elem: number;
  jhs: number;
  shs: number;
  pbt: number;
  cbt: number;
  ppa: number;
  pending: number;
  verified: number;
  scheduled: number;
  completed: number;
  deferred: number;
}

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function AEDistrictReportTab({
  learningCenters,
  registrations,
  isSignedIn,
  onSignIn
}: AEDistrictReportTabProps) {
  const rows: DistrictRow[] = useMemo(() => {
    const map = new Map<string, DistrictRow>();
    const ensure = (dist: string): DistrictRow => {
      const key = dist?.trim() || 'Unassigned District';
      let existing = map.get(key);
      if (!existing) {
        existing = {
          district: key,
          clcCount: 0,
          enrolledLearners: 0,
          registeredTotal: 0,
          elem: 0,
          jhs: 0,
          shs: 0,
          pbt: 0,
          cbt: 0,
          ppa: 0,
          pending: 0,
          verified: 0,
          scheduled: 0,
          completed: 0,
          deferred: 0
        };
        map.set(key, existing);
      }
      return existing;
    };

    learningCenters.forEach((c) => {
      const row = ensure(c.district);
      row.clcCount++;
      row.enrolledLearners += Number(c.totalEnrollees ?? c.enrolled ?? 0);
    });

    registrations.forEach((r) => {
      const row = ensure(r.district);
      row.registeredTotal++;
      if (r.assessmentLevel === 'A&E Elementary') row.elem++;
      else if (r.assessmentLevel === 'A&E Junior High School') row.jhs++;
      else if (r.assessmentLevel === 'A&E Senior High School') row.shs++;

      if (r.examType === 'Paper-Based (PBT)') row.pbt++;
      else if (r.examType === 'Computer-Based (CBT)') row.cbt++;
      else if (r.examType === 'Portfolio Assessment (PPA)') row.ppa++;

      if (r.status === 'Pending') row.pending++;
      else if (r.status === 'Verified') row.verified++;
      else if (r.status === 'Scheduled') row.scheduled++;
      else if (r.status === 'Completed') row.completed++;
      else if (r.status === 'Deferred') row.deferred++;
    });

    return Array.from(map.values()).sort((a, b) => a.district.localeCompare(b.district));
  }, [learningCenters, registrations]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        clcCount: acc.clcCount + r.clcCount,
        enrolledLearners: acc.enrolledLearners + r.enrolledLearners,
        registeredTotal: acc.registeredTotal + r.registeredTotal,
        elem: acc.elem + r.elem,
        jhs: acc.jhs + r.jhs,
        shs: acc.shs + r.shs,
        pbt: acc.pbt + r.pbt,
        cbt: acc.cbt + r.cbt,
        ppa: acc.ppa + r.ppa,
        pending: acc.pending + r.pending,
        verified: acc.verified + r.verified,
        scheduled: acc.scheduled + r.scheduled,
        completed: acc.completed + r.completed,
        deferred: acc.deferred + r.deferred
      }),
      {
        clcCount: 0,
        enrolledLearners: 0,
        registeredTotal: 0,
        elem: 0,
        jhs: 0,
        shs: 0,
        pbt: 0,
        cbt: 0,
        ppa: 0,
        pending: 0,
        verified: 0,
        scheduled: 0,
        completed: 0,
        deferred: 0
      }
    );
  }, [rows]);

  const handleExportCSV = () => {
    const headers = [
      'District',
      'CLCs',
      'Enrolled Learners',
      'Registered Total',
      'A&E Elementary',
      'A&E JHS',
      'A&E SHS',
      'PBT',
      'CBT',
      'PPA',
      'Pending',
      'Verified',
      'Scheduled',
      'Completed',
      'Deferred'
    ];
    const csvRows = rows.map((r) => [
      csvSafeCell(r.district),
      r.clcCount,
      r.enrolledLearners,
      r.registeredTotal,
      r.elem,
      r.jhs,
      r.shs,
      r.pbt,
      r.cbt,
      r.ppa,
      r.pending,
      r.verified,
      r.scheduled,
      r.completed,
      r.deferred
    ]);
    const totalRow = [
      csvSafeCell('TOTAL'),
      totals.clcCount,
      totals.enrolledLearners,
      totals.registeredTotal,
      totals.elem,
      totals.jhs,
      totals.shs,
      totals.pbt,
      totals.cbt,
      totals.ppa,
      totals.pending,
      totals.verified,
      totals.scheduled,
      totals.completed,
      totals.deferred
    ];
    const content = [headers.map(csvSafeCell).join(','), ...csvRows.map((x) => x.join(',')), totalRow.join(',')].join('\n');
    const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TCSD_ALS_AE_District_Summary_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#002B6D]">
            DepEd Region III • Schools Division of Tarlac City • ALS
          </p>
          <h2 className="text-lg font-black text-slate-900 mt-0.5 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#002B6D] print:hidden" />
            Consolidated District Summary Report
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            District-by-district overview of participating CLCs, enrolled learners, and A&amp;E test registrations by level, modality, and status.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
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
            Print Official Report
          </button>
        </div>
      </div>

      {!isSignedIn && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              <strong>Showing CLC baseline only.</strong> Sign in with Google to include live Cloud Firestore examinee registration counts in this summary report.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="px-3.5 py-1.5 rounded-lg bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      )}

      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full min-w-[920px] text-center text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">
              <th className="py-3 px-4 text-left" rowSpan={2}>District</th>
              <th className="py-3 px-2" rowSpan={2}>CLCs</th>
              <th className="py-3 px-2" rowSpan={2}>Enrolled</th>
              <th className="py-3 px-2 bg-blue-50/70 text-[#002B6D]" rowSpan={2}>Registered</th>
              <th className="py-2 px-2 border-l border-slate-200" colSpan={3}>By Level</th>
              <th className="py-2 px-2 border-l border-slate-200" colSpan={3}>By Modality</th>
              <th className="py-2 px-2 border-l border-slate-200" colSpan={5}>By Status</th>
            </tr>
            <tr className="bg-slate-50 border-b border-slate-200 text-[9px] font-bold uppercase text-slate-500">
              <th className="py-1.5 px-2 border-l border-slate-200">Elem</th>
              <th className="py-1.5 px-2">JHS</th>
              <th className="py-1.5 px-2">SHS</th>
              <th className="py-1.5 px-2 border-l border-slate-200">PBT</th>
              <th className="py-1.5 px-2">CBT</th>
              <th className="py-1.5 px-2">PPA</th>
              <th className="py-1.5 px-2 border-l border-slate-200">Pend</th>
              <th className="py-1.5 px-2">Verif</th>
              <th className="py-1.5 px-2">Sched</th>
              <th className="py-1.5 px-2">Comp</th>
              <th className="py-1.5 px-2">Def</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.district} className="hover:bg-slate-50/70">
                <td className="py-2.5 px-4 text-left font-bold text-slate-900">{r.district}</td>
                <td className="py-2.5 px-2 text-slate-700">{r.clcCount}</td>
                <td className="py-2.5 px-2 text-slate-600">{r.enrolledLearners}</td>
                <td className="py-2.5 px-2 bg-blue-50/40 font-black text-[#002B6D]">
                  {r.registeredTotal}
                </td>
                <td className="py-2.5 px-2 border-l border-slate-100 text-slate-700">{r.elem}</td>
                <td className="py-2.5 px-2 text-slate-700">{r.jhs}</td>
                <td className="py-2.5 px-2 text-slate-700">{r.shs}</td>
                <td className="py-2.5 px-2 border-l border-slate-100 text-slate-700">{r.pbt}</td>
                <td className="py-2.5 px-2 text-slate-700">{r.cbt}</td>
                <td className="py-2.5 px-2 text-slate-700">{r.ppa}</td>
                <td className="py-2.5 px-2 border-l border-slate-100 text-amber-700 font-semibold">
                  {r.pending}
                </td>
                <td className="py-2.5 px-2 text-emerald-700 font-semibold">{r.verified}</td>
                <td className="py-2.5 px-2 text-blue-700 font-semibold">{r.scheduled}</td>
                <td className="py-2.5 px-2 text-[#002B6D] font-semibold">{r.completed}</td>
                <td className="py-2.5 px-2 text-rose-700 font-semibold">{r.deferred}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-[#002B6D]/5 border-t-2 border-[#002B6D]/20 font-black text-slate-900">
              <td className="py-3 px-4 text-left">DIVISION TOTAL</td>
              <td className="py-3 px-2">{totals.clcCount}</td>
              <td className="py-3 px-2">{totals.enrolledLearners}</td>
              <td className="py-3 px-2 text-[#002B6D]">{totals.registeredTotal}</td>
              <td className="py-3 px-2 border-l border-slate-200">{totals.elem}</td>
              <td className="py-3 px-2">{totals.jhs}</td>
              <td className="py-3 px-2">{totals.shs}</td>
              <td className="py-3 px-2 border-l border-slate-200">{totals.pbt}</td>
              <td className="py-3 px-2">{totals.cbt}</td>
              <td className="py-3 px-2">{totals.ppa}</td>
              <td className="py-3 px-2 border-l border-slate-200 text-amber-800">{totals.pending}</td>
              <td className="py-3 px-2 text-emerald-800">{totals.verified}</td>
              <td className="py-3 px-2 text-blue-800">{totals.scheduled}</td>
              <td className="py-3 px-2 text-[#002B6D]">{totals.completed}</td>
              <td className="py-3 px-2 text-rose-800">{totals.deferred}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Signatories for official printouts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 pt-8 text-center text-xs">
        <div>
          <p className="text-[10px] font-bold uppercase text-slate-400 text-left mb-6">Prepared by:</p>
          <div className="border-b border-slate-400 h-6" />
          <p className="font-bold text-slate-800 mt-1">Education Program Specialist II (ALS)</p>
          <p className="text-[10px] text-slate-500">Division ALS Focal Person / Testing Coordinator</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase text-slate-400 text-left mb-6">Noted by:</p>
          <div className="border-b border-slate-400 h-6" />
          <p className="font-bold text-slate-800 mt-1">Chief Education Supervisor</p>
          <p className="text-[10px] text-slate-500">Curriculum Implementation Division (CID)</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase text-slate-400 text-left mb-6">Approved by:</p>
          <div className="border-b border-slate-400 h-6" />
          <p className="font-bold text-slate-800 mt-1">Schools Division Superintendent</p>
          <p className="text-[10px] text-slate-500">Schools Division of Tarlac City</p>
        </div>
      </div>
    </div>
  );
}
