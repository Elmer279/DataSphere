/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Image as ImageIcon,
  Save,
  RotateCcw,
  CheckCircle,
  ExternalLink,
  ShieldCheck,
  Award,
  FileImage,
  Copy,
  Check,
  Search,
  Plus,
  Edit2,
  Trash2,
  X,
  Eye,
  Sliders,
  Download,
  Link as LinkIcon
} from 'lucide-react';

export interface LogoItem {
  id: string;
  no: number;
  logo: string;
  name: string;
  description: string;
  link: string;
  category?: string;
  isSystem?: boolean;
}

const DEFAULT_LOGOS: LogoItem[] = [
  {
    id: 'logo-tcsd-als',
    no: 1,
    logo: 'https://lh3.googleusercontent.com/d/1VFOWXkbY1l9VBvvQXAETZ3gTDmVHUhNB',
    name: 'TCSD ALS Division Official Logo',
    description: 'The official circular seal of the Schools Division of Tarlac City - Alternative Learning System. Displayed on the global top navigation bar, executive dashboards, transmittal slips, and division communications.',
    link: 'https://lh3.googleusercontent.com/d/1VFOWXkbY1l9VBvvQXAETZ3gTDmVHUhNB',
    category: 'Division Seal',
    isSystem: true
  },
  {
    id: 'logo-deped-seal',
    no: 2,
    logo: 'https://lh3.googleusercontent.com/d/1uRzRgW_7CIad7rdz5gzRAoQzCCWAOlsQ',
    name: 'Department of Education Official Seal',
    description: 'The national seal of the Republic of the Philippines Department of Education (Kagawaran ng Edukasyon). Governed by DepEd Order No. 27, s. 2022; embedded in official ALS Form 5, Certificate of Passers, and Good Moral Certificates.',
    link: 'https://lh3.googleusercontent.com/d/1uRzRgW_7CIad7rdz5gzRAoQzCCWAOlsQ',
    category: 'National Seal',
    isSystem: true
  },
  {
    id: 'logo-matatag',
    no: 3,
    logo: 'https://lh3.googleusercontent.com/d/1RMiZninylXhyjgIjOKQC_9F7trv8EuQm',
    name: 'DepEd MATATAG Institutional Brand Logo',
    description: 'National basic education agenda identity emblem ("Bansang Makabata, Batang Makabansa"). Rendered in the official document footer of Passer Certifications, Good Moral Certificates, and ALS activity reports.',
    link: 'https://lh3.googleusercontent.com/d/1RMiZninylXhyjgIjOKQC_9F7trv8EuQm',
    category: 'Program Badge',
    isSystem: true
  },
  {
    id: 'logo-bagong-pilipinas',
    no: 4,
    logo: 'https://lh3.googleusercontent.com/d/1_T0uO9fO_KqjB7yv3a8QyS4aB-g6GjN3',
    name: 'Bagong Pilipinas Official Governance Seal',
    description: 'Official national brand identity representing the transformation agenda of the Philippine Government. Mandatory on all state educational correspondence headers, certificate footers, and official publications.',
    link: 'https://lh3.googleusercontent.com/d/1_T0uO9fO_KqjB7yv3a8QyS4aB-g6GjN3',
    category: 'National Brand',
    isSystem: true
  },
  {
    id: 'logo-region-3',
    no: 5,
    logo: 'https://lh3.googleusercontent.com/d/1auohBcQOz7fZTkbeu-4topUS4i18QiHW/view?usp=drive_link',
    name: 'DepEd Regional Office III Official Seal',
    description: 'The official heraldic insignia of DepEd Region III (Central Luzon). Utilized in regional assessment summaries, literacy mapping validations, and inter-division ALS accreditations.',
    link: 'https://lh3.googleusercontent.com/d/1auohBcQOz7fZTkbeu-4topUS4i18QiHW/view?usp=drive_link',
    category: 'Regional Seal',
    isSystem: true
  },
  {
    id: 'logo-dry-seal',
    no: 6,
    logo: 'https://lh3.googleusercontent.com/d/1VFOWXkbY1l9VBvvQXAETZ3gTDmVHUhNB',
    name: 'TCSD ALS Security Dry Seal & Watermark',
    description: 'High-resolution security dry seal and guilloche background watermark applied with low opacity on printable A&E passer certificates, verification slips, and division credentials to prevent unauthorized tampering.',
    link: 'https://lh3.googleusercontent.com/d/1VFOWXkbY1l9VBvvQXAETZ3gTDmVHUhNB',
    category: 'Security Watermark',
    isSystem: true
  }
];

export function SettingsLogoView() {
  const [logos, setLogos] = useState<LogoItem[]>(() => {
    const saved = localStorage.getItem('tcsd_settings_logos_table');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error('Error parsing stored logos table:', e);
      }
    }
    return DEFAULT_LOGOS;
  });

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [previewItem, setPreviewItem] = useState<LogoItem | null>(null);

  // Modal / Form state for Add or Edit
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<LogoItem | null>(null);
  const [formName, setFormName] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formLink, setFormLink] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>('Division Seal');

  // Sync to localStorage
  const saveLogosToStorage = (updatedLogos: LogoItem[]) => {
    setLogos(updatedLogos);
    localStorage.setItem('tcsd_settings_logos_table', JSON.stringify(updatedLogos));
    
    // Also keep primary logo synchronized for the main application header if item #1 was updated
    const primary = updatedLogos.find(l => l.no === 1);
    if (primary && primary.link) {
      localStorage.setItem('tcsd_custom_main_logo_url', primary.link.trim());
    }
  };

  const handleCopyLink = (link: string, id: string) => {
    navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormName('');
    setFormDescription('');
    setFormLink('');
    setFormCategory('Institutional Seal');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: LogoItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormDescription(item.description);
    setFormLink(item.link);
    setFormCategory(item.category || 'Division Seal');
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formLink.trim()) return;

    if (editingItem) {
      // Update existing item
      const updated = logos.map(item => {
        if (item.id === editingItem.id) {
          return {
            ...item,
            name: formName.trim(),
            description: formDescription.trim(),
            link: formLink.trim(),
            logo: formLink.trim(),
            category: formCategory
          };
        }
        return item;
      });
      saveLogosToStorage(updated);
      setSaveMessage(`Updated "${formName.trim()}" successfully.`);
    } else {
      // Add new item
      const nextNo = logos.length > 0 ? Math.max(...logos.map(l => l.no)) + 1 : 1;
      const newItem: LogoItem = {
        id: `logo-custom-${Date.now()}`,
        no: nextNo,
        name: formName.trim(),
        description: formDescription.trim(),
        link: formLink.trim(),
        logo: formLink.trim(),
        category: formCategory,
        isSystem: false
      };
      const updated = [...logos, newItem];
      saveLogosToStorage(updated);
      setSaveMessage(`Added new logo "${formName.trim()}" at No. ${nextNo}.`);
    }

    setIsModalOpen(false);
    setTimeout(() => setSaveMessage(''), 3500);
  };

  const handleDeleteItem = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to remove the logo entry "${name}"?`)) {
      const filtered = logos.filter(l => l.id !== id);
      // Re-index remaining logos
      const reindexed = filtered.map((item, idx) => ({
        ...item,
        no: idx + 1
      }));
      saveLogosToStorage(reindexed);
      setSaveMessage(`Removed "${name}" from logo table.`);
      setTimeout(() => setSaveMessage(''), 3500);
    }
  };

  const handleResetDefaults = () => {
    if (window.confirm('Reset the logo table to the official DepEd Tarlac City Schools Division defaults?')) {
      saveLogosToStorage(DEFAULT_LOGOS);
      setSaveMessage('Reset to official DepEd and Division logo registry.');
      setTimeout(() => setSaveMessage(''), 3500);
    }
  };

  const filteredLogos = logos.filter(item => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.link.toLowerCase().includes(q) ||
      (item.category && item.category.toLowerCase().includes(q)) ||
      String(item.no).includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-3 sm:p-5 md:p-6 animate-fade-in font-sans">
      
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-[#002B6D] via-[#0A1F44] to-slate-900 text-white p-5 sm:p-6 rounded-2xl shadow-md border border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0 shadow-inner">
            <ImageIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Logo &amp; Brand Identity Settings
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                DepEd Standard Registry
              </span>
            </div>
            <p className="text-xs text-sky-200/80 mt-1 max-w-2xl leading-relaxed">
              Official institutional seals, division emblems, and administrative branding assets configured for the TCSD ALS DataSphere platform.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition flex items-center gap-1.5 border border-white/20 cursor-pointer shadow-2xs"
            title="Reset to default official logos"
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
            <span>Add Logo</span>
          </button>
        </div>
      </div>

      {/* Save / Action Notification */}
      {saveMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800 font-semibold animate-fade-in shadow-xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveMessage}</span>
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
            placeholder="Search by logo name, description, category, or URL..."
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
            Showing <span className="font-bold text-[#002B6D]">{filteredLogos.length}</span> of {logos.length} Entries
          </span>
          <span className="h-4 w-px bg-slate-200 hidden sm:inline" />
          <span className="text-[11px] bg-slate-100 px-2.5 py-1 rounded-lg font-mono text-slate-600 font-bold">
            Table View
          </span>
        </div>
      </div>

      {/* 3. Official Logo Table: No. | Logo | Name of Logo | Description | Link. */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#002B6D] text-white text-xs font-black uppercase tracking-wider border-b border-[#001D4A]">
                <th className="py-3.5 px-4 w-16 text-center border-r border-blue-900/40">
                  No.
                </th>
                <th className="py-3.5 px-4 w-28 text-center border-r border-blue-900/40">
                  Logo
                </th>
                <th className="py-3.5 px-5 w-64 border-r border-blue-900/40">
                  Name of Logo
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
              {filteredLogos.map((item) => (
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

                  {/* Column 2: Logo (Image Preview) */}
                  <td className="py-4 px-4 text-center border-r border-slate-100 align-middle">
                    <div 
                      onClick={() => setPreviewItem(item)}
                      className="w-16 h-16 mx-auto bg-slate-50 border border-slate-200 rounded-xl p-1.5 flex items-center justify-center relative cursor-pointer group/img hover:border-sky-400 hover:shadow-xs transition"
                      title="Click to view full asset"
                    >
                      <img
                        src={item.logo}
                        alt={item.name}
                        className="max-h-full max-w-full object-contain drop-shadow-2xs group-hover/img:scale-110 transition-transform duration-200"
                        onError={(e) => {
                          // Fallback to avatar or placeholder icon if url fails
                          const target = e.currentTarget;
                          target.style.display = 'none';
                          const parent = target.parentElement;
                          if (parent && !parent.querySelector('.fallback-icon')) {
                            const iconDiv = document.createElement('div');
                            iconDiv.className = 'fallback-icon flex flex-col items-center justify-center text-slate-400 text-[9px] font-bold';
                            iconDiv.innerHTML = '<span class="text-xs">🖼️</span><span>Image</span>';
                            parent.appendChild(iconDiv);
                          }
                        }}
                      />
                      <div className="absolute inset-0 bg-[#002B6D]/70 rounded-xl opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white">
                        <Eye className="w-4 h-4" />
                      </div>
                    </div>
                  </td>

                  {/* Column 3: Name of Logo */}
                  <td className="py-4 px-5 border-r border-slate-100 align-middle">
                    <div className="space-y-1">
                      <div className="font-bold text-slate-900 text-[13px] leading-snug">
                        {item.name}
                      </div>
                      {item.category && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200">
                            {item.category}
                          </span>
                          {item.isSystem && (
                            <span className="text-[10px] font-bold text-slate-400">
                              Official
                            </span>
                          )}
                        </div>
                      )}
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

                      {/* Action Buttons: View External & Edit */}
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#002B6D] hover:text-sky-700 hover:underline transition"
                        >
                          <span>Open Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-slate-600 hover:text-sky-700 transition cursor-pointer"
                            title="Edit Logo Details & URL"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {!item.isSystem && (
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id, item.name)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition cursor-pointer"
                              title="Delete Logo Entry"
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

              {filteredLogos.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <div className="max-w-sm mx-auto space-y-2">
                      <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-slate-700">No logos found</p>
                      <p className="text-xs text-slate-400">
                        No logo matches your search term "{searchQuery}".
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
              All listed logos are formatted for institutional high-resolution rendering and official DepEd compliance.
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            Registry ID: DEPED-TCSD-ALS-LOGO-REG-2026
          </div>
        </div>
      </div>

      {/* 4. Edit / Add Logo Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#002B6D] flex items-center justify-center">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingItem ? 'Edit Logo Entry' : 'Add New Logo Entry'}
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
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Name of Logo *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. DepEd Tarlac City Special Badge"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Category</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800 bg-white"
                >
                  <option value="Division Seal">Division Seal</option>
                  <option value="National Seal">National Seal</option>
                  <option value="Program Badge">Program Badge</option>
                  <option value="National Brand">National Brand</option>
                  <option value="Regional Seal">Regional Seal</option>
                  <option value="Security Watermark">Security Watermark</option>
                  <option value="Institutional Partner">Institutional Partner</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Link / URL *</label>
                <input
                  type="url"
                  required
                  value={formLink}
                  onChange={(e) => setFormLink(e.target.value)}
                  placeholder="https://lh3.googleusercontent.com/... or https://..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800 font-mono"
                />
                <p className="text-[10px] text-slate-400">
                  Direct image URL (PNG, SVG, WEBP, or Google Drive direct link).
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Describe the usage, compliance guidelines, and where this logo is rendered..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#002B6D] text-slate-800 leading-relaxed"
                />
              </div>

              {/* Real-time Preview if valid URL */}
              {formLink && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                    <img
                      src={formLink}
                      alt="Preview"
                      className="max-h-full max-w-full object-contain"
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    <span className="font-bold block text-slate-800">Preview Asset</span>
                    <span className="font-mono text-slate-500">{formLink}</span>
                  </div>
                </div>
              )}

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
                  {editingItem ? 'Save Changes' : 'Add Logo to Table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Full Logo Preview Modal */}
      {previewItem && (
        <div 
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-up"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="min-w-0 pr-2">
                <span className="text-[10px] font-mono font-bold uppercase text-[#002B6D] bg-sky-50 px-2 py-0.5 rounded">
                  Logo #{previewItem.no}
                </span>
                <h3 className="text-sm font-bold text-slate-900 mt-1 truncate">
                  {previewItem.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* High-res Render Container */}
            <div className="w-full h-64 bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl flex items-center justify-center p-6 relative">
              <img
                src={previewItem.logo}
                alt={previewItem.name}
                className="max-h-full max-w-full object-contain drop-shadow-md hover:scale-105 transition-transform"
              />
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {previewItem.description}
            </p>

            <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleCopyLink(previewItem.link, previewItem.id)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition cursor-pointer"
              >
                {copiedId === previewItem.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied URL</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy URL</span>
                  </>
                )}
              </button>

              <a
                href={previewItem.link}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-1.5 rounded-lg bg-[#002B6D] hover:bg-[#001D4A] text-xs font-bold text-white flex items-center gap-1.5 transition shadow-xs"
              >
                <span>Open Asset</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
