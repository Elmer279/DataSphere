/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  CheckCircle2,
  Pencil,
  Calendar,
  MapPin,
  Building2,
  FileCheck2
} from 'lucide-react';
import { AETestRegistration, AERegistrationStatus } from '../../types';

interface AEAdmissionSlipModalProps {
  record: AETestRegistration;
  isBusy: boolean;
  onClose: () => void;
  onQuickVerify: (record: AETestRegistration) => void;
  onEdit: (record: AETestRegistration) => void;
}

function getStatusBadgeClasses(status: AERegistrationStatus): string {
  switch (status) {
    case 'Verified':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Scheduled':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Completed':
      return 'bg-[#002B6D]/10 text-[#002B6D] border-[#002B6D]/25';
    case 'Deferred':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'Pending':
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

export function AEAdmissionSlipModal({
  record,
  isBusy,
  onClose,
  onQuickVerify,
  onEdit
}: AEAdmissionSlipModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    const payload = [
      'TCSD-ALS-AE-SLIP',
      `REG:${record.registrationNo}`,
      `LRN:${record.lrn || 'NA'}`,
      `LVL:${record.assessmentLevel}`,
      `SY:${record.schoolYear}`,
      `STATUS:${record.status}`
    ].join('|');

    QRCode.toDataURL(payload, {
      width: 140,
      margin: 1,
      color: {
        dark: '#002B6D',
        light: '#FFFFFF'
      }
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [record.registrationNo, record.lrn, record.assessmentLevel, record.schoolYear, record.status]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#002B6D] to-[#003a91] text-white flex items-center justify-between print:bg-white print:text-slate-900 print:border-b-2 print:border-slate-800">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-cyan-200 print:text-slate-600">
              Republic of the Philippines • DepEd Region III • Schools Division of Tarlac City
            </p>
            <h2 className="text-base sm:text-lg font-black tracking-tight">
              ALS A&amp;E Test Admission Slip &amp; Registration Verification
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer print:hidden"
            aria-label="Close slip preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Top identity row with photo box + QR */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center text-[9px] font-bold text-slate-400 shrink-0 p-1">
                <span>2×2</span>
                <span>ID PHOTO</span>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Examinee Name
                </p>
                <p className="text-lg font-black text-slate-900 break-words">
                  {record.fullName}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {record.gender}
                  {record.dateOfBirth ? ` • Born ${record.dateOfBirth}` : ''}
                  {record.barangay ? ` • Brgy. ${record.barangay}` : ''}
                </p>
                {record.contactNumber && (
                  <p className="text-[11px] text-slate-500 mt-0.5">Contact: {record.contactNumber}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-black text-[#002B6D] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                    {record.registrationNo}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeClasses(
                      record.status
                    )}`}
                  >
                    {record.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex sm:flex-col items-center gap-1.5 shrink-0">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${record.registrationNo}`}
                  className="w-20 h-20 border border-slate-200 rounded-lg p-1 bg-white"
                />
              ) : (
                <div className="w-20 h-20 border border-slate-200 rounded-lg bg-slate-50" />
              )}
              <span className="text-[9px] font-mono text-slate-400">Scan to Verify</span>
            </div>
          </div>

          {/* Core details grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 col-span-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Learner Reference Number (LRN)</p>
              <p className="font-mono font-bold text-slate-900 mt-0.5">
                {record.lrn || 'Not provided / Pending issuance'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] font-bold uppercase text-slate-400">School Year</p>
              <p className="font-bold text-slate-900 mt-0.5">SY {record.schoolYear}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] font-bold uppercase text-slate-400">Exam Type</p>
              <p className="font-bold text-slate-900 mt-0.5">{record.examType}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 col-span-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Assessment Level</p>
              <p className="font-bold text-[#002B6D] mt-0.5">{record.assessmentLevel}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 col-span-2">
              <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Community Learning Center &amp; District
              </p>
              <p className="font-bold text-slate-900 mt-0.5">{record.clcName}</p>
              <p className="text-[11px] text-slate-500">
                {record.district}
                {record.teacherName ? ` • ${record.teacherName}` : ''}
              </p>
            </div>
          </div>

          {/* Testing venue banner */}
          <div className="p-3.5 rounded-xl bg-sky-50/80 border border-sky-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase text-[#002B6D] flex items-center gap-1">
                <MapPin className="w-3 h-3" /> Designated Testing Center
              </p>
              <p className="font-extrabold text-slate-900 mt-0.5">
                {record.testingCenter || 'To be announced by Division Testing Coordinator'}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-bold uppercase text-[#002B6D] flex sm:justify-end items-center gap-1">
                <Calendar className="w-3 h-3" /> Assessment Date
              </p>
              <p className="font-extrabold text-slate-900 mt-0.5">
                {record.assessmentDate || 'Schedule Pending'}
              </p>
            </div>
          </div>

          {/* Reminders */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5 text-[#002B6D]" />
              Examinee Test-Day Reminders
            </p>
            <ul className="list-disc pl-5 space-y-0.5">
              <li>Arrive at the testing center at least 45 minutes before the scheduled start time.</li>
              <li>Present this printed admission slip together with one valid government/school ID.</li>
              <li>Bring Mongo #2 pencils and sharpener (for PBT) or verified credentials (for CBT / PPA).</li>
            </ul>
          </div>

          {record.remarks && (
            <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 text-xs">
              <p className="text-[10px] font-bold uppercase text-amber-800">Remarks / Accommodations</p>
              <p className="text-slate-700 mt-0.5 whitespace-pre-wrap">{record.remarks}</p>
            </div>
          )}

          {/* Signature lines */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 text-center text-[11px]">
            <div>
              <div className="border-b border-slate-400 h-7" />
              <p className="font-bold text-slate-800 mt-1">{record.fullName}</p>
              <p className="text-[10px] text-slate-500">Examinee Signature over Printed Name</p>
            </div>
            <div>
              <div className="border-b border-slate-400 h-7" />
              <p className="font-bold text-slate-800 mt-1">
                {record.teacherName || 'ALS Teacher / Division EPSA'}
              </p>
              <p className="text-[10px] text-slate-500">Verifying Officer / Testing Coordinator</p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 print:hidden">
            <div className="flex items-center gap-2">
              {record.status === 'Pending' && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onQuickVerify(record)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verify Now
                </button>
              )}
              <button
                type="button"
                onClick={() => onEdit(record)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Admission Slip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
