/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  ClipboardCheck,
  LayoutDashboard,
  Users,
  MapPin,
  FileCheck2,
  BarChart3,
  Search,
  Plus,
  RefreshCw,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  Calendar,
  UserCheck,
  AlertCircle,
  X,
  ShieldCheck,
  Sparkles,
  FileText,
  Filter,
  Upload,
  Building2,
  ArrowRight,
  FolderCheck
} from 'lucide-react';
import { auth } from '../firebase';
import {
  LearningCenter,
  LearnerRecord,
  AETestRegistration,
  AEAssessmentLevel,
  AEExamType,
  AERegistrationStatus
} from '../types';
import {
  AETestRegistrationInput,
  listAETestRegistrations,
  createAETestRegistration,
  updateAETestRegistration,
  deleteAETestRegistration,
  isCurrentUserAEAdmin
} from '../services/aeRegistrationService';
import { safeSetJSON } from '../utils/safeStorage';
import { AEAdmissionSlipModal } from './ae/AEAdmissionSlipModal';
import { AEBulkImportModal } from './ae/AEBulkImportModal';
import { AETestingCentersTab, TestingSessionSchedule } from './ae/AETestingCentersTab';
import { AEEligibilityChecklistTab } from './ae/AEEligibilityChecklistTab';
import { AEDistrictReportTab } from './ae/AEDistrictReportTab';
import { AEPresentationPortfolioTab } from './ae/AEPresentationPortfolioTab';

interface AEAssessmentRegistrationsViewProps {
  learningCenters: LearningCenter[];
  learners: LearnerRecord[];
  onSignIn: () => Promise<void> | void;
}

type AESubTab = 'overview' | 'registry' | 'portfolio' | 'centers' | 'eligibility' | 'reports';

const SCHEDULES_STORAGE_KEY = 'tcsd_ae_testing_schedules_v1';

const ASSESSMENT_LEVELS: AEAssessmentLevel[] = [
  'A&E Elementary',
  'A&E Junior High School',
  'A&E Senior High School'
];

const EXAM_TYPES: AEExamType[] = [
  'Paper-Based (PBT)',
  'Computer-Based (CBT)',
  'Portfolio Assessment (PPA)'
];

const REGISTRATION_STATUSES: AERegistrationStatus[] = [
  'Pending',
  'Verified',
  'Scheduled',
  'Completed',
  'Deferred'
];

const DEFAULT_SCHOOL_YEAR = '2025-2026';

function generateRegistrationNo(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `AE-${year}-${suffix}`;
}

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function parseFirestoreErrorMessage(err: unknown): { message: string; isPermission: boolean } {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      const isPerm = parsed.error.toLowerCase().includes('permission');
      return {
        isPermission: isPerm,
        message: isPerm
          ? 'Firestore denied access to ae_test_registrations. Make sure the updated firestore.rules are deployed in Firebase Console and you are signed in with a verified authorized Google account.'
          : parsed.error
      };
    }
  } catch {
    // Plain error string
  }
  const isPerm = raw.toLowerCase().includes('permission');
  return { message: raw, isPermission: isPerm };
}

function getLevelBadgeClasses(level: AEAssessmentLevel): string {
  switch (level) {
    case 'A&E Elementary':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'A&E Junior High School':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'A&E Senior High School':
      return 'bg-purple-50 text-purple-800 border-purple-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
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

function emptyFormState(): AETestRegistrationInput {
  return {
    registrationNo: generateRegistrationNo(),
    lrn: '',
    lastName: '',
    firstName: '',
    middleName: '',
    gender: 'Male',
    dateOfBirth: '',
    contactNumber: '',
    barangay: '',
    district: '',
    clcName: '',
    teacherName: '',
    assessmentLevel: 'A&E Junior High School',
    schoolYear: DEFAULT_SCHOOL_YEAR,
    testingCenter: '',
    assessmentDate: '',
    examType: 'Paper-Based (PBT)',
    status: 'Pending',
    remarks: ''
  };
}

export function AEAssessmentRegistrationsView({
  learningCenters,
  learners,
  onSignIn
}: AEAssessmentRegistrationsViewProps) {
  const [subTab, setSubTab] = useState<AESubTab>('overview');
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [registrations, setRegistrations] = useState<AETestRegistration[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Non-PII testing hub schedules (persisted locally)
  const [schedules, setSchedules] = useState<TestingSessionSchedule[]>(() => {
    try {
      const saved = localStorage.getItem(SCHEDULES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore parse error
    }
    return [];
  });

  const handleSaveSchedules = (next: TestingSessionSchedule[]) => {
    setSchedules(next);
    safeSetJSON(SCHEDULES_STORAGE_KEY, next);
  };

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [examTypeFilter, setExamTypeFilter] = useState<string>('ALL');
  const [schoolYearFilter, setSchoolYearFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modals & row state
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [isBulkOpen, setIsBulkOpen] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<AETestRegistration | null>(null);
  const [formState, setFormState] = useState<AETestRegistrationInput>(emptyFormState);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [learnerSearch, setLearnerSearch] = useState<string>('');
  const [selectedSlipRecord, setSelectedSlipRecord] = useState<AETestRegistration | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  const tableScrollRef = useRef<HTMLDivElement>(null);

  // Strictly observe native Firebase Auth state (never spoof via localStorage mock user)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setFbUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const loadRegistrations = async () => {
    if (!auth.currentUser) {
      setRegistrations([]);
      return;
    }
    setIsLoading(true);
    setErrorBanner(null);
    try {
      const rows = await listAETestRegistrations(250);
      setRegistrations(rows);
    } catch (err) {
      setErrorBanner(parseFirestoreErrorMessage(err).message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && fbUser) {
      void loadRegistrations();
    } else if (authReady && !fbUser) {
      setRegistrations([]);
      setErrorBanner(null);
    }
  }, [authReady, fbUser?.uid]);

  useEffect(() => {
    if (!successToast) return;
    const t = setTimeout(() => setSuccessToast(null), 4000);
    return () => clearTimeout(t);
  }, [successToast]);

  const isAdmin = useMemo(() => isCurrentUserAEAdmin(), [fbUser]);

  // Division-wide live metrics from learningCenters & learners
  const divisionStats = useMemo(() => {
    const distMap = new Map<
      string,
      { district: string; clcCount: number; enrolled: number; registered: number }
    >();

    let totalEnrolled = 0;
    let activeCLCs = 0;

    learningCenters.forEach((c) => {
      const dist = c.district?.trim() || 'Unassigned';
      const e = Number(c.totalEnrollees ?? c.enrolled ?? 0);
      totalEnrolled += e;
      if (c.status === 'active') activeCLCs++;

      const entry = distMap.get(dist) || { district: dist, clcCount: 0, enrolled: 0, registered: 0 };
      entry.clcCount++;
      entry.enrolled += e;
      distMap.set(dist, entry);
    });

    registrations.forEach((r) => {
      const dist = r.district?.trim() || 'Unassigned';
      const entry = distMap.get(dist) || { district: dist, clcCount: 0, enrolled: 0, registered: 0 };
      entry.registered++;
      distMap.set(dist, entry);
    });

    const districts = Array.from(distMap.values()).sort((a, b) =>
      b.clcCount - a.clcCount || a.district.localeCompare(b.district)
    );

    const totalSeatCapacity = schedules.reduce((acc, s) => acc + s.rooms * s.capacity, 0);

    return {
      totalCLCs: learningCenters.length,
      activeCLCs,
      districtCount: districts.length,
      totalEnrolled,
      mappedLearners: learners.length,
      totalSeatCapacity,
      districts
    };
  }, [learningCenters, learners, registrations, schedules]);

  // Dynamic options
  const districtOptions = useMemo(() => {
    const set = new Set<string>();
    learningCenters.forEach((c) => {
      if (c.district?.trim()) set.add(c.district.trim());
    });
    registrations.forEach((r) => {
      if (r.district?.trim()) set.add(r.district.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [learningCenters, registrations]);

  const schoolYearOptions = useMemo(() => {
    const set = new Set<string>([DEFAULT_SCHOOL_YEAR, '2024-2025', '2026-2027']);
    registrations.forEach((r) => {
      if (r.schoolYear?.trim()) set.add(r.schoolYear.trim());
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [registrations]);

  const clcOptions = useMemo(() => {
    return [...learningCenters]
      .filter((c) => c.name?.trim())
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [learningCenters]);

  const learnerMatches = useMemo(() => {
    const q = learnerSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    return learners
      .filter((l) => {
        const full = `${l.lastName || ''} ${l.firstName || ''} ${l.middleName || ''}`.toLowerCase();
        return (
          full.includes(q) ||
          String(l.recordNumber || '').toLowerCase().includes(q) ||
          String(l.barangay || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [learnerSearch, learners]);

  // KPI metrics across loaded registrations
  const kpiCounts = useMemo(() => {
    let elem = 0;
    let jhs = 0;
    let shs = 0;
    let pbt = 0;
    let cbt = 0;
    let ppa = 0;
    let verifiedOrScheduled = 0;
    let pending = 0;
    let completed = 0;

    registrations.forEach((r) => {
      if (r.assessmentLevel === 'A&E Elementary') elem++;
      else if (r.assessmentLevel === 'A&E Junior High School') jhs++;
      else if (r.assessmentLevel === 'A&E Senior High School') shs++;

      if (r.examType === 'Paper-Based (PBT)') pbt++;
      else if (r.examType === 'Computer-Based (CBT)') cbt++;
      else if (r.examType === 'Portfolio Assessment (PPA)') ppa++;

      if (r.status === 'Verified' || r.status === 'Scheduled') verifiedOrScheduled++;
      if (r.status === 'Pending') pending++;
      if (r.status === 'Completed') completed++;
    });

    return {
      total: registrations.length,
      elem,
      jhs,
      shs,
      pbt,
      cbt,
      ppa,
      verifiedOrScheduled,
      pending,
      completed
    };
  }, [registrations]);

  // Filtered records
  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrations.filter((r) => {
      if (levelFilter !== 'ALL' && r.assessmentLevel !== levelFilter) return false;
      if (districtFilter !== 'ALL' && r.district !== districtFilter) return false;
      if (examTypeFilter !== 'ALL' && r.examType !== examTypeFilter) return false;
      if (schoolYearFilter !== 'ALL' && r.schoolYear !== schoolYearFilter) return false;
      if (statusFilter === 'VERIFIED_SCHEDULED') {
        if (r.status !== 'Verified' && r.status !== 'Scheduled') return false;
      } else if (statusFilter !== 'ALL' && r.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.registrationNo.toLowerCase().includes(q) ||
        String(r.lrn || '').toLowerCase().includes(q) ||
        r.clcName.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q) ||
        String(r.testingCenter || '').toLowerCase().includes(q) ||
        String(r.teacherName || '').toLowerCase().includes(q)
      );
    });
  }, [
    registrations,
    searchQuery,
    levelFilter,
    districtFilter,
    examTypeFilter,
    schoolYearFilter,
    statusFilter
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    levelFilter !== 'ALL' ||
    districtFilter !== 'ALL' ||
    examTypeFilter !== 'ALL' ||
    schoolYearFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const clearFilters = () => {
    setSearchQuery('');
    setLevelFilter('ALL');
    setDistrictFilter('ALL');
    setExamTypeFilter('ALL');
    setSchoolYearFilter('ALL');
    setStatusFilter('ALL');
  };

  const openAddModal = () => {
    if (!fbUser) {
      setSubTab('registry');
      return;
    }
    setEditingRecord(null);
    setFormState(emptyFormState());
    setLearnerSearch('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (rec: AETestRegistration) => {
    setEditingRecord(rec);
    setFormState({
      registrationNo: rec.registrationNo,
      lrn: rec.lrn || '',
      lastName: rec.lastName,
      firstName: rec.firstName,
      middleName: rec.middleName || '',
      gender: rec.gender,
      dateOfBirth: rec.dateOfBirth || '',
      contactNumber: rec.contactNumber || '',
      barangay: rec.barangay || '',
      district: rec.district,
      clcName: rec.clcName,
      teacherName: rec.teacherName || '',
      assessmentLevel: rec.assessmentLevel,
      schoolYear: rec.schoolYear,
      testingCenter: rec.testingCenter || '',
      assessmentDate: rec.assessmentDate || '',
      examType: rec.examType,
      status: rec.status,
      remarks: rec.remarks || ''
    });
    setLearnerSearch('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleAutofillLearner = (learner: LearnerRecord) => {
    const matchedCenter = learningCenters.find(
      (c) =>
        c.name &&
        learner.barangay &&
        c.name.toLowerCase().includes(learner.barangay.toLowerCase())
    );
    const preferred = String(learner.preferredProgram || '').toLowerCase();
    let guessedLevel: AEAssessmentLevel = formState.assessmentLevel;
    if (preferred.includes('elem')) guessedLevel = 'A&E Elementary';
    else if (preferred.includes('senior') || preferred.includes('shs')) {
      guessedLevel = 'A&E Senior High School';
    } else if (
      preferred.includes('jhs') ||
      preferred.includes('junior') ||
      preferred.includes('secondary')
    ) {
      guessedLevel = 'A&E Junior High School';
    }

    setFormState((prev) => ({
      ...prev,
      lastName: learner.lastName || prev.lastName,
      firstName: learner.firstName || prev.firstName,
      middleName: learner.middleName || '',
      gender: learner.gender === 'Female' ? 'Female' : 'Male',
      dateOfBirth: learner.dateOfBirth || prev.dateOfBirth,
      contactNumber: learner.contactNumber || prev.contactNumber,
      barangay: learner.barangay || prev.barangay,
      lrn: (learner as unknown as { lrn?: string }).lrn || prev.lrn,
      clcName: matchedCenter?.name || prev.clcName,
      district: matchedCenter?.district || prev.district,
      teacherName: matchedCenter?.teacher || prev.teacherName,
      assessmentLevel: guessedLevel
    }));
    setLearnerSearch('');
  };

  const handleSelectCLC = (clcName: string) => {
    const match = learningCenters.find((c) => c.name === clcName);
    setFormState((prev) => ({
      ...prev,
      clcName,
      district: match?.district || prev.district,
      teacherName: match?.teacher || prev.teacherName
    }));
  };

  const handleSelectTestingSchedule = (scheduleId: string) => {
    const found = schedules.find((s) => s.id === scheduleId);
    if (!found) return;
    setFormState((prev) => ({
      ...prev,
      testingCenter: found.testingCenter,
      assessmentDate: found.assessmentDate || prev.assessmentDate,
      examType: found.examType
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSaving(true);
    try {
      if (editingRecord) {
        const updatedFields = await updateAETestRegistration(editingRecord.id, formState);
        setRegistrations((prev) =>
          prev.map((r) => (r.id === editingRecord.id ? { ...r, ...updatedFields } : r))
        );
        if (selectedSlipRecord?.id === editingRecord.id) {
          setSelectedSlipRecord((prev) => (prev ? { ...prev, ...updatedFields } : prev));
        }
        setSuccessToast(`Updated registration ${formState.registrationNo}.`);
      } else {
        const created = await createAETestRegistration(formState);
        setRegistrations((prev) => [created, ...prev]);
        setSuccessToast(`Registered ${created.fullName} (${created.registrationNo}).`);
      }
      setIsFormOpen(false);
      setEditingRecord(null);
    } catch (err) {
      setFormError(parseFirestoreErrorMessage(err).message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickVerify = async (rec: AETestRegistration) => {
    setBusyRowId(rec.id);
    setErrorBanner(null);
    try {
      const payload: AETestRegistrationInput = {
        registrationNo: rec.registrationNo,
        lrn: rec.lrn,
        lastName: rec.lastName,
        firstName: rec.firstName,
        middleName: rec.middleName,
        gender: rec.gender,
        dateOfBirth: rec.dateOfBirth,
        contactNumber: rec.contactNumber,
        barangay: rec.barangay,
        district: rec.district,
        clcName: rec.clcName,
        teacherName: rec.teacherName,
        assessmentLevel: rec.assessmentLevel,
        schoolYear: rec.schoolYear,
        testingCenter: rec.testingCenter,
        assessmentDate: rec.assessmentDate,
        examType: rec.examType,
        status: 'Verified',
        remarks: rec.remarks
      };
      const updated = await updateAETestRegistration(rec.id, payload);
      setRegistrations((prev) =>
        prev.map((r) => (r.id === rec.id ? { ...r, ...updated } : r))
      );
      if (selectedSlipRecord?.id === rec.id) {
        setSelectedSlipRecord((prev) => (prev ? { ...prev, ...updated } : prev));
      }
      setSuccessToast(`${rec.fullName} marked as Verified.`);
    } catch (err) {
      setErrorBanner(parseFirestoreErrorMessage(err).message);
    } finally {
      setBusyRowId(null);
    }
  };

  const handleConfirmDelete = async (rec: AETestRegistration) => {
    setBusyRowId(rec.id);
    setErrorBanner(null);
    try {
      await deleteAETestRegistration(rec.id);
      setRegistrations((prev) => prev.filter((r) => r.id !== rec.id));
      if (selectedSlipRecord?.id === rec.id) setSelectedSlipRecord(null);
      setPendingDeleteId(null);
      setSuccessToast(`Removed registration ${rec.registrationNo}.`);
    } catch (err) {
      setErrorBanner(parseFirestoreErrorMessage(err).message);
    } finally {
      setBusyRowId(null);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Registration No.',
      'LRN',
      'Full Name',
      'Last Name',
      'First Name',
      'Middle Name',
      'Gender',
      'Date of Birth',
      'Contact Number',
      'Barangay',
      'District',
      'Community Learning Center',
      'ALS Teacher / Facilitator',
      'Assessment Level',
      'Exam Type',
      'School Year',
      'Testing Center',
      'Assessment Date',
      'Status',
      'Remarks'
    ];
    const rows = filteredRegistrations.map((r) => [
      csvSafeCell(r.registrationNo),
      csvSafeCell(r.lrn || ''),
      csvSafeCell(r.fullName),
      csvSafeCell(r.lastName),
      csvSafeCell(r.firstName),
      csvSafeCell(r.middleName || ''),
      csvSafeCell(r.gender),
      csvSafeCell(r.dateOfBirth || ''),
      csvSafeCell(r.contactNumber || ''),
      csvSafeCell(r.barangay || ''),
      csvSafeCell(r.district),
      csvSafeCell(r.clcName),
      csvSafeCell(r.teacherName || ''),
      csvSafeCell(r.assessmentLevel),
      csvSafeCell(r.examType),
      csvSafeCell(r.schoolYear),
      csvSafeCell(r.testingCenter || ''),
      csvSafeCell(r.assessmentDate || ''),
      csvSafeCell(r.status),
      csvSafeCell(r.remarks || '')
    ]);
    const csvContent = [headers.map(csvSafeCell).join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TCSD_ALS_AE_Test_Registrations_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const scrollTable = (direction: 'left' | 'right') => {
    tableScrollRef.current?.scrollBy({
      left: direction === 'left' ? -360 : 360,
      behavior: 'smooth'
    });
  };

  const maxDistrictCLC = Math.max(...divisionStats.districts.map((d) => d.clcCount), 1);

  return (
    <div className="space-y-5 font-['Inter',sans-serif]">
      {/* Executive Header Banner */}
      <div className="bg-gradient-to-r from-[#002B6D] via-[#003a91] to-[#001D4A] rounded-2xl p-5 sm:p-6 text-white shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:bg-white print:text-slate-900 print:border print:border-slate-300">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 print:hidden">
            <ClipboardCheck className="w-6 h-6 text-cyan-200" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-400/20 border border-cyan-300/40 text-cyan-100 print:hidden">
                SY {DEFAULT_SCHOOL_YEAR} • Accreditation &amp; Equivalency
              </span>
              {isAdmin && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 print:hidden">
                  Division Admin
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight mt-1">
              A&amp;E Assessment Test Registrations
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 mt-1 print:text-slate-600">
              DepEd Tarlac City ALS — Examinee registration, QR admission slips, testing hub schedules, eligibility screening, and district summary reporting.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          {fbUser ? (
            <>
              <button
                type="button"
                onClick={() => void loadRegistrations()}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubTab('registry');
                  setIsBulkOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Bulk CSV
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#001D4A] text-xs font-black shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Register Examinee
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#001D4A] text-xs font-black shadow-sm transition cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
        </div>
      </div>

      {/* Sub-view Tab Navigation */}
      <nav className="flex items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-2xl w-full overflow-x-auto whitespace-nowrap shadow-2xs print:hidden">
        {[
          { id: 'overview' as const, label: 'Overview & Readiness', icon: LayoutDashboard },
          {
            id: 'registry' as const,
            label: `Examinee Registry${fbUser ? ` (${registrations.length})` : ''}`,
            icon: Users
          },
          {
            id: 'portfolio' as const,
            label: `Data on Presentation Portfolio${fbUser ? ` (${kpiCounts.ppa})` : ''}`,
            icon: FolderCheck
          },
          {
            id: 'centers' as const,
            label: `Testing Centers & Schedules (${divisionStats.totalCLCs})`,
            icon: MapPin
          },
          { id: 'eligibility' as const, label: 'Eligibility & Requirements', icon: FileCheck2 },
          { id: 'reports' as const, label: 'District Summary & Reports', icon: BarChart3 }
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#002B6D] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Global Toast / Error Banners */}
      {errorBanner && (
        <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs print:hidden">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="p-0.5 rounded hover:bg-rose-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successToast && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            className="p-0.5 rounded hover:bg-emerald-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: OVERVIEW & READINESS (always rich & live) */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {/* Executive KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Participating CLCs
              </p>
              <p className="text-2xl font-black text-[#002B6D] mt-1">{divisionStats.totalCLCs}</p>
              <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                {divisionStats.activeCLCs} active hubs
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Districts Covered
              </p>
              <p className="text-2xl font-black text-slate-900 mt-1">{divisionStats.districtCount}</p>
              <p className="text-[10px] text-slate-500 font-medium mt-0.5">Tarlac City SD</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                CLC Enrollees
              </p>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {divisionStats.totalEnrolled.toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                {divisionStats.mappedLearners.toLocaleString()} mapped in list
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                Registered Examinees
              </p>
              <p className="text-2xl font-black text-indigo-900 mt-1">
                {fbUser ? kpiCounts.total : '—'}
              </p>
              <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                {fbUser ? 'Live from Firestore' : 'Sign in to view'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Verified / Scheduled
              </p>
              <p className="text-2xl font-black text-emerald-700 mt-1">
                {fbUser ? kpiCounts.verifiedOrScheduled : '—'}
              </p>
              <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                {fbUser ? `${kpiCounts.pending} pending review` : 'Protected PII'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-800">
                Hub Seat Capacity
              </p>
              <p className="text-2xl font-black text-cyan-800 mt-1">
                {divisionStats.totalSeatCapacity}
              </p>
              <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                {schedules.length} schedule{schedules.length === 1 ? '' : 's'} planned
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* District Readiness & CLC Coverage Bar Chart */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-black text-slate-900">
                    District CLC Participation &amp; Enrollment Readiness
                  </h2>
                  <p className="text-xs text-slate-500">
                    Live distribution of {divisionStats.totalCLCs} CLCs across Tarlac City districts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('centers')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#002B6D] hover:underline cursor-pointer"
                >
                  Open Testing Hubs <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2.5">
                {divisionStats.districts.map((d) => {
                  const widthPct = Math.max(8, Math.round((d.clcCount / maxDistrictCLC) * 100));
                  return (
                    <div key={d.district} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">{d.district}</span>
                        <span className="text-[11px] text-slate-500">
                          <strong className="text-[#002B6D]">{d.clcCount}</strong> CLC
                          {d.clcCount === 1 ? '' : 's'}
                          {d.enrolled > 0 ? ` • ${d.enrolled} enrolled` : ''}
                          {fbUser ? ` • ${d.registered} registered` : ''}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#002B6D] to-cyan-500 rounded-full transition-all"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Level / Modality Breakdown & Workflow */}
            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3.5">
                <h2 className="text-sm font-black text-slate-900">Registration Workflow</h2>
                <div className="space-y-2.5 text-xs">
                  {[
                    {
                      step: '1',
                      title: 'Screen Eligibility & Docs',
                      desc: 'Check age threshold, PSA birth cert, LRN, and AF-2/AF-3 records.',
                      action: () => setSubTab('eligibility')
                    },
                    {
                      step: '2',
                      title: 'Assign Testing Hub & Date',
                      desc: 'Set rooms, capacity, and exam modality (PBT / CBT / PPA).',
                      action: () => setSubTab('centers')
                    },
                    {
                      step: '3',
                      title: 'Register & Verify Examinees',
                      desc: 'Add individually (with Masterlist autofill) or bulk-import CSV.',
                      action: () => setSubTab('registry')
                    },
                    {
                      step: '4',
                      title: 'Print QR Admission Slips & Report',
                      desc: 'Issue slips and generate the consolidated district report.',
                      action: () => setSubTab('reports')
                    }
                  ].map((s) => (
                    <button
                      key={s.step}
                      type="button"
                      onClick={s.action}
                      className="w-full text-left flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition cursor-pointer"
                    >
                      <span className="w-6 h-6 rounded-lg bg-[#002B6D] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {s.step}
                      </span>
                      <div>
                        <p className="font-bold text-slate-900">{s.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{s.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {fbUser ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
                  <h2 className="text-sm font-black text-slate-900">Breakdown by Level &amp; Modality</h2>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                      <p className="text-[10px] font-bold text-sky-700">Elem</p>
                      <p className="text-lg font-black text-sky-900">{kpiCounts.elem}</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200">
                      <p className="text-[10px] font-bold text-indigo-700">JHS</p>
                      <p className="text-lg font-black text-indigo-900">{kpiCounts.jhs}</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200">
                      <p className="text-[10px] font-bold text-purple-700">SHS</p>
                      <p className="text-lg font-black text-purple-900">{kpiCounts.shs}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-2 border-t border-slate-100">
                    <span>PBT: <strong>{kpiCounts.pbt}</strong></span>
                    <span>CBT: <strong>{kpiCounts.cbt}</strong></span>
                    <span>PPA: <strong>{kpiCounts.ppa}</strong></span>
                  </div>
                </div>
              ) : (
                <div className="bg-gradient-to-br from-sky-50 to-indigo-50 border border-sky-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-[#002B6D]">
                    <ShieldCheck className="w-5 h-5" />
                    <h2 className="text-sm font-black">Examinee PII Protection</h2>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Sign in with Google to unlock live examinee registrations, QR Admission Slips, Bulk CSV import, and verification controls in Cloud Firestore.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Upcoming Testing Schedules Preview */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#002B6D]" />
                Configured Testing Hub Schedules ({schedules.length})
              </h2>
              <button
                type="button"
                onClick={() => setSubTab('centers')}
                className="text-xs font-bold text-[#002B6D] hover:underline cursor-pointer"
              >
                Manage Schedules
              </button>
            </div>
            {schedules.length === 0 ? (
              <p className="text-xs text-slate-500">
                No testing hub schedules configured yet. Open <strong>Testing Centers &amp; Schedules</strong> to assign any of the {divisionStats.totalCLCs} CLCs as a testing venue.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {schedules.slice(0, 3).map((s) => (
                  <div key={s.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <p className="text-[10px] font-bold uppercase text-[#002B6D]">{s.district}</p>
                    <p className="font-black text-slate-900 truncate">{s.testingCenter}</p>
                    <p className="text-slate-600 mt-1">
                      {s.assessmentDate || 'Date TBA'} • {s.examType}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {s.rooms} room{s.rooms === 1 ? '' : 's'} ({s.rooms * s.capacity} seats)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EXAMINEE REGISTRY (Firestore PII-gated) */}
      {subTab === 'registry' && (
        <>
          {!authReady ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs">
              <RefreshCw className="w-6 h-6 text-[#002B6D] animate-spin mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-700">Checking authentication status...</p>
            </div>
          ) : !fbUser ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto shadow-xs space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#002B6D]/10 text-[#002B6D] flex items-center justify-center mx-auto">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Sign in to access examinee records
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  A&amp;E Examinee Registry contains protected learner information (LRN, date of birth, and contact details). Sign in with your verified Google account to view, add, bulk-import, or verify examinees in Cloud Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-sm font-bold shadow-sm transition cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                Sign in with Google
              </button>
              <p className="text-[11px] text-slate-400">
                You can still use <strong>Overview</strong>, <strong>Testing Centers &amp; Schedules</strong>, <strong>Eligibility &amp; Requirements</strong>, and <strong>District Summary</strong> without signing in.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {!fbUser.emailVerified && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <span className="font-bold">Email verification required for writes.</span> Your signed-in account ({fbUser.email || 'unknown'}) is not verified yet, so creating or editing registrations may be blocked by Firestore security rules.
                  </div>
                </div>
              )}

              {/* Clickable KPI Filter Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setLevelFilter('ALL');
                    setStatusFilter('ALL');
                  }}
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    levelFilter === 'ALL' && statusFilter === 'ALL'
                      ? 'bg-[#002B6D] border-[#002B6D] text-white shadow-sm'
                      : 'bg-white border-slate-200 hover:border-[#002B6D]/40 text-slate-900'
                  }`}
                >
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${levelFilter === 'ALL' && statusFilter === 'ALL' ? 'text-blue-200' : 'text-slate-500'}`}>
                    Total Registered
                  </p>
                  <p className="text-2xl font-black mt-1">{kpiCounts.total}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setLevelFilter(levelFilter === 'A&E Elementary' ? 'ALL' : 'A&E Elementary')}
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    levelFilter === 'A&E Elementary'
                      ? 'bg-sky-700 border-sky-700 text-white shadow-sm'
                      : 'bg-white border-slate-200 hover:border-sky-300 text-slate-900'
                  }`}
                >
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${levelFilter === 'A&E Elementary' ? 'text-sky-100' : 'text-sky-700'}`}>
                    A&amp;E Elementary
                  </p>
                  <p className="text-2xl font-black mt-1">{kpiCounts.elem}</p>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLevelFilter(levelFilter === 'A&E Junior High School' ? 'ALL' : 'A&E Junior High School')
                  }
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    levelFilter === 'A&E Junior High School'
                      ? 'bg-indigo-700 border-indigo-700 text-white shadow-sm'
                      : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-900'
                  }`}
                >
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${levelFilter === 'A&E Junior High School' ? 'text-indigo-100' : 'text-indigo-700'}`}>
                    A&amp;E Junior High
                  </p>
                  <p className="text-2xl font-black mt-1">{kpiCounts.jhs}</p>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLevelFilter(levelFilter === 'A&E Senior High School' ? 'ALL' : 'A&E Senior High School')
                  }
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    levelFilter === 'A&E Senior High School'
                      ? 'bg-purple-700 border-purple-700 text-white shadow-sm'
                      : 'bg-white border-slate-200 hover:border-purple-300 text-slate-900'
                  }`}
                >
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${levelFilter === 'A&E Senior High School' ? 'text-purple-100' : 'text-purple-700'}`}>
                    A&amp;E Senior High
                  </p>
                  <p className="text-2xl font-black mt-1">{kpiCounts.shs}</p>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter(statusFilter === 'VERIFIED_SCHEDULED' ? 'ALL' : 'VERIFIED_SCHEDULED')
                  }
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    statusFilter === 'VERIFIED_SCHEDULED'
                      ? 'bg-emerald-700 border-emerald-700 text-white shadow-sm'
                      : 'bg-white border-slate-200 hover:border-emerald-300 text-slate-900'
                  }`}
                >
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${statusFilter === 'VERIFIED_SCHEDULED' ? 'text-emerald-100' : 'text-emerald-700'}`}>
                    Verified / Scheduled
                  </p>
                  <p className="text-2xl font-black mt-1">{kpiCounts.verifiedOrScheduled}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter(statusFilter === 'Pending' ? 'ALL' : 'Pending')}
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    statusFilter === 'Pending'
                      ? 'bg-amber-600 border-amber-600 text-white shadow-sm'
                      : 'bg-white border-slate-200 hover:border-amber-300 text-slate-900'
                  }`}
                >
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${statusFilter === 'Pending' ? 'text-amber-100' : 'text-amber-700'}`}>
                    Pending Review
                  </p>
                  <p className="text-2xl font-black mt-1">{kpiCounts.pending}</p>
                </button>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3 print:hidden">
                <div className="flex flex-col lg:flex-row gap-3">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search examinee name, registration no., LRN, CLC, testing center, or facilitator..."
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-slate-50/70 focus:bg-white focus:border-[#002B6D] focus:outline-none"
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
                    <button
                      type="button"
                      onClick={handleExportCSV}
                      disabled={filteredRegistrations.length === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={levelFilter}
                      onChange={(e) => setLevelFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
                    >
                      <option value="ALL">All Levels</option>
                      {ASSESSMENT_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                    <select
                      value={districtFilter}
                      onChange={(e) => setDistrictFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
                    >
                      <option value="ALL">All Districts</option>
                      {districtOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={examTypeFilter}
                      onChange={(e) => setExamTypeFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
                    >
                      <option value="ALL">All Exam Types</option>
                      {EXAM_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <select
                      value={schoolYearFilter}
                      onChange={(e) => setSchoolYearFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
                    >
                      <option value="ALL">All School Years</option>
                      {schoolYearOptions.map((sy) => (
                        <option key={sy} value={sy}>
                          SY {sy}
                        </option>
                      ))}
                    </select>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="VERIFIED_SCHEDULED">Verified / Scheduled</option>
                      {REGISTRATION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <Filter className="w-3 h-3" />
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="hidden sm:flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => scrollTable('left')}
                      className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                      title="Scroll table left"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollTable('right')}
                      className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                      title="Scroll table right"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Registrations Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div ref={tableScrollRef} className="overflow-x-auto">
                  <table className="w-full min-w-[1060px] text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Reg. No.</th>
                        <th className="py-3 px-4">Examinee</th>
                        <th className="py-3 px-4">LRN</th>
                        <th className="py-3 px-4">Assessment Level</th>
                        <th className="py-3 px-4">Exam Type</th>
                        <th className="py-3 px-4">CLC / District</th>
                        <th className="py-3 px-4">Testing Center &amp; Date</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right print:hidden">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {isLoading ? (
                        <tr>
                          <td colSpan={9} className="py-12 text-center text-slate-500">
                            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#002B6D]" />
                            Loading A&amp;E test registrations from Cloud Firestore...
                          </td>
                        </tr>
                      ) : filteredRegistrations.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-14 px-6 text-center">
                            <div className="max-w-md mx-auto space-y-2.5">
                              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                                <FileText className="w-6 h-6" />
                              </div>
                              <p className="text-sm font-bold text-slate-800">
                                {hasActiveFilters
                                  ? 'No registrations match the current filters'
                                  : 'No A&E test registrations recorded yet'}
                              </p>
                              <p className="text-xs text-slate-500">
                                {hasActiveFilters
                                  ? 'Adjust your search terms or clear filters to see more examinees.'
                                  : 'Register your first examinee individually or bulk-import a CSV batch.'}
                              </p>
                              {hasActiveFilters ? (
                                <button
                                  type="button"
                                  onClick={clearFilters}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                                >
                                  Clear Filters
                                </button>
                              ) : (
                                <div className="flex items-center justify-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={openAddModal}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    Register First Examinee
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setIsBulkOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                                  >
                                    <Upload className="w-3.5 h-3.5" />
                                    Bulk CSV Import
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredRegistrations.map((rec) => {
                          const isBusy = busyRowId === rec.id;
                          const isConfirmingDelete = pendingDeleteId === rec.id;
                          return (
                            <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="font-mono text-[11px] font-bold text-[#002B6D]">
                                  {rec.registrationNo}
                                </span>
                                <div className="text-[10px] text-slate-400">SY {rec.schoolYear}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900">{rec.fullName}</div>
                                <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                                  <span>{rec.gender}</span>
                                  {rec.barangay && <span>• Brgy. {rec.barangay}</span>}
                                  {rec.contactNumber && <span>• {rec.contactNumber}</span>}
                                </div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-600">
                                {rec.lrn || <span className="text-slate-300 italic">Not set</span>}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${getLevelBadgeClasses(rec.assessmentLevel)}`}>
                                  {rec.assessmentLevel}
                                </span>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">
                                {rec.examType}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-800 max-w-[200px] truncate" title={rec.clcName}>
                                  {rec.clcName}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {rec.district}
                                  {rec.teacherName ? ` • ${rec.teacherName}` : ''}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="text-slate-800 font-medium max-w-[180px] truncate" title={rec.testingCenter || ''}>
                                  {rec.testingCenter || <span className="text-slate-400 italic">TBD</span>}
                                </div>
                                <div className="text-[10px] text-slate-500 flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  {rec.assessmentDate || 'Date not scheduled'}
                                </div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeClasses(rec.status)}`}>
                                  {rec.status === 'Pending' && <Clock className="w-3 h-3" />}
                                  {(rec.status === 'Verified' || rec.status === 'Completed') && (
                                    <CheckCircle2 className="w-3 h-3" />
                                  )}
                                  {rec.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-right print:hidden">
                                {isConfirmingDelete ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleConfirmDelete(rec)}
                                      className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setPendingDeleteId(null)}
                                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedSlipRecord(rec)}
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#002B6D] hover:bg-blue-50 transition cursor-pointer"
                                      title="View QR Admission Slip"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                    {rec.status === 'Pending' && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleQuickVerify(rec)}
                                        className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition cursor-pointer disabled:opacity-50"
                                        title="Quick Verify"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(rec)}
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#002B6D] hover:bg-blue-50 transition cursor-pointer"
                                      title="Edit Registration"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteId(rec.id)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                      title="Delete Registration"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB: DATA ON PRESENTATION PORTFOLIO */}
      {subTab === 'portfolio' && (
        <AEPresentationPortfolioTab
          registrations={registrations}
          learningCenters={learningCenters}
          isSignedIn={Boolean(fbUser)}
          onSignIn={onSignIn}
          onAddPPACandidate={() => {
            if (!fbUser) {
              setSubTab('registry');
              return;
            }
            setEditingRecord(null);
            setFormState({
              ...emptyFormState(),
              examType: 'Portfolio Assessment (PPA)'
            });
            setLearnerSearch('');
            setFormError(null);
            setIsFormOpen(true);
          }}
        />
      )}

      {/* TAB 3: TESTING CENTERS & SCHEDULES */}
      {subTab === 'centers' && (
        <AETestingCentersTab
          learningCenters={learningCenters}
          schedules={schedules}
          onSaveSchedules={handleSaveSchedules}
        />
      )}

      {/* TAB 4: ELIGIBILITY & REQUIREMENTS */}
      {subTab === 'eligibility' && <AEEligibilityChecklistTab />}

      {/* TAB 5: DISTRICT SUMMARY & REPORTS */}
      {subTab === 'reports' && (
        <AEDistrictReportTab
          learningCenters={learningCenters}
          registrations={registrations}
          isSignedIn={Boolean(fbUser)}
          onSignIn={onSignIn}
        />
      )}

      {/* Add / Edit Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#002B6D] text-white flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-base font-black">
                  {editingRecord ? 'Edit A&E Test Registration' : 'Register A&E Assessment Examinee'}
                </h2>
                <p className="text-[11px] text-blue-200">
                  Validated against schema rules and persisted directly to Cloud Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-5 flex-1">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Optional Autofill from Learner Masterlist */}
              {!editingRecord && learners.length > 0 && (
                <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#002B6D]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Autofill from Learner Masterlist (optional)
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={learnerSearch}
                      onChange={(e) => setLearnerSearch(e.target.value)}
                      placeholder="Type at least 2 characters of learner name, record no., or barangay..."
                      className="w-full px-3 py-2 rounded-lg border border-sky-200 bg-white text-xs focus:border-[#002B6D] focus:outline-none"
                    />
                    {learnerMatches.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-20 overflow-hidden divide-y divide-slate-100">
                        {learnerMatches.map((l) => (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => handleAutofillLearner(l)}
                            className="w-full text-left px-3 py-2 hover:bg-sky-50 text-xs flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="font-bold text-slate-800">
                              {l.lastName}, {l.firstName} {l.middleName || ''}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {l.barangay} • {l.preferredProgram || 'ALS'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Registration Identifiers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Registration No. *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    value={formState.registrationNo}
                    onChange={(e) => setFormState((p) => ({ ...p, registrationNo: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    LRN (12-digit)
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={formState.lrn || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, lrn: e.target.value }))}
                    placeholder="e.g., 106801234567"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    School Year *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={formState.schoolYear}
                    onChange={(e) => setFormState((p) => ({ ...p, schoolYear: e.target.value }))}
                    placeholder="2025-2026"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
              </div>

              {/* Personal Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={formState.lastName}
                    onChange={(e) => setFormState((p) => ({ ...p, lastName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={formState.firstName}
                    onChange={(e) => setFormState((p) => ({ ...p, firstName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Middle Name
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formState.middleName || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, middleName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Gender *
                  </label>
                  <select
                    value={formState.gender}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        gender: e.target.value === 'Female' ? 'Female' : 'Male'
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    maxLength={20}
                    value={formState.dateOfBirth || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, dateOfBirth: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={formState.contactNumber || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, contactNumber: e.target.value }))}
                    placeholder="09XX XXX XXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Barangay
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formState.barangay || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, barangay: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
              </div>

              {/* CLC & District */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Community Learning Center (CLC) *
                  </label>
                  <select
                    required
                    value={formState.clcName}
                    onChange={(e) => handleSelectCLC(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    <option value="">Select a CLC...</option>
                    {formState.clcName && !clcOptions.some((c) => c.name === formState.clcName) && (
                      <option value={formState.clcName}>{formState.clcName}</option>
                    )}
                    {clcOptions.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} ({c.district})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    District *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formState.district}
                    onChange={(e) => setFormState((p) => ({ ...p, district: e.target.value }))}
                    placeholder="e.g., Central A"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  ALS Teacher / Facilitator
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={formState.teacherName || ''}
                  onChange={(e) => setFormState((p) => ({ ...p, teacherName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                />
              </div>

              {/* Quick Testing Hub preset selector */}
              {schedules.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#002B6D]" />
                    Assign from Configured Testing Hub Schedule (optional)
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => handleSelectTestingSchedule(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    <option value="">Choose a scheduled hub to auto-fill venue, date &amp; exam type...</option>
                    {schedules.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.testingCenter} — {s.district} ({s.assessmentDate || 'Date TBA'} • {s.examType})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Assessment Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Assessment Level *
                  </label>
                  <select
                    required
                    value={formState.assessmentLevel}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        assessmentLevel: e.target.value as AEAssessmentLevel
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    {ASSESSMENT_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Exam Type *
                  </label>
                  <select
                    required
                    value={formState.examType}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, examType: e.target.value as AEExamType }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    {EXAM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Registration Status *
                  </label>
                  <select
                    required
                    value={formState.status}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        status: e.target.value as AERegistrationStatus
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#002B6D] focus:outline-none"
                  >
                    {REGISTRATION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Testing Center
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={formState.testingCenter || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, testingCenter: e.target.value }))}
                    placeholder="e.g., Tarlac National High School"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Scheduled Assessment Date
                  </label>
                  <input
                    type="date"
                    maxLength={20}
                    value={formState.assessmentDate || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, assessmentDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Remarks / Notes
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={formState.remarks || ''}
                  onChange={(e) => setFormState((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="Optional document checks, special accommodations, or schedule notes..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#002B6D] focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
                >
                  {isSaving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  {editingRecord ? 'Save Changes' : 'Submit Registration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {isBulkOpen && (
        <AEBulkImportModal
          onClose={() => setIsBulkOpen(false)}
          onImported={(createdRecords) => {
            setRegistrations((prev) => [...createdRecords, ...prev]);
            setSuccessToast(`Imported ${createdRecords.length} examinee registration(s).`);
          }}
        />
      )}

      {/* Official QR Admission Slip Modal */}
      {selectedSlipRecord && (
        <AEAdmissionSlipModal
          record={selectedSlipRecord}
          isBusy={busyRowId === selectedSlipRecord.id}
          onClose={() => setSelectedSlipRecord(null)}
          onQuickVerify={(rec) => void handleQuickVerify(rec)}
          onEdit={(rec) => {
            setSelectedSlipRecord(null);
            openEditModal(rec);
          }}
        />
      )}
    </div>
  );
}

export default AEAssessmentRegistrationsView;
