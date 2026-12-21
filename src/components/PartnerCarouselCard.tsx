/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { MapPin } from 'lucide-react';
import { Partner } from '../types';
import { PartnerMiniMap } from './PartnerMiniMap';

export function getResolvedPartnerLogoUrl(logoStr?: string): string {
  if (!logoStr) return '';
  const trimmed = logoStr.trim();
  if (trimmed.toLowerCase().includes('click here') || trimmed.toLowerCase().includes('upload')) {
    return '';
  }
  if (trimmed.includes('/file/d/')) {
    const driveMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (driveMatch && driveMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
    }
  }
  if (trimmed.includes('drive.google.com/open?id=') || trimmed.includes('drive.google.com/uc?id=') || trimmed.includes('?id=')) {
    const ucMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (ucMatch && ucMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${ucMatch[1]}`;
    }
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return '';
}

export function getPartnerInitials(logoStr?: string, orgName?: string): string {
  const raw = (logoStr || '').trim();
  if (
    raw &&
    raw.length <= 4 &&
    !raw.includes('/') &&
    !raw.includes('http') &&
    !raw.includes('.')
  ) {
    return raw.toUpperCase();
  }
  const initials = (orgName || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return initials || 'PT';
}

export function renderPartnerStatusBadge(status?: string, daysRemaining?: number) {
  const isExpiringSoon = daysRemaining !== undefined && daysRemaining <= 90 && daysRemaining > 0;
  
  if (status === 'Active' && !isExpiringSoon) {
    return null;
  }
  
  if (status === 'Pending Renewal' || isExpiringSoon) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[7.5pt] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
        RENEWAL ACTIVE ({daysRemaining || 42}D)
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[7.5pt] font-mono font-bold bg-slate-500/20 text-slate-300 border border-slate-500/40">
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
      ON FILE
    </span>
  );
}

interface PartnerCarouselCardProps {
  partner: Partner;
  className?: string;
}

export const PartnerCarouselCard: React.FC<PartnerCarouselCardProps> = ({ partner, className = '' }) => {
  const logoUrl = getResolvedPartnerLogoUrl(partner.logo);
  const initials = (partner.organizationName || 'PT')
    .split(' ')
    .filter(Boolean)
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div 
      style={{ 
        width: '100%', 
        height: '5.8cm', 
        fontFamily: '"Roboto", sans-serif'
      }}
      className={`bg-gradient-to-br from-[#002B6D] via-[#032356] to-[#011432] text-slate-100 rounded-2xl border border-sky-400/40 overflow-hidden shadow-2xl select-none p-3.5 sm:p-4 ${className}`}
    >
      <div className="relative w-full h-full flex flex-row items-center gap-4 sm:gap-5 select-none">
        {/* Left Column: Organization Logo */}
        <div className="flex flex-col items-center justify-center shrink-0 z-10">
          <div 
            style={{ width: '2.4cm', height: '2.4cm' }}
            className="rounded-2xl bg-[#02132d] border border-sky-400/40 flex items-center justify-center shadow-inner overflow-hidden ring-2 ring-sky-500/20 p-1"
          >
            {logoUrl ? (
              <img 
                src={logoUrl} 
                alt={partner.organizationName} 
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover rounded-xl"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                  const parent = (e.target as HTMLImageElement).parentElement;
                  if (parent) {
                    const fallback = document.createElement('span');
                    fallback.className = 'text-[15pt] font-black text-amber-300';
                    fallback.innerText = initials;
                    parent.appendChild(fallback);
                  }
                }}
              />
            ) : (
              <span className="text-[15pt] font-black text-amber-300 tracking-wider">{initials}</span>
            )}
          </div>
          <span className="text-[6.5pt] font-mono text-sky-300 font-bold mt-1 text-center truncate max-w-[2.4cm]">
            ID: {partner.recordId?.split('|')[0]?.trim() || partner.id}
          </span>
        </div>

        {/* Right Column: New Header Container Directly Above 4cm Inner Data Container + Map */}
        <div className="flex-1 flex flex-col justify-between h-full min-w-0 z-10">
          {/* NEW HEADER CONTAINER POSITIONED DIRECTLY ABOVE THE INNER DATA CONTAINER */}
          <div className="bg-sky-950/75 border border-sky-400/35 rounded-xl px-3.5 py-1.5 shadow-sm shrink-0 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[12pt] sm:text-[13pt] font-black text-white truncate leading-tight tracking-tight uppercase" title={partner.organizationName}>
                {partner.organizationName}
              </h3>
              <span className="text-[7.5pt] sm:text-[8pt] font-extrabold text-sky-300 uppercase tracking-wider block truncate mt-0.5">
                {partner.partnerType}
              </span>
            </div>
            {renderPartnerStatusBadge(partner.status, partner.moaDaysRemaining)}
          </div>

          {/* Middle Body: 4cm Inner Data Container on Left + Interactive Map on Right */}
          <div className="flex flex-row items-center justify-between gap-3 grow py-1 min-h-0">
            {/* INNER DATA CONTAINER: EXACTLY 4 CM WIDTH */}
            <div 
              style={{ width: '4cm', minWidth: '4cm', maxWidth: '4cm', height: '3.1cm' }}
              className="bg-gradient-to-r from-sky-950/90 via-[#002B6D]/85 to-sky-950/90 p-2 rounded-xl border border-sky-400/40 shadow-xs flex flex-col justify-center shrink-0 overflow-hidden"
            >
              <div className="grid grid-cols-2 gap-x-1.5 gap-y-1 text-[5.5pt] leading-tight">
                {/* 1. PARTNER RECORD ID */}
                <div className="min-w-0">
                  <span className="block text-[4.5pt] font-black text-[#94a3b8] uppercase tracking-wider truncate">
                    RECORD ID
                  </span>
                  <span className="font-mono font-bold text-amber-300 block truncate" title={partner.recordId || String(partner.id)}>
                    {partner.recordId?.split('|')[0]?.trim() || partner.id}
                  </span>
                </div>

                {/* 2. REGISTRATION DATE */}
                <div className="min-w-0">
                  <span className="block text-[4.5pt] font-black text-[#94a3b8] uppercase tracking-wider truncate">
                    REG. DATE
                  </span>
                  <span className="font-semibold text-white block truncate">
                    {partner.registrationDate || 'N/A'}
                  </span>
                </div>

                {/* 3. CONTACT PERSON */}
                <div className="min-w-0">
                  <span className="block text-[4.5pt] font-black text-[#94a3b8] uppercase tracking-wider truncate">
                    CONTACT PERSON
                  </span>
                  <span className="font-bold text-white block truncate" title={partner.contactPerson}>
                    {partner.contactPerson || 'N/A'}
                  </span>
                </div>

                {/* 4. POSITION */}
                <div className="min-w-0">
                  <span className="block text-[4.5pt] font-black text-[#94a3b8] uppercase tracking-wider truncate">
                    POSITION
                  </span>
                  <span className="font-medium text-slate-200 block truncate" title={partner.position}>
                    {partner.position || 'Representative'}
                  </span>
                </div>

                {/* 5. PHONE NUMBER */}
                <div className="min-w-0">
                  <span className="block text-[4.5pt] font-black text-[#94a3b8] uppercase tracking-wider truncate">
                    PHONE
                  </span>
                  <span className="font-mono font-bold text-emerald-400 block truncate">
                    {partner.phoneNumber || 'N/A'}
                  </span>
                </div>

                {/* 6. TYPE OF SUPPORT */}
                <div className="min-w-0">
                  <span className="block text-[4.5pt] font-black text-[#94a3b8] uppercase tracking-wider truncate">
                    SUPPORT TYPE
                  </span>
                  <span className="font-semibold text-sky-300 block truncate" title={partner.typeOfSupport}>
                    {partner.typeOfSupport || 'General Support'}
                  </span>
                </div>

                {/* 7. YEARS OF PARTNERSHIP */}
                <div className="min-w-0">
                  <span className="block text-[4.5pt] font-black text-[#94a3b8] uppercase tracking-wider truncate">
                    TENURE
                  </span>
                  <span className="font-bold text-sky-200 block truncate">
                    {partner.yearsOfPartnership ? `${partner.yearsOfPartnership} Yrs Allied` : '1 Yr Allied'}
                  </span>
                </div>

                {/* 8. ADDRESS */}
                <div className="min-w-0">
                  <span className="flex items-center gap-0.5 text-[4.5pt] font-black text-[#94a3b8] uppercase tracking-wider truncate">
                    <MapPin className="w-2 h-2 text-rose-400 shrink-0" />
                    ADDRESS
                  </span>
                  <span className="font-medium text-slate-200 block truncate" title={partner.address}>
                    {partner.address || 'Tarlac City'}
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT SIDE OF CONTAINER: INTERACTIVE MAP */}
            <div className="flex-1 h-[3.1cm] flex items-center justify-center min-w-0 overflow-hidden">
              <PartnerMiniMap partner={partner} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
