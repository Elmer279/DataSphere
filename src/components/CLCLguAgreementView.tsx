/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Handshake,
  Building2,
  Search,
  Download,
  Printer,
  ExternalLink,
  CheckCircle2,
  Clock,
  FileText,
  Pencil,
  X,
  LayoutGrid,
  Table2,
  MapPin,
  AlertCircle
} from 'lucide-react';
import { LearningCenter, Partner } from '../types';

interface CLCLguAgreementViewProps {
  learningCenters: LearningCenter[];
  partners: Partner[];
  onUpdateCenter: (id: string, updatedFields: Partial<LearningCenter>) => void;
}

function isSafeUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeText(str?: string): string {
  return String(str || '')
    .toLowerCase()
    .replace(/\b(clc|community learning center|barangay|brgy\.?|tarlac city)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function csvSafeCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function CLCLguAgreementView({
  learningCenters,
  partners,
  onUpdateCenter
}: CLCLguAgreementViewProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'WITH_AGREEMENT' | 'DOC_LINKED' | 'NO_AGREEMENT'>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const [editingCenter, setEditingCenter] = useState<LearningCenter | null>(null);
  const [partnerName, setPartnerName] = useState<string>('');
  const [partnerPosition, setPartnerPosition] = useState<string>('');
  const [partnerContact, setPartnerContact] = useState<string>('');
  const [partnershipDoc, setPartnershipDoc] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const enrichedRows = useMemo(() => {
    return learningCenters.map((c) => {
      const normCLC = normalizeText(c.name);
      const normPartner = normalizeText(c.partnerName);

      // Cross-match with Partners & Linkages registry for MOA validity/status
      const matchedPartner = partners.find((p) => {
        if (normPartner && normalizeText(p.organizationName).includes(normPartner)) return true;
        if (normCLC && Array.isArray(p.clcCoverageAreas)) {
          return p.clcCoverageAreas.some((area) => normalizeText(area) === normCLC);
        }
        return false;
      });

      const resolvedPartnerName = c.partnerName?.trim() || matchedPartner?.organizationName?.trim() || '';
      const resolvedPosition = c.partnerPosition?.trim() || matchedPartner?.position?.trim() || '';
      const resolvedContact = c.partnerContact?.trim() || matchedPartner?.phoneNumber?.trim() || '';
      const resolvedDoc = c.partnershipDoc?.trim() || matchedPartner?.partnershipDocument?.trim() || '';
      const hasAgreement = Boolean(resolvedPartnerName || resolvedDoc || matchedPartner);
      const hasValidDoc = isSafeUrl(resolvedDoc);

      let moaStatus: string = hasAgreement ? 'Active / Partnered' : 'Pending / No Agreement';
      if (matchedPartner?.moaRenewalStatus) {
        moaStatus = matchedPartner.moaRenewalStatus;
      } else if (hasValidDoc) {
        moaStatus = 'MOA Linked';
      }

      return {
        center: c,
        resolvedPartnerName,
        resolvedPosition,
        resolvedContact,
        resolvedDoc,
        hasAgreement,
        hasValidDoc,
        moaStatus,
        moaValidityDate: matchedPartner?.moaValidityDate || '',
        matchedPartnerType: matchedPartner?.partnerType || ''
      };
    });
  }, [learningCenters, partners]);

  const districtOptions = useMemo(() => {
    const set = new Set<string>();
    enrichedRows.forEach((r) => {
      if (r.center.district?.trim()) set.add(r.center.district.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [enrichedRows]);

  const stats = useMemo(() => {
    const total = enrichedRows.length;
    const withAgreement = enrichedRows.filter((r) => r.hasAgreement).length;
    const withDoc = enrichedRows.filter((r) => r.hasValidDoc).length;
    const pending = total - withAgreement;
    const coveragePct = total > 0 ? Math.round((withAgreement / total) * 100) : 0;
    return {
      total,
      withAgreement,
      withDoc,
      pending,
      coveragePct,
      districts: districtOptions.length
    };
  }, [enrichedRows, districtOptions.length]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedRows
      .filter((r) => {
        if (districtFilter !== 'ALL' && (r.center.district?.trim() || '') !== districtFilter) {
          return false;
        }
        if (statusFilter === 'WITH_AGREEMENT' && !r.hasAgreement) return false;
        if (statusFilter === 'DOC_LINKED' && !r.hasValidDoc) return false;
        if (statusFilter === 'NO_AGREEMENT' && r.hasAgreement) return false;
        if (!q) return true;
        return (
          r.center.name.toLowerCase().includes(q) ||
          r.center.district.toLowerCase().includes(q) ||
          String(r.center.teacher || '').toLowerCase().includes(q) ||
          r.resolvedPartnerName.toLowerCase().includes(q) ||
          r.resolvedPosition.toLowerCase().includes(q) ||
          String(r.center.address || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.center.district.localeCompare(b.center.district) || a.center.name.localeCompare(b.center.name));
  }, [enrichedRows, searchQuery, districtFilter, statusFilter]);

  const openEditModal = (row: (typeof enrichedRows)[number]) => {
    setEditingCenter(row.center);
    setPartnerName(row.resolvedPartnerName);
    setPartnerPosition(row.resolvedPosition);
    setPartnerContact(row.resolvedContact);
    setPartnershipDoc(row.resolvedDoc);
    setFormError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCenter) return;
    const docTrimmed = partnershipDoc.trim();
    if (docTrimmed && !isSafeUrl(docTrimmed)) {
      setFormError('Document link must start with https:// or http://.');
      return;
    }

    onUpdateCenter(editingCenter.id, {
      partnerName: partnerName.trim(),
      partnerPosition: partnerPosition.trim(),
      partnerContact: partnerContact.trim(),
      partnershipDoc: docTrimmed
    });
    setEditingCenter(null);
  };

  const handleExportCSV = () => {
    const headers = [
      'No.',
      'Community Learning Center',
      'District',
      'Address',
      'ALS Teacher / Facilitator',
      'PSDS Supervisor',
      'CLC Type',
      'LGU / Partner Agency',
      'Representative / Position',
      'Contact Number',
      'MOA Status',
      'MOA Validity Date',
      'Document Link'
    ];
    const csvRows = filteredRows.map((r, i) => [
      i + 1,
      csvSafeCell(r.center.name),
      csvSafeCell(r.center.district),
      csvSafeCell(r.center.address || ''),
      csvSafeCell(r.center.teacher || ''),
      csvSafeCell(r.center.psdsSupervisor || ''),
      csvSafeCell(r.center.type || ''),
      csvSafeCell(r.resolvedPartnerName),
      csvSafeCell(r.resolvedPosition),
      csvSafeCell(r.resolvedContact),
      csvSafeCell(r.moaStatus),
      csvSafeCell(r.moaValidityDate),
      csvSafeCell(r.resolvedDoc)
    ]);
    const content = [headers.map(csvSafeCell).join(','), ...csvRows.map((x) => x.join(','))].join('\n');
    const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TCSD_ALS_CLCs_with_Partnership_Agreement_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: string, hasAgreement: boolean) => {
    if (!hasAgreement) {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (status === 'Expired') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (status === 'Pending Renewal' || status === 'Under Review') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  return (
    <div className="space-y-5 font-['Inter',sans-serif]">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#002B6D] text-white flex items-center justify-center shrink-0">
            <Handshake className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Learning Center with Partnership Agreement
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {stats.coveragePct}% Partnership Coverage
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Tracks Community Learning Centers with active Partnership / LGU Memoranda of Agreement (MOA), cross-referenced with the Partners &amp; Linkages registry.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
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
            Print
          </button>
        </div>
      </div>

      {/* Clickable KPI Filter Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'ALL'
              ? 'bg-[#002B6D] border-[#002B6D] text-white shadow-sm'
              : 'bg-white border-slate-200 hover:border-[#002B6D]/40 text-slate-900'
          }`}
        >
          <p className={`text-[10px] font-bold uppercase tracking-wider ${statusFilter === 'ALL' ? 'text-blue-200' : 'text-slate-500'}`}>
            Total CLCs
          </p>
          <p className="text-2xl font-black mt-1">{stats.total}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'WITH_AGREEMENT' ? 'ALL' : 'WITH_AGREEMENT')}
          className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'WITH_AGREEMENT'
              ? 'bg-emerald-700 border-emerald-700 text-white shadow-sm'
              : 'bg-white border-slate-200 hover:border-emerald-300 text-slate-900'
          }`}
        >
          <p className={`text-[10px] font-bold uppercase tracking-wider ${statusFilter === 'WITH_AGREEMENT' ? 'text-emerald-100' : 'text-emerald-700'}`}>
            With Partnership Agreement
          </p>
          <p className="text-2xl font-black mt-1">{stats.withAgreement}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'DOC_LINKED' ? 'ALL' : 'DOC_LINKED')}
          className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'DOC_LINKED'
              ? 'bg-indigo-700 border-indigo-700 text-white shadow-sm'
              : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-900'
          }`}
        >
          <p className={`text-[10px] font-bold uppercase tracking-wider ${statusFilter === 'DOC_LINKED' ? 'text-indigo-100' : 'text-indigo-700'}`}>
            MOA Document Linked
          </p>
          <p className="text-2xl font-black mt-1">{stats.withDoc}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'NO_AGREEMENT' ? 'ALL' : 'NO_AGREEMENT')}
          className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'NO_AGREEMENT'
              ? 'bg-amber-600 border-amber-600 text-white shadow-sm'
              : 'bg-white border-slate-200 hover:border-amber-300 text-slate-900'
          }`}
        >
          <p className={`text-[10px] font-bold uppercase tracking-wider ${statusFilter === 'NO_AGREEMENT' ? 'text-amber-100' : 'text-amber-700'}`}>
            Pending / No MOA
          </p>
          <p className="text-2xl font-black mt-1">{stats.pending}</p>
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 col-span-2 md:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Districts Covered
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1">{stats.districts}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center gap-3 print:hidden">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search CLC, LGU partner, teacher, representative, or district..."
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-[#002B6D] focus:outline-none"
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
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
          >
            <option value="ALL">All Districts</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:border-[#002B6D] focus:outline-none"
          >
            <option value="ALL">All Agreement Statuses</option>
            <option value="WITH_AGREEMENT">With Partnership Agreement</option>
            <option value="DOC_LINKED">MOA Document Linked</option>
            <option value="NO_AGREEMENT">Pending / No Agreement</option>
          </select>
          <div className="flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-[#002B6D] shadow-2xs' : 'text-slate-500'
              }`}
              title="Table View"
            >
              <Table2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'cards' ? 'bg-white text-[#002B6D] shadow-2xs' : 'text-slate-500'
              }`}
              title="Card View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 w-10">#</th>
                  <th className="py-3 px-4">Community Learning Center</th>
                  <th className="py-3 px-4">District</th>
                  <th className="py-3 px-4">ALS Teacher</th>
                  <th className="py-3 px-4">LGU / Partner Agency</th>
                  <th className="py-3 px-4">Representative / Position</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">MOA Document</th>
                  <th className="py-3 px-4 text-right print:hidden">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      No Community Learning Centers match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => (
                    <tr key={row.center.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{row.center.name}</div>
                        {row.center.address && (
                          <div className="text-[10px] text-slate-400 flex items-center gap-1 max-w-[240px] truncate">
                            <MapPin className="w-2.5 h-2.5 shrink-0" />
                            {row.center.address}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                        {row.center.district}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{row.center.teacher || '—'}</td>
                      <td className="py-3 px-4">
                        {row.resolvedPartnerName ? (
                          <div>
                            <div className="font-bold text-slate-900">{row.resolvedPartnerName}</div>
                            {row.matchedPartnerType && (
                              <div className="text-[10px] text-slate-500">{row.matchedPartnerType}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Not yet linked</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <div>{row.resolvedPosition || '—'}</div>
                        {row.resolvedContact && (
                          <div className="text-[10px] text-slate-400">{row.resolvedContact}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(
                            row.moaStatus,
                            row.hasAgreement
                          )}`}
                        >
                          {row.hasAgreement ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {row.moaStatus}
                        </span>
                        {row.moaValidityDate && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Valid: {row.moaValidityDate}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {row.hasValidDoc ? (
                          <a
                            href={row.resolvedDoc}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-[#002B6D] text-[#002B6D] hover:text-white border border-blue-200 text-[10px] font-bold transition"
                          >
                            <FileText className="w-3 h-3" />
                            View MOA
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No link</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-[10px] font-bold cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Update
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRows.map((row) => (
            <div
              key={row.center.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#002B6D]">
                      {row.center.district}
                    </p>
                    <h3 className="text-sm font-black text-slate-900 truncate" title={row.center.name}>
                      {row.center.name}
                    </h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${getStatusBadge(
                      row.moaStatus,
                      row.hasAgreement
                    )}`}
                  >
                    {row.hasAgreement ? 'MOA' : 'Pending'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <p className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold truncate">
                      {row.resolvedPartnerName || 'No LGU partner linked'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Teacher: <span className="font-semibold text-slate-700">{row.center.teacher || '—'}</span>
                  </p>
                  {row.resolvedPosition && (
                    <p className="text-[11px] text-slate-500">
                      Rep: {row.resolvedPosition}
                      {row.resolvedContact ? ` • ${row.resolvedContact}` : ''}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 print:hidden">
                {row.hasValidDoc ? (
                  <a
                    href={row.resolvedDoc}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#002B6D] hover:underline"
                  >
                    View MOA <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-[11px] text-slate-400 italic">No MOA link</span>
                )}
                <button
                  type="button"
                  onClick={() => openEditModal(row)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[10px] font-bold cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  Update
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Update Partnership Agreement Modal */}
      {editingCenter && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#002B6D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black">Update Partnership Agreement Details</h3>
                <p className="text-[11px] text-blue-200 truncate">{editingCenter.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCenter(null)}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  LGU / Partner Agency Name
                </label>
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="e.g., Barangay Council of San Vicente"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Representative / Position
                  </label>
                  <input
                    type="text"
                    value={partnerPosition}
                    onChange={(e) => setPartnerPosition(e.target.value)}
                    placeholder="e.g., Punong Barangay"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    value={partnerContact}
                    onChange={(e) => setPartnerContact(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Signed MOA / Agreement Document URL (https://)
                </label>
                <input
                  type="url"
                  value={partnershipDoc}
                  onChange={(e) => setPartnershipDoc(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#002B6D] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingCenter(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001D4A] text-white font-bold cursor-pointer"
                >
                  Save Agreement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default CLCLguAgreementView;
