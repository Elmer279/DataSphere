/**
 * Utility functions for syncing Community Learning Center Directory, Profile, and Preparedness Checklist from Google Sheets.
 */

import { LearningCenter } from '../types';
import { safeJsonParse } from './api';
import { OFFICIAL_CLC_DETAILS_LIST } from '../data/clcDetailsData';

export const CLC_SPREADSHEET_ID = '1djZnWyRRXKiUZOcf0J7kLiMaz-hnHtiCvqWQbbtO5Pk';
export const DEFAULT_CLC_LOGO = 'https://assets.zyrosite.com/9YUzPp6Sl5wchwlR/tcsd_als_logo-removebg-preview-MFRKBcgiM2kw9RGR.png';

export interface ParsedCLCDirectory {
  no: string;
  logo: string;
  clcName: string;
  clcCode: string;
  address: string;
  district: string;
  category: string;
  type: string;
  yearEstablished: string;
  modality: string;
  program: string;
  teacher: string;
  teacherPicture: string;
  email: string;
  phone: string;
  partnerName: string;
  partnerPosition: string;
  partnerContact: string;
  partnershipDoc: string;
  male?: number;
  female?: number;
  totalLearners?: number;
  geolocation?: string;
  lat: number;
  lng: number;
}

export interface ParsedCLCProfile extends ParsedCLCDirectory {}

export interface ParsedCLCPreparedness {
  no: string;
  clcName: string;
  clcCode: string;
  compliance: Record<string, boolean>;
}

export interface ParsedIndividualCLC {
  no: string;
  logo?: string;
  clcName: string;
  clcCode: string;
  address: string;
  district: string;
  category: string;
  type: string;
  yearEstablished?: string;
  modality?: string;
  program?: string;
  teacher: string;
  teacherPicture: string;
  email: string;
  phone: string;
  partnerName: string;
  partnerPosition?: string;
  partnerContact: string;
  partnershipDoc: string;
  male?: number;
  female?: number;
  totalLearners?: number;
  tabName?: string;
}

function findHeaderExactOrFuzzy(
  rawHeaders: string[],
  exactMatches: string[],
  includeMatches: string[],
  excludeMatches: string[] = [],
  defaultIdx: number = -1
): number {
  const normHeaders = rawHeaders.map((h) => String(h || '').trim().toLowerCase().replace(/\s+/g, ' '));
  const exactIdx = normHeaders.findIndex((h) => exactMatches.includes(h));
  if (exactIdx !== -1) return exactIdx;

  const fuzzyIdx = normHeaders.findIndex(
    (h) =>
      includeMatches.some((k) => h.includes(k)) &&
      !excludeMatches.some((ex) => h.includes(ex))
  );
  if (fuzzyIdx !== -1) return fuzzyIdx;

  if (normHeaders.length >= 20 && defaultIdx >= 0 && defaultIdx < normHeaders.length) {
    return defaultIdx;
  }
  return -1;
}

function findHeaderIdx(headers: string[], keywords: string[], defaultIdx: number): number {
  const idx = headers.findIndex((h) => keywords.some((k) => h.toLowerCase().includes(k.toLowerCase())));
  return idx !== -1 ? idx : defaultIdx;
}

function parseOptionalInt(val: any): number | undefined {
  if (val === undefined || val === null) return undefined;
  const str = String(val).trim();
  if (!str) return undefined;
  const cleaned = str.replace(/[^0-9-]/g, '');
  if (!cleaned) return undefined;
  const num = parseInt(cleaned, 10);
  return isNaN(num) ? undefined : num;
}

function parseGeolocation(geoStr: string): { lat: number; lng: number } {
  if (!geoStr) return { lat: 15.485, lng: 120.595 };
  const clean = geoStr.replace(/[^\d.,-]/g, '');
  const parts = clean.split(',');
  if (parts.length >= 2) {
    const lat = parseFloat(parts[0]);
    const lng = parseFloat(parts[1]);
    if (!isNaN(lat) && !isNaN(lng)) {
      return { lat, lng };
    }
  }
  return { lat: 15.485, lng: 120.595 };
}

function parseResilientBoolean(val: any): boolean {
  if (val === undefined || val === null) return false;
  const str = String(val).trim().toLowerCase();
  if (str === '' || str === '0' || str === 'false' || str === 'no' || str === 'n/a' || str === 'none') {
    return false;
  }
  if (
    str === 'true' ||
    str === 'yes' ||
    str === '1' ||
    str === 'complied' ||
    str === 'checked' ||
    str === 'checks' ||
    str === 'y' ||
    str.includes('✓') ||
    str.includes('✔') ||
    str.includes('compli') ||
    str.includes('pass')
  ) {
    return true;
  }
  return true;
}

function parse22ColumnCLCRows(rawRows: any[][]): ParsedCLCDirectory[] {
  if (!Array.isArray(rawRows) || rawRows.length < 2) return [];
  const rawHeaders = rawRows[0].map((h) => String(h || '').trim());

  const idxs = {
    no: findHeaderExactOrFuzzy(rawHeaders, ['no.', 'no', 'number'], ['no.', 'item no'], ['contact', 'representative', 'learner'], 0),
    logo: findHeaderExactOrFuzzy(rawHeaders, ['logo', 'clc logo'], ['logo'], ['teacher'], 1),
    clcName: findHeaderExactOrFuzzy(rawHeaders, ['learning center', 'name of community learning center', 'clc name', 'clc'], ['learning center', 'clc name'], ['code', 'address'], 2),
    clcCode: findHeaderExactOrFuzzy(rawHeaders, ['learning center code', 'community learning center code', 'clc code', 'code'], ['learning center code', 'clc code', 'code'], [], 3),
    address: findHeaderExactOrFuzzy(rawHeaders, ['address', 'clc address', 'community learning center address'], ['address', 'location'], ['email'], 4),
    district: findHeaderExactOrFuzzy(rawHeaders, ['district'], ['district'], ['supervisor', 'schools'], 5),
    category: findHeaderExactOrFuzzy(rawHeaders, ['category'], ['category'], [], 6),
    type: findHeaderExactOrFuzzy(rawHeaders, ['type'], ['type'], [], 7),
    yearEstablished: findHeaderExactOrFuzzy(rawHeaders, ['year established', 'established'], ['year established', 'established'], [], 8),
    modality: findHeaderExactOrFuzzy(rawHeaders, ['modality'], ['modality'], [], 9),
    program: findHeaderExactOrFuzzy(rawHeaders, ['program', 'programs'], ['program'], [], 10),
    teacher: findHeaderExactOrFuzzy(rawHeaders, ['name of teacher', 'als teacher', 'teacher'], ['name of teacher', 'als teacher', 'teacher', 'facilitator'], ['photo', 'picture', 'image'], 11),
    teacherPicture: findHeaderExactOrFuzzy(rawHeaders, ['teacher photo', 'als teacher picture', 'teacher picture'], ['teacher photo', 'teacher picture', 'photo', 'picture', 'image'], ['logo'], 12),
    email: findHeaderExactOrFuzzy(rawHeaders, ['email address', 'email'], ['email'], [], 13),
    phone: findHeaderExactOrFuzzy(rawHeaders, ['contact number', 'cp number', 'phone'], ['contact number', 'cp number', 'phone', 'mobile'], ['representative', 'rep ', 'partner'], 14),
    partnerName: findHeaderExactOrFuzzy(rawHeaders, ['name of authorized representative', 'authorized representative', 'barangay chairman', 'partner name'], ['authorized representative', 'representative', 'chairman', 'partner'], ['contact', 'number', 'phone', 'position'], 15),
    partnerPosition: findHeaderExactOrFuzzy(rawHeaders, ['position', 'designation', 'role'], ['position', 'designation', 'role'], [], 16),
    partnerContact: findHeaderExactOrFuzzy(rawHeaders, ['representative contact number', 'rep contact number', 'partner contact'], ['representative contact', 'rep contact', 'partner contact'], [], 17),
    partnershipDoc: findHeaderExactOrFuzzy(rawHeaders, ['partnership document', 'partnership doc', 'document'], ['partnership document', 'partnership doc', 'moa', 'mou', 'document'], [], 18),
    male: findHeaderExactOrFuzzy(rawHeaders, ['male'], ['male'], ['female'], 19),
    female: findHeaderExactOrFuzzy(rawHeaders, ['female'], ['female'], [], 20),
    totalLearners: findHeaderExactOrFuzzy(rawHeaders, ['total learners', 'total'], ['total learner', 'total'], [], 21),
    geolocation: findHeaderExactOrFuzzy(rawHeaders, ['geolocation', 'coordinates', 'coords'], ['geolocation', 'coordinate'], [], -1)
  };

  const readCell = (row: any[], colIdx: number, fallback = ''): string => {
    if (colIdx < 0 || colIdx >= row.length) return fallback;
    const val = row[colIdx];
    return val !== undefined && val !== null ? String(val).trim() : fallback;
  };

  const results: ParsedCLCDirectory[] = [];
  rawRows.slice(1).forEach((row) => {
    const nameIdx = idxs.clcName !== -1 ? idxs.clcName : 2;
    const nameVal = readCell(row, nameIdx);
    if (!nameVal) return;

    const geoStr = readCell(row, idxs.geolocation);
    const { lat, lng } = parseGeolocation(geoStr);
    const maleNum = idxs.male !== -1 ? parseOptionalInt(row[idxs.male]) : undefined;
    const femaleNum = idxs.female !== -1 ? parseOptionalInt(row[idxs.female]) : undefined;
    const totalRaw = idxs.totalLearners !== -1 ? parseOptionalInt(row[idxs.totalLearners]) : undefined;
    const totalNum =
      totalRaw !== undefined
        ? totalRaw
        : maleNum !== undefined || femaleNum !== undefined
          ? (maleNum || 0) + (femaleNum || 0)
          : undefined;

    results.push({
      no: readCell(row, idxs.no),
      logo: readCell(row, idxs.logo),
      clcName: nameVal,
      clcCode: readCell(row, idxs.clcCode),
      address: readCell(row, idxs.address),
      district: readCell(row, idxs.district, 'Central A'),
      category: readCell(row, idxs.category),
      type: readCell(row, idxs.type),
      yearEstablished: readCell(row, idxs.yearEstablished),
      modality: readCell(row, idxs.modality),
      program: readCell(row, idxs.program),
      teacher: readCell(row, idxs.teacher, 'Unassigned'),
      teacherPicture: readCell(row, idxs.teacherPicture),
      email: readCell(row, idxs.email),
      phone: readCell(row, idxs.phone),
      partnerName: readCell(row, idxs.partnerName),
      partnerPosition: readCell(row, idxs.partnerPosition),
      partnerContact: readCell(row, idxs.partnerContact),
      partnershipDoc: readCell(row, idxs.partnershipDoc),
      male: maleNum,
      female: femaleNum,
      totalLearners: totalNum,
      geolocation: geoStr,
      lat,
      lng
    });
  });

  return results;
}

/**
 * Fetch and parse the "Directory" sheet (22 columns)
 */
export async function fetchCLCDirectory(accessToken?: string | null, spreadsheetId = CLC_SPREADSHEET_ID): Promise<ParsedCLCDirectory[]> {
  const fetchUrl = `/api/sheets/fetch?spreadsheetId=${encodeURIComponent(spreadsheetId)}&tabName=${encodeURIComponent('Directory')}&_=${Date.now()}`;
  const response = await fetch(fetchUrl, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
  });
  const res = await safeJsonParse(response);
  if (!res.success || !Array.isArray(res.data) || res.data.length === 0) {
    throw new Error('Directory sheet has no valid rows or failed responses.');
  }
  return parse22ColumnCLCRows(res.data);
}

/**
 * Fetch and parse the "Profile" sheet (22 columns)
 */
export async function fetchCLCProfile(accessToken?: string | null, spreadsheetId = CLC_SPREADSHEET_ID): Promise<ParsedCLCProfile[]> {
  const fetchUrl = `/api/sheets/fetch?spreadsheetId=${encodeURIComponent(spreadsheetId)}&tabName=${encodeURIComponent('Profile')}&_=${Date.now()}`;
  const response = await fetch(fetchUrl, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
  });
  const res = await safeJsonParse(response);
  if (!res.success || !Array.isArray(res.data) || res.data.length === 0) {
    throw new Error('Profile sheet has no valid rows or failed responses.');
  }
  return parse22ColumnCLCRows(res.data);
}

/**
 * Fetch and parse the "CLC Preparedness Checklist" sheet
 */
export async function fetchCLCPreparedness(accessToken?: string | null, spreadsheetId = CLC_SPREADSHEET_ID): Promise<ParsedCLCPreparedness[]> {
  const fetchUrl = `/api/sheets/fetch?spreadsheetId=${encodeURIComponent(spreadsheetId)}&tabName=${encodeURIComponent('CLC Preparedness Checklist')}&_=${Date.now()}`;
  const response = await fetch(fetchUrl, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
  });
  const res = await safeJsonParse(response);
  if (!res.success || !Array.isArray(res.data) || res.data.length === 0) {
    throw new Error('Preparedness Checklist sheet has no valid rows or failed responses.');
  }

  const rawRows: any[][] = res.data;
  const rawHeaders = rawRows[0].map((h) => String(h).trim());

  const idxs = {
    no: findHeaderIdx(rawHeaders, ['no.', 'no', 'number'], 0),
    clcName: findHeaderIdx(rawHeaders, ['name of community', 'learning center', 'clc name', 'name'], 1),
    clcCode: findHeaderIdx(rawHeaders, ['clc code', 'code'], 2),
    structural: findHeaderIdx(rawHeaders, ['structural', 'roofing', 'leaks', 'walls', 'structural integrity & space'], 3),
    electrical: findHeaderIdx(rawHeaders, ['electrical', 'outlet', 'wiring', 'fire', 'lighting & electrical systems'], 4),
    ventilation: findHeaderIdx(rawHeaders, ['ventilation', 'windows', 'fans', 'conducive', 'ventilation & conduciveness'], 5),
    wash: findHeaderIdx(rawHeaders, ['water & sanitation', 'wash', 'toilet', 'cr', 'handwash', 'water & sanitation (wash)'], 6),
    ergonomics: findHeaderIdx(rawHeaders, ['ergonomics', 'desks', 'chairs', 'tables', 'learning ergonomics'], 7),
    sharedSpace: findHeaderIdx(rawHeaders, ['shared space', 'barangay hall', 'covered court', 'overlap', 'shared space safety'], 8),
    hazardFree: findHeaderIdx(rawHeaders, ['hazard-free', 'hazard free', 'debris', 'dengue', 'stagnant', 'hazard-free premises'], 9),
    modules: findHeaderIdx(rawHeaders, ['als modules', 'portfolio', 'exemplars', 'als modules & portfolios'], 10),
    literacyInterventions: findHeaderIdx(rawHeaders, ['literacy intervention', 'flt', 'diagnostic', 'literacy interventions'], 11),
    readingSpaces: findHeaderIdx(rawHeaders, ['reading space', 'book', 'corner', 'pest', 'moisture', 'community reading spaces'], 12),
    instructionalAids: findHeaderIdx(rawHeaders, ['instructional aid', 'whiteboard', 'flip chart', 'marker', 'instructional aids'], 13),
    technology: findHeaderIdx(rawHeaders, ['technology', 'ict', 'laptop', 'printer', 'tablet', 'technology & ict equipment'], 14),
    emergencySignage: findHeaderIdx(rawHeaders, ['emergency signage', 'emergency exit', 'exit', 'disaster', 'emergency signage & access'], 15),
    earlyWarning: findHeaderIdx(rawHeaders, ['early warning', 'hazard warning', 'warning system', 'early warning systems'], 16),
    firstAid: findHeaderIdx(rawHeaders, ['first-aid', 'first aid', 'medical box', 'bandage', 'center first-aid & hygiene kits'], 17),
    disasterResponse: findHeaderIdx(rawHeaders, ['disaster response', 'flashlight', 'whistle', 'evening', 'disaster response kits'], 18),
    barangayLiaison: findHeaderIdx(rawHeaders, ['barangay government liaison', 'barangay liaison', 'barangay chairman', 'liaison', 'active coordination protocol'], 19),
    workingCommittees: findHeaderIdx(rawHeaders, ['working committees', 'formalized volunteer', 'volunteer', 'committee', 'working committees setup'], 20),
    noFees: findHeaderIdx(rawHeaders, ['absence of fee', 'no fee', 'fee collection', 'collection', 'complete absence of fee collection'], 21)
  };

  const results: ParsedCLCPreparedness[] = [];
  rawRows.slice(1).forEach((row) => {
    const nameVal = row[idxs.clcName] ? String(row[idxs.clcName]).trim() : '';
    if (!nameVal) return;

    const compliance: Record<string, boolean> = {};
    const criteriaKeys = [
      'structural', 'electrical', 'ventilation', 'wash', 'ergonomics',
      'sharedSpace', 'hazardFree', 'modules', 'literacyInterventions', 'readingSpaces',
      'instructionalAids', 'technology', 'emergencySignage', 'earlyWarning', 'firstAid',
      'disasterResponse', 'barangayLiaison', 'workingCommittees', 'noFees'
    ];

    criteriaKeys.forEach((key) => {
      const colIdx = (idxs as any)[key];
      const cellVal = colIdx !== -1 && row[colIdx] !== undefined ? row[colIdx] : '';
      compliance[key] = parseResilientBoolean(cellVal);
    });

    results.push({
      no: row[idxs.no] ? String(row[idxs.no]).trim() : '',
      clcName: nameVal,
      clcCode: row[idxs.clcCode] ? String(row[idxs.clcCode]).trim() : '',
      compliance
    });
  });

  return results;
}

export async function fetchAllIndividualCLCs(
  accessToken?: string | null,
  spreadsheetId = CLC_SPREADSHEET_ID
): Promise<ParsedIndividualCLC[]> {
  const fetchUrl = `/api/sheets/fetch-all-clcs?spreadsheetId=${encodeURIComponent(spreadsheetId)}&_=${Date.now()}`;
  const response = await fetch(fetchUrl, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
  });
  const res = await safeJsonParse(response);
  if (!res.success || !Array.isArray(res.data)) {
    throw new Error('Invalid or failed response fetching individual CLC sheets.');
  }
  return res.data;
}

/**
 * Unified sync method merging all 22 Google Sheet columns into standard LearningCenter format
 */
export async function syncAllCLCSheets(
  accessToken?: string | null,
  spreadsheetId = CLC_SPREADSHEET_ID
): Promise<{
  centers: LearningCenter[];
  compliance: Record<string, Record<string, boolean>>;
}> {
  console.log('[CLC Google Drive Sync Engine] Fetching 22-column CLC Directory/Profile sheets and checklist...');

  const [clcList, prepChecklists] = await Promise.all([
    fetchAllIndividualCLCs(accessToken, spreadsheetId).catch((err) => {
      console.warn('[Sync Individual CLCs failed, trying Directory tab]', err);
      return fetchCLCDirectory(accessToken, spreadsheetId).catch(() => [] as ParsedIndividualCLC[]);
    }),
    fetchCLCPreparedness(accessToken, spreadsheetId).catch((err) => {
      console.warn('[Sync Preparedness failed, using fallback]', err);
      return [] as ParsedCLCPreparedness[];
    })
  ]);

  if (clcList.length === 0 && prepChecklists.length === 0) {
    throw new Error('All Google Sheet tabs returned empty structures or failed network Handshakes.');
  }

  const masterMap = new Map<string, LearningCenter>();

  const BARANGAY_COORDS: Record<string, { lat: number; lng: number }> = {
    'San Roque': { lat: 15.4812, lng: 120.5926 },
    'Tibag': { lat: 15.4926, lng: 120.5688 },
    'Maliwalo': { lat: 15.4822, lng: 120.6180 },
    'San Vicente': { lat: 15.4745, lng: 120.5852 },
    'Tibigan': { lat: 15.4703, lng: 120.5428 },
    'Matatalaib': { lat: 15.4938, lng: 120.6053 },
    'Central': { lat: 15.4331, lng: 120.6483 },
    'Ligtasan': { lat: 15.4858, lng: 120.5917 },
    'San Juan Bautista': { lat: 15.486478188580387, lng: 120.59944464455572 }
  };

  clcList.forEach((clc, i) => {
    const code = clc.clcCode || `CLC-${1000 + i}`;
    const nameKey = clc.clcName.toLowerCase().replace(/[^a-z0-9]/g, '');

    let hashVal = 0;
    for (let j = 0; j < clc.clcName.length; j++) hashVal += clc.clcName.charCodeAt(j);

    let status: 'active' | 'needs-resources' | 'under-construction' = 'active';
    if (hashVal % 5 === 0) {
      status = 'needs-resources';
    } else if (hashVal % 9 === 0) {
      status = 'under-construction';
    }

    let lat = 15.485;
    let lng = 120.595;
    const words = clc.clcName.split(' ');
    let matchedCoords = false;
    for (const w of words) {
      if (BARANGAY_COORDS[w]) {
        lat = BARANGAY_COORDS[w].lat;
        lng = BARANGAY_COORDS[w].lng;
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

    const maleVal = clc.male !== undefined ? Number(clc.male) : undefined;
    const femaleVal = clc.female !== undefined ? Number(clc.female) : undefined;
    const totalVal =
      clc.totalLearners !== undefined
        ? Number(clc.totalLearners)
        : maleVal !== undefined || femaleVal !== undefined
          ? (maleVal || 0) + (femaleVal || 0)
          : undefined;

    const normalizedClcName = clc.clcName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normalizedDistrict = (clc.district || '').trim().toLowerCase();
    const matchedOfficial =
      OFFICIAL_CLC_DETAILS_LIST.find(
        (item) => item.clcName.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedClcName
      ) ||
      OFFICIAL_CLC_DETAILS_LIST.find(
        (item) => (item.district || '').trim().toLowerCase() === normalizedDistrict && item.psdsSupervisor
      );

    masterMap.set(nameKey, {
      id: `clc-${code.replace(/[^a-zA-Z0-9]/g, '') || i}`,
      no: clc.no || String(i + 1),
      logo: clc.logo || DEFAULT_CLC_LOGO,
      name: clc.clcName,
      code: clc.clcCode,
      address: clc.address,
      district: clc.district || 'Central A',
      category: clc.category || 'Community-Based Learning Centers (CBLCs)',
      type: clc.type || 'Type 1',
      established: clc.yearEstablished || '',
      modality: clc.modality || 'Face-to-Face',
      program: clc.program || 'Basic Literacy Program, A&E Elementary, A&E Junior High School',
      teacher: clc.teacher || 'Unassigned',
      teacherPicture: clc.teacherPicture || '',
      email: clc.email || '',
      phone: clc.phone || '',
      psdsSupervisor: matchedOfficial?.psdsSupervisor || '',
      partnerName: clc.partnerName || '',
      partnerPosition: clc.partnerPosition || '',
      partnerContact: clc.partnerContact || '',
      partnershipDoc: clc.partnershipDoc || '',
      maleEnrollees: maleVal,
      femaleEnrollees: femaleVal,
      totalEnrollees: totalVal,
      lat,
      lng,
      geolocation: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      enrolled: totalVal !== undefined ? totalVal : 0,
      status,
      facilities: ['Self-Learning Modules', 'Standard Workbooks', 'Learning Hub Kit'],
      isFromSheet: true
    });
  });

  const centers = Array.from(masterMap.values());

  const compliance: Record<string, Record<string, boolean>> = {};
  prepChecklists.forEach((pc) => {
    const nameKey = pc.clcName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matchedCenter = centers.find(
      (c) =>
        c.name.toLowerCase().replace(/[^a-z0-9]/g, '') === nameKey ||
        (c.code && pc.clcCode && c.code.toLowerCase().replace(/[^a-z0-9]/g, '') === pc.clcCode.toLowerCase().replace(/[^a-z0-9]/g, ''))
    );

    if (matchedCenter) {
      compliance[matchedCenter.id] = pc.compliance;
    }
  });

  return { centers, compliance };
}
