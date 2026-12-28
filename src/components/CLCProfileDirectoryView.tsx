/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  School,
  MapPin,
  Users,
  Search,
  Plus,
  Edit3,
  Trash2,
  X,
  ExternalLink,
  FileText,
  RotateCcw,
  Mail,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Download,
  Printer,
  LayoutGrid,
  Table2,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  Building2,
  BookOpen,
  Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LearningCenter, LearnerRecord } from '../types';

const DEFAULT_CLC_LOGO =
  'https://assets.zyrosite.com/9YUzPp6Sl5wchwlR/tcsd_als_logo-removebg-preview-MFRKBcgiM2kw9RGR.png';

const DEFAULT_DISTRICTS = [
  'South A',
  'South B',
  'West A',
  'West B',
  'West C',
  'Central A',
  'Central B',
  'East',
  'North A',
  'North B'
];

function extractDriveFileId(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/
  ];
  for (const p of patterns) {
    const m = trimmed.match(p);
    if (m && m[1]) return m[1];
  }
  return null;
}

function getGoogleDriveDirectLink(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  const id = extractDriveFileId(trimmed);
  if (id) {
    return `https://lh3.googleusercontent.com/d/${id}=s220`;
  }
  return trimmed;
}

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${trimmed.replace(/"/g, '""')}"`;
}

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface CLCProfileDirectoryViewProps {
  learningCenters: LearningCenter[];
  learners?: LearnerRecord[];
  onAddCenter: (center: LearningCenter) => void;
  onDeleteCenter: (id: string) => void;
  onUpdateCenter: (id: string, updated: Partial<LearningCenter>) => void;
  onSyncCenters?: () => Promise<any>;
  isSyncing?: boolean;
  accessToken?: string | null;
}

type StatusFilter = 'All' | 'active' | 'needs-resources' | 'under-construction';

interface CLCFormState {
  name: string;
  code: string;
  address: string;
  district: string;
  psdsSupervisor: string;
  category: string;
  type: string;
  established: string;
  modality: string;
  program: string;
  teacher: string;
  email: string;
  phone: string;
  partnerName: string;
  partnerPosition: string;
  partnerContact: string;
  partnershipDoc: string;
  maleEnrollees: string;
  femaleEnrollees: string;
  enrolled: number;
  status: 'active' | 'needs-resources' | 'under-construction';
  facilitiesText: string;
  lat: number;
  lng: number;
}

const EMPTY_FORM: CLCFormState = {
  name: '',
  code: '',
  address: '',
  district: 'South A',
  psdsSupervisor: '',
  category: 'Community-Based Learning Centers (CBLCs)',
  type: 'Type 1',
  established: '',
  modality: 'Face-to-Face',
  program: 'Basic Literacy Program, A&E Elementary and A&E Junior High School',
  teacher: '',
  email: '',
  phone: '',
  partnerName: '',
  partnerPosition: '',
  partnerContact: '',
  partnershipDoc: '',
  maleEnrollees: '',
  femaleEnrollees: '',
  enrolled: 0,
  status: 'active',
  facilitiesText: 'Self-Learning Modules (SLMs), Community Learning Facility',
  lat: 15.485,
  lng: 120.595
};

function getDerivedCenterStats(clc: LearningCenter, learners: LearnerRecord[]) {
  const cName = clc.name?.toLowerCase().trim() || '';
  const cCode = clc.code?.toLowerCase().trim() || '';

  const matching = (learners || []).filter((l) => {
    const lName = l.clcName?.toLowerCase().trim() || '';
    const lCode = l.clcCode?.toLowerCase().trim() || '';
    const lBrgy = l.barangay?.toLowerCase().trim() || '';
    if (lName && cName && (lName === cName || cName.includes(lName) || lName.includes(cName))) return true;
    if (lCode && cCode && lCode === cCode) return true;
    if (lBrgy && (cName.includes(lBrgy) || (clc.address && clc.address.toLowerCase().includes(lBrgy)))) return true;
    return false;
  });

  const computedMale = matching.filter((l) => l.gender?.toLowerCase() === 'male').length;
  const computedFemale = matching.filter((l) => l.gender?.toLowerCase() === 'female').length;

  const maleCount = clc.maleEnrollees ?? (matching.length > 0 ? computedMale : 0);
  const femaleCount = clc.femaleEnrollees ?? (matching.length > 0 ? computedFemale : 0);
  const totalCount =
    clc.totalEnrollees ??
    (clc.maleEnrollees !== undefined || clc.femaleEnrollees !== undefined
      ? maleCount + femaleCount
      : matching.length > 0
      ? maleCount + femaleCount
      : clc.enrolled || 0);

  return { maleCount, femaleCount, totalCount };
}

function getStatusMeta(status: LearningCenter['status']) {
  if (status === 'active') {
    return {
      label: 'Active',
      badge: 'Active Operations',
      className: 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    };
  }
  if (status === 'needs-resources') {
    return {
      label: 'Needs Resources',
      badge: 'Resource Shortage',
      className: 'bg-amber-50 text-amber-700 border border-amber-200'
    };
  }
  return {
    label: 'Planned',
    badge: 'Development / Plan',
    className: 'bg-blue-50 text-blue-700 border border-blue-200'
  };
}

function formatYearEstablished(value?: string): string {
  if (!value || !value.trim()) return '—';
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed.slice(0, 4);
  return trimmed;
}

export default function CLCProfileDirectoryView({
  learningCenters,
  learners = [],
  onAddCenter,
  onDeleteCenter,
  onUpdateCenter,
  onSyncCenters,
  isSyncing = false,
  accessToken = null
}: CLCProfileDirectoryViewProps) {
  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const [isLocalSyncing, setIsLocalSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('All');
  const [selectedClcName, setSelectedClcName] = useState<string>('All');

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedCLC, setSelectedCLC] = useState<LearningCenter | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Shared Add/Edit Form
  const [form, setForm] = useState<CLCFormState>(EMPTY_FORM);

  // Report Generator State
  const [isGeneratingDoc, setIsGeneratingDoc] = useState(false);
  const [generatedDocLink, setGeneratedDocLink] = useState<string | null>(null);
  const [docErrorMessage, setDocErrorMessage] = useState<string | null>(null);

  const handleSync = async () => {
    setSyncNotice(null);
    if (onSyncCenters) {
      try {
        const res = await onSyncCenters();
        setSyncNotice({
          type: 'success',
          message: `Synced ${res?.count ?? learningCenters.length} CLC profile records from Google Sheets.`
        });
      } catch (err: any) {
        setSyncNotice({
          type: 'error',
          message: err?.message || 'Unable to sync CLC profiles from Google Sheets. Showing currently loaded records.'
        });
      }
      return;
    }

    setIsLocalSyncing(true);
    try {
      const { syncAllCLCSheets } = await import('../utils/clcSheetsSync');
      const { centers } = await syncAllCLCSheets(accessToken);
      setSyncNotice({
        type: 'success',
        message: `Fetched ${centers.length} CLC profile records from Google Sheets.`
      });
    } catch (err: any) {
      console.error('Local CLC sync failed:', err);
      setSyncNotice({
        type: 'error',
        message: err?.message || 'Local Google Sheets sync failed.'
      });
    } finally {
      setIsLocalSyncing(false);
    }
  };

  useEffect(() => {
    if (learningCenters.length === 0) {
      handleSync().catch((e) => console.warn('Mount auto sync failed:', e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep selected modal record synchronized with external updates
  useEffect(() => {
    if (!selectedCLC) return;
    const latest = learningCenters.find((c) => c.id === selectedCLC.id);
    if (latest) {
      setSelectedCLC(latest);
    } else {
      setIsDetailModalOpen(false);
      setSelectedCLC(null);
    }
  }, [learningCenters, selectedCLC]);

  const scrollTable = (direction: 'left' | 'right') => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollBy({ left: direction === 'left' ? -600 : 600, behavior: 'smooth' });
    }
  };

  // Dynamic dropdown options sourced directly from loaded learningCenters
  const districtOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_DISTRICTS);
    learningCenters.forEach((c) => {
      if (c.district && c.district.trim()) set.add(c.district.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [learningCenters]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    learningCenters.forEach((c) => {
      if (c.category && c.category.trim()) set.add(c.category.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [learningCenters]);

  const clcNameOptions = useMemo(() => {
    const set = new Set<string>();
    learningCenters.forEach((c) => {
      if (c.name && c.name.trim()) set.add(c.name.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [learningCenters]);

  const filteredCLCs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return learningCenters.filter((clc) => {
      const matchesSearch =
        !q ||
        clc.name.toLowerCase().includes(q) ||
        (clc.code || '').toLowerCase().includes(q) ||
        (clc.address || '').toLowerCase().includes(q) ||
        (clc.teacher || '').toLowerCase().includes(q) ||
        (clc.psdsSupervisor || '').toLowerCase().includes(q) ||
        (clc.partnerName || '').toLowerCase().includes(q) ||
        (clc.program || '').toLowerCase().includes(q) ||
        (clc.facilities && clc.facilities.some((f) => f.toLowerCase().includes(q)));

      const matchesDistrict = selectedDistrict === 'All' || clc.district === selectedDistrict;
      const matchesCategory = selectedCategory === 'All' || (clc.category || '') === selectedCategory;
      const matchesStatus = selectedStatus === 'All' || clc.status === selectedStatus;
      const matchesDropdownCenter = selectedClcName === 'All' || clc.name === selectedClcName;

      return matchesSearch && matchesDistrict && matchesCategory && matchesStatus && matchesDropdownCenter;
    });
  }, [learningCenters, searchQuery, selectedDistrict, selectedCategory, selectedStatus, selectedClcName]);

  const metrics = useMemo(() => {
    const total = learningCenters.length;
    const active = learningCenters.filter((c) => c.status === 'active').length;
    const needsResources = learningCenters.filter((c) => c.status === 'needs-resources').length;
    const construction = learningCenters.filter((c) => c.status === 'under-construction').length;
    const totalEnrolled = learningCenters.reduce((sum, c) => sum + getDerivedCenterStats(c, learners).totalCount, 0);
    return { total, active, needsResources, construction, totalEnrolled };
  }, [learningCenters, learners]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedDistrict !== 'All' ||
    selectedCategory !== 'All' ||
    selectedStatus !== 'All' ||
    selectedClcName !== 'All';

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedDistrict('All');
    setSelectedCategory('All');
    setSelectedStatus('All');
    setSelectedClcName('All');
  };

  const openDetailModal = (clc: LearningCenter) => {
    setSelectedCLC(clc);
    setIsDetailModalOpen(true);
    setIsEditing(false);
    setConfirmDeleteId(null);
    setGeneratedDocLink(null);
    setDocErrorMessage(null);
  };

  const openAddModal = () => {
    setForm({
      ...EMPTY_FORM,
      lat: 15.485,
      lng: 120.595
    });
    setIsAddModalOpen(true);
  };

  const startEditing = (clc: LearningCenter) => {
    setForm({
      name: clc.name || '',
      code: clc.code || '',
      address: clc.address || '',
      district: clc.district || 'South A',
      psdsSupervisor: clc.psdsSupervisor || '',
      category: clc.category || 'Community-Based Learning Centers (CBLCs)',
      type: clc.type || 'Type 1',
      established: clc.established || '',
      modality: clc.modality || 'Face-to-Face',
      program: clc.program || '',
      teacher: clc.teacher || '',
      email: clc.email || '',
      phone: clc.phone || '',
      partnerName: clc.partnerName || '',
      partnerPosition: clc.partnerPosition || '',
      partnerContact: clc.partnerContact || '',
      partnershipDoc: clc.partnershipDoc || '',
      maleEnrollees: clc.maleEnrollees !== undefined ? String(clc.maleEnrollees) : '',
      femaleEnrollees: clc.femaleEnrollees !== undefined ? String(clc.femaleEnrollees) : '',
      enrolled: clc.enrolled || 0,
      status: clc.status || 'active',
      facilitiesText: Array.isArray(clc.facilities) ? clc.facilities.join(', ') : '',
      lat: clc.lat ?? 15.485,
      lng: clc.lng ?? 120.595
    });
    setConfirmDeleteId(null);
    setIsEditing(true);
  };

  const buildProfilePayload = (state: CLCFormState) => {
    const facilities = state.facilitiesText
      .split(',')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);

    const maleVal = state.maleEnrollees.trim() !== '' ? Math.max(0, Number(state.maleEnrollees) || 0) : undefined;
    const femaleVal = state.femaleEnrollees.trim() !== '' ? Math.max(0, Number(state.femaleEnrollees) || 0) : undefined;
    const totalFromGender = maleVal !== undefined || femaleVal !== undefined ? (maleVal || 0) + (femaleVal || 0) : undefined;
    const resolvedEnrolled = totalFromGender !== undefined ? totalFromGender : Math.max(0, Number(state.enrolled) || 0);

    return {
      name: state.name.trim(),
      code: state.code.trim(),
      address: state.address.trim(),
      district: state.district,
      psdsSupervisor: state.psdsSupervisor.trim(),
      category: state.category.trim(),
      type: state.type.trim(),
      established: state.established.trim(),
      modality: state.modality.trim(),
      program: state.program.trim(),
      teacher: state.teacher.trim(),
      email: state.email.trim(),
      phone: state.phone.trim(),
      partnerName: state.partnerName.trim(),
      partnerPosition: state.partnerPosition.trim(),
      partnerContact: state.partnerContact.trim(),
      partnershipDoc: state.partnershipDoc.trim(),
      maleEnrollees: maleVal,
      femaleEnrollees: femaleVal,
      totalEnrollees: resolvedEnrolled,
      enrolled: resolvedEnrolled,
      status: state.status,
      facilities,
      lat: Number(state.lat) || 15.485,
      lng: Number(state.lng) || 120.595,
      geolocation: `${(Number(state.lat) || 15.485).toFixed(4)}, ${(Number(state.lng) || 120.595).toFixed(4)}`
    };
  };

  const handleCreateCLC = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.teacher.trim()) return;

    const payload = buildProfilePayload(form);
    const newCenter: LearningCenter = {
      id: `clc-custom-${Date.now()}`,
      no: String(learningCenters.length + 1),
      ...payload
    };

    onAddCenter(newCenter);
    setIsAddModalOpen(false);
    setSyncNotice({
      type: 'success',
      message: `Added "${newCenter.name}" to the Community Learning Center Profile.`
    });
  };

  const handleUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCLC || !form.name.trim() || !form.teacher.trim()) return;

    const updatedData = buildProfilePayload(form);
    onUpdateCenter(selectedCLC.id, updatedData);
    setSelectedCLC((prev) => (prev ? { ...prev, ...updatedData } : null));
    setIsEditing(false);
    setSyncNotice({
      type: 'success',
      message: `Updated profile details for "${updatedData.name}".`
    });
  };

  const handleConfirmDelete = (clc: LearningCenter) => {
    onDeleteCenter(clc.id);
    setConfirmDeleteId(null);
    setIsDetailModalOpen(false);
    setSelectedCLC(null);
    setSyncNotice({
      type: 'success',
      message: `Removed "${clc.name}" from the local CLC Profile registry.`
    });
  };

  const handleExportCSV = () => {
    const headers = [
      'No.',
      'Learning Center',
      'Learning Center Code',
      'Address',
      'District',
      'PSDS Supervisor',
      'Category',
      'Type',
      'Year Established',
      'Modality',
      'Program',
      'Status',
      'Name of Teacher',
      'Email Address',
      'Contact Number',
      'Authorized Representative',
      'Representative Position',
      'Representative Contact',
      'Partnership Document',
      'Male',
      'Female',
      'Total Learners',
      'Facilities'
    ];

    const rows = filteredCLCs.map((clc, idx) => {
      const { maleCount, femaleCount, totalCount } = getDerivedCenterStats(clc, learners);
      return [
        clc.no || idx + 1,
        clc.name,
        clc.code || '',
        clc.address || '',
        clc.district,
        clc.psdsSupervisor || '',
        clc.category || '',
        clc.type || '',
        formatYearEstablished(clc.established),
        clc.modality || '',
        clc.program || '',
        getStatusMeta(clc.status).label,
        clc.teacher || '',
        clc.email || '',
        clc.phone || '',
        clc.partnerName || '',
        clc.partnerPosition || '',
        clc.partnerContact || '',
        clc.partnershipDoc || '',
        maleCount,
        femaleCount,
        totalCount,
        (clc.facilities || []).join('; ')
      ]
        .map(csvSafeCell)
        .join(',');
    });

    const csv = [headers.map(csvSafeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TCSD_ALS_CLC_Profile_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const generateGoogleDocReport = async (clc: LearningCenter) => {
    setIsGeneratingDoc(true);
    setGeneratedDocLink(null);
    setDocErrorMessage(null);

    try {
      const { maleCount, femaleCount, totalCount } = getDerivedCenterStats(clc, learners);
      const response = await fetch('/api/clc/generate-google-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...clc,
          maleEnrollees: maleCount,
          femaleEnrollees: femaleCount,
          totalEnrollees: totalCount
        })
      });

      if (!response.ok) {
        let serverErr = `Server responded with HTTP status ${response.status}`;
        try {
          const errBody = await response.json();
          if (errBody?.error) serverErr = errBody.error;
        } catch {
          // keep default message
        }
        throw new Error(serverErr);
      }

      const resData = await response.json();
      if (resData.success && resData.webViewLink) {
        setGeneratedDocLink(resData.webViewLink);
      } else {
        throw new Error(resData.error || 'Unable to acquire shared Google Doc link from server.');
      }
    } catch (err: any) {
      console.error('Failed to generate Google Document:', err);
      setDocErrorMessage(err?.message || 'Network exception contacting reporting services.');
    } finally {
      setIsGeneratingDoc(false);
    }
  };

  const renderFormFields = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="sm:col-span-2">
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            CLC Name *
          </label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. Alvindia Community Based Learning Center"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#002B6D]"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            CLC Code
          </label>
          <input
            type="text"
            value={form.code}
            onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
            placeholder="e.g. CLC-001"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#002B6D]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            Address / Location
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            placeholder="Barangay, Tarlac City"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#002B6D]"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            District Hub
          </label>
          <select
            value={form.district}
            onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white focus:outline-none focus:border-[#002B6D]"
          >
            {districtOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            Category
          </label>
          <input
            type="text"
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            placeholder="CBLCs / School-Based"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            Type
          </label>
          <select
            value={form.type}
            onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white focus:outline-none focus:border-[#002B6D]"
          >
            <option value="Type 1">Type 1</option>
            <option value="Type 2">Type 2</option>
            <option value="Type 3">Type 3</option>
            <option value="Type 4">Type 4</option>
            <option value="Type 5">Type 5</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            Year / Date Established
          </label>
          <input
            type="text"
            value={form.established}
            onChange={(e) => setForm((p) => ({ ...p, established: e.target.value }))}
            placeholder="e.g. 2019"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            Modality
          </label>
          <input
            type="text"
            value={form.modality}
            onChange={(e) => setForm((p) => ({ ...p, modality: e.target.value }))}
            placeholder="Face-to-Face / Blended"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            Operational Status
          </label>
          <select
            value={form.status}
            onChange={(e) =>
              setForm((p) => ({ ...p, status: e.target.value as CLCFormState['status'] }))
            }
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white focus:outline-none focus:border-[#002B6D]"
          >
            <option value="active">Active (Fully Operational)</option>
            <option value="needs-resources">Needs Resources / Supplies</option>
            <option value="under-construction">Planned / Mobilization Phase</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            PSDS Supervisor
          </label>
          <input
            type="text"
            value={form.psdsSupervisor}
            onChange={(e) => setForm((p) => ({ ...p, psdsSupervisor: e.target.value }))}
            placeholder="District Supervisor"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
          />
        </div>
      </div>

      <div>
        <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
          Programs Offered
        </label>
        <input
          type="text"
          value={form.program}
          onChange={(e) => setForm((p) => ({ ...p, program: e.target.value }))}
          placeholder="Basic Literacy Program, A&E Elementary, A&E Junior High School"
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
        />
      </div>

      <div className="pt-2 border-t border-slate-100">
        <p className="text-[10px] font-black uppercase tracking-wider text-[#002B6D] font-mono mb-2.5">
          Assigned ALS Teacher & Contact
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Teacher Name *
            </label>
            <input
              type="text"
              required
              value={form.teacher}
              onChange={(e) => setForm((p) => ({ ...p, teacher: e.target.value }))}
              placeholder="e.g. Melody Anne B. Aquino"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Email Address
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="name@deped.gov.ph"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Contact Number
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="09XXXXXXXXX"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100">
        <p className="text-[10px] font-black uppercase tracking-wider text-[#002B6D] font-mono mb-2.5">
          Authorized Partner Representative & MOA
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Representative Name
            </label>
            <input
              type="text"
              value={form.partnerName}
              onChange={(e) => setForm((p) => ({ ...p, partnerName: e.target.value }))}
              placeholder="Barangay Captain / Partner Head"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Position / Designation
            </label>
            <input
              type="text"
              value={form.partnerPosition}
              onChange={(e) => setForm((p) => ({ ...p, partnerPosition: e.target.value }))}
              placeholder="e.g. Punong Barangay"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Representative Contact
            </label>
            <input
              type="text"
              value={form.partnerContact}
              onChange={(e) => setForm((p) => ({ ...p, partnerContact: e.target.value }))}
              placeholder="09XXXXXXXXX"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Partnership Document / Link
            </label>
            <input
              type="text"
              value={form.partnershipDoc}
              onChange={(e) => setForm((p) => ({ ...p, partnershipDoc: e.target.value }))}
              placeholder="MOA filename or Drive URL"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100">
        <p className="text-[10px] font-black uppercase tracking-wider text-[#002B6D] font-mono mb-2.5">
          Enrollment & Facilities
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-3.5">
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Male Learners
            </label>
            <input
              type="number"
              min={0}
              value={form.maleEnrollees}
              onChange={(e) => setForm((p) => ({ ...p, maleEnrollees: e.target.value }))}
              placeholder="Optional"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Female Learners
            </label>
            <input
              type="number"
              min={0}
              value={form.femaleEnrollees}
              onChange={(e) => setForm((p) => ({ ...p, femaleEnrollees: e.target.value }))}
              placeholder="Optional"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Active Enrollees
            </label>
            <input
              type="number"
              min={0}
              value={
                form.maleEnrollees.trim() !== '' || form.femaleEnrollees.trim() !== ''
                  ? (Number(form.maleEnrollees) || 0) + (Number(form.femaleEnrollees) || 0)
                  : form.enrolled
              }
              disabled={form.maleEnrollees.trim() !== '' || form.femaleEnrollees.trim() !== ''}
              onChange={(e) => setForm((p) => ({ ...p, enrolled: Number(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D] disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>
        </div>

        <div className="mb-3.5">
          <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
            Specialized Facilities & Resources (comma separated)
          </label>
          <input
            type="text"
            value={form.facilitiesText}
            onChange={(e) => setForm((p) => ({ ...p, facilitiesText: e.target.value }))}
            placeholder="e.g. Tablet Library, Solar Power Kit, Self-Learning Modules"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#002B6D]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Latitude
            </label>
            <input
              type="number"
              step="any"
              value={form.lat}
              onChange={(e) => setForm((p) => ({ ...p, lat: Number(e.target.value) }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 font-mono tracking-wider mb-1 block">
              Longitude
            </label>
            <input
              type="number"
              step="any"
              value={form.lng}
              onChange={(e) => setForm((p) => ({ ...p, lng: Number(e.target.value) }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-semibold focus:outline-none focus:border-[#002B6D]"
            />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div id="clc-profile-directory-container" className="space-y-5 max-h-full overflow-y-auto pr-1">
      {/* 1. Header Banner & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 bg-[#E3EDFA] text-[#002B6D] rounded-xl">
              <School className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-black text-slate-800 tracking-tight">
              Community Learning Center Profile
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-mono font-bold text-slate-600">
              {filteredCLCs.length} of {learningCenters.length} shown
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5 font-medium">
            Official Tarlac City ALS Community Learning Center registry — manage center dossiers, district supervisors, partner MOAs, learner counts, and Google Docs exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredCLCs.length === 0}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-xs transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={handleSync}
            disabled={isSyncing || isLocalSyncing}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#002B6D] font-bold text-xs rounded-xl border border-slate-200 shadow-xs transition active:scale-[0.98] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing || isLocalSyncing ? 'animate-spin' : ''}`} />
            {isSyncing || isLocalSyncing ? 'Syncing...' : 'Sync Google Sheet'}
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#002B6D] hover:bg-[#002252] text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Register New CLC
          </button>
        </div>
      </div>

      {/* Sync / Action Status Notice */}
      {syncNotice && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs font-semibold print:hidden ${
            syncNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {syncNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{syncNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5 transition cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Statistical Metric Counters (Interactive Status Quick-Filters) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <button
          type="button"
          onClick={() => setSelectedStatus('All')}
          className={`text-left bg-white p-4 rounded-2xl border transition cursor-pointer ${
            selectedStatus === 'All'
              ? 'border-[#002B6D] ring-2 ring-[#002B6D]/10'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
            Total Registry
          </span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-800 tracking-tight">{metrics.total}</span>
            <span className="text-[10px] text-slate-400 font-medium">centers</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus((s) => (s === 'active' ? 'All' : 'active'))}
          className={`text-left bg-white p-4 rounded-2xl border transition cursor-pointer ${
            selectedStatus === 'active'
              ? 'border-emerald-500 ring-2 ring-emerald-500/15'
              : 'border-slate-200 hover:border-emerald-300'
          }`}
        >
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
            Active CLCs
          </span>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-2xl font-black text-emerald-600 tracking-tight">{metrics.active}</span>
            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[9px] font-bold rounded-full">
              LIVE
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus((s) => (s === 'needs-resources' ? 'All' : 'needs-resources'))}
          className={`text-left bg-white p-4 rounded-2xl border transition cursor-pointer ${
            selectedStatus === 'needs-resources'
              ? 'border-amber-500 ring-2 ring-amber-500/15'
              : 'border-slate-200 hover:border-amber-300'
          }`}
        >
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
            Needs Resources
          </span>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-2xl font-black text-amber-600 tracking-tight">{metrics.needsResources}</span>
            <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 text-[9px] font-bold rounded-full">
              PENDING
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus((s) => (s === 'under-construction' ? 'All' : 'under-construction'))}
          className={`text-left bg-white p-4 rounded-2xl border transition cursor-pointer ${
            selectedStatus === 'under-construction'
              ? 'border-blue-500 ring-2 ring-blue-500/15'
              : 'border-slate-200 hover:border-blue-300'
          }`}
        >
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
            Under Dev
          </span>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-2xl font-black text-blue-600 tracking-tight">{metrics.construction}</span>
            <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-[9px] font-bold rounded-full">
              PLAN
            </span>
          </div>
        </button>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 col-span-2 md:col-span-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
            Enrolled Registry
          </span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-800 tracking-tight">{metrics.totalEnrolled}</span>
            <span className="text-[10px] text-slate-400 font-bold">learners</span>
          </div>
        </div>
      </div>

      {/* 3. Search, Dynamic Filters & View Switcher */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3 print:hidden">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative grow">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search CLC name, code, address, teacher, PSDS supervisor, partner, or facilities..."
              className="w-full pl-9 pr-4 py-2 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs placeholder:text-slate-400 font-medium focus:outline-none focus:border-[#002B6D] transition"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 self-start lg:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-[#002B6D] shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-[#002B6D] shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">District:</span>
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="px-3 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D] transition"
            >
              <option value="All">All Districts</option>
              {districtOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D] transition max-w-[230px]"
            >
              <option value="All">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">Center:</span>
            <select
              value={selectedClcName}
              onChange={(e) => setSelectedClcName(e.target.value)}
              className="px-3 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#002B6D] transition max-w-[285px]"
              id="clc-search-dropdown"
            >
              <option value="All">All Community Learning Centers ({clcNameOptions.length})</option>
              {clcNameOptions.map((clcName) => (
                <option key={clcName} value={clcName}>
                  {clcName}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer ml-auto"
            >
              <RotateCcw className="w-3 h-3" />
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* 4. TABLE VIEW */}
      {viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden relative group/table">
          <button
            type="button"
            onClick={() => scrollTable('left')}
            className="absolute left-3 top-[50%] -translate-y-1/2 z-20 p-2.5 bg-white hover:bg-[#002B6D] text-slate-700 hover:text-white border border-slate-200 shadow-md rounded-full opacity-0 group-hover/table:opacity-95 transition-all cursor-pointer print:hidden"
            title="Scroll Left"
            aria-label="Scroll table left"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => scrollTable('right')}
            className="absolute right-3 top-[50%] -translate-y-1/2 z-20 p-2.5 bg-white hover:bg-[#002B6D] text-slate-700 hover:text-white border border-slate-200 shadow-md rounded-full opacity-0 group-hover/table:opacity-95 transition-all cursor-pointer print:hidden"
            title="Scroll Right"
            aria-label="Scroll table right"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div ref={tableContainerRef} className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse table-auto">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[#002B6D] font-mono text-[10px] uppercase font-bold tracking-wider">
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">NO.</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">LOGO</th>
                  <th className="py-3.5 px-4 text-left min-w-[220px]">LEARNING CENTER</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[130px]">LEARNING CENTER CODE</th>
                  <th className="py-3.5 px-3 text-left min-w-[180px]">ADDRESS</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">DISTRICT</th>
                  <th className="py-3.5 px-3 text-left whitespace-nowrap min-w-[170px]">PSDS SUPERVISOR</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">CATEGORY</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">TYPE</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">YEAR ESTABLISHED</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">MODALITY</th>
                  <th className="py-3.5 px-4 text-left min-w-[220px]">PROGRAM</th>
                  <th className="py-3.5 px-4 text-left whitespace-nowrap min-w-[160px]">NAME OF TEACHER</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">TEACHER PHOTO</th>
                  <th className="py-3.5 px-4 text-left min-w-[180px]">EMAIL ADDRESS</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[130px]">CONTACT NUMBER</th>
                  <th className="py-3.5 px-4 text-left min-w-[180px]">AUTHORIZED REPRESENTATIVE</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[130px]">POSITION</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[140px]">REP. CONTACT</th>
                  <th className="py-3.5 px-4 text-center min-w-[170px]">PARTNERSHIP DOCUMENT</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">MALE</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap">FEMALE</th>
                  <th className="py-3.5 px-3 text-center whitespace-nowrap bg-slate-100/70">TOTAL LEARNERS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCLCs.length === 0 ? (
                  <tr>
                    <td colSpan={23} className="text-center py-14 text-slate-400">
                      <RotateCcw className="w-8 h-8 mx-auto mb-3 text-slate-300" />
                      <p className="text-xs font-semibold text-slate-500">
                        No learning centers match the current search or filter settings.
                      </p>
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-3 px-3.5 py-1.5 rounded-lg bg-[#E3EDFA] text-[#002B6D] text-xs font-bold hover:bg-[#d2e2f7] transition cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredCLCs.map((clc, idx) => {
                    const displayPic = getGoogleDriveDirectLink(clc.teacherPicture);
                    const rawLogoUrl = getGoogleDriveDirectLink(clc.logo) || DEFAULT_CLC_LOGO;
                    const logoDriveId = extractDriveFileId(clc.logo);
                    const picDriveId = extractDriveFileId(clc.teacherPicture);
                    const { maleCount, femaleCount, totalCount } = getDerivedCenterStats(clc, learners);
                    const statusMeta = getStatusMeta(clc.status);
                    const code = clc.code?.trim() || '—';
                    const email = clc.email?.trim() || '—';
                    const phone = clc.phone?.trim() || '—';
                    const partnershipDoc = clc.partnershipDoc?.trim() || '';
                    const docHref = partnershipDoc
                      ? isSafeExternalUrl(partnershipDoc)
                        ? partnershipDoc
                        : `https://drive.google.com/drive/search?q=${encodeURIComponent(partnershipDoc)}`
                      : '';

                    return (
                      <tr
                        key={clc.id || idx}
                        className="hover:bg-slate-50/80 transition-colors border-b border-slate-100 text-xs"
                      >
                        <td className="py-3 px-3 font-mono font-bold text-slate-500 text-center whitespace-nowrap">
                          {clc.no || idx + 1}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center">
                            <img
                              src={rawLogoUrl}
                              alt={`${clc.name} logo`}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (logoDriveId && !img.dataset.proxyTried) {
                                  img.dataset.proxyTried = '1';
                                  img.src = `/api/drive/image-proxy?fileId=${encodeURIComponent(logoDriveId)}${accessToken ? `&token=${encodeURIComponent(accessToken)}` : ''}`;
                                } else {
                                  img.src = DEFAULT_CLC_LOGO;
                                }
                              }}
                              className="w-9 h-9 object-contain rounded-lg p-0.5 border border-slate-200 bg-white"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            <button
                              type="button"
                              onClick={() => openDetailModal(clc)}
                              className="font-bold text-[#002B6D] hover:underline text-left block leading-snug cursor-pointer"
                            >
                              {clc.name}
                            </button>
                            <span className={`inline-block px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase ${statusMeta.className}`}>
                              {statusMeta.label}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-slate-700 text-center whitespace-nowrap text-[11px]">
                          {code}
                        </td>
                        <td className="py-3 px-3 text-slate-600 text-[11px] leading-relaxed">
                          {clc.address || 'Tarlac City'}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-700 text-center whitespace-nowrap">
                          {clc.district}
                        </td>
                        <td className="py-3 px-3 text-slate-700 text-[11px] font-medium whitespace-nowrap">
                          {clc.psdsSupervisor || '—'}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {clc.category || 'CBLCs'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            {clc.type || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-600 text-center whitespace-nowrap">
                          {formatYearEstablished(clc.established)}
                        </td>
                        <td className="py-3 px-3 text-slate-700 text-center whitespace-nowrap font-medium">
                          {clc.modality || 'Face-to-Face'}
                        </td>
                        <td className="py-3 px-4 text-slate-600 text-[11px] leading-relaxed">
                          {clc.program || '—'}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                          {clc.teacher || 'Unassigned'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center">
                            <div className="w-10 h-12 border border-slate-200 bg-slate-50 rounded-lg overflow-hidden flex items-center justify-center p-0.5">
                              {displayPic ? (
                                <img
                                  src={displayPic}
                                  alt={clc.teacher || 'Teacher'}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    const img = e.currentTarget;
                                    if (picDriveId && !img.dataset.proxyTried) {
                                      img.dataset.proxyTried = '1';
                                      img.src = `/api/drive/image-proxy?fileId=${encodeURIComponent(picDriveId)}${accessToken ? `&token=${encodeURIComponent(accessToken)}` : ''}`;
                                    }
                                  }}
                                  className="w-full h-full object-cover rounded"
                                />
                              ) : (
                                <div className="w-full h-full bg-slate-100 rounded flex items-center justify-center text-center text-[7px] text-slate-400 font-extrabold uppercase leading-tight p-0.5">
                                  No Photo
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {email}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-700 text-center whitespace-nowrap">
                          {phone}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                          {clc.partnerName || '—'}
                        </td>
                        <td className="py-3 px-3 text-slate-700 text-center whitespace-nowrap font-medium">
                          {clc.partnerPosition || '—'}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-700 text-center whitespace-nowrap">
                          {clc.partnerContact || '—'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {docHref ? (
                            <a
                              href={docHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 text-[11px] font-bold transition"
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0 text-sky-600" />
                              <span className="truncate max-w-[130px]">{partnershipDoc}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400 text-xs font-mono">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-sky-700 text-center whitespace-nowrap">
                          {maleCount}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-rose-700 text-center whitespace-nowrap">
                          {femaleCount}
                        </td>
                        <td className="py-3 px-3 font-mono font-black text-slate-900 text-center whitespace-nowrap bg-slate-50/70">
                          {totalCount}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 5. PROFILE CARDS GALLERY VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCLCs.length === 0 ? (
            <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-400">
              <RotateCcw className="w-8 h-8 mx-auto mb-3 text-slate-300" />
              <p className="text-xs font-semibold text-slate-500">
                No learning centers match the current search or filter settings.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 px-3.5 py-1.5 rounded-lg bg-[#E3EDFA] text-[#002B6D] text-xs font-bold hover:bg-[#d2e2f7] transition cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            filteredCLCs.map((clc, idx) => {
              const rawLogoUrl = getGoogleDriveDirectLink(clc.logo) || DEFAULT_CLC_LOGO;
              const logoDriveId = extractDriveFileId(clc.logo);
              const statusMeta = getStatusMeta(clc.status);
              const { maleCount, femaleCount, totalCount } = getDerivedCenterStats(clc, learners);

              return (
                <div
                  key={clc.id || idx}
                  className="bg-white border border-slate-200 hover:border-[#002B6D]/40 rounded-2xl p-4 shadow-xs transition flex flex-col gap-3.5"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={rawLogoUrl}
                      alt={`${clc.name} logo`}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (logoDriveId && !img.dataset.proxyTried) {
                          img.dataset.proxyTried = '1';
                          img.src = `/api/drive/image-proxy?fileId=${encodeURIComponent(logoDriveId)}${accessToken ? `&token=${encodeURIComponent(accessToken)}` : ''}`;
                        } else {
                          img.src = DEFAULT_CLC_LOGO;
                        }
                      }}
                      className="w-11 h-11 rounded-xl border border-slate-200 object-contain p-1 bg-white shrink-0"
                    />
                    <div className="min-w-0 grow">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold text-slate-400">
                          {clc.code?.trim() || `#${clc.no || idx + 1}`}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase shrink-0 ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openDetailModal(clc)}
                        className="text-sm font-black text-[#002B6D] hover:underline text-left leading-snug mt-0.5 cursor-pointer"
                      >
                        {clc.name}
                      </button>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                        <span className="truncate">{clc.address || 'Tarlac City'}</span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div>
                      <span className="text-[9px] font-mono uppercase text-slate-400 block font-bold">District</span>
                      <span className="font-bold text-slate-700">{clc.district}</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-mono uppercase text-slate-400 block font-bold">Modality</span>
                      <span className="font-bold text-slate-700">{clc.modality || 'Face-to-Face'}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[9px] font-mono uppercase text-slate-400 block font-bold">Assigned Teacher</span>
                      <span className="font-bold text-slate-800">{clc.teacher || 'Unassigned'}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[9px] font-mono uppercase text-slate-400 block font-bold">PSDS Supervisor</span>
                      <span className="font-medium text-slate-700">{clc.psdsSupervisor || '—'}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-sky-700 font-bold">M: {maleCount}</span>
                      <span className="text-rose-700 font-bold">F: {femaleCount}</span>
                      <span className="text-slate-900 font-black">Total: {totalCount}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDetailModal(clc)}
                      className="text-xs font-bold text-[#002B6D] hover:underline cursor-pointer"
                    >
                      View Profile
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ==================== 6. DETAIL & EDIT DOSSIER MODAL ==================== */}
      <AnimatePresence>
        {isDetailModalOpen && selectedCLC && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white w-full max-w-3xl rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Header */}
              <div className="bg-[#002B6D] px-6 py-4 flex items-center justify-between text-white shrink-0">
                <div className="flex items-center gap-2.5">
                  <School className="w-5 h-5 text-sky-300" />
                  <div>
                    <h2 className="font-extrabold text-sm tracking-tight">
                      Community Learning Center Dossier
                    </h2>
                    <p className="text-[10px] text-sky-200 font-mono">
                      ID: {selectedCLC.id} {selectedCLC.code ? `• CODE: ${selectedCLC.code}` : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsDetailModalOpen(false)}
                  className="p-1.5 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-5 grow">
                {!isEditing ? (
                  (() => {
                    const { maleCount, femaleCount, totalCount } = getDerivedCenterStats(selectedCLC, learners);
                    const statusMeta = getStatusMeta(selectedCLC.status);
                    const logoUrl = getGoogleDriveDirectLink(selectedCLC.logo) || DEFAULT_CLC_LOGO;
                    const teacherPicUrl = getGoogleDriveDirectLink(selectedCLC.teacherPicture);
                    const docStr = selectedCLC.partnershipDoc?.trim() || '';
                    const docHref = docStr
                      ? isSafeExternalUrl(docStr)
                        ? docStr
                        : `https://drive.google.com/drive/search?q=${encodeURIComponent(docStr)}`
                      : '';

                    return (
                      <div className="space-y-5">
                        {/* Primary identity */}
                        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                          <img
                            src={logoUrl}
                            alt={`${selectedCLC.name} logo`}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.src = DEFAULT_CLC_LOGO;
                            }}
                            className="w-16 h-16 rounded-2xl border border-slate-200 object-contain p-1.5 bg-white shrink-0"
                          />
                          <div className="grow min-w-0">
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase font-mono">
                                {selectedCLC.district} • {selectedCLC.category || 'CBLCs'}
                              </span>
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${statusMeta.className}`}>
                                {statusMeta.badge}
                              </span>
                            </div>
                            <h1 className="text-xl font-black text-slate-800 tracking-tight mt-1">
                              {selectedCLC.name}
                            </h1>
                            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{selectedCLC.address || 'Tarlac City'}</span>
                            </p>
                          </div>
                        </div>

                        {/* Quick Stats Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-center">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                              Total Learners
                            </span>
                            <p className="text-lg font-black text-slate-900 mt-1">{totalCount}</p>
                            <p className="text-[10px] font-mono text-slate-500">
                              M: {maleCount} • F: {femaleCount}
                            </p>
                          </div>

                          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-center">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                              Type / Modality
                            </span>
                            <p className="text-xs font-black text-slate-800 mt-2">{selectedCLC.type || '—'}</p>
                            <p className="text-[10px] text-slate-500">{selectedCLC.modality || 'Face-to-Face'}</p>
                          </div>

                          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-center">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                              Established
                            </span>
                            <p className="text-sm font-black text-slate-800 mt-2">
                              {formatYearEstablished(selectedCLC.established)}
                            </p>
                          </div>

                          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-center">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                              Coordinates
                            </span>
                            <p className="text-[10px] font-bold font-mono text-slate-700 mt-2.5">
                              {selectedCLC.lat?.toFixed(4)}°N, {selectedCLC.lng?.toFixed(4)}°E
                            </p>
                          </div>
                        </div>

                        {/* Program & Supervision */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                            <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5" /> Programs Offered
                            </h4>
                            <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                              {selectedCLC.program || 'Basic Literacy Program, A&E Elementary and A&E Junior High School'}
                            </p>
                          </div>
                          <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                            <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5" /> District Supervisor (PSDS)
                            </h4>
                            <p className="text-xs font-black text-slate-800">
                              {selectedCLC.psdsSupervisor || 'Not specified'}
                            </p>
                            <p className="text-[11px] text-slate-500">District Hub: {selectedCLC.district}</p>
                          </div>
                        </div>

                        {/* Teacher & Partner cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                            <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5" /> Assigned Mobile Teacher
                            </h4>
                            <div className="flex gap-3">
                              {teacherPicUrl ? (
                                <img
                                  src={teacherPicUrl}
                                  alt={selectedCLC.teacher}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center font-black text-slate-700 text-xs shrink-0 uppercase border border-slate-200">
                                  {(selectedCLC.teacher || 'NA').slice(0, 2)}
                                </div>
                              )}
                              <div className="space-y-1 min-w-0">
                                <p className="text-xs font-black text-slate-800 leading-tight">
                                  {selectedCLC.teacher || 'Unassigned'}
                                </p>
                                <p className="text-[10px] text-slate-500 font-medium">
                                  Alternative Learning System Teacher
                                </p>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-mono truncate">
                                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="truncate">{selectedCLC.email?.trim() || '—'}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-mono">
                                  <Smartphone className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>{selectedCLC.phone?.trim() || '—'}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                            <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5" /> Authorized Representative & MOA
                            </h4>
                            <p className="text-xs font-black text-slate-800">
                              {selectedCLC.partnerName || 'Not specified'}
                            </p>
                            <p className="text-[11px] text-slate-500 font-medium">
                              {selectedCLC.partnerPosition || '—'}
                            </p>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-mono">
                              <Smartphone className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{selectedCLC.partnerContact || '—'}</span>
                            </div>
                            {docHref ? (
                              <a
                                href={docHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 text-[11px] font-bold transition mt-1"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[200px]">{docStr}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ) : (
                              <p className="text-[11px] text-slate-400 font-mono">MOA Document: —</p>
                            )}
                          </div>
                        </div>

                        {/* Facilities */}
                        <div className="border border-slate-200 rounded-xl p-4">
                          <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono mb-2 flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5" /> Specialized Learning Equipment & Facilities
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {(selectedCLC.facilities || []).length > 0 ? (
                              selectedCLC.facilities.map((fac, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                  {fac}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400">No facilities listed.</span>
                            )}
                          </div>
                        </div>

                        {/* Google Docs Integration */}
                        <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 space-y-3">
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 bg-[#E3EDFA] text-[#002B6D] rounded text-[10px] font-extrabold uppercase font-mono flex items-center gap-1">
                              <FileText className="w-3 h-3" /> DOCS API
                            </span>
                            <h4 className="text-xs font-bold text-slate-800 tracking-tight">
                              Export Official Profile to Google Docs
                            </h4>
                          </div>

                          <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                            Export this CLC profile dossier — including district supervision, teacher contact, partner representative, learner counts, and facilities — to a formatted Google Document.
                          </p>

                          {isGeneratingDoc ? (
                            <div className="flex items-center gap-2 text-xs text-[#002B6D] font-bold py-1">
                              <span className="w-4 h-4 border-2 border-t-transparent border-[#002B6D] rounded-full animate-spin shrink-0" />
                              <span>Generating Official Document on Google Drive...</span>
                            </div>
                          ) : generatedDocLink ? (
                            <div className="space-y-2 py-1">
                              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>Official Google Doc Report generated!</span>
                              </div>
                              <a
                                href={generatedDocLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shadow-xs transition"
                              >
                                Open Google Doc Report
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() => generateGoogleDocReport(selectedCLC)}
                                className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-[#002B6D] font-bold text-[11px] rounded-xl transition cursor-pointer"
                              >
                                Generate Official Google Doc Report
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                              {docErrorMessage && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                  Unable to generate Google Doc: {docErrorMessage}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <form id="clc-edit-form" onSubmit={handleUpdateSubmit} className="space-y-4">
                    {renderFormFields()}
                  </form>
                )}
              </div>

              {/* Footer */}
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 flex-wrap">
                {!isEditing ? (
                  <>
                    <div className="flex items-center gap-2">
                      {confirmDeleteId === selectedCLC.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-rose-700">Remove this CLC?</span>
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(selectedCLC)}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-lg transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedCLC.id)}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => startEditing(selectedCLC)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-[#002B6D] hover:bg-[#002252] text-white text-xs font-bold rounded-xl transition cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Profile
                    </button>
                  </>
                ) : (
                  <div className="w-full flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
                    >
                      Discard
                    </button>
                    <button
                      type="submit"
                      form="clc-edit-form"
                      className="px-4 py-2 bg-[#002B6D] hover:bg-[#002252] text-white text-xs font-bold rounded-xl transition cursor-pointer"
                    >
                      Save Changes
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ==================== 7. REGISTER NEW CLC MODAL ==================== */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white w-full max-w-3xl rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="bg-[#002B6D] px-6 py-4 flex items-center justify-between text-white shrink-0">
                <div className="flex items-center gap-2">
                  <Plus className="w-5 h-5 text-sky-300" />
                  <h2 className="font-extrabold text-sm tracking-tight">
                    Register New Community Learning Center (CLC)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1.5 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form id="clc-add-form" onSubmit={handleCreateCLC} className="p-6 overflow-y-auto grow">
                {renderFormFields()}
              </form>

              <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="clc-add-form"
                  className="px-4 py-2 bg-[#002B6D] hover:bg-[#002252] text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
                >
                  Register CLC
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
