/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Award,
  ShieldCheck,
  Users,
  BookOpen,
  Layers,
  Search,
  Plus,
  Edit2,
  Trash2,
  ExternalLink,
  Copy,
  Check,
  RotateCcw,
  CheckCircle,
  X,
  Eye,
  Link as LinkIcon,
  Database,
  ArrowRight
} from 'lucide-react';

export interface DocumentDataItem {
  id: string;
  no: number;
  documentCode: string;
  name: string;
  description: string;
  link: string;
  category: string;
  format: 'PDF' | 'Google Sheets' | 'Registry Table' | 'Certificate' | 'Form';
  isOfficialDepEd?: boolean;
}

const DEFAULT_DOCUMENTS_DATA: DocumentDataItem[] = [
  {
    id: 'doc-af5',
    no: 1,
    documentCode: 'ALS Form 5',
    name: 'ALS Form 5 (AF-5) - Masterlist of A&E Test Passers & Transmittal Record',
    description: 'The official terminal transmittal and permanent registry of Alternative Learning System Accreditation & Equivalency (A&E) passers, certified by the Schools Division Superintendent for formal issuance of diplomas and credentials.',
    link: '/#tcsd-reports',
    category: 'Assessment & Certification',
    format: 'Google Sheets',
    isOfficialDepEd: true
  },
  {
    id: 'doc-cert-passer',
    no: 2,
    documentCode: 'PPA Cert',
    name: 'Certificate of Passers (Accreditation & Equivalency Certification of Completion)',
    description: 'Official DepEd Schools Division of Tarlac City certificate verifying successful completion of A&E Elementary / Junior High School learning competencies, complete with division dry seal, DCN tracking, and official signatories.',
    link: '/#tcsd-certificates',
    category: 'Legal Certification',
    format: 'Certificate',
    isOfficialDepEd: true
  },
  {
    id: 'doc-good-moral',
    no: 3,
    documentCode: 'Good Moral',
    name: 'Certificate of Good Moral Character for ALS Passers',
    description: 'Official division character certification issued to Alternative Learning System graduates for employment, tertiary education enrollment, scholarship processing, and vocational apprenticeships.',
    link: '/#tcsd-certificates',
    category: 'Legal Certification',
    format: 'Certificate',
    isOfficialDepEd: true
  },
  {
    id: 'doc-verification-slip',
    no: 4,
    documentCode: 'Verification',
    name: 'Verification & Certification Slip (Passers Authentication Record)',
    description: 'Standard DepEd Region III SDO Tarlac City verification slip containing Document Control Number (DCN), examination session year, testing center, and authenticated status.',
    link: '/#tcsd-verification',
    category: 'Verification Document',
    format: 'Form',
    isOfficialDepEd: true
  },
  {
    id: 'doc-af1',
    no: 5,
    documentCode: 'ALS Form 1',
    name: 'ALS Form 1 (AF-1) - Masterlist of Mapped & Potential Learners',
    description: 'Primary household and community literacy mapping instrument documenting Out-of-School Children, Youth, and Adults (OSCYA), literacy levels, and potential program enrollees across 76 Tarlac City barangays.',
    link: '/#identified-learners-af1',
    category: 'Literacy Mapping',
    format: 'Registry Table',
    isOfficialDepEd: true
  },
  {
    id: 'doc-af2',
    no: 6,
    documentCode: 'ALS Form 2',
    name: 'ALS Form 2 (AF-2) - Official Learner Enrolment & 28-Column Masterlist',
    description: 'Comprehensive learner registry capturing 28 standardized DepEd demographic columns including LRN, educational history, modality, facilitator assignment, and attendance status.',
    link: '/#learner-registry',
    category: 'Enrollment & Demographics',
    format: 'Google Sheets',
    isOfficialDepEd: true
  },
  {
    id: 'doc-clc-directory',
    no: 7,
    documentCode: 'CLC Directory',
    name: 'Community Learning Center (CLC) Profile, Directory & Preparedness Checklist',
    description: 'Official profile directory and safety/preparedness audit of 73 Community Learning Centers across Tarlac City, including physical facilities, equipment inventory, and mobile teacher assignments.',
    link: '/#clc-directory',
    category: 'Learning Facilities',
    format: 'Registry Table',
    isOfficialDepEd: true
  },
  {
    id: 'doc-tracer',
    no: 8,
    documentCode: 'Tracer Data',
    name: 'ALS Graduate Tracing Study & Outcomes Registry',
    description: 'Post-program exit study documenting higher education enrollment, formal wage employment, self-employment, and livelihood enterprises undertaken by ALS graduates.',
    link: '/#als-graduate-tracing',
    category: 'Outcomes & Tracer Study',
    format: 'Registry Table',
    isOfficialDepEd: true
  },
  {
    id: 'doc-rpcpe',
    no: 9,
    documentCode: 'RPCPE / Inv',
    name: 'Registry of Physical Count of Property, Plant, Equipment & Learning Materials',
    description: 'Annual physical count inventory of division learning resources, modules, tablets, science apparatus, and equipment distributed across community learning centers.',
    link: '/#physical-inventories',
    category: 'Logistics & Inventory',
    format: 'Registry Table',
    isOfficialDepEd: true
  },
  {
    id: 'doc-ipcrf',
    no: 10,
    documentCode: 'IPCRF / 201',
    name: 'Personnel Record, 201-File & Individual Performance Commitment Matrix (IPCRF)',
    description: 'Administrative database of ALS mobile teachers and District ALS Coordinators (DALSCs), monitoring appointment credentials, teaching milestones, and numerical IPCRF performance ratings.',
    link: '/#personnel-records',
    category: 'Personnel & HRD',
    format: 'Registry Table',
    isOfficialDepEd: true
  }
];

export function SettingsDocumentsView() {
  const [documents, setDocuments] = useState<DocumentDataItem[]>(() => {
    const saved = localStorage.getItem('tcsd_settings_documents_data_table');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error('Error parsing stored documents data table:', e);
      }
    }
    return DEFAULT_DOCUMENTS_DATA;
  });

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [previewDoc, setPreviewDoc] = useState<DocumentDataItem | null>(null);

  // Modal State for Add or Edit
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<DocumentDataItem | null>(null);
  const [formName, setFormName] = useState<string>('');
  const [formCode, setFormCode] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formLink, setFormLink] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>('Assessment & Certification');
  const [formFormat, setFormFormat] = useState<DocumentDataItem['format']>('Google Sheets');

  const saveDocumentsToStorage = (updated: DocumentDataItem[]) => {
    setDocuments(updated);
    localStorage.setItem('tcsd_settings_documents_data_table', JSON.stringify(updated));
  };

  const handleCopyLink = (link: string, id: string) => {
    navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormName('');
    setFormCode('');
    setFormDescription('');
    setFormLink('');
    setFormCategory('Institutional Registry');
    setFormFormat('Google Sheets');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: DocumentDataItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormCode(item.documentCode);
    setFormDescription(item.description);
    setFormLink(item.link);
    setFormCategory(item.category);
    setFormFormat(item.format);
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formLink.trim()) return;

    if (editingItem) {
      const updated = documents.map(item => {
        if (item.id === editingItem.id) {
          return {
            ...item,
            name: formName.trim(),
            documentCode: formCode.trim() || item.documentCode,
            description: formDescription.trim(),
            link: formLink.trim(),
            category: formCategory,
            format: formFormat
          };
        }
        return item;
      });
      saveDocumentsToStorage(updated);
      setSaveStatus(`Updated document "${formName.trim()}" successfully.`);
    } else {
      const nextNo = documents.length > 0 ? Math.max(...documents.map(d => d.no)) + 1 : 1;
      const newItem: DocumentDataItem = {
        id: `doc-custom-${Date.now()}`,
        no: nextNo,
        documentCode: formCode.trim() || `DOC-${nextNo}`,
        name: formName.trim(),
        description: formDescription.trim(),
        link: formLink.trim(),
        category: formCategory,
        format: formFormat,
        isOfficialDepEd: false
      };
      const updated = [...documents, newItem];
      saveDocumentsToStorage(updated);
      setSaveStatus(`Added document "${formName.trim()}" to table at No. ${nextNo}.`);
    }

    setIsModalOpen(false);
    setTimeout(() => setSaveStatus(''), 3500);
  };

  const handleDeleteItem = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to remove the document entry "${name}"?`)) {
      const filtered = documents.filter(d => d.id !== id);
      const reindexed = filtered.map((item, idx) => ({
        ...item,
        no: idx + 1
      }));
      saveDocumentsToStorage(reindexed);
      setSaveStatus(`Removed "${name}" from documents registry.`);
      setTimeout(() => setSaveStatus(''), 3500);
    }
  };

  const handleResetDefaults = () => {
    if (window.confirm('Reset all document and dataset entries to standard DepEd Tarlac City ALS defaults?')) {
      saveDocumentsToStorage(DEFAULT_DOCUMENTS_DATA);
      setSaveStatus('Reset to official DepEd TCSD ALS Data documents registry.');
      setTimeout(() => setSaveStatus(''), 3500);
    }
  };

  const filteredDocuments = documents.filter(item => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.documentCode.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.link.toLowerCase().includes(q) ||
      String(item.no).includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-3 sm:p-5 md:p-6 animate-fade-in font-sans">
      
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-[#002B6D] via-[#0A1F44] to-slate-900 text-white p-5 sm:p-6 rounded-2xl shadow-md border border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0 shadow-inner">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                TCSD ALS Data
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                DepEd SDO Tarlac City Registry
              </span>
            </div>
            <p className="text-xs text-sky-200/80 mt-1 max-w-2xl leading-relaxed">
              Official division registries, statutory Alternative Learning System forms (AF-1 through AF-5), institutional datasets, and legal certification documents.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition flex items-center gap-1.5 border border-white/20 cursor-pointer shadow-2xs"
            title="Reset to default official document records"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Document</span>
          </button>
        </div>
      </div>

      {/* Notification Toast */}
      {saveStatus && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800 font-semibold animate-fade-in shadow-xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveStatus}</span>
        </div>
      )}

      {/* 2. Controls & Search Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative grow max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search documents by code, name, description, or category..."
            className="w-full pl-9 pr-8 py-2 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-xs font-medium text-slate-800 placeholder-slate-400 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D]/20 focus:border-[#002B6D] transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 justify-between sm:justify-end">
          <span className="font-semibold text-slate-700">
            Showing <span className="font-bold text-[#002B6D]">{filteredDocuments.length}</span> of {documents.length} Documents &amp; Datasets
          </span>
          <span className="h-4 w-px bg-slate-200 hidden sm:inline" />
          <span className="text-[11px] bg-slate-100 px-2.5 py-1 rounded-lg font-mono text-slate-600 font-bold">
            Data Table
          </span>
        </div>
      </div>

      {/* 3. Official Documents & Data Table: No. | Document | Name of Document | Description | Link. */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#002B6D] text-white text-xs font-black uppercase tracking-wider border-b border-[#001D4A]">
                <th className="py-3.5 px-4 w-16 text-center border-r border-blue-900/40">
                  No.
                </th>
                <th className="py-3.5 px-4 w-32 text-center border-r border-blue-900/40">
                  Document
                </th>
                <th className="py-3.5 px-5 w-72 border-r border-blue-900/40">
                  Name of Document
                </th>
                <th className="py-3.5 px-5 border-r border-blue-900/40 min-w-[280px]">
                  Description
                </th>
                <th className="py-3.5 px-4 w-72 text-center">
                  Link.
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
              {filteredDocuments.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50/80 transition-colors group"
                >
                  {/* Column 1: No. */}
                  <td className="py-4 px-4 text-center font-bold font-mono text-slate-900 border-r border-slate-100 align-middle">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-800 font-bold text-xs border border-slate-200 group-hover:bg-[#002B6D] group-hover:text-white group-hover:border-[#002B6D] transition-colors">
                      {item.no}
                    </span>
                  </td>

                  {/* Column 2: Document (Visual / Code Container) */}
                  <td className="py-4 px-4 text-center border-r border-slate-100 align-middle">
                    <div 
                      onClick={() => setPreviewDoc(item)}
                      className="mx-auto w-24 p-2 rounded-xl bg-slate-50 border border-slate-200 hover:border-sky-400 flex flex-col items-center justify-center gap-1 cursor-pointer group/doc transition shadow-2xs hover:shadow-xs"
                      title="Click to inspect document specifications"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#002B6D] flex items-center justify-center group-hover/doc:scale-110 transition-transform">
                        {item.format === 'Certificate' ? (
                          <Award className="w-4 h-4 text-amber-600" />
                        ) : item.format === 'Google Sheets' ? (
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                        ) : item.format === 'Form' ? (
                          <FileText className="w-4 h-4 text-indigo-600" />
                        ) : (
                          <Layers className="w-4 h-4 text-blue-700" />
                        )}
                      </div>
                      <span className="text-[10px] font-mono font-bold text-slate-800 tracking-tight text-center leading-tight">
                        {item.documentCode}
                      </span>
                    </div>
                  </td>

                  {/* Column 3: Name of Document */}
                  <td className="py-4 px-5 border-r border-slate-100 align-middle">
                    <div className="space-y-1.5">
                      <div className="font-bold text-slate-900 text-[13px] leading-snug">
                        {item.name}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 border border-blue-200">
                          {item.category}
                        </span>
                        <span className="inline-block text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {item.format}
                        </span>
                        {item.isOfficialDepEd && (
                          <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-0.5">
                            <ShieldCheck className="w-3 h-3" />
                            Official
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Column 4: Description */}
                  <td className="py-4 px-5 border-r border-slate-100 align-middle">
                    <p className="text-slate-600 text-xs leading-relaxed">
                      {item.description}
                    </p>
                  </td>

                  {/* Column 5: Link. */}
                  <td className="py-4 px-4 align-middle">
                    <div className="flex flex-col gap-2">
                      {/* URL Box & Copy Button */}
                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg p-1.5 focus-within:border-sky-400 transition">
                        <LinkIcon className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                        <span 
                          className="font-mono text-[11px] text-slate-700 truncate max-w-[150px] select-all"
                          title={item.link}
                        >
                          {item.link}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(item.link, item.id)}
                          className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition ml-auto shrink-0 cursor-pointer"
                          title="Copy Link to Clipboard"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Action Buttons: Open Link & Edit */}
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <a
                          href={item.link}
                          target={item.link.startsWith('http') ? '_blank' : '_self'}
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#002B6D] hover:text-sky-700 hover:underline transition"
                        >
                          <span>Open Document</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-slate-600 hover:text-sky-700 transition cursor-pointer"
                            title="Edit Document Details & URL"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {!item.isOfficialDepEd && (
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id, item.name)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition cursor-pointer"
                              title="Delete Document Entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredDocuments.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <div className="max-w-sm mx-auto space-y-2">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-slate-700">No documents found</p>
                      <p className="text-xs text-slate-400">
                        No document matches your search term "{searchQuery}".
                      </p>
                      <button
                        onClick={() => setSearchQuery('')}
                        className="text-xs font-bold text-[#002B6D] hover:underline cursor-pointer"
                      >
                        Clear search filter
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer Summary */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              All registered documents conform with standard Department of Education Alternative Learning System memoranda and transmittal protocols.
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            Archive Reference: SDO-TCSD-ALS-DOCS-2026
          </div>
        </div>
      </div>

      {/* 4. Edit / Add Document Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#002B6D] flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingItem ? 'Edit Document Entry' : 'Add New Document Entry'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-700">Name of Document *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. ALS Form 5-A Terminal Progress"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Document Code</label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="e.g. AF-5A"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800 bg-white"
                  >
                    <option value="Assessment & Certification">Assessment &amp; Certification</option>
                    <option value="Legal Certification">Legal Certification</option>
                    <option value="Verification Document">Verification Document</option>
                    <option value="Literacy Mapping">Literacy Mapping</option>
                    <option value="Enrollment & Demographics">Enrollment &amp; Demographics</option>
                    <option value="Learning Facilities">Learning Facilities</option>
                    <option value="Outcomes & Tracer Study">Outcomes &amp; Tracer Study</option>
                    <option value="Logistics & Inventory">Logistics &amp; Inventory</option>
                    <option value="Personnel & HRD">Personnel &amp; HRD</option>
                    <option value="Institutional Registry">Institutional Registry</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Format</label>
                  <select
                    value={formFormat}
                    onChange={(e) => setFormFormat(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800 bg-white"
                  >
                    <option value="Google Sheets">Google Sheets</option>
                    <option value="Registry Table">Registry Table</option>
                    <option value="Certificate">Certificate</option>
                    <option value="Form">Form</option>
                    <option value="PDF">PDF</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Link / Pathway *</label>
                <input
                  type="text"
                  required
                  value={formLink}
                  onChange={(e) => setFormLink(e.target.value)}
                  placeholder="https://docs.google.com/... or internal path /#route"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Describe the statutory purpose, DepEd memo compliance, and transmittal protocol..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800 leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#002B6D] hover:bg-[#001D4A] text-white transition shadow-sm cursor-pointer"
                >
                  {editingItem ? 'Save Changes' : 'Add Document to Table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Document Details Inspection Modal */}
      {previewDoc && (
        <div 
          onClick={() => setPreviewDoc(null)}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-up"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="min-w-0 pr-2">
                <span className="text-[10px] font-mono font-bold uppercase text-[#002B6D] bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                  {previewDoc.documentCode} • No. {previewDoc.no}
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-1 leading-snug">
                  {previewDoc.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl space-y-3 border border-slate-200">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-semibold">Classification:</span>
                <span className="font-bold text-slate-800">{previewDoc.category}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-semibold">Standard Format:</span>
                <span className="font-mono font-bold text-slate-800">{previewDoc.format}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-semibold">Regulatory Scope:</span>
                <span className="font-semibold text-emerald-700">DepEd Region III SDO Tarlac City</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-700 block">Description &amp; Transmittal Guidelines:</span>
              <p className="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-xl border border-slate-200">
                {previewDoc.description}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleCopyLink(previewDoc.link, previewDoc.id)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition cursor-pointer"
              >
                {copiedId === previewDoc.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied Link</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <a
                href={previewDoc.link}
                target={previewDoc.link.startsWith('http') ? '_blank' : '_self'}
                rel="noopener noreferrer"
                className="px-4 py-1.5 rounded-lg bg-[#002B6D] hover:bg-[#001D4A] text-xs font-bold text-white flex items-center gap-1.5 transition shadow-xs"
              >
                <span>Open Document</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
