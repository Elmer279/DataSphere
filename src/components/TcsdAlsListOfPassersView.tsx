/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Printer,
  Download,
  RefreshCw,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  Filter,
  Eye,
  X,
  FileText,
  Building,
  Calendar,
  Layers,
  Award,
  User,
  Hash,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  ShieldCheck,
  Edit,
  Save,
  RotateCcw,
  Plus
} from 'lucide-react';
import { LearningCenter } from '../types';
import { safeSetJSON, safeGetJSON } from '../utils/safeStorage';
import { TcsdAlsDocumentsAndReportsView } from './TcsdAlsDocumentsAndReportsView';
import { TcsdAlsVerificationAndCertificationView } from './TcsdAlsVerificationAndCertificationView';
import { TcsdAlsPasserCertificatesView } from './TcsdAlsPasserCertificatesView';

export interface PasserDetailedRecord {
  recordId: string; // 1. Record ID
  qrCode?: string; // 2. QR Code
  barcode: string; // 2. QR Code (compatibility alias)
  surname: string; // 3. Surname
  firstName: string; // 4. First Name
  middleName: string; // 5. Middle Name
  middleInitial: string; // 6. Middle Initial
  birthdate: string; // 7. Birthdate
  gender: string; // 8. Gender
  lrn: string; // 9. Learner Reference Number
  curriculum: string; // 10. Curriculum
  programCompleted: string; // 11. Program Completed
  schoolYear: string; // 12. School Year
  typeOfAssessment: string; // 13. Type of Assessment
  portfolioCertificateNumber: string; // 14. Portfolio Certificate Number
  placeOfAssessment: string; // 15. Place of Assessment
  dateOfAssessment: string; // 16. Date of Assessment
  communityLearningCenter: string; // 17. Community Learning Center
  division: string; // 18. Division
  unit: string; // 19. Unit
  region: string; // 20. Region
  remarks: string; // 21. Remarks
  requestedDocument: string; // 22. Requested Document
  purposeOfRequest: string; // 23. Purpose of Request
  verifiedBy: string; // 24. Verified by
  dateRequested: string; // 25. Date Requested
  issuedTo: string; // 26. Issued to
  dateAccomplished: string; // 27. Date Accomplished
  documentControlNo: string; // 28. Document Control No.
  completeName?: string;
}

interface TcsdAlsListOfPassersViewProps {
  learningCenters: LearningCenter[];
  accessToken?: string | null;
  initialSubView?: 'table' | 'reports' | 'verification' | 'certificates';
  onSubViewChange?: (subView: 'table' | 'reports' | 'verification' | 'certificates') => void;
}

export function TcsdAlsListOfPassersView({ learningCenters, accessToken, initialSubView, onSubViewChange }: TcsdAlsListOfPassersViewProps) {
  // Live state from Google Sheet
  const [passerList, setPasserList] = useState<PasserDetailedRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [syncSourceLabel, setSyncSourceLabel] = useState<string>('Connecting to Google Sheet...');
  const [isSheetSynced, setIsSheetSynced] = useState<boolean>(false);

  // Sub-view toggle: 'table' for 28-column master table, 'reports' for ALS Form 5, 'verification' for Verification Slip, 'certificates' for Certificate of Passers & Good Moral Certificate
  const [subView, setSubView] = useState<'table' | 'reports' | 'verification' | 'certificates'>(initialSubView || 'table');

  const changeSubView = (next: 'table' | 'reports' | 'verification' | 'certificates') => {
    setSubView(next);
    onSubViewChange?.(next);
    if (next === 'verification') {
      void fetchPassersData(false, true);
    }
  };

  useEffect(() => {
    if (initialSubView) {
      setSubView(initialSubView);
      if (initialSubView === 'verification') {
        void fetchPassersData(false, true);
      }
    }
  }, [initialSubView]);

  // Dynamic Name Search state (Surname, First Name, Middle Name)
  const [searchSurname, setSearchSurname] = useState<string>('');
  const [searchFirstName, setSearchFirstName] = useState<string>('');
  const [searchMiddleName, setSearchMiddleName] = useState<string>('');
  const [nameMatchMode, setNameMatchMode] = useState<'and' | 'or'>('and');

  const hasNameFilter = Boolean(searchSurname.trim() || searchFirstName.trim() || searchMiddleName.trim());
  const handleClearNameSearch = () => {
    setSearchSurname('');
    setSearchFirstName('');
    setSearchMiddleName('');
  };

  // General Search & Filtering state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSchoolYear, setSelectedSchoolYear] = useState<string>('all');
  const [selectedProgram, setSelectedProgram] = useState<string>('all');
  const [selectedGender, setSelectedGender] = useState<string>('all');
  const [selectedRemarks, setSelectedRemarks] = useState<string>('all');

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [jumpPageInput, setJumpPageInput] = useState<string>('');

  // Selected passer for Verification Slip Modal & Edit Modal
  const [selectedPasser, setSelectedPasser] = useState<PasserDetailedRecord | null>(null);
  const [isSlipModalOpen, setIsSlipModalOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editFormData, setEditFormData] = useState<Partial<PasserDetailedRecord>>({});
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const printRef = useRef<HTMLDivElement>(null);

  // Show status toast
  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'info') => {
    setSyncMessage({ text, type });
    setTimeout(() => {
      setSyncMessage(null);
    }, 4500);
  };

  // Fetch live passers data from Google Sheet & Google Drive endpoint
  const fetchPassersData = async (forceSync = false, silent = false): Promise<PasserDetailedRecord[] | null> => {
    try {
      const authHeaders: Record<string, string> = accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {};

      if (forceSync) {
        setIsSyncing(true);
        // Explicitly trigger dual Google Sheets and Google Drive Vault synchronization
        try {
          const syncAllRes = await fetch('/api/passers/sync-all', {
            method: 'POST',
            headers: authHeaders
          });
          if (!syncAllRes.ok) {
            console.warn(`[Sync All Notice]: HTTP ${syncAllRes.status}`);
          }
        } catch (syncAllErr) {
          console.warn('[Sync All Notice]:', syncAllErr);
        }
      } else if (!silent) {
        setIsLoading(true);
      }
      setFetchError(null);

      const res = await fetch(`/api/passers/fetch?_=${Date.now()}`, {
        headers: authHeaders
      });
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }

      const payload = await res.json();
      if (payload.success && Array.isArray(payload.records)) {
        setPasserList(payload.records);
        safeSetJSON('cached_passers_database_sheet', payload.records);
        setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        setIsSheetSynced(Boolean(payload.googleSheetSynced));
        setSyncSourceLabel(payload.googleSheetSynced ? (payload.syncMode || 'Google Sheet Synced') : 'Local Cache');

        if (forceSync) {
          showToast(
            `Synchronized ${payload.records.length.toLocaleString()} passer records with Google Sheet (${payload.syncMode || 'Live Sync'}).`,
            'success'
          );
        }
        return payload.records;
      } else {
        throw new Error(payload.error || 'Invalid database payload received.');
      }
    } catch (err: any) {
      console.warn("Using cached localStorage fallback due to Sheets API fetch error:", err.message);
      const savedBackup = safeGetJSON<PasserDetailedRecord[]>('cached_passers_database_sheet', []);
      if (savedBackup && Array.isArray(savedBackup) && savedBackup.length > 0) {
        setPasserList(savedBackup);
        setLastSyncTime('Cached');
        setIsSheetSynced(false);
        setSyncSourceLabel('Offline Cached Copy');
        if (forceSync) {
          showToast('Live Google Sheet connection busy; loaded cached records.', 'info');
        }
        return savedBackup;
      } else {
        setIsSheetSynced(false);
        setSyncSourceLabel('Sync Error');
        setFetchError(`Could not load Google Sheets data: ${err.message}. Please verify network connection.`);
        return null;
      }
    } finally {
      setIsLoading(false);
      setIsSyncing(false);
    }
  };

  // Run initial fetch on mount and re-bind polling whenever accessToken changes
  useEffect(() => {
    fetchPassersData(false, false);

    // Silent background sync check every 45 seconds
    const syncInterval = setInterval(() => {
      fetchPassersData(false, true);
    }, 45000);

    return () => clearInterval(syncInterval);
  }, [accessToken]);

  // Distinct Filter Options extracted dynamically from actual records
  const filterOptions = useMemo(() => {
    const schoolYears = new Set<string>();
    const programs = new Set<string>();
    const remarks = new Set<string>();

    passerList.forEach(p => {
      if (p.schoolYear && p.schoolYear.trim()) schoolYears.add(p.schoolYear.trim());
      if (p.programCompleted && p.programCompleted.trim()) programs.add(p.programCompleted.trim());
      if (p.remarks && p.remarks.trim()) remarks.add(p.remarks.trim());
    });

    return {
      schoolYears: Array.from(schoolYears).sort(),
      programs: Array.from(programs).sort(),
      remarks: Array.from(remarks).sort()
    };
  }, [passerList]);

  // Filtered Passers based on dynamic name search, search term & dropdowns
  const filteredPassers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const sTerm = searchSurname.toLowerCase().trim();
    const fTerm = searchFirstName.toLowerCase().trim();
    const mTerm = searchMiddleName.toLowerCase().trim();
    const hasDynamicNameSearch = Boolean(sTerm || fTerm || mTerm);

    return passerList.filter(p => {
      // Dynamic Name Search (Surname, First Name, Middle Name)
      if (hasDynamicNameSearch) {
        const matchSurname = sTerm ? (p.surname || '').toLowerCase().includes(sTerm) : false;
        const matchFirstName = fTerm ? (p.firstName || '').toLowerCase().includes(fTerm) : false;
        const matchMiddleName = mTerm ? (
          (p.middleName || '').toLowerCase().includes(mTerm) ||
          (p.middleInitial || '').toLowerCase().includes(mTerm)
        ) : false;

        if (nameMatchMode === 'and') {
          // In AND mode, every non-empty input must match
          if (sTerm && !matchSurname) return false;
          if (fTerm && !matchFirstName) return false;
          if (mTerm && !matchMiddleName) return false;
        } else {
          // In OR mode, at least one non-empty input must match
          const orMatches = (sTerm && matchSurname) || (fTerm && matchFirstName) || (mTerm && matchMiddleName);
          if (!orMatches) return false;
        }
      }

      // Universal Search term matching across all fields
      if (q) {
        const matchName = (p.surname || '').toLowerCase().includes(q) ||
                          (p.firstName || '').toLowerCase().includes(q) ||
                          (p.middleName || '').toLowerCase().includes(q) ||
                          (p.completeName || '').toLowerCase().includes(q);
        const matchLrn = (p.lrn || '').toLowerCase().includes(q);
        const matchRecordId = (p.recordId || '').toLowerCase().includes(q);
        const matchBarcode = (p.qrCode || p.barcode || '').toLowerCase().includes(q);
        const matchClc = (p.communityLearningCenter || '').toLowerCase().includes(q);
        const matchSy = (p.schoolYear || '').toLowerCase().includes(q);
        const matchDocCtrl = (p.documentControlNo || '').toLowerCase().includes(q);
        const matchCert = (p.portfolioCertificateNumber || '').toLowerCase().includes(q);

        if (!matchName && !matchLrn && !matchRecordId && !matchBarcode && !matchClc && !matchSy && !matchDocCtrl && !matchCert) {
          return false;
        }
      }

      // School Year filter
      if (selectedSchoolYear !== 'all' && (p.schoolYear || '').trim() !== selectedSchoolYear) {
        return false;
      }

      // Program filter
      if (selectedProgram !== 'all' && (p.programCompleted || '').trim() !== selectedProgram) {
        return false;
      }

      // Gender filter
      if (selectedGender !== 'all' && (p.gender || '').toLowerCase() !== selectedGender.toLowerCase()) {
        return false;
      }

      // Remarks filter
      if (selectedRemarks !== 'all' && (p.remarks || '').trim() !== selectedRemarks) {
        return false;
      }

      return true;
    });
  }, [passerList, searchSurname, searchFirstName, searchMiddleName, nameMatchMode, searchQuery, selectedSchoolYear, selectedProgram, selectedGender, selectedRemarks]);

  const hasAnyRegistryFilter = Boolean(
    hasNameFilter ||
    searchQuery.trim() ||
    selectedSchoolYear !== 'all' ||
    selectedProgram !== 'all' ||
    selectedGender !== 'all' ||
    selectedRemarks !== 'all'
  );

  const registrySearchText = useMemo(() => {
    if (hasNameFilter) {
      const surnamePart = searchSurname.trim();
      const firstPart = searchFirstName.trim();
      const middlePart = searchMiddleName.trim();
      if (surnamePart && (firstPart || middlePart)) {
        return [surnamePart, [firstPart, middlePart].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      }
      return [surnamePart, firstPart, middlePart].filter(Boolean).join(' ');
    }
    return searchQuery.trim();
  }, [hasNameFilter, searchSurname, searchFirstName, searchMiddleName, searchQuery]);

  const registryMatchedPasser = useMemo(() => {
    if (selectedPasser && filteredPassers.some((p) => p.recordId === selectedPasser.recordId)) {
      return selectedPasser;
    }
    if (hasAnyRegistryFilter && filteredPassers.length > 0) {
      return filteredPassers[0];
    }
    return null;
  }, [hasAnyRegistryFilter, selectedPasser, filteredPassers]);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchSurname, searchFirstName, searchMiddleName, nameMatchMode, searchQuery, selectedSchoolYear, selectedProgram, selectedGender, selectedRemarks, pageSize]);

  // Pagination calculation
  const totalRecords = filteredPassers.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const currentSafePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedPassers = useMemo(() => {
    const startIndex = (currentSafePage - 1) * pageSize;
    return filteredPassers.slice(startIndex, startIndex + pageSize);
  }, [filteredPassers, currentSafePage, pageSize]);

  // CSV Export with all 28 exact columns
  const handleExportCSV = () => {
    if (filteredPassers.length === 0) {
      showToast('No records available to export.', 'info');
      return;
    }

    const headers = [
      "Record ID",
      "QR Code",
      "Surname",
      "First Name",
      "Middle Name",
      "Middle Initial",
      "Birthdate",
      "Gender",
      "Learner Reference Number",
      "Curriculum",
      "Program Completed",
      "School Year",
      "Type of Assessment",
      "Portfolio Certificate Number",
      "Place of Assessment",
      "Date of Assessment",
      "Community Learning Center",
      "Division",
      "Unit",
      "Region",
      "Remarks",
      "Requested Document",
      "Purpose of Request",
      "Verified by",
      "Date Requested",
      "Issued to",
      "Date Accomplished",
      "Document Control No."
    ];

    const escapeCsv = (str: string | undefined | null) => {
      const val = String(str || '').replace(/"/g, '""');
      return `"${val}"`;
    };

    const rows = filteredPassers.map(p => [
      escapeCsv(p.recordId),
      escapeCsv(p.qrCode || p.barcode),
      escapeCsv(p.surname),
      escapeCsv(p.firstName),
      escapeCsv(p.middleName),
      escapeCsv(p.middleInitial),
      escapeCsv(p.birthdate),
      escapeCsv(p.gender),
      escapeCsv(p.lrn),
      escapeCsv(p.curriculum),
      escapeCsv(p.programCompleted),
      escapeCsv(p.schoolYear),
      escapeCsv(p.typeOfAssessment),
      escapeCsv(p.portfolioCertificateNumber),
      escapeCsv(p.placeOfAssessment),
      escapeCsv(p.dateOfAssessment),
      escapeCsv(p.communityLearningCenter),
      escapeCsv(p.division),
      escapeCsv(p.unit),
      escapeCsv(p.region),
      escapeCsv(p.remarks),
      escapeCsv(p.requestedDocument),
      escapeCsv(p.purposeOfRequest),
      escapeCsv(p.verifiedBy),
      escapeCsv(p.dateRequested),
      escapeCsv(p.issuedTo),
      escapeCsv(p.dateAccomplished),
      escapeCsv(p.documentControlNo)
    ].join(','));

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Registry_of_TCSD_ALS_Passers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredPassers.length.toLocaleString()} passers to CSV successfully.`, 'success');
  };

  // Open Verification Slip
  const handleOpenSlip = (passer: PasserDetailedRecord) => {
    setSelectedPasser(passer);
    setIsSlipModalOpen(true);
  };

  // Open Edit Passer Modal
  const handleOpenEdit = (passer: PasserDetailedRecord) => {
    setSelectedPasser(passer);
    setEditFormData({ ...passer });
    setIsEditModalOpen(true);
  };

  // Save Passer (Add or Edit) - Automatically writes to Google Sheet and Google Drive Vault
  const handleSavePasser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editFormData.surname?.trim() || !editFormData.firstName?.trim()) {
      showToast('Surname and First Name are required fields.', 'error');
      return;
    }

    // Auto-calculate Middle Initial if not explicitly set
    const computedMiddleInitial = editFormData.middleInitial?.trim() ||
      (editFormData.middleName?.trim() ? `${editFormData.middleName.trim().charAt(0).toUpperCase()}.` : '');

    const computedCompleteName = `${editFormData.surname.trim()}, ${editFormData.firstName.trim()}${editFormData.middleName?.trim() ? ' ' + editFormData.middleName.trim() : ''}`.trim();

    const resolvedQrCode = (editFormData.qrCode ?? editFormData.barcode ?? '').trim() || `QR-${Date.now().toString().slice(-8)}`;

    const finalizedRecord: PasserDetailedRecord = {
      recordId: editFormData.recordId?.trim() || `REC-${Date.now().toString().slice(-6)}`,
      qrCode: resolvedQrCode,
      barcode: resolvedQrCode,
      surname: editFormData.surname.trim(),
      firstName: editFormData.firstName.trim(),
      middleName: editFormData.middleName?.trim() || '',
      middleInitial: computedMiddleInitial,
      birthdate: editFormData.birthdate || '',
      gender: editFormData.gender || 'Male',
      lrn: editFormData.lrn?.trim() || '',
      curriculum: editFormData.curriculum || 'ALS K-to-12 Basic Education Curriculum',
      programCompleted: editFormData.programCompleted || 'ALS Secondary Level - High School Graduate',
      schoolYear: editFormData.schoolYear || '2024-2025',
      typeOfAssessment: editFormData.typeOfAssessment || 'Accreditation & Equivalency Test',
      portfolioCertificateNumber: editFormData.portfolioCertificateNumber || '',
      placeOfAssessment: editFormData.placeOfAssessment || 'Tarlac City',
      dateOfAssessment: editFormData.dateOfAssessment || '',
      communityLearningCenter: editFormData.communityLearningCenter || (learningCenters.length > 0 ? learningCenters[0].name : 'Tarlac City Community Learning Center'),
      division: editFormData.division || 'Tarlac City Schools Division',
      unit: editFormData.unit || 'Curriculum Implementation Division (CID) - ALS',
      region: editFormData.region || 'Region III',
      remarks: editFormData.remarks || 'Passed',
      requestedDocument: editFormData.requestedDocument || 'Certificate of Rating / Completion',
      purposeOfRequest: editFormData.purposeOfRequest || 'Employment / Higher Education',
      verifiedBy: editFormData.verifiedBy || 'Elmer V. Fabros, EPS II - ALS',
      dateRequested: editFormData.dateRequested || new Date().toISOString().split('T')[0],
      issuedTo: editFormData.issuedTo || '',
      dateAccomplished: editFormData.dateAccomplished || new Date().toISOString().split('T')[0],
      documentControlNo: editFormData.documentControlNo || `DCN-${Date.now().toString().slice(-6)}`,
      completeName: computedCompleteName
    };

    try {
      setIsSaving(true);

      // Optimistic update so the table immediately displays the updated row
      setPasserList(prevList => {
        const existingIdx = prevList.findIndex(p =>
          (finalizedRecord.recordId && p.recordId === finalizedRecord.recordId) ||
          (finalizedRecord.lrn && p.lrn === finalizedRecord.lrn) ||
          (p.surname.toLowerCase() === finalizedRecord.surname.toLowerCase() && p.firstName.toLowerCase() === finalizedRecord.firstName.toLowerCase())
        );

        let updated: PasserDetailedRecord[];
        if (existingIdx !== -1) {
          updated = [...prevList];
          updated[existingIdx] = finalizedRecord;
        } else {
          updated = [finalizedRecord, ...prevList];
        }
        safeSetJSON('cached_passers_database_sheet', updated);
        return updated;
      });

      // Automatically update the row in Google Sheets and Google Drive Vault
      const res = await fetch('/api/passers/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {})
        },
        body: JSON.stringify(finalizedRecord)
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Failed to save record to Google Sheets');
      }

      if (result.liveSynced) {
        showToast(`Record for ${finalizedRecord.firstName} ${finalizedRecord.surname} successfully written to Google Sheet & Google Drive!`, 'success');
      } else {
        showToast(
          result.syncErrorNotice || `Record for ${finalizedRecord.firstName} ${finalizedRecord.surname} saved in local sync cache & Drive Vault (Google Sheet live write requires Editor credentials).`,
          'info'
        );
      }
      setIsEditModalOpen(false);
      setIsAddModalOpen(false);

      // Refresh and synchronize silently from backend
      await fetchPassersData(false, true);
    } catch (err: any) {
      showToast(`Error saving record: ${err.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Update a passer's Date of Birth from Verification Slip Portal and sync to Registry & Google Sheet
  const handleUpdatePasserBirthdate = async (passer: PasserDetailedRecord, newBirthdate: string): Promise<boolean> => {
    const trimmedBirthdate = newBirthdate.trim();
    const updatedRecord: PasserDetailedRecord = {
      ...passer,
      birthdate: trimmedBirthdate,
    };

    try {
      setPasserList((prevList) => {
        const updated = prevList.map((item) =>
          item.recordId === passer.recordId ? updatedRecord : item
        );
        safeSetJSON('cached_passers_database_sheet', updated);
        return updated;
      });

      const res = await fetch('/api/passers/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(updatedRecord),
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Failed to save Date of Birth update.');
      }

      showToast(
        result.liveSynced
          ? `Updated Date of Birth for ${passer.firstName} ${passer.surname} in Registry & Google Sheet.`
          : `Updated Date of Birth for ${passer.firstName} ${passer.surname} in Registry sync cache.`,
        result.liveSynced ? 'success' : 'info'
      );

      await fetchPassersData(false, true);
      return true;
    } catch (err: any) {
      showToast(`Error updating Date of Birth: ${err.message}`, 'error');
      return false;
    }
  };

  // Trigger Print for Verification Slip
  const handlePrintSlip = () => {
    window.print();
  };

  return (
    <div className="w-full min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      {/* Toast Notification */}
      {syncMessage && (
        <div className="fixed top-5 right-5 z-50 transition-all transform ease-out duration-300">
          <div className={`flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg border text-sm font-medium ${
            syncMessage.type === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' :
            syncMessage.type === 'error' ? 'bg-rose-50 border-rose-300 text-rose-800' :
            'bg-blue-50 border-blue-300 text-blue-800'
          }`}>
            {syncMessage.type === 'success' && <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />}
            {syncMessage.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />}
            {syncMessage.type === 'info' && <RefreshCw className="w-4 h-4 text-blue-600 animate-spin flex-shrink-0" />}
            <span>{syncMessage.text}</span>
          </div>
        </div>
      )}

      {/* Main Header Banner */}
      {subView === 'table' && (
        <div className="bg-white border-b border-slate-200 px-6 py-5 shadow-sm">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Registry of TCSD Alternative Learning System (ALS) Passers
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Schools Division of Tarlac City &bull; Master Database of A&amp;E and Portfolio Assessment Passers
            </p>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-1 flex flex-col gap-5">
        {subView === 'reports' ? (
          <TcsdAlsDocumentsAndReportsView
            passerList={passerList}
            learningCenters={learningCenters}
            onNavigateToTable={() => changeSubView('table')}
            initialSearchQuery={registrySearchText}
            initialSelectedPasser={registryMatchedPasser}
          />
        ) : subView === 'verification' ? (
          <TcsdAlsVerificationAndCertificationView
            passerList={passerList}
            learningCenters={learningCenters}
            onNavigateToTable={() => changeSubView('table')}
            onSyncFromSheet={() => fetchPassersData(true, false)}
            isSyncing={isSyncing}
            onUpdatePasserBirthdate={handleUpdatePasserBirthdate}
            initialSearchQuery={registrySearchText}
            initialSelectedPasser={registryMatchedPasser}
          />
        ) : subView === 'certificates' ? (
          <TcsdAlsPasserCertificatesView
            passerList={passerList}
            learningCenters={learningCenters}
            onNavigateToTable={() => changeSubView('table')}
            initialSearchQuery={registrySearchText}
            initialSelectedPasser={registryMatchedPasser}
          />
        ) : (
          <>
        {/* Metric Cards Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Passers</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {passerList.length.toLocaleString()}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Secondary / JHS</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {passerList.filter(p => (p.programCompleted || '').toLowerCase().includes('secondary') || (p.programCompleted || '').toLowerCase().includes('junior') || (p.programCompleted || '').toLowerCase().includes('high')).length.toLocaleString()}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Building className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Elementary Level</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {passerList.filter(p => (p.programCompleted || '').toLowerCase().includes('elementary')).length.toLocaleString()}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Active School Years</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {filterOptions.schoolYears.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Dynamic Name Search Section (Surname, First Name, Middle Name) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs border border-blue-100">
                <Search className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-2">
                  Dynamic Passer Search
                  <span className="text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    Real-Time Name Filter
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Input <strong>Surname</strong>, <strong>First Name</strong>, or <strong>Middle Name</strong> below to dynamically update the passers list
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Match Mode Toggle: AND vs OR */}
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setNameMatchMode('and')}
                  className={`px-2.5 py-1 rounded-md transition text-[11px] cursor-pointer ${
                    nameMatchMode === 'and'
                      ? 'bg-white text-blue-700 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Match All criteria (AND) - narrows results"
                >
                  Match All (AND)
                </button>
                <button
                  type="button"
                  onClick={() => setNameMatchMode('or')}
                  className={`px-2.5 py-1 rounded-md transition text-[11px] cursor-pointer ${
                    nameMatchMode === 'or'
                      ? 'bg-white text-blue-700 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Match Any field (OR) - broader search"
                >
                  Match Any (OR)
                </button>
              </div>

              {/* Clear Name Filters Button */}
              {hasNameFilter && (
                <button
                  type="button"
                  onClick={handleClearNameSearch}
                  className="px-2.5 py-1 text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition flex items-center gap-1 cursor-pointer"
                  title="Reset Surname, First Name, and Middle Name fields"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear Name Filter</span>
                </button>
              )}
            </div>
          </div>

          {/* 3 Dynamic Input Fields */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* 1. Surname Input */}
            <div className="relative">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span>Surname (Apelyido)</span>
                {searchSurname && (
                  <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 px-1.5 py-0.2 rounded">Active</span>
                )}
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchSurname}
                  onChange={(e) => setSearchSurname(e.target.value)}
                  placeholder="e.g. Dela Cruz, Santos, Garcia..."
                  className={`w-full pl-8.5 pr-8 py-2 text-xs sm:text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                    searchSurname ? 'border-blue-400 bg-blue-50/30' : 'border-slate-300 bg-slate-50 hover:bg-white'
                  }`}
                />
                {searchSurname && (
                  <button
                    type="button"
                    onClick={() => setSearchSurname('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Clear surname"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 2. First Name Input */}
            <div className="relative">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span>First Name (Pangalan)</span>
                {searchFirstName && (
                  <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 px-1.5 py-0.2 rounded">Active</span>
                )}
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchFirstName}
                  onChange={(e) => setSearchFirstName(e.target.value)}
                  placeholder="e.g. Juan, Maria, Carlo, Angelica..."
                  className={`w-full pl-8.5 pr-8 py-2 text-xs sm:text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                    searchFirstName ? 'border-blue-400 bg-blue-50/30' : 'border-slate-300 bg-slate-50 hover:bg-white'
                  }`}
                />
                {searchFirstName && (
                  <button
                    type="button"
                    onClick={() => setSearchFirstName('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Clear first name"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 3. Middle Name Input */}
            <div className="relative">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span>Middle Name / Initial (Gitnang Pangalan)</span>
                {searchMiddleName && (
                  <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 px-1.5 py-0.2 rounded">Active</span>
                )}
              </label>
              <div className="relative">
                <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchMiddleName}
                  onChange={(e) => setSearchMiddleName(e.target.value)}
                  placeholder="e.g. Ramos, Reyes, M..."
                  className={`w-full pl-8.5 pr-8 py-2 text-xs sm:text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                    searchMiddleName ? 'border-blue-400 bg-blue-50/30' : 'border-slate-300 bg-slate-50 hover:bg-white'
                  }`}
                />
                {searchMiddleName && (
                  <button
                    type="button"
                    onClick={() => setSearchMiddleName('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Clear middle name"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Active Dynamic Filter Summary Banner */}
          {hasNameFilter && (
            <div className="pt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500">Active Name Filters:</span>
                {searchSurname && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[11px] font-medium">
                    Surname: &ldquo;{searchSurname}&rdquo;
                    <button type="button" onClick={() => setSearchSurname('')} className="hover:text-blue-950 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {searchFirstName && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[11px] font-medium">
                    First Name: &ldquo;{searchFirstName}&rdquo;
                    <button type="button" onClick={() => setSearchFirstName('')} className="hover:text-blue-950 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {searchMiddleName && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[11px] font-medium">
                    Middle Name: &ldquo;{searchMiddleName}&rdquo;
                    <button type="button" onClick={() => setSearchMiddleName('')} className="hover:text-blue-950 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                <span className="text-[10px] text-slate-400 italic">
                  ({nameMatchMode === 'and' ? 'matching ALL specified name fields' : 'matching ANY specified name field'})
                </span>
              </div>
              <span className="font-semibold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 text-[11px]">
                {filteredPassers.length.toLocaleString()} {filteredPassers.length === 1 ? 'record' : 'records'} found
              </span>
            </div>
          )}
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Universal Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search across all 28 fields (Surname, First Name, LRN, CLC, School Year, Doc Control No...)"
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-slate-50 hover:bg-white transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Dropdown Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* School Year Filter */}
            <select
              value={selectedSchoolYear}
              onChange={(e) => setSelectedSchoolYear(e.target.value)}
              className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All School Years ({filterOptions.schoolYears.length})</option>
              {filterOptions.schoolYears.map(sy => (
                <option key={sy} value={sy}>{sy}</option>
              ))}
            </select>

            {/* Program Filter */}
            <select
              value={selectedProgram}
              onChange={(e) => setSelectedProgram(e.target.value)}
              className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[170px] truncate"
            >
              <option value="all">All Programs</option>
              {filterOptions.programs.map(prog => (
                <option key={prog} value={prog}>{prog}</option>
              ))}
            </select>

            {/* Gender Filter */}
            <select
              value={selectedGender}
              onChange={(e) => setSelectedGender(e.target.value)}
              className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Genders</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>

            {/* Remarks Filter */}
            <select
              value={selectedRemarks}
              onChange={(e) => setSelectedRemarks(e.target.value)}
              className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[140px] truncate"
            >
              <option value="all">All Remarks</option>
              {filterOptions.remarks.map(rem => (
                <option key={rem} value={rem}>{rem}</option>
              ))}
            </select>

            {/* Page Size Selector */}
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
              <option value={250}>250 / page</option>
            </select>
          </div>
        </div>

        {/* Feedback / Error state */}
        {fetchError && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <span>{fetchError}</span>
            </div>
            <button
              onClick={() => fetchPassersData(true)}
              className="px-3 py-1 bg-amber-200 hover:bg-amber-300 text-amber-900 rounded font-medium text-xs transition"
            >
              Retry
            </button>
          </div>
        )}

        {/* Master Data Table Container */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col flex-1">
          {/* Table Header Bar / Results Counter & Google Sheet Sync Controls */}
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 font-medium">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-semibold text-slate-800">
                Showing {totalRecords === 0 ? 0 : ((currentSafePage - 1) * pageSize) + 1} to {Math.min(currentSafePage * pageSize, totalRecords)} of {totalRecords.toLocaleString()} passers
              </span>
              {(hasNameFilter || searchQuery || selectedSchoolYear !== 'all' || selectedProgram !== 'all' || selectedGender !== 'all' || selectedRemarks !== 'all') && (
                <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                  Filtered from {passerList.length.toLocaleString()} total
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                  isSheetSynced
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
                title={`Source: ${syncSourceLabel}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isSheetSynced ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                <span>
                  {isSyncing
                    ? 'Syncing Google Sheet...'
                    : isSheetSynced
                    ? `Google Sheet Synced${lastSyncTime ? ` • ${lastSyncTime}` : ''}`
                    : syncSourceLabel}
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-medium select-none">
              <button
                type="button"
                onClick={() => fetchPassersData(true)}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold transition cursor-pointer disabled:opacity-60"
                title="Synchronize latest records from Google Sheet (Passers Name & Reference Number tabs)"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : 'Sync Google Sheet'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedPasser(null);
                  setEditFormData({
                    gender: 'Male',
                    division: 'Tarlac City Schools Division',
                    unit: 'Curriculum Implementation Division',
                    region: 'Region III',
                    remarks: 'Passed',
                  });
                  setIsAddModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-semibold transition cursor-pointer"
                title="Add a new passer record"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Passer</span>
              </button>

              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
                title="Export filtered passers to CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>

              {/* Navigational Left and Right Arrows */}
              <div className="flex items-center gap-1 pl-1 border-l border-slate-300">
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentSafePage <= 1}
                  aria-label="Previous Page"
                  title="Previous Page"
                  className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition shadow-xs cursor-pointer disabled:cursor-not-allowed flex items-center justify-center"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentSafePage >= totalPages}
                  aria-label="Next Page"
                  title="Next Page"
                  className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition shadow-xs cursor-pointer disabled:cursor-not-allowed flex items-center justify-center"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <span>
                Page <span className="font-semibold text-slate-900">{currentSafePage}</span> of <span className="font-semibold text-slate-900">{totalPages}</span>
              </span>
            </div>
          </div>

          {/* Responsive Scrollable Table Area */}
          <div className="overflow-x-auto flex-1 max-h-[640px] relative">
            <table className="w-full text-left border-collapse min-w-[3200px]">
              <thead className="sticky top-0 z-20 shadow-sm">
                <tr className="bg-slate-100 text-slate-700">
                  {/* Actions Column Header */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap sticky left-0 z-30 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                    Actions
                  </th>

                  {/* 1. Record ID */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Record ID
                  </th>

                  {/* 2. QR Code */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    QR Code
                  </th>

                  {/* 3. Surname */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Surname
                  </th>

                  {/* 4. First Name */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    First Name
                  </th>

                  {/* 5. Middle Name */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Middle Name
                  </th>

                  {/* 6. Middle Initial */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Middle Initial
                  </th>

                  {/* 7. Birthdate */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Birthdate
                  </th>

                  {/* 8. Gender */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Gender
                  </th>

                  {/* 9. Learner Reference Number */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Learner Reference Number
                  </th>

                  {/* 10. Curriculum */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Curriculum
                  </th>

                  {/* 11. Program Completed */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Program Completed
                  </th>

                  {/* 12. School Year */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    School Year
                  </th>

                  {/* 13. Type of Assessment */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Type of Assessment
                  </th>

                  {/* 14. Portfolio Certificate Number */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Portfolio Certificate Number
                  </th>

                  {/* 15. Place of Assessment */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Place of Assessment
                  </th>

                  {/* 16. Date of Assessment */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Date of Assessment
                  </th>

                  {/* 17. Community Learning Center */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Community Learning Center
                  </th>

                  {/* 18. Division */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Division
                  </th>

                  {/* 19. Unit */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Unit
                  </th>

                  {/* 20. Region */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Region
                  </th>

                  {/* 21. Remarks */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Remarks
                  </th>

                  {/* 22. Requested Document */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Requested Document
                  </th>

                  {/* 23. Purpose of Request */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Purpose of Request
                  </th>

                  {/* 24. Verified by */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Verified by
                  </th>

                  {/* 25. Date Requested */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Date Requested
                  </th>

                  {/* 26. Issued to */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Issued to
                  </th>

                  {/* 27. Date Accomplished */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Date Accomplished
                  </th>

                  {/* 28. Document Control No. */}
                  <th scope="col" className="px-3.5 py-3.5 text-center align-middle text-xs font-bold uppercase tracking-wider bg-slate-100 border-b border-r border-slate-200 select-none whitespace-nowrap">
                    Document Control No.
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 bg-white text-xs">
                {isLoading ? (
                  <tr>
                    <td colSpan={29} className="py-20 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
                        <span className="text-sm font-medium">Loading live passer records from Google Sheets...</span>
                        <span className="text-xs text-slate-400">Fetching 7,782+ records with cross-referenced LRN data</span>
                      </div>
                    </td>
                  </tr>
                ) : paginatedPassers.length === 0 ? (
                  <tr>
                    <td colSpan={29} className="py-16 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Search className="w-8 h-8 text-slate-300" />
                        <span className="text-sm font-semibold text-slate-700">No matching passer records found</span>
                        <span className="text-xs text-slate-400">Try modifying your search criteria or resetting filters</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedPassers.map((passer, rowIdx) => {
                    const isEven = rowIdx % 2 === 0;
                    return (
                      <tr
                        key={passer.recordId || rowIdx}
                        className={`hover:bg-blue-50/70 transition-colors ${isEven ? 'bg-white' : 'bg-slate-50/50'}`}
                      >
                        {/* Actions Sticky Column */}
                        <td className="px-3 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 sticky left-0 z-10 bg-inherit shadow-[2px_0_5px_rgba(0,0,0,0.03)]">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleOpenSlip(passer)}
                              className="p-1.5 text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200 transition"
                              title="View & Print Accomplishment / Verification Slip"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenEdit(passer)}
                              className="p-1.5 text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 transition"
                              title="Edit Record"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>

                        {/* 1. Record ID */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-mono font-medium text-slate-800">
                          {passer.recordId || '-'}
                        </td>

                        {/* 2. QR Code */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-mono text-[11px] text-slate-600">
                          {passer.qrCode || passer.barcode || '-'}
                        </td>

                        {/* 3. Surname */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-semibold text-slate-900">
                          {passer.surname || '-'}
                        </td>

                        {/* 4. First Name */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-medium text-slate-900">
                          {passer.firstName || '-'}
                        </td>

                        {/* 5. Middle Name */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.middleName || '-'}
                        </td>

                        {/* 6. Middle Initial */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-semibold text-slate-800">
                          {passer.middleInitial || '-'}
                        </td>

                        {/* 7. Birthdate */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.birthdate || '-'}
                        </td>

                        {/* 8. Gender */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            (passer.gender || '').toLowerCase() === 'female'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}>
                            {passer.gender || 'Male'}
                          </span>
                        </td>

                        {/* 9. Learner Reference Number */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-mono font-medium text-slate-800">
                          {passer.lrn || '-'}
                        </td>

                        {/* 10. Curriculum */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700 max-w-xs truncate" title={passer.curriculum}>
                          {passer.curriculum || '-'}
                        </td>

                        {/* 11. Program Completed */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-medium text-slate-900">
                          {passer.programCompleted || '-'}
                        </td>

                        {/* 12. School Year */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-semibold text-blue-800">
                          {passer.schoolYear || '-'}
                        </td>

                        {/* 13. Type of Assessment */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.typeOfAssessment || '-'}
                        </td>

                        {/* 14. Portfolio Certificate Number */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-mono text-[11px] text-slate-800">
                          {passer.portfolioCertificateNumber || '-'}
                        </td>

                        {/* 15. Place of Assessment */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.placeOfAssessment || '-'}
                        </td>

                        {/* 16. Date of Assessment */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.dateOfAssessment || '-'}
                        </td>

                        {/* 17. Community Learning Center */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-medium text-slate-900">
                          {passer.communityLearningCenter || '-'}
                        </td>

                        {/* 18. Division */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.division || '-'}
                        </td>

                        {/* 19. Unit */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.unit || '-'}
                        </td>

                        {/* 20. Region */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.region || '-'}
                        </td>

                        {/* 21. Remarks */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            (passer.remarks || '').toLowerCase().includes('pass')
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}>
                            {passer.remarks || 'Passed'}
                          </span>
                        </td>

                        {/* 22. Requested Document */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.requestedDocument || '-'}
                        </td>

                        {/* 23. Purpose of Request */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.purposeOfRequest || '-'}
                        </td>

                        {/* 24. Verified by */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-medium text-slate-800">
                          {passer.verifiedBy || '-'}
                        </td>

                        {/* 25. Date Requested */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.dateRequested || '-'}
                        </td>

                        {/* 26. Issued to */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.issuedTo || '-'}
                        </td>

                        {/* 27. Date Accomplished */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 text-slate-700">
                          {passer.dateAccomplished || '-'}
                        </td>

                        {/* 28. Document Control No. */}
                        <td className="px-3.5 py-2.5 text-center align-middle whitespace-nowrap border-b border-r border-slate-200 font-mono font-bold text-slate-900">
                          {passer.documentControlNo || '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="text-slate-600">
              Showing page <span className="font-semibold text-slate-900">{currentSafePage}</span> of <span className="font-semibold text-slate-900">{totalPages}</span> ({totalRecords.toLocaleString()} passers filtered)
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentSafePage <= 1}
                className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition"
                title="First Page"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentSafePage <= 1}
                className="px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 font-medium transition flex items-center gap-1"
                title="Previous Page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {/* Page Number Quick Buttons */}
              <div className="hidden sm:flex items-center gap-1 mx-1">
                {(() => {
                  const pages: (number | string)[] = [];
                  const range = 2;
                  for (let i = 1; i <= totalPages; i++) {
                    if (i === 1 || i === totalPages || (i >= currentSafePage - range && i <= currentSafePage + range)) {
                      pages.push(i);
                    } else if (pages[pages.length - 1] !== '...') {
                      pages.push('...');
                    }
                  }
                  return pages.map((p, idx) => {
                    if (p === '...') {
                      return <span key={`dots-${idx}`} className="px-1 text-slate-400">...</span>;
                    }
                    return (
                      <button
                        key={`page-${p}`}
                        onClick={() => setCurrentPage(Number(p))}
                        className={`min-w-[28px] h-7 px-2 rounded text-xs font-semibold transition ${
                          p === currentSafePage
                            ? 'bg-blue-700 text-white shadow-sm'
                            : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  });
                })()}
              </div>

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentSafePage >= totalPages}
                className="px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 font-medium transition flex items-center gap-1"
                title="Next Page"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentSafePage >= totalPages}
                className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition"
                title="Last Page"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>

              {/* Jump to Page Input */}
              <div className="flex items-center gap-1 ml-2 pl-2 border-l border-slate-300">
                <span className="text-slate-500">Go:</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={jumpPageInput}
                  onChange={(e) => setJumpPageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const val = parseInt(jumpPageInput, 10);
                      if (!isNaN(val) && val >= 1 && val <= totalPages) {
                        setCurrentPage(val);
                        setJumpPageInput('');
                      }
                    }
                  }}
                  placeholder={String(currentSafePage)}
                  className="w-12 px-1.5 py-1 text-center border border-slate-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {/* MODAL 1: Official DepEd Verification & Accomplishment Slip (Print View) */}
      {isSlipModalOpen && selectedPasser && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col my-6 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header Bar */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span className="font-semibold text-sm">Official DepEd ALS Passer Verification Slip</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrintSlip}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Slip</span>
                </button>
                <button
                  onClick={() => setIsSlipModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Slip Body */}
            <div ref={printRef} className="p-8 bg-white text-slate-800 font-serif printable-slip">
              {/* DepEd Official Header */}
              <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
                <p className="text-xs uppercase tracking-widest font-sans font-semibold text-slate-600">
                  Republic of the Philippines
                </p>
                <h2 className="text-base font-bold uppercase tracking-wider text-slate-900 font-sans mt-0.5">
                  Department of Education
                </h2>
                <p className="text-xs font-sans text-slate-600">
                  Region III &bull; Schools Division of Tarlac City
                </p>
                <p className="text-xs font-sans font-bold text-blue-900 mt-1 uppercase tracking-wide">
                  Curriculum Implementation Division (CID) &bull; Alternative Learning System (ALS)
                </p>
                <h3 className="text-lg font-bold uppercase tracking-wide text-slate-900 font-sans mt-3 underline decoration-double">
                  Official Passer Verification & Certification Slip
                </h3>
              </div>

              {/* Passer Details Grid (Covering all 28 fields) */}
              <div className="grid grid-cols-2 gap-4 text-xs font-sans mb-6">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Learner Name</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {selectedPasser.surname}, {selectedPasser.firstName} {selectedPasser.middleName}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Gender: <span className="font-semibold text-slate-700">{selectedPasser.gender}</span> | Birthdate: <span className="font-semibold text-slate-700">{selectedPasser.birthdate || 'N/A'}</span>
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Learner Reference Number (LRN)</p>
                  <p className="text-sm font-mono font-bold text-blue-900 mt-0.5">
                    {selectedPasser.lrn || 'Legacy Learner'}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono">
                    Record ID: {selectedPasser.recordId} | QR Code: {selectedPasser.qrCode || selectedPasser.barcode || '-'}
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Program & Curriculum</p>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">
                    {selectedPasser.programCompleted || 'ALS Secondary Level'}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {selectedPasser.curriculum || 'ALS Basic Education Curriculum'}
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">School Year & Assessment</p>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">
                    SY {selectedPasser.schoolYear || '2024-2025'} &bull; {selectedPasser.typeOfAssessment}
                  </p>
                  <p className="text-[11px] text-emerald-800 font-semibold mt-0.5">
                    Remarks: {selectedPasser.remarks || 'Passed'}
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Assessment Center & Date</p>
                  <p className="text-xs font-semibold text-slate-800 mt-0.5">
                    {selectedPasser.placeOfAssessment || 'Tarlac City'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Date: {selectedPasser.dateOfAssessment || 'N/A'}
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Community Learning Center</p>
                  <p className="text-xs font-semibold text-slate-800 mt-0.5">
                    {selectedPasser.communityLearningCenter || 'Tarlac City CLC'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedPasser.division} &bull; {selectedPasser.region}
                  </p>
                </div>
              </div>

              {/* Administrative Issuance Info */}
              <div className="p-4 border border-dashed border-slate-300 rounded-xl bg-slate-50/50 mb-8 font-sans text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-slate-700">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Cert No:</span>
                    <span className="font-mono font-medium">{selectedPasser.portfolioCertificateNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Doc Control No:</span>
                    <span className="font-mono font-bold text-slate-900">{selectedPasser.documentControlNo || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Date Accomplished:</span>
                    <span>{selectedPasser.dateAccomplished || selectedPasser.dateRequested || new Date().toISOString().split('T')[0]}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Issued To:</span>
                    <span>{selectedPasser.issuedTo || `${selectedPasser.firstName} ${selectedPasser.surname}`}</span>
                  </div>
                </div>
              </div>

              {/* Official Signatures Section */}
              <div className="mt-8 pt-4 border-t border-slate-300 grid grid-cols-2 gap-8 text-center font-sans text-xs">
                <div>
                  <p className="text-slate-400 text-[10px] uppercase tracking-wider mb-8">Verified and Cross-Checked By:</p>
                  <p className="font-bold text-slate-900 border-b border-slate-400 pb-1 mx-8 uppercase">
                    {selectedPasser.verifiedBy || 'Elmer V. Fabros'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Education Program Specialist II - ALS</p>
                </div>

                <div>
                  <p className="text-slate-400 text-[10px] uppercase tracking-wider mb-8">Confirmed for Division Release:</p>
                  <p className="font-bold text-slate-900 border-b border-slate-400 pb-1 mx-8 uppercase">
                    CID Chief / Division ALS Focal
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Schools Division of Tarlac City</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add / Edit Passer Record Form */}
      {(isEditModalOpen || isAddModalOpen) && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden flex flex-col my-6 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-blue-400" />
                <span className="font-semibold text-sm">
                  {isAddModalOpen ? 'Add New Passer to Google Sheets' : `Edit Passer: ${editFormData.firstName} ${editFormData.surname}`}
                </span>
              </div>
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setIsAddModalOpen(false);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form with all 28 Columns */}
            <form onSubmit={handleSavePasser} className="p-6 overflow-y-auto max-h-[75vh] flex flex-col gap-6 text-xs sm:text-sm">
              {/* Section 1: Learner Identification */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2 border-b pb-1.5">
                  <User className="w-4 h-4 text-blue-600" />
                  <span>1. Learner Identity & Reference</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Record ID (1)</label>
                    <input
                      type="text"
                      value={editFormData.recordId || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, recordId: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-slate-50 text-slate-800 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">QR Code (2)</label>
                    <input
                      type="text"
                      value={editFormData.qrCode ?? editFormData.barcode ?? ''}
                      onChange={(e) => setEditFormData({ ...editFormData, qrCode: e.target.value, barcode: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Learner Reference No. (LRN) (9)</label>
                    <input
                      type="text"
                      value={editFormData.lrn || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, lrn: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800 font-mono text-xs"
                      placeholder="e.g. 106123456789"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Surname (3) *</label>
                    <input
                      type="text"
                      required
                      value={editFormData.surname || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, surname: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">First Name (4) *</label>
                    <input
                      type="text"
                      required
                      value={editFormData.firstName || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, firstName: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Middle Name (5)</label>
                    <input
                      type="text"
                      value={editFormData.middleName || ''}
                      onChange={(e) => {
                        const mid = e.target.value;
                        setEditFormData({
                          ...editFormData,
                          middleName: mid,
                          middleInitial: mid ? mid.charAt(0).toUpperCase() : ''
                        });
                      }}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Middle Initial (6)</label>
                    <input
                      type="text"
                      maxLength={3}
                      value={editFormData.middleInitial || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, middleInitial: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800 text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Birthdate (7)</label>
                    <input
                      type="text"
                      value={editFormData.birthdate || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, birthdate: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                      placeholder="e.g. January 15, 2004"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Gender (8)</label>
                    <select
                      value={editFormData.gender || 'Male'}
                      onChange={(e) => setEditFormData({ ...editFormData, gender: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 2: Academic & Assessment Credentials */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2 border-b pb-1.5">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span>2. Academic & Assessment Credentials</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Curriculum (10)</label>
                    <input
                      type="text"
                      value={editFormData.curriculum || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, curriculum: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Program Completed (11)</label>
                    <input
                      type="text"
                      value={editFormData.programCompleted || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, programCompleted: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">School Year (12)</label>
                    <input
                      type="text"
                      value={editFormData.schoolYear || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, schoolYear: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Type of Assessment (13)</label>
                    <input
                      type="text"
                      value={editFormData.typeOfAssessment || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, typeOfAssessment: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Portfolio Certificate No. (14)</label>
                    <input
                      type="text"
                      value={editFormData.portfolioCertificateNumber || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, portfolioCertificateNumber: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Remarks (21)</label>
                    <input
                      type="text"
                      value={editFormData.remarks || 'Passed'}
                      onChange={(e) => setEditFormData({ ...editFormData, remarks: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800 font-medium text-emerald-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Place of Assessment (15)</label>
                    <input
                      type="text"
                      value={editFormData.placeOfAssessment || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, placeOfAssessment: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Date of Assessment (16)</label>
                    <input
                      type="text"
                      value={editFormData.dateOfAssessment || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, dateOfAssessment: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Community Learning Center (17)</label>
                    <input
                      type="text"
                      value={editFormData.communityLearningCenter || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, communityLearningCenter: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Administrative & Issuance Information */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2 border-b pb-1.5">
                  <Building className="w-4 h-4 text-purple-600" />
                  <span>3. Administrative & Verification Records</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Division (18)</label>
                    <input
                      type="text"
                      value={editFormData.division || 'Tarlac City Schools Division'}
                      onChange={(e) => setEditFormData({ ...editFormData, division: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Unit (19)</label>
                    <input
                      type="text"
                      value={editFormData.unit || 'Curriculum Implementation Division'}
                      onChange={(e) => setEditFormData({ ...editFormData, unit: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Region (20)</label>
                    <input
                      type="text"
                      value={editFormData.region || 'Region III'}
                      onChange={(e) => setEditFormData({ ...editFormData, region: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Verified by (24)</label>
                    <input
                      type="text"
                      value={editFormData.verifiedBy || 'Elmer V. Fabros, EPS II - ALS'}
                      onChange={(e) => setEditFormData({ ...editFormData, verifiedBy: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Requested Document (22)</label>
                    <input
                      type="text"
                      value={editFormData.requestedDocument || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, requestedDocument: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Purpose of Request (23)</label>
                    <input
                      type="text"
                      value={editFormData.purposeOfRequest || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, purposeOfRequest: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Date Requested (25)</label>
                    <input
                      type="text"
                      value={editFormData.dateRequested || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, dateRequested: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Issued to (26)</label>
                    <input
                      type="text"
                      value={editFormData.issuedTo || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, issuedTo: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Date Accomplished (27)</label>
                    <input
                      type="text"
                      value={editFormData.dateAccomplished || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, dateAccomplished: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Document Control No. (28)</label>
                    <input
                      type="text"
                      value={editFormData.documentControlNo || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, documentControlNo: e.target.value })}
                      className="w-full px-3 py-1.5 border rounded-lg bg-white text-slate-800 font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-4 border-t flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setIsAddModalOpen(false);
                  }}
                  className="px-4 py-2 border rounded-lg text-slate-700 hover:bg-slate-50 transition text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition text-xs font-semibold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? 'Saving to Google Sheet...' : 'Save Passer Record'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
