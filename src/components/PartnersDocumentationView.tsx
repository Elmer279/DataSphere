/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ExternalLink,
  RefreshCw,
  Printer,
  FolderOpen,
  Image as ImageIcon,
  ChevronUp,
  ChevronDown,
  Link2,
  Calendar,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { Partner } from '../types';
import { DEPED_LOGO_BASE64 } from '../assets/deped_logo_base64';

export interface PartnerPhotoRecord {
  no: string;
  description: string;
  date: string;
  link: string;
  imageUrl: string;
  driveFileId: string | null;
}

interface PartnersDocumentationViewProps {
  partners: Partner[];
  onSyncPartners?: () => Promise<void>;
  syncLoading?: boolean;
  accessToken?: string | null;
}

const STORAGE_SHEET_URL_KEY = 'tcsd_partners_docs_sheet_url';

export const PartnersDocumentationView: React.FC<PartnersDocumentationViewProps> = ({
  onSyncPartners,
  syncLoading,
  accessToken
}) => {
  const [photos, setPhotos] = useState<PartnerPhotoRecord[]>([]);
  const [isLoadingPhotos, setIsLoadingPhotos] = useState<boolean>(true);
  const [photoError, setPhotoError] = useState<string>('');
  const [needsSheetUrl, setNeedsSheetUrl] = useState<boolean>(false);

  const [activeSheetUrl, setActiveSheetUrl] = useState<string>(() => {
    return localStorage.getItem(STORAGE_SHEET_URL_KEY) || '';
  });
  const [sheetUrlInput, setSheetUrlInput] = useState<string>(() => {
    return localStorage.getItem(STORAGE_SHEET_URL_KEY) || '';
  });
  const [showUrlConfig, setShowUrlConfig] = useState<boolean>(false);
  const [resolvedSheetUrl, setResolvedSheetUrl] = useState<string>('');

  // Active placeholder number (1-based, maps to column "No.") shown in Big Container & Description Container once hovered or clicked
  const [activeSlotNo, setActiveSlotNo] = useState<number | null>(null);
  // Up/Down pagination offset for the 6 Image Placeholders
  const [windowStart, setWindowStart] = useState<number>(0);
  // Track per-image fallback state to proxy via /api/drive/image-proxy if direct lh3 URL fails
  const [proxyFallbackMap, setProxyFallbackMap] = useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const isMountedRef = useRef<boolean>(true);
  const inFlightRef = useRef<boolean>(false);
  const requestSeqRef = useRef<number>(0);
  const lastPhotosSignatureRef = useRef<string>('');

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchDocumentationPhotos = useCallback(async (options?: { overrideUrl?: string; silent?: boolean }) => {
    const overrideUrl = options?.overrideUrl;
    const silent = Boolean(options?.silent);

    if (silent && inFlightRef.current) {
      return;
    }

    const reqSeq = ++requestSeqRef.current;
    inFlightRef.current = true;

    if (!silent) {
      setIsLoadingPhotos(true);
      setPhotoError('');
    }

    try {
      const urlToUse = (overrideUrl !== undefined ? overrideUrl : activeSheetUrl).trim();
      const params = new URLSearchParams({
        tab: 'Details of Photo',
        _: String(Date.now())
      });
      if (urlToUse) {
        params.set('spreadsheetUrl', urlToUse);
      }

      const headers: Record<string, string> = {
        'Cache-Control': 'no-cache'
      };
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }

      const res = await fetch(`/api/partners/documentation-photos?${params.toString()}`, {
        headers,
        cache: 'no-store'
      });
      const data = await res.json();

      if (!isMountedRef.current || reqSeq !== requestSeqRef.current) {
        return;
      }

      if (data.success && Array.isArray(data.photos)) {
        const nextSignature = JSON.stringify(data.photos);
        const hasChanged = nextSignature !== lastPhotosSignatureRef.current;

        if (hasChanged) {
          lastPhotosSignatureRef.current = nextSignature;
          setPhotos(data.photos);
          setProxyFallbackMap({});
          setFailedImages({});
          if (!silent) {
            setWindowStart(0);
            setActiveSlotNo(null);
          }
        }

        setNeedsSheetUrl(Boolean(data.needsSpreadsheetUrl));
        setPhotoError('');

        if (data.spreadsheetUrl) {
          setResolvedSheetUrl(data.spreadsheetUrl);
          if (!urlToUse) {
            setActiveSheetUrl(data.spreadsheetUrl);
            setSheetUrlInput(data.spreadsheetUrl);
            localStorage.setItem(STORAGE_SHEET_URL_KEY, data.spreadsheetUrl);
          }
        }
      } else if (!silent || lastPhotosSignatureRef.current === '') {
        lastPhotosSignatureRef.current = '';
        setPhotos([]);
        setNeedsSheetUrl(Boolean(data.needsSpreadsheetUrl));
        if (data.needsSpreadsheetUrl) {
          setShowUrlConfig(true);
        }
        setPhotoError(data.message || 'Unable to fetch Details of Photo from Google Sheet.');
      }
    } catch (err: any) {
      if (!isMountedRef.current || reqSeq !== requestSeqRef.current) {
        return;
      }
      if (!silent || lastPhotosSignatureRef.current === '') {
        setPhotos([]);
        setPhotoError(err?.message || 'Failed to connect to Google Sheet photo service.');
      }
    } finally {
      if (reqSeq === requestSeqRef.current) {
        inFlightRef.current = false;
        if (!silent && isMountedRef.current) {
          setIsLoadingPhotos(false);
        }
      }
    }
  }, [activeSheetUrl, accessToken]);

  useEffect(() => {
    fetchDocumentationPhotos({ silent: false });

    const triggerBackgroundSync = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      fetchDocumentationPhotos({ silent: true });
    };

    const intervalId = window.setInterval(triggerBackgroundSync, 10000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchDocumentationPhotos({ silent: true });
      }
    };
    const handleWindowFocus = () => {
      fetchDocumentationPhotos({ silent: true });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [fetchDocumentationPhotos]);

  const handleSaveSheetUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sheetUrlInput.trim();
    if (!cleaned) return;
    localStorage.setItem(STORAGE_SHEET_URL_KEY, cleaned);
    setActiveSheetUrl(cleaned);
    try {
      await fetch('/api/partners/documentation-photos/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spreadsheetUrl: cleaned, tabName: 'Details of Photo' })
      });
    } catch {
      // Non-fatal if server config save falls back to query param
    }
    setShowUrlConfig(false);
    await fetchDocumentationPhotos({ overrideUrl: cleaned, silent: false });
  };

  const handleSyncAll = async () => {
    await Promise.all([
      fetchDocumentationPhotos({ silent: false }),
      onSyncPartners ? onSyncPartners() : Promise.resolve()
    ]);
  };

  // Map each row's column "No." (e.g. No. 1 -> Image Placeholder 1, No. 2 -> Image Placeholder 2, etc.)
  const { slotMap, maxSlot } = useMemo(() => {
    const map = new Map<number, PartnerPhotoRecord>();
    const overflow: PartnerPhotoRecord[] = [];
    for (const p of photos) {
      const match = String(p.no || '').trim().match(/\d+/);
      const parsed = match ? parseInt(match[0], 10) : NaN;
      if (Number.isFinite(parsed) && parsed > 0 && !map.has(parsed)) {
        map.set(parsed, p);
      } else {
        overflow.push(p);
      }
    }
    let cursor = 1;
    for (const p of overflow) {
      while (map.has(cursor)) cursor++;
      map.set(cursor, p);
    }
    const highest = Math.max(6, photos.length, ...Array.from(map.keys()));
    return { slotMap: map, maxSlot: highest };
  }, [photos]);

  // Up and Down navigation for additional images (steps by 3 = 1 row of the 3x2 grid)
  const canScrollUp = windowStart > 0;
  const canScrollDown = windowStart + 6 < maxSlot;

  const handleScrollUp = () => {
    setWindowStart((prev) => Math.max(0, prev - 3));
  };

  const handleScrollDown = () => {
    setWindowStart((prev) => {
      const next = prev + 3;
      if (next >= maxSlot) return prev;
      return next;
    });
  };

  const getDisplaySrc = (photo?: PartnerPhotoRecord | null): string => {
    if (!photo) return '';
    const key = `${photo.no}-${photo.link}`;
    if (failedImages[key]) return '';
    if (proxyFallbackMap[key] && photo.driveFileId) {
      const tokenParam = accessToken ? `&token=${encodeURIComponent(accessToken)}` : '';
      return `/api/drive/image-proxy?fileId=${encodeURIComponent(photo.driveFileId)}${tokenParam}`;
    }
    return photo.imageUrl || '';
  };

  const handleImgError = useCallback((photo: PartnerPhotoRecord, failedSrc?: string) => {
    const key = `${photo.no}-${photo.link}`;
    const isAlreadyProxy = Boolean(failedSrc && failedSrc.includes('/api/drive/image-proxy'));
    if (!isAlreadyProxy && photo.driveFileId) {
      setProxyFallbackMap((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    } else {
      setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    }
  }, []);

  const visibleSlots = Array.from({ length: 6 }, (_, idx) => {
    const placeholderNo = windowStart + idx + 1;
    return {
      slotNumber: idx + 1,
      placeholderNo,
      photo: slotMap.get(placeholderNo) || null
    };
  });

  const activePhoto: PartnerPhotoRecord | null = activeSlotNo !== null ? (slotMap.get(activeSlotNo) || null) : null;
  const activeSrc = getDisplaySrc(activePhoto);
  const masterSheetHref = resolvedSheetUrl || activeSheetUrl || 'https://docs.google.com/spreadsheets/d/1eXUy38dZQXjsAW_Bx0rqq_Vrso8GLukyrDwAtGz2gbA/edit?usp=drive_link';

  return (
    <div className="space-y-5 font-sans text-slate-800 animate-fade-in">
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 0.5cm; }
          .print\\:hidden, header, aside, nav, button { display: none !important; }
        }
      `}</style>

      {/* Print Header */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-[#002B6D] pb-3 mb-4">
        <div className="flex items-center gap-3">
          <img src={DEPED_LOGO_BASE64} alt="DepEd Logo" className="h-12 w-auto object-contain" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
              Department of Education • Region III • Schools Division of Tarlac City
            </p>
            <h1 className="text-base font-black text-[#002B6D] uppercase">
              ALS Partners and Linkages Documentation Repository
            </h1>
          </div>
        </div>
        <span className="text-[10px] font-mono text-slate-500">
          Printed: {new Date().toLocaleDateString()}
        </span>
      </div>

      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#002B6D]/10 border border-[#002B6D]/20 text-[#002B6D] flex items-center justify-center shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-black text-[#002B6D] tracking-tight">
                  Partners and Linkages Documentation
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-bold uppercase">
                  Details of Photo • Live Sheet Sync
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Centralized photo documentation gallery synced from Google Sheet &ldquo;Documentation on Partners and Linkages&rdquo; (Tab: Details of Photo).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowUrlConfig((prev) => !prev)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-xl shadow-2xs transition cursor-pointer"
              title="Set or update the Google Sheet URL for Documentation on Partners and Linkages"
            >
              <Link2 className="w-3.5 h-3.5 text-[#002B6D]" />
              <span>Sheet URL</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl shadow-2xs transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#002B6D]" />
              <span>Print Ledger</span>
            </button>

            <button
              type="button"
              onClick={handleSyncAll}
              disabled={syncLoading || isLoadingPhotos}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncLoading || isLoadingPhotos ? 'animate-spin' : ''}`} />
              <span>{syncLoading || isLoadingPhotos ? 'Syncing...' : 'Sync Google Sheet'}</span>
            </button>

            <a
              href={masterSheetHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white bg-[#002B6D] hover:bg-[#001F4D] rounded-xl shadow-xs transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Master Sheet</span>
            </a>
          </div>
        </div>

        {/* Google Sheet URL Connector (shown automatically if URL is needed or toggled via Sheet URL button) */}
        {(showUrlConfig || needsSheetUrl) && (
          <form
            onSubmit={handleSaveSheetUrl}
            className="pt-3 border-t border-slate-100 space-y-2"
          >
            {needsSheetUrl && photos.length > 0 && (
              <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-1.5">
                Showing {photos.length} photo{photos.length === 1 ? '' : 's'} from the uploaded file snapshot. Paste the Google Sheet URL for &ldquo;Documentation on Partners and Linkages&rdquo; below to fetch all live rows and auto-sync updates.
              </p>
            )}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex-1 relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sheetUrlInput}
                  onChange={(e) => setSheetUrlInput(e.target.value)}
                  placeholder='Paste Google Sheet URL or ID for "Documentation on Partners and Linkages" (Tab: Details of Photo)...'
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:border-[#002B6D]"
                  required
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-[#002B6D] hover:bg-[#001F4D] text-white text-xs font-extrabold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Load Details of Photo</span>
              </button>
            </div>
          </form>
        )}

        {photoError && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{photoError}</span>
          </div>
        )}
      </div>

      {/* Below Partners and Linkages Documentation: 6 Image Placeholders + Up/Down Navigation (Left) + 12cm Right Stack (8cm Big Container + 1.5cm Description Container) */}
      <div className="flex flex-col lg:flex-row items-start justify-between gap-4 print:hidden">
        {/* Left Side: 6 Image Placeholders (3x2) + Up/Down Navigation */}
        <div className="w-full lg:flex-1 min-w-0 flex items-stretch gap-2.5">
          <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
            {visibleSlots.map(({ slotNumber, placeholderNo, photo }) => {
              const imgSrc = getDisplaySrc(photo);
              const isSelected = Boolean(photo) && activeSlotNo === placeholderNo;

              return (
                <div
                  key={`${slotNumber}-${placeholderNo}`}
                  role={photo ? 'button' : undefined}
                  tabIndex={photo ? 0 : undefined}
                  aria-label={photo ? `Preview image No. ${photo.no}` : `Image Placeholder ${placeholderNo}`}
                  onMouseEnter={() => {
                    if (photo) setActiveSlotNo(placeholderNo);
                  }}
                  onPointerEnter={() => {
                    if (photo) setActiveSlotNo(placeholderNo);
                  }}
                  onClick={() => {
                    if (photo) setActiveSlotNo(placeholderNo);
                  }}
                  onKeyDown={(e) => {
                    if (photo && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setActiveSlotNo(placeholderNo);
                    }
                  }}
                  className={`h-[calc(4cm-0.375rem)] w-full rounded-2xl overflow-hidden shadow-2xs transition-all relative group ${
                    photo
                      ? `bg-slate-900 border-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#002B6D] ${
                          isSelected
                            ? 'border-[#002B6D] ring-2 ring-[#002B6D]/25'
                            : 'border-slate-200 hover:border-[#002B6D]/70'
                        }`
                      : 'bg-white border-2 border-dashed border-slate-300/90 flex flex-col items-center justify-center gap-1.5 p-3 text-slate-400'
                  }`}
                >
                  {photo && imgSrc ? (
                    <>
                      <img
                        src={imgSrc}
                        alt={photo.description || `Photo ${photo.no}`}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImgError(photo, e.currentTarget.src)}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent px-2.5 py-1.5 flex items-center justify-between gap-1">
                        <span className="text-[10px] font-mono font-bold text-white/95 truncate">
                          No. {photo.no}
                        </span>
                        {photo.date && (
                          <span className="text-[9.5px] font-mono text-sky-200 shrink-0">
                            {photo.date}
                          </span>
                        )}
                      </div>
                    </>
                  ) : photo ? (
                    <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center gap-1 p-3 text-slate-500">
                      <ImageIcon className="w-5 h-5 text-slate-400" />
                      <span className="text-[10.5px] font-bold text-slate-600 text-center line-clamp-2">
                        {photo.description || `Photo #${photo.no}`}
                      </span>
                      {photo.link && (
                        <a
                          href={photo.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-[10px] font-bold text-[#002B6D] hover:underline flex items-center gap-1"
                        >
                          <span>Open Link</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                        <ImageIcon className="w-4.5 h-4.5" />
                      </div>
                      <span className="text-[11px] font-bold tracking-wide text-slate-400 text-center">
                        {isLoadingPhotos ? 'Loading...' : `Image Placeholder ${placeholderNo}`}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Vertical Up & Down Navigation Rail for Additional Sheet Images */}
          <div className="w-10 h-[8cm] shrink-0 bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col items-center justify-between py-2.5 px-1">
            <button
              type="button"
              onClick={handleScrollUp}
              disabled={!canScrollUp}
              title="Previous images (Up)"
              aria-label="Scroll up for previous images"
              className="w-8 h-8 rounded-xl flex items-center justify-center border border-slate-200 bg-slate-50 hover:bg-[#002B6D] text-[#002B6D] hover:text-white transition cursor-pointer disabled:opacity-35 disabled:hover:bg-slate-50 disabled:hover:text-[#002B6D] disabled:cursor-not-allowed"
            >
              <ChevronUp className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center leading-tight select-none">
              <span className="text-[9px] font-mono font-black text-[#002B6D]">
                {`${windowStart + 1}-${windowStart + 6}`}
              </span>
              <span className="text-[8.5px] font-mono text-slate-400">
                {photos.length} {photos.length === 1 ? 'img' : 'imgs'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleScrollDown}
              disabled={!canScrollDown}
              title="Additional images (Down)"
              aria-label="Scroll down for additional images"
              className="w-8 h-8 rounded-xl flex items-center justify-center border border-slate-200 bg-slate-50 hover:bg-[#002B6D] text-[#002B6D] hover:text-white transition cursor-pointer disabled:opacity-35 disabled:hover:bg-slate-50 disabled:hover:text-[#002B6D] disabled:cursor-not-allowed"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Side: Big Container (12cm x 8cm) + Description Container below (12cm x 1.5cm) */}
        <div className="w-[12cm] max-w-full shrink-0 self-end lg:self-auto flex flex-col gap-3">
          {/* Big Container (12cm x 8cm): Displays hovered/selected image */}
          <div className="w-full h-[8cm] bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden relative flex items-center justify-center">
            {activePhoto && activeSrc ? (
              <>
                <img
                  key={`${activeSlotNo}-${activeSrc}`}
                  src={activeSrc}
                  alt={activePhoto.description || `Photo ${activePhoto.no}`}
                  referrerPolicy="no-referrer"
                  onError={(e) => handleImgError(activePhoto, e.currentTarget.src)}
                  className="w-full h-full object-contain bg-slate-950"
                />
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-xs text-white text-[10px] font-mono font-bold">
                    No. {activePhoto.no}
                  </span>
                  {activePhoto.date && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-xs text-sky-200 text-[10px] font-mono font-semibold flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {activePhoto.date}
                    </span>
                  )}
                </div>
                {activePhoto.link && (
                  <a
                    href={activePhoto.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open original image in Google Drive"
                    className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-white/90 hover:bg-white text-[#002B6D] text-[10px] font-extrabold shadow-xs flex items-center gap-1 transition"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open Source</span>
                  </a>
                )}
              </>
            ) : activePhoto ? (
              <div className="flex flex-col items-center justify-center gap-2 text-slate-500 p-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center">
                  <ImageIcon className="w-6 h-6 text-slate-400" />
                </div>
                <span className="text-xs font-bold text-[#002B6D]">
                  No. {activePhoto.no} — Image unavailable for inline preview
                </span>
                {activePhoto.link && (
                  <a
                    href={activePhoto.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#002B6D] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#001F4D] transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Original Image</span>
                  </a>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 text-slate-400 p-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center">
                  <ImageIcon className="w-6 h-6 text-slate-400" />
                </div>
                <span className="text-xs font-bold text-slate-500">
                  {isLoadingPhotos
                    ? 'Fetching photo from Google Sheet...'
                    : 'Hover by mouse or click an image in the placeholders to display it here'}
                </span>
              </div>
            )}
          </div>

          {/* Container below Big Container (12cm x 2cm): Displays Description from Google Sheet */}
          <div className="w-full h-[2cm] bg-white rounded-2xl border border-slate-200/90 shadow-2xs px-4 py-2 flex items-center justify-between gap-3 overflow-hidden">
            {activePhoto ? (
              <div className="min-w-0 flex-1 overflow-y-auto max-h-full pr-1">
                <p className="text-xs font-bold text-[#002B6D] leading-snug" title={activePhoto.description}>
                  {activePhoto.description || 'No description provided in Google Sheet.'}
                </p>
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-400 italic truncate">
                Photo description from &ldquo;Details of Photo&rdquo; will appear here.
              </p>
            )}
            {activePhoto?.date && (
              <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 shrink-0">
                {activePhoto.date}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
