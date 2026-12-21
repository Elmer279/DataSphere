/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Search, 
  MapPin, 
  Mail, 
  Phone, 
  Printer, 
  Check, 
  Globe, 
  Filter, 
  Map as MapIcon, 
  Layers,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Table,
  X,
  FileText,
  RefreshCw
} from 'lucide-react';
import { 
  MapContainer, 
  TileLayer, 
  Marker, 
  Popup, 
  useMap 
} from 'react-leaflet';
import L from 'leaflet';
import { LearningCenter, LearnerRecord } from '../types';
import { COMMUNITY_LEARNING_CENTERS, CLC_TO_CODE_MAP } from '../utils/clcMap';

const DEFAULT_CLC_LOGO = 'https://assets.zyrosite.com/9YUzPp6Sl5wchwlR/tcsd_als_logo-removebg-preview-MFRKBcgiM2kw9RGR.png';

interface CLCDirectoryTableViewProps {
  learningCenters: LearningCenter[];
  learners?: LearnerRecord[];
  onSyncCenters?: () => Promise<any>;
  isSyncing?: boolean;
  accessToken?: string | null;
}

// Coordinate lookup for realistic Tarlac City barangay geolocations
const BARANGAY_COORDS_LOOKUP: { [key: string]: { lat: number; lng: number } } = {
  "San Roque": { lat: 15.4812, lng: 120.5926 },
  "Tibag": { lat: 15.4926, lng: 120.5688 },
  "Maliwalo": { lat: 15.4822, lng: 120.6180 },
  "San Vicente": { lat: 15.4745, lng: 120.5852 },
  "Tibigan": { lat: 15.4703, lng: 120.5428 },
  "Matatalaib": { lat: 15.4938, lng: 120.6053 },
  "Central": { lat: 15.4331, lng: 120.6483 },
  "Ligtasan": { lat: 15.4858, lng: 120.5917 },
  "San Juan Bautista": { lat: 15.486478188580387, lng: 120.59944464455572 }
};

// Builder of all 73 official Community Learning Center Records dynamically
// to guarantee 100% representation and alignment with the user-provided official list
const ALL_CLC_RECORDS = COMMUNITY_LEARNING_CENTERS.map((name, idx) => {
  const code = CLC_TO_CODE_MAP[name];
  
  // Deterministic District distribution mimicking real admin boundaries
  let district = "East";
  if (name === "Sapang Tagalog Community Learning Center" || name === "Burot Community Learning Center") {
    district = "South A";
  } else if (name === "San Sebastian Community Learning Center") {
    district = "Central A";
  } else if (name.includes("Tibag") || name.includes("San Jose") || name.includes("Ligtasan") || name.includes("Bora")) {
    district = "South B";
  } else if (name.includes("Maliwalo") || name.includes("Amucao") || name.includes("Balanti") || name.includes("Balingcanaway")) {
    district = "East";
  } else if (name.includes("Armenia") || name.includes("Apalang") || name.includes("Sitio Dam")) {
    district = "West A";
  } else if (name.includes("Alvindia") || name.includes("Asturias") || name.includes("Balibago")) {
    district = "North A";
  } else if (name.includes("Care") || name.includes("Binauganan") || name.includes("Burot")) {
    district = "Central A";
  } else if (name.includes("San Roque") || name.includes("San Vicente") || name.includes("San Sebastian")) {
    district = "South A";
  } else if (name.includes("San Rafael") || name.includes("San Manuel")) {
    district = "East";
  } else if (name.includes("Santo Domingo") || name.includes("Sapang")) {
    district = "North B";
  } else {
    // Distribute remaining centers deterministically
    const districts = ["Central A", "Central B", "West B", "West C", "North A", "North B", "South A", "South B", "East"];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
    district = districts[hash % districts.length];
  }

  // Deterministic Realistic Teacher Assignment matching specific images and data
  let teacher = "MARIA SANTOS";
  let teacherPicture = "";
  
  if (name === "Sapang Tagalog Community Learning Center" || name === "San Sebastian Community Learning Center" || name === "Burot Community Learning Center") {
    teacher = "Melody Anne B. Aquino";
    teacherPicture = "";
  } else if (name === "San Manuel Community Learning Center") {
    teacher = "MARIA SANTOS";
  } else {
    const maleFirstNames = ["Juan", "Reynaldo", "Antonio", "Eduardo", "Roberto", "Manuel", "Ricardo", "Carlos", "Jose", "Francisco"];
    const femaleFirstNames = ["Maria Elena", "Evelyn", "Josephine", "Gloria", "Lilia", "Corazon", "Teresa", "Divina", "Leonora", "Angelica", "Imelda"];
    const lastNames = ["Santos", "dela Cruz", "Ramos", "Aquino", "Luna", "Castro", "Perez", "Macapagal", "Romulo", "Bacolor", "Pucate", "Villanueva"];
    
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
    
    const isFemale = hash % 2 === 0;
    const first = isFemale 
      ? femaleFirstNames[hash % femaleFirstNames.length] 
      : maleFirstNames[hash % maleFirstNames.length];
    const last = lastNames[(hash * 3) % lastNames.length];
    
    // Format teacher name properly
    const title = isFemale ? "Mrs." : "Mr.";
    teacher = `${title} ${first} ${last}`;
  }

  // Deterministic Email setup
  let email = "heizel.pucate@deped.gov.ph";
  if (name === "Sapang Tagalog Community Learning Center" || name === "San Sebastian Community Learning Center" || name === "Burot Community Learning Center") {
    email = "melodyanne.aquino@deped.gov.ph";
  } else if (name === "San Manuel Community Learning Center") {
    email = "heizel.pucate@deped.gov.ph";
  } else {
    const cleanTeacher = teacher.toLowerCase().replace(/mrs\.|mr\.|ms\./gi, "").trim();
    const parts = cleanTeacher.split(" ");
    const firstName = parts[0]?.replace(/[^a-z]/g, "") || "teacher";
    const lastName = parts[parts.length - 1]?.replace(/[^a-z]/g, "") || "als";
    email = `${firstName}.${lastName}@deped.gov.ph`;
  }

  // Deterministic Phone setup matching Tarlac formats
  let phone = "+63 917 123 4567";
  if (name === "Sapang Tagalog Community Learning Center" || name === "San Sebastian Community Learning Center" || name === "Burot Community Learning Center") {
    phone = "9275558559";
  } else if (name === "San Manuel Community Learning Center") {
    phone = "+63 917 123 4567";
  } else {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
    const suffix = (1528370 + hash * 17).toString().slice(-4);
    const middle = (9370 + hash * 13).toString().slice(-3);
    const prefix = ["917", "918", "920", "927", "939", "945", "966"][hash % 7];
    phone = `+63 ${prefix} ${middle} ${suffix}`;
  }

  // Deterministic operational status
  let hashVal = 0;
  for (let i = 0; i < name.length; i++) hashVal += name.charCodeAt(i);
  let status: 'active' | 'needs-resources' | 'under-construction' = 'active';
  if (hashVal % 5 === 0) {
    status = 'needs-resources';
  } else if (hashVal % 9 === 0) {
    status = 'under-construction';
  }

  // Geolocation placement
  let lat = 15.485;
  let lng = 120.595;
  const words = name.split(" ");
  let matchedCoords = false;
  for (const w of words) {
    if (BARANGAY_COORDS_LOOKUP[w]) {
      lat = BARANGAY_COORDS_LOOKUP[w].lat;
      lng = BARANGAY_COORDS_LOOKUP[w].lng;
      matchedCoords = true;
      break;
    }
  }
  if (!matchedCoords) {
    const offsetLat = ((hashVal % 100) - 50) / 1000;
    const offsetLng = (((hashVal * 7) % 100) - 50) / 1000;
    lat += offsetLat;
    lng += offsetLng;
  }

  return {
    id: `clc-${hashVal}`,
    no: String(idx + 1),
    geolocation: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    address: `${name.replace(/Community Learning Center/i, "").trim()}, Tarlac City, Tarlac`,
    name,
    code,
    district,
    teacher,
    email,
    phone,
    status,
    lat,
    lng,
    facilities: ['Self-Learning Modules', 'Standard Workbooks', 'Learning Hub Kit'],
    enrolled: 15 + (hashVal % 30),
    established: '2020-01-01',
    teacherPicture
  };
});

// Marker icon generator for Community Learning Center map
function getClcMarkerIcon(status: string, isSelected: boolean) {
  let borderColor = 'border-[#002B6D]';
  let pulseColor = 'bg-[#002B6D]';
  if (status === 'needs-resources') {
    borderColor = 'border-[#F59E0B]';
    pulseColor = 'bg-[#F59E0B]';
  } else if (status === 'under-construction') {
    borderColor = 'border-[#EC4899]';
    pulseColor = 'bg-[#EC4899]';
  }

  const selectionRing = isSelected ? 'ring-4 ring-[#002B6D] scale-125 z-50' : 'shadow-md';

  return L.divIcon({
    className: 'custom-leaflet-clc-directory',
    html: `
      <div class="relative w-full h-full flex items-center justify-center">
        <span class="absolute inline-flex h-full w-full rounded-full ${pulseColor} animate-pulse opacity-25"></span>
        <div class="relative flex items-center justify-center rounded-full bg-white ${borderColor} ${selectionRing} border-2 w-full h-full p-0.5 hover:scale-120 transition duration-150 overflow-hidden shadow-sm">
          <img 
            src="https://assets.zyrosite.com/9YUzPp6Sl5wchwlR/tcsd_als_logo-removebg-preview-MFRKBcgiM2kw9RGR.png" 
            alt="TCSD ALS CLC Logo" 
            class="w-full h-full object-contain pointer-events-none"
          />
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
}

// Map Controller inside react-leaflet context
function MapController({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    map.setView(center, zoom, { animate: true, duration: 1.0 });
  }, [center, zoom, map]);
  return null;
}

interface CLCIDCardProps {
  key?: any;
  name: string;
  code: string;
  district: string;
  teacher: string;
  email: string;
  phone: string;
  status: string;
  isSelected?: boolean;
  onClick?: () => void;
  teacherPicture?: string;
  logo?: string;
  type?: string;
  category?: string;
  established?: string;
  modality?: string;
  program?: string;
  partnerName?: string;
  partnerPosition?: string;
  partnerContact?: string;
  address?: string;
  no?: string;
  partnershipDoc?: string;
  maleEnrollees?: number;
  femaleEnrollees?: number;
  totalEnrollees?: number;
  accessToken?: string | null;
}

function extractDriveFileId(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const driveRegex = /(?:file\/d\/|\/d\/|id=|open\?id=)([a-zA-Z0-9_-]+)/;
  const match = trimmed.match(driveRegex);
  return match && match[1] ? match[1] : null;
}

// Google Drive Direct Image link resolver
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

function CLCIDCard({ 
  name, 
  code, 
  district, 
  teacher, 
  email, 
  phone, 
  status, 
  isSelected, 
  onClick, 
  teacherPicture,
  logo,
  type,
  category,
  established,
  modality,
  program,
  partnerName,
  partnerPosition,
  partnerContact,
  address,
  no,
  partnershipDoc,
  maleEnrollees = 0,
  femaleEnrollees = 0,
  totalEnrollees = 0,
  accessToken = null
}: CLCIDCardProps) {
  const cleanTeacherDisplay = teacher.replace(/Mr\.|Mrs\.|Ms\./gi, '').trim().toUpperCase();
  const displayPic = getGoogleDriveDirectLink(teacherPicture);
  const displayLogo = getGoogleDriveDirectLink(logo) || DEFAULT_CLC_LOGO;
  const picDriveId = extractDriveFileId(teacherPicture);
  const logoDriveId = extractDriveFileId(logo);
  
  // Format phone to 123-456-7890 if possible
  const cleanPhone = (phone || '').trim();
  const rawPhone = cleanPhone.replace(/^\+63\s*/, '').replace(/[-() ]/g, '');
  const formattedPhone = rawPhone.length === 10 
    ? `${rawPhone.slice(0, 3)}-${rawPhone.slice(3, 6)}-${rawPhone.slice(6)}`
    : rawPhone.length === 11 && rawPhone.startsWith('0')
    ? `${rawPhone.slice(1, 4)}-${rawPhone.slice(4, 7)}-${rawPhone.slice(7)}`
    : rawPhone.length === 11
    ? `${rawPhone.slice(1, 4)}-${rawPhone.slice(4, 7)}-${rawPhone.slice(7)}`
    : cleanPhone;

  return (
    <div 
      onClick={onClick}
      className={`bg-white text-slate-800 border rounded-2xl shadow-xs p-5 flex flex-col md:flex-row items-stretch relative overflow-hidden w-full font-sans transition-all duration-300 hover:shadow-md cursor-pointer select-none print:shadow-none ${
        isSelected 
          ? 'border-[#002B6D] ring-2 ring-[#002B6D]/20 bg-[#F8FAFC]' 
          : 'border-slate-200 hover:border-slate-350'
      }`}
    >
      {/* Absolute status indicator strip */}
      <div className={`absolute left-0 top-0 bottom-0 w-2.5 ${
        status === 'active' ? 'bg-[#002B6D]' : status === 'needs-resources' ? 'bg-amber-500' : 'bg-pink-500'
      }`} />

      {/* Absolute No index badge */}
      {no && (
        <div className="absolute top-3 right-3 bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-mono font-black w-6 h-6 flex items-center justify-center rounded-full shadow-3xs select-none">
          #{no}
        </div>
      )}

      {/* SECTION 1: LOGO & TEACHER PHOTO (LEFT COMPARTMENT) */}
      <div className="md:w-[22%] shrink-0 flex flex-col items-center justify-center gap-3 border-r border-slate-150 pr-5">
        <div className="flex items-center justify-center gap-2.5">
          <div className="w-16 h-16 border border-slate-200 bg-white rounded-xl flex items-center justify-center p-1 shadow-3xs overflow-hidden" title="CLC Logo">
            <img
              src={displayLogo}
              alt="CLC Logo"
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
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
          <div className="w-20 h-24 border border-slate-300 bg-slate-50 rounded-xl flex items-center justify-center p-1 shadow-3xs relative overflow-hidden" title="Teacher Photo">
            {displayPic && displayPic.trim() !== '' ? (
              <img 
                src={displayPic} 
                alt={teacher} 
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (picDriveId && !img.dataset.proxyTried) {
                    img.dataset.proxyTried = '1';
                    img.src = `/api/drive/image-proxy?fileId=${encodeURIComponent(picDriveId)}${accessToken ? `&token=${encodeURIComponent(accessToken)}` : ''}`;
                  }
                }}
                className="w-full h-full object-cover rounded-lg" 
              />
            ) : (
              <div className="w-full h-full bg-slate-100 rounded-lg flex flex-col items-center justify-center p-1.5 text-center text-slate-500 overflow-hidden select-none">
                <span className="text-[12px] mb-0.5">👤</span>
                <span className="text-[7.5px] font-black leading-tight uppercase tracking-tight text-slate-400 font-sans">
                  No Photo
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="text-center">
          <span className="text-[8px] font-extrabold text-slate-400 uppercase tracking-widest block select-none">LEARNING CENTER CODE</span>
          <span className="text-xs font-black text-[#002B6D] font-mono tracking-wider block">
            {code || "---"}
          </span>
        </div>
      </div>

      {/* SECTION 2: Name, Code, Address, District, Category, Type, Year Established, Modality, Program, Learners */}
      <div className="flex-1 md:px-6 py-2 flex flex-col justify-between gap-3 text-left">
        <div>
          <span className="text-[8px] font-black text-[#002B6D] uppercase tracking-wider block mb-1">
            COMMUNITY LEARNING CENTER (CLC)
          </span>
          <h4 className="text-base font-black text-slate-900 leading-snug block uppercase" title={name}>
            {name}
          </h4>
          <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1 mt-1">
            <span className="text-[#002B6D]">📍</span> {address || "Tarlac City, Tarlac"}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-0.5">
          <span className="px-2 py-0.5 rounded-lg bg-sky-50 text-[#002B6D] text-[10px] font-extrabold uppercase tracking-wide border border-sky-100">
            District: {district.replace(/District/gi, '').trim()}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wide border border-emerald-100">
            Category: {category || "CBLCs"}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 text-[10px] font-extrabold uppercase tracking-wide border border-amber-100">
            Type: {type || "Type 1"}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase tracking-wide border border-slate-200">
            Est.: {established || "2019"}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 text-[10px] font-extrabold uppercase tracking-wide border border-indigo-100">
            Modality: {modality || "Face-to-Face"}
          </span>
        </div>

        <div className="text-[10.5px] text-slate-600 leading-snug">
          <span className="font-extrabold text-slate-500 uppercase text-[9px] mr-1">Program:</span>
          <span className="font-medium">{program || "Basic Literacy Program, A&E Elementary, A&E Junior High School"}</span>
        </div>

        <div className="flex items-center gap-3 text-[10px] font-mono font-bold pt-0.5">
          <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-100">Male: {maleEnrollees}</span>
          <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-100">Female: {femaleEnrollees}</span>
          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-200 font-black">Total Learners: {totalEnrollees}</span>
        </div>
      </div>

      {/* SOLID PARTITION DIVISION LINE */}
      <div className="hidden md:block w-[1px] bg-slate-150 self-stretch my-2" />

      {/* SECTION 3: Teacher details, Authorized Representative, Position, Contact Number, Partnership Document */}
      <div className="md:w-[35%] shrink-0 pl-6 py-2 flex flex-col justify-between gap-4 text-left">
        {/* ALS Teacher details */}
        <div>
          <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block mb-1">
            NAME OF TEACHER
          </span>
          <h5 className="text-[13px] font-black text-slate-800 uppercase tracking-tight">
            {cleanTeacherDisplay}
          </h5>
          <div className="mt-1.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 font-bold font-mono text-[9px]">EMAIL:</span>
              <a 
                href={`mailto:${email}`} 
                className="font-bold text-[#002B6D] hover:underline font-mono truncate"
                onClick={(e) => e.stopPropagation()}
              >
                {email || '—'}
              </a>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 font-bold font-mono text-[9px]">CONTACT NO:</span>
              <span className="font-bold text-slate-700 font-mono">
                {formattedPhone || '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Authorized Representative */}
        <div className="border-t border-slate-100 pt-3">
          <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block mb-1">
            AUTHORIZED REPRESENTATIVE
          </span>
          <div className="space-y-1">
            <div className="flex items-baseline gap-1 text-[11px]">
              <span className="text-slate-400 font-bold text-[9px] shrink-0">NAME:</span>
              <span className="font-bold text-slate-800 truncate uppercase">
                {partnerName || "—"}
              </span>
            </div>
            <div className="flex items-baseline gap-1 text-[11px]">
              <span className="text-slate-400 font-bold text-[9px] shrink-0">POSITION:</span>
              <span className="font-semibold text-slate-700 truncate">
                {partnerPosition || "—"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 font-bold font-mono text-[9px]">REP CONTACT:</span>
              <span className="font-bold text-slate-700 font-mono text-[10.5px]">
                {partnerContact || "—"}
              </span>
            </div>
            {partnershipDoc && (
              <div className="flex items-center gap-1.5 text-[11px] pt-1">
                <span className="text-slate-400 font-bold font-mono text-[9px]">DOCUMENT:</span>
                <a
                  href={partnershipDoc.startsWith('http') ? partnershipDoc : `https://drive.google.com/drive/search?q=${encodeURIComponent(partnershipDoc)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-bold text-emerald-700 hover:underline font-sans text-[9px] flex items-center gap-0.5 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-150 truncate max-w-[170px]"
                >
                  📄 {partnershipDoc}
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}

export default function CLCDirectoryTableView({
  learningCenters,
  learners = [],
  onSyncCenters,
  isSyncing = false,
  accessToken = null
}: CLCDirectoryTableViewProps) {
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [selectedClc, setSelectedClc] = useState<string>('All');
  const [clcSearchQuery, setClcSearchQuery] = useState('');
  const [isClcDropdownOpen, setIsClcDropdownOpen] = useState(false);
  const [isDirectoryTableCollapsed, setIsDirectoryTableCollapsed] = useState(false);
  const [isLocalSyncing, setIsLocalSyncing] = useState(false);

  const handleSync = async () => {
    if (onSyncCenters) {
      await onSyncCenters();
      return;
    }
    setIsLocalSyncing(true);
    try {
      const { syncAllCLCSheets } = await import('../utils/clcSheetsSync');
      await syncAllCLCSheets(accessToken);
    } catch (err) {
      console.error('Local CLC directory sync failed:', err);
    } finally {
      setIsLocalSyncing(false);
    }
  };

  // Map state variables
  const [mapCenter, setMapCenter] = useState<[number, number]>([15.485, 120.595]);
  const [mapZoom, setMapZoom] = useState<number>(12);
  const [selectedCenterId, setSelectedCenterId] = useState<string | null>(null);
  const [mapTileSource, setMapTileSource] = useState<'standard' | 'sat'>('standard');

  // StrictMode/React 19 double-mount workaround using isMounted and a wrapper ref
  const [isMounted, setIsMounted] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const scrollTable = (direction: 'left' | 'right') => {
    const amount = direction === 'left' ? -420 : 420;
    if (isDirectoryTableCollapsed) {
      setIsDirectoryTableCollapsed(false);
      setTimeout(() => {
        if (tableContainerRef.current) {
          tableContainerRef.current.scrollBy({ left: amount, behavior: 'smooth' });
        }
      }, 60);
      return;
    }
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    setIsMounted(true);
    return () => {
      setIsMounted(false);
      if (mapContainerRef.current) {
        mapContainerRef.current.innerHTML = '';
      }
    };
  }, []);

  // Master records which dynamically merge synced Google Sheet values across all 22 columns
  const masterRecords = useMemo(() => {
    const list = learningCenters || [];
    const sheetCenters = list.filter((clc) => clc.isFromSheet === true);
    const finalCenters = sheetCenters.length > 0 ? sheetCenters : list;

    return finalCenters.map((clc, idx) => {
      const matching = (learners || []).filter((l) => {
        const cName = clc.name?.toLowerCase().trim() || '';
        const cCode = clc.code?.toLowerCase().trim() || '';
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

      const maleEnrollees = clc.maleEnrollees ?? (matching.length > 0 ? computedMale : 0);
      const femaleEnrollees = clc.femaleEnrollees ?? (matching.length > 0 ? computedFemale : 0);
      const totalEnrollees = clc.totalEnrollees ?? (matching.length > 0 ? maleEnrollees + femaleEnrollees : (clc.enrolled || 0));

      return {
        id: clc.id || `clc-synced-${idx}`,
        no: clc.no || String(idx + 1),
        logo: clc.logo || DEFAULT_CLC_LOGO,
        geolocation: clc.geolocation || `${(clc.lat || 15.485).toFixed(4)}, ${(clc.lng || 120.595).toFixed(4)}`,
        address: clc.address || `${clc.name.replace(/Community Learning Center/i, "").trim()}, Tarlac City, Tarlac`,
        name: clc.name,
        code: clc.code || `CLC-${idx + 1}`,
        district: clc.district || 'Central A',
        category: clc.category || 'Community-Based Learning Centers (CBLCs)',
        type: clc.type || 'Type 1',
        established: clc.established ? (clc.established.includes('-') ? clc.established.split('-')[0] : clc.established) : '2019',
        modality: clc.modality || 'Face-to-Face',
        program: clc.program || 'Basic Literacy Program, A&E Elementary, A&E Junior High School',
        teacher: clc.teacher || 'Unassigned',
        teacherPicture: clc.teacherPicture || '',
        email: clc.email || (clc.teacher && clc.teacher !== 'Unassigned' ? `${clc.teacher.toLowerCase().replace(/[^a-z]/g, '')}@deped.gov.ph` : '—'),
        phone: clc.phone || '—',
        partnerName: clc.partnerName || '—',
        partnerPosition: clc.partnerPosition || '—',
        partnerContact: clc.partnerContact || '—',
        partnershipDoc: clc.partnershipDoc || '',
        maleEnrollees,
        femaleEnrollees,
        totalEnrollees,
        status: clc.status || 'active',
        lat: clc.lat || 15.485,
        lng: clc.lng || 120.595
      };
    });
  }, [learningCenters, learners]);

  // Handle focusing map when card or dropdown is selected
  const focusOnClc = (clcRecord: any) => {
    setSelectedCenterId(clcRecord.id);
    setMapCenter([clcRecord.lat, clcRecord.lng]);
    setMapZoom(14.5);
    
    const mapEl = document.getElementById('clc-directory-map-container');
    if (mapEl) {
      mapEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  // Filter Centers based on searching and selecting parameters
  const filteredCenters = useMemo(() => {
    return masterRecords.filter(c => {
      // 1. Filter by Selected CLC dropdown
      if (selectedClc !== 'All' && c.name !== selectedClc) {
        return false;
      }

      // 2. Filter by Selected District dropdown
      const isDistrictMatch = selectedDistrict === 'All' || c.district === selectedDistrict;
      if (!isDistrictMatch) {
         return false;
      }

      return true;
    });
  }, [masterRecords, selectedClc, selectedDistrict]);

  // List of districts for selection
  const districtOptions = useMemo(() => {
    return [
      'All', 'Central A', 'Central B', 'East', 'North A', 'North B', 'South A', 'South B', 'West A', 'West B', 'West C'
    ];
  }, []);

  return (
    <div className="flex flex-col gap-6 max-w-full h-full p-1" id="clc-directory-table-view-root">
      
      {/* Page Header and Description */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1 px-2.5 rounded-full bg-[#E3EDFA] text-[#002B6D] text-[10px] font-bold uppercase tracking-wider">
              Official Registry
            </span>
            <span className="flex items-center gap-1 text-[11px] text-[#002B6D] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#002B6D]" />
              Digital ID Card Format
            </span>
          </div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#002B6D]" /> Community Learning Center Directory
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Geographic directory and high-fidelity operational cards representing all coordinated units under DepEd Division Office.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSync}
          disabled={isSyncing || isLocalSyncing}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#002B6D] font-bold text-xs rounded-xl border border-slate-200 shadow-2xs transition active:scale-[0.98] cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${(isSyncing || isLocalSyncing) ? 'animate-spin' : ''}`} />
          {(isSyncing || isLocalSyncing) ? 'Syncing...' : 'Sync Google Sheet'}
        </button>
      </div>

      {/* Control Panel: Advanced Filters with custom searchable dropdown for 73 CLCs */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-3xs flex flex-col lg:flex-row gap-4 items-stretch justify-between print:hidden relative z-40">
        
        {/* 1. Searchable dropdown for official 73 CLCs list */}
        <div className="flex-1 min-w-[280px] relative">
          <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-1.5 select-none text-left">
            Search Community Learning Center Dropdown list:
          </label>
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsClcDropdownOpen(!isClcDropdownOpen)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 pr-10 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-[#002B6D] transition text-left text-slate-800 flex items-center justify-between cursor-pointer shadow-sm relative z-10"
            >
              <span className="truncate">{selectedClc === 'All' ? 'All Community Learning Centers (73 Units)' : selectedClc}</span>
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
            </button>

            {isClcDropdownOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40 bg-transparent" 
                  onClick={() => {
                    setIsClcDropdownOpen(false);
                    setClcSearchQuery('');
                  }} 
                />
                
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2 animate-fade-in flex flex-col max-h-[320px]">
                  <div className="relative mb-2 shrink-0">
                    <span className="absolute inset-y-0 left-2.5 flex items-center pointer-events-none">
                      <Search className="w-3.5 h-3.5 text-slate-400" />
                    </span>
                    <input
                      type="text"
                      className="w-full pl-8.5 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#002B6D] focus:bg-white"
                      placeholder="Type center name to search..."
                      value={clcSearchQuery}
                      onChange={(e) => setClcSearchQuery(e.target.value)}
                      autoFocus
                    />
                    {clcSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setClcSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  
                  <div className="overflow-y-auto grow space-y-0.5 max-h-[220px]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClc('All');
                        setIsClcDropdownOpen(false);
                        setClcSearchQuery('');
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        selectedClc === 'All'
                          ? 'bg-[#E3EDFA] text-[#002B6D]'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>Show All {masterRecords.length} Learning Centers</span>
                      {selectedClc === 'All' && <Check className="w-3.5 h-3.5" />}
                    </button>
                    
                    {masterRecords
                      .map(r => r.name)
                      .filter((val, idx, self) => self.indexOf(val) === idx) // unique
                      .filter(clc => clc.toLowerCase().includes(clcSearchQuery.toLowerCase()))
                      .map(clc => {
                        const isSelected = selectedClc === clc;
                        return (
                          <button
                            key={clc}
                            type="button"
                            onClick={() => {
                              setSelectedClc(clc);
                              setIsClcDropdownOpen(false);
                              setClcSearchQuery('');
                              
                              // Auto center map on selection
                              const matched = masterRecords.find(r => r.name === clc);
                              if (matched) {
                                focusOnClc(matched);
                              }
                            }}
                            className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                              isSelected
                                ? 'bg-[#E3EDFA] text-[#002B6D]'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="truncate">{clc}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-[#002B6D]" />}
                          </button>
                        );
                      })}
                    
                    {masterRecords.filter(c => c.name.toLowerCase().includes(clcSearchQuery.toLowerCase())).length === 0 && (
                      <div className="p-4 text-center text-xs text-slate-400 italic">
                        No matches found
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

      </div>

      {/* Community Learning Center Map Representation */}
      <div className="bg-white rounded-2xl border border-slate-150 overflow-hidden shadow-2xs flex flex-col p-5 gap-4 print:hidden" id="clc-directory-map-container">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-left">
            <h2 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
              <MapIcon className="w-4.5 h-4.5 text-[#002B6D]" /> Community Learning Center Directory Map
            </h2>
            <p className="text-[11px] text-slate-400">
              Interactive geographic locations of coordinated community learning centers across districts.
            </p>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setMapTileSource('standard')}
                className={`px-3 py-1 rounded-md text-[11px] font-bold transition flex items-center gap-1.5 ${
                  mapTileSource === 'standard'
                    ? 'bg-[#002B6D] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Street View
              </button>
              <button
                type="button"
                onClick={() => setMapTileSource('sat')}
                className={`px-3 py-1 rounded-md text-[11px] font-bold transition flex items-center gap-1.5 ${
                  mapTileSource === 'sat'
                    ? 'bg-[#002B6D] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Satellite View
              </button>
            </div>

            <button
              onClick={() => {
                setMapCenter([15.485, 120.595]);
                setMapZoom(12);
                setSelectedCenterId(null);
              }}
              className="px-2.5 py-1.5 border border-slate-250 hover:bg-slate-50 rounded-lg text-[11px] font-bold text-slate-500"
            >
              Recenter
            </button>
          </div>
        </div>

        {/* Leaflet Map Drawing */}
        <div ref={mapContainerRef} className="relative border border-slate-150 rounded-xl bg-[#E2F1FF] overflow-hidden shadow-3xs h-[calc(300px+4cm)]" style={{ height: "calc(300px + 4cm)", minHeight: "calc(300px + 4cm)" }}>
          {isMounted && (
            <MapContainer 
              center={mapCenter} 
              zoom={mapZoom} 
              className="w-full h-full"
              style={{ height: "calc(300px + 4cm)", minHeight: "calc(300px + 4cm)", zIndex: 1 }}
              zoomControl={true}
            >
            <MapController center={mapCenter} zoom={mapZoom} />

            {mapTileSource === 'standard' ? (
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
            ) : (
              <TileLayer
                attribution='&copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              />
            )}

            {filteredCenters.map((clc) => {
              const matchesSelected = selectedCenterId === clc.id;
              return (
                <Marker
                  key={`marker-clc-${clc.id}`}
                  position={[clc.lat, clc.lng]}
                  icon={getClcMarkerIcon(clc.status, matchesSelected)}
                  eventHandlers={{
                    click: () => {
                      setSelectedCenterId(clc.id);
                      setMapCenter([clc.lat, clc.lng]);
                      setMapZoom(14.5);
                    }
                  }}
                >
                  <Popup maxWidth={300}>
                    <div className="p-1 text-slate-800">
                      <div className="pb-1 border-b border-slate-100 flex items-center justify-between gap-2 text-left">
                        <span className="font-extrabold text-[#002B6D] text-[12px]">{clc.name}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold shrink-0 uppercase tracking-widest ${
                          clc.status === 'active' ? 'bg-[#E0F2FE] text-[#0369A1]' :
                          clc.status === 'needs-resources' ? 'bg-[#FEF3C7] text-[#B45309]' :
                          'bg-[#FCE7F3] text-[#BE185D]'
                        }`}>
                          {clc.status === 'active' ? 'Active' : clc.status === 'needs-resources' ? 'Needs Resources' : 'Proposed'}
                        </span>
                      </div>
                      <div className="text-[10px] space-y-0.5 mt-1.5 text-left text-slate-600">
                        <p><strong>Code:</strong> <span className="font-mono">{clc.code}</span></p>
                        <p><strong>District:</strong> {clc.district} District</p>
                        <p><strong>Teacher:</strong> {clc.teacher.replace(/Mr\.|Mrs\.|Ms\./gi, '')}</p>
                        <p><strong>Phone:</strong> {clc.phone}</p>
                        <p><strong>Email:</strong> {clc.email}</p>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
            </MapContainer>
          )}

          {/* Map legend HUD */}
          <div className="absolute bottom-3 left-3 right-3 z-[999] bg-white/95 backdrop-blur-xs border border-slate-200/50 rounded-lg px-3 py-1.5 shadow-sm flex items-center justify-between text-[9px] select-none pointer-events-none">
            <span className="text-slate-500 font-semibold font-mono">Legend:</span>
            <div className="flex items-center gap-3 font-mono font-bold text-slate-600">
              <span className="flex items-center gap-1.5">
                <img src="https://assets.zyrosite.com/9YUzPp6Sl5wchwlR/tcsd_als_logo-removebg-preview-MFRKBcgiM2kw9RGR.png" alt="Active" className="w-3.5 h-3.5 object-contain" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#002B6D]"></span> Active
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F59E0B]"></span> Resource Deficient
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#EC4899]"></span> Proposed Extension
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* TARGET CARDS DISPLAY AREA */}
      <div className="flex flex-col gap-4 text-left">
        <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <h2 className="text-xs font-black text-[#002B6D] uppercase tracking-wider">
              OFFICIAL COMMUNITY LEARNING CENTER DIRECTORY CARDS
            </h2>
            <p className="text-[10.5px] text-slate-400 mt-0.5">
              Refined high-fidelity representations of DepEd credentials. Showing {filteredCenters.length} item{filteredCenters.length !== 1 ? 's' : ''} after filters.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-md">
            Total count: {filteredCenters.length} / {masterRecords.length} CLCs
          </span>
        </div>

        {/* High-Fidelity Cards Grid */}
        <div className="grid grid-cols-1 gap-6 p-1">
          {filteredCenters.map((clc) => (
            <CLCIDCard
              key={clc.id}
              name={clc.name}
              code={clc.code}
              district={clc.district}
              teacher={clc.teacher}
              email={clc.email}
              phone={clc.phone}
              status={clc.status}
              teacherPicture={clc.teacherPicture}
              logo={clc.logo}
              type={clc.type}
              category={clc.category}
              established={clc.established}
              modality={clc.modality}
              program={clc.program}
              partnerName={clc.partnerName}
              partnerPosition={clc.partnerPosition}
              partnerContact={clc.partnerContact}
              address={clc.address}
              no={clc.no}
              partnershipDoc={clc.partnershipDoc}
              maleEnrollees={clc.maleEnrollees}
              femaleEnrollees={clc.femaleEnrollees}
              totalEnrollees={clc.totalEnrollees}
              accessToken={accessToken}
              isSelected={selectedCenterId === clc.id}
              onClick={() => {
                setSelectedCenterId(clc.id);
                setMapCenter([clc.lat, clc.lng]);
                setMapZoom(14.5);
              }}
            />
          ))}

          {filteredCenters.length === 0 && (
            <div className="col-span-full py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <Globe className="w-12 h-12 text-slate-300 mx-auto mb-3 animate-pulse" />
              <h3 className="text-sm font-black text-slate-700">No matching registry cards found</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Adjust your dropdown selection or district filters to view coordinated Community Learning Centers.
              </p>
              <button
                onClick={() => {
                  setSelectedDistrict('All');
                  setSelectedClc('All');
                }}
                className="mt-4 px-4 py-2 bg-[#002B6D] text-white hover:bg-[#002255] text-xs font-bold rounded-xl transition cursor-pointer select-none"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Table Container */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden mt-2">
          {/* Header Toggle & District + Table Navigation Toolbar */}
          <div
            onClick={() => setIsDirectoryTableCollapsed(!isDirectoryTableCollapsed)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setIsDirectoryTableCollapsed(!isDirectoryTableCollapsed);
              }
            }}
            className="w-full flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-50 border-b border-slate-200 hover:bg-slate-100/70 transition text-left cursor-pointer select-none"
          >
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-[#E3EDFA] text-[#002B6D] rounded-lg">
                <Table className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-black text-[#002B6D] uppercase tracking-wider">
                  Community Learning Center Directory Registry Tabular View
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Click to {isDirectoryTableCollapsed ? 'expand' : 'collapse'} and inspect tabular metadata representing all {filteredCenters.length} item{filteredCenters.length !== 1 ? 's' : ''}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
              {/* District selector with < > table navigation on its right side */}
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1 shadow-2xs">
                <label htmlFor="clc-table-district-filter" className="text-[11px] font-extrabold text-slate-500 whitespace-nowrap">
                  District:
                </label>
                <select
                  id="clc-table-district-filter"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="bg-transparent text-xs font-bold text-[#002B6D] focus:outline-none cursor-pointer pr-1"
                >
                  {districtOptions.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist === 'All' ? 'All Districts' : dist}
                    </option>
                  ))}
                </select>

                {/* Table horizontal scroll navigation (<, >) on the right side of District: */}
                <div className="flex items-center gap-1 border-l border-slate-200 pl-2 ml-1">
                  <button
                    type="button"
                    onClick={() => scrollTable('left')}
                    title="Scroll table left"
                    aria-label="Scroll table left"
                    className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#002B6D] text-[#002B6D] hover:text-white flex items-center justify-center transition shadow-2xs cursor-pointer active:scale-95"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollTable('right')}
                    title="Scroll table right"
                    aria-label="Scroll table right"
                    className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#002B6D] text-[#002B6D] hover:text-white flex items-center justify-center transition shadow-2xs cursor-pointer active:scale-95"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <span className="text-[10px] font-mono font-bold text-[#002B6D] bg-white border border-slate-200/80 px-2.5 py-1 rounded-md">
                {filteredCenters.length} CLC{filteredCenters.length !== 1 ? 's' : ''}
              </span>
              <button
                type="button"
                onClick={() => setIsDirectoryTableCollapsed(!isDirectoryTableCollapsed)}
                aria-label={isDirectoryTableCollapsed ? 'Expand table' : 'Collapse table'}
                className="p-1 rounded-md hover:bg-slate-200/60 transition cursor-pointer"
              >
                {isDirectoryTableCollapsed ? (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#002B6D]" />
                )}
              </button>
            </div>
          </div>

          {/* Table Content (22 Updated Columns) */}
          {!isDirectoryTableCollapsed && (
            <div ref={tableContainerRef} className="overflow-x-auto scroll-smooth">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-200 text-[#002B6D] text-[10px] font-black uppercase tracking-wider font-mono">
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">NO.</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">LOGO</th>
                    <th className="py-3.5 px-4 min-w-[200px]">LEARNING CENTER</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[140px]">LEARNING CENTER CODE</th>
                    <th className="py-3.5 px-4 min-w-[200px]">ADDRESS</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">DISTRICT</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">CATEGORY</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">TYPE</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">YEAR ESTABLISHED</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">MODALITY</th>
                    <th className="py-3.5 px-4 min-w-[220px]">PROGRAM</th>
                    <th className="py-3.5 px-4 whitespace-nowrap min-w-[160px]">NAME OF TEACHER</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">TEACHER PHOTO</th>
                    <th className="py-3.5 px-4 min-w-[180px]">EMAIL ADDRESS</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[130px]">CONTACT NUMBER</th>
                    <th className="py-3.5 px-4 min-w-[190px]">NAME OF AUTHORIZED REPRESENTATIVE</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[140px]">POSITION</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[150px]">REPRESENTATIVE CONTACT NUMBER</th>
                    <th className="py-3.5 px-4 text-center min-w-[180px]">PARTNERSHIP DOCUMENT</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">MALE</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">FEMALE</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap bg-slate-100/60">TOTAL LEARNERS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {filteredCenters.map((clc) => {
                    const displayPic = getGoogleDriveDirectLink(clc.teacherPicture);
                    const displayLogo = getGoogleDriveDirectLink(clc.logo) || DEFAULT_CLC_LOGO;
                    const picDriveId = extractDriveFileId(clc.teacherPicture);
                    const logoDriveId = extractDriveFileId(clc.logo);
                    return (
                      <tr key={clc.id} className="hover:bg-slate-50/60 transition-colors">
                        {/* 1. NO. */}
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-400 whitespace-nowrap">
                          {clc.no || '—'}
                        </td>
                        {/* 2. LOGO */}
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center">
                            <img
                              src={displayLogo}
                              alt="CLC Logo"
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
                              className="w-9 h-9 object-contain rounded-lg p-0.5 border border-slate-200 bg-white shadow-2xs"
                            />
                          </div>
                        </td>
                        {/* 3. LEARNING CENTER */}
                        <td className="py-3 px-4 font-black text-slate-850 uppercase">
                          {clc.name}
                        </td>
                        {/* 4. LEARNING CENTER CODE */}
                        <td className="py-3 px-3 font-mono font-bold text-[#002B6D] text-center whitespace-nowrap">
                          {clc.code || '—'}
                        </td>
                        {/* 5. ADDRESS */}
                        <td className="py-3 px-4 text-slate-600 font-medium">
                          {clc.address || '—'}
                        </td>
                        {/* 6. DISTRICT */}
                        <td className="py-3 px-3 text-center">
                          <span className="p-1 px-2 rounded-full bg-slate-150 text-slate-700 text-[9.5px] font-bold uppercase whitespace-nowrap">
                            {clc.district}
                          </span>
                        </td>
                        {/* 7. CATEGORY */}
                        <td className="py-3 px-3 text-center">
                          <span className="p-1 px-2 rounded-full bg-emerald-50 text-emerald-850 text-[9.5px] font-bold uppercase whitespace-nowrap">
                            {clc.category || '—'}
                          </span>
                        </td>
                        {/* 8. TYPE */}
                        <td className="py-3 px-3 text-center">
                          <span className="p-1 px-2 rounded-full bg-amber-50 text-amber-850 text-[9.5px] font-bold uppercase whitespace-nowrap">
                            {clc.type || '—'}
                          </span>
                        </td>
                        {/* 9. YEAR ESTABLISHED */}
                        <td className="py-3 px-3 font-mono text-slate-600 text-center whitespace-nowrap">
                          {clc.established || '—'}
                        </td>
                        {/* 10. MODALITY */}
                        <td className="py-3 px-3 text-slate-700 text-center whitespace-nowrap font-medium">
                          {clc.modality || '—'}
                        </td>
                        {/* 11. PROGRAM */}
                        <td className="py-3 px-4 text-slate-600 text-[11px] leading-relaxed">
                          {clc.program || '—'}
                        </td>
                        {/* 12. NAME OF TEACHER */}
                        <td className="py-3 px-4 font-extrabold text-slate-800 uppercase whitespace-nowrap">
                          {clc.teacher}
                        </td>
                        {/* 13. TEACHER PHOTO */}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center justify-center">
                            <div className="w-10 h-12 border border-slate-200 bg-slate-50 rounded-lg overflow-hidden flex items-center justify-center p-0.5 shadow-3xs">
                              {displayPic && displayPic.trim() !== '' ? (
                                <img
                                  src={displayPic}
                                  alt={clc.teacher}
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
                        {/* 14. EMAIL ADDRESS */}
                        <td className="py-3 px-4 font-medium whitespace-nowrap">
                          {clc.email && clc.email !== '—' ? (
                            <a
                              href={`mailto:${clc.email}`}
                              className="font-mono text-indigo-600 hover:text-[#002B6D] hover:underline font-bold"
                            >
                              {clc.email}
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        {/* 15. CONTACT NUMBER */}
                        <td className="py-3 px-3 font-mono font-bold text-slate-600 text-center whitespace-nowrap">
                          {clc.phone || '—'}
                        </td>
                        {/* 16. NAME OF AUTHORIZED REPRESENTATIVE */}
                        <td className="py-3 px-4 font-extrabold text-slate-800 uppercase whitespace-nowrap">
                          {clc.partnerName || '—'}
                        </td>
                        {/* 17. POSITION */}
                        <td className="py-3 px-3 text-slate-700 text-center whitespace-nowrap font-medium">
                          {clc.partnerPosition || '—'}
                        </td>
                        {/* 18. REPRESENTATIVE CONTACT NUMBER */}
                        <td className="py-3 px-3 font-mono font-bold text-slate-600 text-center whitespace-nowrap">
                          {clc.partnerContact || '—'}
                        </td>
                        {/* 19. PARTNERSHIP DOCUMENT */}
                        <td className="py-3 px-4 text-center">
                          {clc.partnershipDoc ? (
                            <a 
                              href={clc.partnershipDoc.startsWith('http') ? clc.partnershipDoc : `https://drive.google.com/drive/search?q=${encodeURIComponent(clc.partnershipDoc)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-800 font-bold hover:underline"
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate max-w-[130px]">{clc.partnershipDoc}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400 font-semibold">—</span>
                          )}
                        </td>
                        {/* 20. MALE */}
                        <td className="py-3 px-3 font-mono font-bold text-sky-700 text-center whitespace-nowrap">
                          {clc.maleEnrollees}
                        </td>
                        {/* 21. FEMALE */}
                        <td className="py-3 px-3 font-mono font-bold text-rose-700 text-center whitespace-nowrap">
                          {clc.femaleEnrollees}
                        </td>
                        {/* 22. TOTAL LEARNERS */}
                        <td className="py-3 px-3 font-mono font-black text-slate-900 text-center whitespace-nowrap bg-slate-50/60">
                          {clc.totalEnrollees}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredCenters.length === 0 && (
                    <tr>
                      <td colSpan={22} className="text-center py-12 text-slate-400 font-semibold bg-slate-50/50">
                        No metadata matches current selection.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
