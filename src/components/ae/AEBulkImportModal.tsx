/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  FileSpreadsheet
} from 'lucide-react';
import {
  AEAssessmentLevel,
  AEExamType,
  AERegistrationStatus,
  AETestRegistration
} from '../../types';
import {
  AETestRegistrationInput,
  createAETestRegistration
} from '../../services/aeRegistrationService';

interface AEBulkImportModalProps {
  onClose: () => void;
  onImported: (createdRecords: AETestRegistration[]) => void;
}

interface ParsedRowPreview {
  rowNumber: number;
  input: AETestRegistrationInput | null;
  error: string | null;
  displayName: string;
}

const VALID_LEVELS: AEAssessmentLevel[] = [
  'A&E Elementary',
  'A&E Junior High School',
  'A&E Senior High School'
];

const VALID_EXAMS: AEExamType[] = [
  'Paper-Based (PBT)',
  'Computer-Based (CBT)',
  'Portfolio Assessment (PPA)'
];

const VALID_STATUSES: AERegistrationStatus[] = [
  'Pending',
  'Verified',
  'Scheduled',
  'Completed',
  'Deferred'
];

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeLevel(raw: string): AEAssessmentLevel {
  const v = raw.trim().toLowerCase();
  if (v.includes('elem')) return 'A&E Elementary';
  if (v.includes('senior') || v.includes('shs')) return 'A&E Senior High School';
  return 'A&E Junior High School';
}

function normalizeExamType(raw: string): AEExamType {
  const v = raw.trim().toLowerCase();
  if (v.includes('cbt') || v.includes('computer')) return 'Computer-Based (CBT)';
  if (v.includes('ppa') || v.includes('portfolio')) return 'Portfolio Assessment (PPA)';
  return 'Paper-Based (PBT)';
}

function normalizeStatus(raw: string): AERegistrationStatus {
  const v = raw.trim().toLowerCase();
  const found = VALID_STATUSES.find((s) => s.toLowerCase() === v);
  return found || 'Pending';
}

export function AEBulkImportModal({ onClose, onImported }: AEBulkImportModalProps) {
  const [csvText, setCsvText] = useState<string>('');
  const [previews, setPreviews] = useState<ParsedRowPreview[]>([]);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [importSummary, setImportSummary] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const parseText = (raw: string) => {
    setCsvText(raw);
    setImportSummary(null);
    setImportError(null);

    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      setPreviews([]);
      return;
    }

    const headerCells = parseCSVLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const findCol = (aliases: string[]): number =>
      headerCells.findIndex((h) => aliases.some((a) => h.includes(a)));

    const idxRegNo = findCol(['regno', 'registrationno', 'registrationnumber']);
    const idxLrn = findCol(['lrn']);
    const idxLast = findCol(['lastname', 'surname']);
    const idxFirst = findCol(['firstname', 'givenname']);
    const idxMid = findCol(['middlename']);
    const idxGender = findCol(['gender', 'sex']);
    const idxDob = findCol(['dateofbirth', 'birthdate', 'dob']);
    const idxContact = findCol(['contact', 'phone', 'mobile']);
    const idxBrgy = findCol(['barangay', 'brgy']);
    const idxDistrict = findCol(['district']);
    const idxClc = findCol(['clc', 'learningcenter']);
    const idxTeacher = findCol(['teacher', 'facilitator']);
    const idxLevel = findCol(['assessmentlevel', 'level', 'program']);
    const idxSy = findCol(['schoolyear', 'sy']);
    const idxTestingCenter = findCol(['testingcenter', 'venue']);
    const idxDate = findCol(['assessmentdate', 'examdate', 'date']);
    const idxExamType = findCol(['examtype', 'modality']);
    const idxStatus = findCol(['status']);
    const idxRemarks = findCol(['remarks', 'notes']);

    const rows: ParsedRowPreview[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cells = parseCSVLine(lines[i]);
      const get = (idx: number) => (idx >= 0 ? (cells[idx] || '').trim() : '');

      const lastName = get(idxLast);
      const firstName = get(idxFirst);
      const district = get(idxDistrict);
      const clcName = get(idxClc);
      const regNo =
        get(idxRegNo) || `AE-${new Date().getFullYear()}-${String(1000 + i).slice(-4)}`;
      const schoolYear = get(idxSy) || '2025-2026';

      const displayName =
        lastName || firstName ? `${lastName || '?'}, ${firstName || '?'}` : `Row ${i + 1}`;

      if (!lastName || !firstName || !district || !clcName) {
        rows.push({
          rowNumber: i + 1,
          input: null,
          error: 'Missing required column (Last Name, First Name, District, or CLC).',
          displayName
        });
        continue;
      }

      const input: AETestRegistrationInput = {
        registrationNo: regNo.slice(0, 64),
        lrn: get(idxLrn).slice(0, 20),
        lastName: lastName.slice(0, 100),
        firstName: firstName.slice(0, 100),
        middleName: get(idxMid).slice(0, 100),
        gender: get(idxGender).toLowerCase().startsWith('f') ? 'Female' : 'Male',
        dateOfBirth: get(idxDob).slice(0, 20),
        contactNumber: get(idxContact).slice(0, 30),
        barangay: get(idxBrgy).slice(0, 100),
        district: district.slice(0, 80),
        clcName: clcName.slice(0, 200),
        teacherName: get(idxTeacher).slice(0, 150),
        assessmentLevel: normalizeLevel(get(idxLevel)),
        schoolYear: schoolYear.slice(0, 20),
        testingCenter: get(idxTestingCenter).slice(0, 200),
        assessmentDate: get(idxDate).slice(0, 20),
        examType: normalizeExamType(get(idxExamType)),
        status: normalizeStatus(get(idxStatus)),
        remarks: get(idxRemarks).slice(0, 500)
      };

      if (!VALID_LEVELS.includes(input.assessmentLevel) || !VALID_EXAMS.includes(input.examType)) {
        rows.push({
          rowNumber: i + 1,
          input: null,
          error: 'Invalid assessment level or exam type.',
          displayName
        });
        continue;
      }

      rows.push({ rowNumber: i + 1, input, error: null, displayName });
    }

    setPreviews(rows.slice(0, 100));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      parseText(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const headers = [
      'Registration No.',
      'LRN',
      'Last Name',
      'First Name',
      'Middle Name',
      'Gender',
      'Date of Birth',
      'Contact Number',
      'Barangay',
      'District',
      'CLC',
      'ALS Teacher',
      'Assessment Level',
      'Exam Type',
      'School Year',
      'Testing Center',
      'Assessment Date',
      'Status',
      'Remarks'
    ];
    const sample = [
      'AE-2026-1001',
      '106801234567',
      'Dela Cruz',
      'Juan',
      'Santos',
      'Male',
      '2004-05-12',
      '09171234567',
      'San Vicente',
      'Central A',
      'San Vicente CLC',
      'ALS Facilitator Name',
      'A&E Junior High School',
      'Paper-Based (PBT)',
      '2025-2026',
      'Tarlac National High School',
      '2026-04-18',
      'Pending',
      'Verify PSA birth certificate'
    ];
    const csv = `${headers.join(',')}\n${sample.map((v) => `"${v}"`).join(',')}\n`;
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TCSD_ALS_AE_Registration_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const validRows = previews.filter((p) => p.input !== null);
  const invalidRows = previews.filter((p) => p.error !== null);

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setIsImporting(true);
    setImportError(null);
    setImportSummary(null);
    setProgress({ done: 0, total: validRows.length });

    const created: AETestRegistration[] = [];
    let failedCount = 0;
    let firstErr = '';

    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      if (!row.input) continue;
      try {
        const res = await createAETestRegistration(row.input);
        created.push(res);
      } catch (err) {
        failedCount++;
        if (!firstErr) {
          firstErr = err instanceof Error ? err.message : String(err);
          try {
            const parsed = JSON.parse(firstErr);
            if (parsed?.error) firstErr = parsed.error;
          } catch {
            // Keep raw message
          }
        }
      }
      setProgress({ done: i + 1, total: validRows.length });
    }

    setIsImporting(false);
    if (created.length > 0) {
      onImported(created);
    }
    if (failedCount > 0) {
      setImportError(
        `Imported ${created.length} row(s), ${failedCount} failed. ${firstErr}`
      );
    } else {
      setImportSummary(`Successfully imported ${created.length} examinee registration(s) to Cloud Firestore.`);
      setTimeout(() => onClose(), 1200);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#002B6D] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-cyan-300" />
            <div>
              <h2 className="text-base font-black">Bulk Import A&amp;E Registrations (CSV)</h2>
              <p className="text-[11px] text-blue-200">
                Upload or paste CSV rows (up to 100 rows per batch) to validate and save directly to Cloud Firestore.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
            aria-label="Close bulk import"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-4 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-600">
              Need the exact column headers? Download the ready-to-fill CSV template first.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={downloadTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Template
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Choose CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Or paste CSV content directly
            </label>
            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => parseText(e.target.value)}
              placeholder="Registration No.,LRN,Last Name,First Name,Middle Name,Gender,Date of Birth,Contact Number,Barangay,District,CLC,ALS Teacher,Assessment Level,Exam Type,School Year,Testing Center,Assessment Date,Status,Remarks"
              className="w-full p-3 rounded-xl border border-slate-300 font-mono text-[11px] focus:border-[#002B6D] focus:outline-none"
            />
          </div>

          {previews.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Validation Preview ({previews.length} row{previews.length === 1 ? '' : 's'})
                </span>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="text-emerald-700">{validRows.length} valid</span>
                  {invalidRows.length > 0 && (
                    <span className="text-rose-700">{invalidRows.length} with errors</span>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-52 overflow-y-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-2 px-3">Row</th>
                      <th className="py-2 px-3">Examinee</th>
                      <th className="py-2 px-3">District / CLC</th>
                      <th className="py-2 px-3">Level</th>
                      <th className="py-2 px-3">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previews.map((p) => (
                      <tr key={p.rowNumber} className={p.error ? 'bg-rose-50/50' : ''}>
                        <td className="py-2 px-3 font-mono text-slate-500">#{p.rowNumber}</td>
                        <td className="py-2 px-3 font-bold text-slate-800">{p.displayName}</td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.input ? `${p.input.district} • ${p.input.clcName}` : '—'}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.input ? p.input.assessmentLevel : '—'}
                        </td>
                        <td className="py-2 px-3">
                          {p.error ? (
                            <span className="text-rose-700 font-semibold">{p.error}</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {isImporting && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#002B6D] font-bold flex items-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Saving to Cloud Firestore... {progress.done} / {progress.total}
            </div>
          )}

          {importError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{importError}</span>
            </div>
          )}

          {importSummary && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{importSummary}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={validRows.length === 0 || isImporting}
            onClick={() => void handleImport()}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            {isImporting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            Import {validRows.length} Valid Row{validRows.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
