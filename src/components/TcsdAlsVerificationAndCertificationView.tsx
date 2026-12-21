/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import {
  ShieldCheck,
  Search,
  Printer,
  Download,
  CheckCircle,
  Copy,
  Check,
  RefreshCw,
  Save,
  ChevronDown,
  X
} from 'lucide-react';
import { PasserDetailedRecord } from './TcsdAlsListOfPassersView';
import { LearningCenter } from '../types';
import { formatSignatoryName } from '../data/clcDetailsData';

function isPlaceholderLrn(val?: string): boolean {
  const lower = (val || '').trim().toLowerCase();
  return (
    !lower ||
    lower.includes('pre-lis') ||
    lower.includes('legacy learner') ||
    lower === 'n/a' ||
    lower === 'na' ||
    lower === 'none' ||
    lower === '-'
  );
}

function resolvePasserQrCode(passer?: PasserDetailedRecord | null): {
  sheetQrCode: string;
  qrPayload: string;
} {
  if (!passer) {
    return { sheetQrCode: '', qrPayload: 'TCSD-ALS-VERIFIED' };
  }
  const rawQr = (passer.qrCode || passer.barcode || '').trim();
  const sheetQrCode = isPlaceholderLrn(rawQr) ? '' : rawQr;
  if (sheetQrCode) {
    return { sheetQrCode, qrPayload: sheetQrCode };
  }
  const fallbackLrn = !isPlaceholderLrn(passer.lrn) ? (passer.lrn || '').trim() : '';
  const fallbackId = (passer.recordId || '').trim();
  return {
    sheetQrCode: '',
    qrPayload: fallbackLrn || fallbackId || 'TCSD-ALS-VERIFIED',
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVerifierName(raw?: string): string {
  const cleaned = (raw || 'ELMER V. FABROS')
    .replace(/,\s*EPS\s*II\s*-?\s*ALS\b.*$/i, '')
    .replace(/,\s*$/, '')
    .trim();
  return formatSignatoryName(cleaned || 'ELMER V. FABROS');
}

function resolveProgramCertificationLabel(programCompleted?: string): string {
  const normalized = (programCompleted || '').toLowerCase();
  if (normalized.includes('elementary')) {
    return 'ALS Elementary Level (Elementary Graduate)';
  }
  return 'ALS Secondary Level (High School Graduate)';
}

function resolveCtcProgramLabel(programCompleted?: string): string {
  const normalized = (programCompleted || '').toLowerCase();
  if (normalized.includes('elementary')) {
    return 'ALS Elementary Level – Elementary Graduate';
  }
  return 'ALS Secondary Level – High School Graduate';
}

function formatCtcAssessmentLabel(typeOfAssessment?: string): string {
  const raw = (typeOfAssessment || '').trim();
  if (!raw || /^accreditation\s*(&|and)\s*equivalency\s*test$/i.test(raw)) {
    return 'Accreditation & Equivalency (A&E) Test';
  }
  return raw;
}

function formatTcsdDivisionCode(recordId?: string): string {
  const clean = (recordId || '').trim();
  if (!clean) return 'REC-TCSD-ALS';
  return clean.toUpperCase().endsWith('-TCSD-ALS') ? clean : `${clean}-TCSD-ALS`;
}

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatIssuedDateLabel(isoDate: string): string {
  const trimmed = isoDate.trim();
  if (!trimmed) return 'Not Indicated';
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return trimmed;
  const localDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(localDate.getTime())) return trimmed;
  return localDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function resolveReferenceDetails(passer: PasserDetailedRecord): string[] {
  const assessmentDate = (passer.dateOfAssessment || '').trim();
  const schoolYear = (passer.schoolYear || '').trim();
  const curriculumRaw = (passer.curriculum || '').replace(/\s+/g, ' ').trim();
  const isPureNumericArtifact = /^\d{8,}$/.test(curriculumRaw);
  const curriculumClean = !curriculumRaw || isPureNumericArtifact ? '' : curriculumRaw;

  const isNov2017 =
    /\bnov(?:ember)?\b[\s.,-]*\d{0,2}[\s,.-]*2017\b/i.test(assessmentDate) ||
    /\b2017[-/]11(?:[-/]\d{1,2})?\b/.test(assessmentDate) ||
    /\b11\/\d{1,2}\/2017\b/.test(assessmentDate) ||
    /\bnov(?:ember)?\b[\s.,-]*2017\b/i.test(schoolYear);

  if (isNov2017) {
    return [
      '2002 Basic Education Curriculum (BEC)',
      'DepEd Memorandum No. 76, s. 2018',
      'DepEd Memorandum (DM) No. 102, s. 2018',
    ];
  }

  // Check explicit school year range (e.g., 2018-2019 and below vs 2019-2020 .. 2023-2024 vs 2024-2026)
  const syRangePattern = /\b((?:19|20)\d{2})\s*[-–—/]\s*((?:19|20)\d{2})\b/;
  const syRangeMatch = schoolYear.match(syRangePattern) || `${schoolYear} ${assessmentDate}`.match(syRangePattern);
  const syStartYear = syRangeMatch ? Number(syRangeMatch[1]) : null;
  const syEndYear = syRangeMatch ? Number(syRangeMatch[2]) : null;

  const isPre2019SyRange =
    syStartYear !== null &&
    syEndYear !== null &&
    syStartYear <= 2018 &&
    syEndYear <= 2019;

  const is2019To2024SyRange =
    syStartYear !== null &&
    syEndYear !== null &&
    syStartYear >= 2019 &&
    syStartYear <= 2023 &&
    syEndYear <= 2024;

  const is2024To2026SyRange =
    syStartYear !== null &&
    syStartYear >= 2024 &&
    syStartYear <= 2026;

  // Standalone year fallback when no YYYY-YYYY school year range is present
  const syOnlyYears = (schoolYear.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);
  const allYearMatches = `${schoolYear} ${assessmentDate}`.match(/\b(?:19|20)\d{2}\b/g) || [];
  const standaloneYears = allYearMatches.map(Number);
  const effectiveYearSet = syOnlyYears.length > 0 ? syOnlyYears : standaloneYears;

  const has2018OrBelowYear =
    !is2019To2024SyRange &&
    !is2024To2026SyRange &&
    effectiveYearSet.length > 0 &&
    Math.max(...effectiveYearSet) <= 2018;

  const has2024To2026Year =
    !isPre2019SyRange &&
    !is2019To2024SyRange &&
    !has2018OrBelowYear &&
    standaloneYears.some((yr) => yr >= 2024 && yr <= 2026);

  const has2019To2023Year =
    !is2024To2026SyRange &&
    !isPre2019SyRange &&
    !has2018OrBelowYear &&
    standaloneYears.some((yr) => yr >= 2019 && yr <= 2023);

  if (is2024To2026SyRange || has2024To2026Year) {
    return [
      'DepEd Order No. 13, s. 2019 ALS K to 12 Curriculum',
      'DepEd Memorandum No. 063, s. 2024',
      'National guidelines, eligibility criteria, required documents, and exam schedules.',
      'DepEd Memorandum No. 063, s. 2024 (2024 Accreditation and Equivalency Test Registration and Administration Guidelines)',
      'DepEd Memorandum No. 100, s. 2025 2025 Accreditation and Equivalency Test Registration and Administration Guidelines',
    ];
  }

  const lowerCurr = curriculumClean.toLowerCase();
  const isExplicitBec =
    lowerCurr.includes('2002') ||
    lowerCurr.includes('basic education curriculum (bec)') ||
    (/\bbec\b/i.test(lowerCurr) && !lowerCurr.includes('k to 12') && !lowerCurr.includes('k-12'));

  if (is2019To2024SyRange || (has2019To2023Year && !isExplicitBec)) {
    return [
      'DepEd Order No. 13, s. 2019 ALS K to 12 Curriculum',
      'DepEd Order No. 013, s. 2019 Policy Guidelines on the Implementation of Enhanced Alternative Learning System (ALS) 2.0',
      'Joint Memorandum DM-OUCI-2021-049 PPA guidelines for SY 2019–2020',
      'DepEd Memorandum No. 022, s. 2023 4-phase assessment structure (Initial Assessment, District Validation, Final Assessment, and Inter-District Revalida)',
    ];
  }

  if (isPre2019SyRange || has2018OrBelowYear || isExplicitBec) {
    return [
      isExplicitBec || !curriculumClean ? '2002 Basic Education Curriculum (BEC)' : curriculumClean,
      'CHED Memorandum Order No. 10, s. 2018',
      'DepEd Order No. 27, s. 2018',
    ];
  }

  return [
    curriculumClean || 'ALS K to 12 Basic Education Curriculum',
    'DepEd Order No. 27, s. 2022',
  ];
}

type PasserSyCohort = 'pre_2019' | 'ppa_2019_2024' | 'ppa_ae_2024_2027';

function resolvePasserSyCohort(passer: PasserDetailedRecord): PasserSyCohort {
  const schoolYear = (passer.schoolYear || '').trim();
  const assessmentDate = (passer.dateOfAssessment || '').trim();
  const curriculumRaw = (passer.curriculum || '').replace(/\s+/g, ' ').trim();
  const lowerCurr = curriculumRaw.toLowerCase();
  const isExplicitBec =
    lowerCurr.includes('2002') ||
    lowerCurr.includes('basic education curriculum (bec)') ||
    (/\bbec\b/i.test(lowerCurr) && !lowerCurr.includes('k to 12') && !lowerCurr.includes('k-12'));

  const syRangePattern = /\b((?:19|20)\d{2})\s*[-–—/]\s*((?:19|20)\d{2})\b/;
  const syRangeMatch = schoolYear.match(syRangePattern) || `${schoolYear} ${assessmentDate}`.match(syRangePattern);
  const syStartYear = syRangeMatch ? Number(syRangeMatch[1]) : null;
  const syEndYear = syRangeMatch ? Number(syRangeMatch[2]) : null;

  if (syStartYear !== null && syEndYear !== null) {
    if (syStartYear <= 2018 && syEndYear <= 2019) {
      return 'pre_2019';
    }
    if (syStartYear >= 2019 && syStartYear <= 2023 && syEndYear <= 2024) {
      return 'ppa_2019_2024';
    }
    if (syStartYear >= 2024) {
      return 'ppa_ae_2024_2027';
    }
  }

  const syOnlyYears = (schoolYear.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);
  const allYears = (`${schoolYear} ${assessmentDate}`.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);
  const effectiveYears = syOnlyYears.length > 0 ? syOnlyYears : allYears;

  if (effectiveYears.length > 0) {
    const maxYear = Math.max(...effectiveYears);
    if (maxYear <= 2018) return 'pre_2019';
    if (maxYear >= 2024) return 'ppa_ae_2024_2027';
    if (maxYear >= 2019 && maxYear <= 2023 && !isExplicitBec) return 'ppa_2019_2024';
  }

  if (isExplicitBec) {
    return 'pre_2019';
  }

  const lowerAssessment = (passer.typeOfAssessment || '').toLowerCase();
  if (lowerAssessment.includes('portfolio') || lowerAssessment.includes('ppa')) {
    return lowerAssessment.includes('test') || lowerAssessment.includes('a&e')
      ? 'ppa_ae_2024_2027'
      : 'ppa_2019_2024';
  }

  return 'ppa_ae_2024_2027';
}

interface CavTextSegment {
  text: string;
  bold?: boolean;
  underline?: boolean;
  mono?: boolean;
}

interface CavDocumentContent {
  introParagraph: CavTextSegment[];
  documentsIntroParagraph: CavTextSegment[];
  submittedDocuments: string[];
  specificallyParagraph: CavTextSegment[];
  issuedParagraph: CavTextSegment[];
}

function buildCavContent(
  passer: PasserDetailedRecord,
  issuedDate: string,
  userDocuments: string[] = []
): CavDocumentContent {
  const cohort = resolvePasserSyCohort(passer);
  const fullName = `${passer.surname || ''}, ${passer.firstName || ''} ${passer.middleName || ''}`.replace(/\s+/g, ' ').trim();
  const lrn = (passer.lrn || '').trim() || 'N/A';
  const program = (passer.programCompleted || '').trim() || 'ALS Secondary Level';
  const curriculum = (passer.curriculum || 'ALS K-to-12 Basic Education Curriculum').replace(/\s+/g, ' ').trim();
  const schoolYear = (passer.schoolYear || '').trim() || 'N/A';
  const placeOfAssessment = (passer.placeOfAssessment || '').trim() || 'Tarlac City';
  const dateOfAssessment = (passer.dateOfAssessment || '').trim() || 'N/A';
  const certNoRaw = (passer.portfolioCertificateNumber || '').trim();
  const hasCertNo = Boolean(certNoRaw) && !/^(non[- ]?ppa|n\/?a|none|-)$/i.test(certNoRaw);
  const issuedTo = (passer.issuedTo || '').trim() || `${passer.firstName || ''} ${passer.surname || ''}`.trim();
  const purpose = (passer.purposeOfRequest || '').trim() || 'official legal and educational purposes';

  const para1Prefix: CavTextSegment[] = [
    { text: 'THIS IS TO CERTIFY that according to the authenticated records on file in this Division Office, ' },
    { text: fullName, bold: true, underline: true },
    { text: ', with Learner Reference Number (LRN) ' },
    { text: lrn, bold: true },
    { text: ',' },
  ];

  const para1Middle: CavTextSegment[] =
    cohort === 'pre_2019'
      ? [
          { text: ' has successfully satisfied all academic requirements and passed the ' },
          { text: 'Accreditation & Equivalency (A&E) Test', bold: true },
          { text: ' of the ' },
        ]
      : cohort === 'ppa_2019_2024'
      ? [
          { text: ' has successfully satisfied all academic and ' },
          { text: 'Presentation Portfolio Assessment (PPA)', bold: true },
          { text: ' requirements of the ' },
        ]
      : [
          { text: ' has successfully satisfied all academic and ' },
          { text: 'Presentation Portfolio Assessment (PPA)', bold: true },
          { text: ' requirements as a prerequisite to registration and passed the ' },
          { text: 'Accreditation & Equivalency (A&E) Test', bold: true },
          { text: ' of the ' },
        ];

  const para1Suffix: CavTextSegment[] = [
    { text: program, bold: true },
    { text: ' under the ' },
    { text: curriculum, bold: true },
    { text: ' for School Year ' },
    { text: schoolYear, bold: true },
    { text: '.' },
  ];

  const documentsIntroParagraph: CavTextSegment[] = [
    {
      text: 'This further certifies that the following documents submitted for authentication and verification are authentic, legitimate, and officially registered in the Schools Division of Tarlac City Master Database of ALS Passers:',
    },
  ];

  const cleanedUserDocs = userDocuments.map((d) => d.trim()).filter(Boolean);
  const defaultCohortDocs =
    cohort === 'pre_2019'
      ? ['Accreditation & Equivalency (A&E) Test Result / Certificate of Rating (COR)']
      : cohort === 'ppa_2019_2024'
      ? ['Presentation Portfolio Assessment (PPA) Certificate']
      : [
          'Accreditation & Equivalency (A&E) Test Result / Certificate of Rating (COR)',
          'Presentation Portfolio Assessment (PPA) Certificate',
        ];
  const submittedDocuments = cleanedUserDocs.length > 0 ? cleanedUserDocs : defaultCohortDocs;

  const specificallyParagraph: CavTextSegment[] =
    cohort === 'pre_2019'
      ? hasCertNo
        ? [
            { text: 'Specifically, the Accreditation & Equivalency (A&E) Test Certificate of Rating (COR) Number ' },
            { text: certNoRaw, bold: true, mono: true },
            { text: ' administered at ' },
            { text: placeOfAssessment, bold: true },
            { text: ' on ' },
            { text: dateOfAssessment, bold: true },
            { text: ' is authentic, legitimate, and officially registered in the Schools Division of Tarlac City Master Database of ALS Passers.' },
          ]
        : [
            { text: 'Specifically, the ' },
            { text: 'Accreditation & Equivalency (A&E) Test and Certificate of Rating (COR)', bold: true },
            { text: ' administered at ' },
            { text: placeOfAssessment, bold: true },
            { text: ' on ' },
            { text: dateOfAssessment, bold: true },
            { text: ' is authentic, legitimate, and officially registered in the Schools Division of Tarlac City Master Database of ALS Passers.' },
          ]
      : cohort === 'ppa_2019_2024'
      ? hasCertNo
        ? [
            { text: 'Specifically, the Presentation Portfolio Assessment (PPA) Certificate Number ' },
            { text: certNoRaw, bold: true, mono: true },
            { text: ' conducted at ' },
            { text: placeOfAssessment, bold: true },
            { text: ' on ' },
            { text: dateOfAssessment, bold: true },
            { text: ' is authentic, legitimate, and officially registered in the Schools Division of Tarlac City Master Database of ALS Passers.' },
          ]
        : [
            { text: 'Specifically, the ' },
            { text: 'Presentation Portfolio Assessment (PPA)', bold: true },
            { text: ' conducted at ' },
            { text: placeOfAssessment, bold: true },
            { text: ' on ' },
            { text: dateOfAssessment, bold: true },
            { text: ' is authentic, legitimate, and officially registered in the Schools Division of Tarlac City Master Database of ALS Passers.' },
          ]
      : hasCertNo
      ? [
          { text: 'Specifically, the Presentation Portfolio Assessment (PPA) and Accreditation & Equivalency (A&E) Test Certificate of Rating (COR) Number ' },
          { text: certNoRaw, bold: true, mono: true },
          { text: ' administered at ' },
          { text: placeOfAssessment, bold: true },
          { text: ' on ' },
          { text: dateOfAssessment, bold: true },
          { text: ' is authentic, legitimate, and officially registered in the Schools Division of Tarlac City Master Database of ALS Passers.' },
        ]
      : [
          { text: 'Specifically, the ' },
          { text: 'Presentation Portfolio Assessment (PPA) and Accreditation & Equivalency (A&E) Test Certificate of Rating (COR)', bold: true },
          { text: ' administered at ' },
          { text: placeOfAssessment, bold: true },
          { text: ' on ' },
          { text: dateOfAssessment, bold: true },
          { text: ' is authentic, legitimate, and officially registered in the Schools Division of Tarlac City Master Database of ALS Passers.' },
        ];

  const issuedParagraph: CavTextSegment[] = [
    { text: 'Issued this ' },
    { text: issuedDate, bold: true },
    { text: ' at Tarlac City Schools Division, Tarlac, Philippines, upon the request of ' },
    { text: issuedTo, bold: true },
    { text: ' for ' },
    { text: purpose, bold: true },
    { text: '.' },
  ];

  return {
    introParagraph: [...para1Prefix, ...para1Middle, ...para1Suffix],
    documentsIntroParagraph,
    submittedDocuments,
    specificallyParagraph,
    issuedParagraph,
  };
}

const ALS_WATERMARK_LOGO_PATH = '/assets/aistudio/ALS-Logo-300x253-removebg-preview-removebg-preview_d2f17150.png';
const DEPED_SEAL_LOGO_PATH = '/assets/aistudio/DepEd_5c753948.png';
const DEPED_FOOTER_LOGO_PATH = '/assets/aistudio/Footer_19d57680.png';

const BASE_REQUESTED_DOCUMENTS = [
  'Verification Slip & Certification',
  'Passers Certificate',
  'ALS Form 5',
  'Certificate of Good Moral',
  'Certificate of Rating (COR)',
  'CAV Certification',
];

const EXCLUDED_REQUESTED_DOCUMENTS = new Set([
  'certificate of passing the als program',
  'good moral character',
]);

const BASE_PURPOSES_OF_REQUEST = [
  'Employment / Further Education',
  'Education',
  'Employment',
  'Authentication',
  'Certification',
  'Verification',
  'Records',
  'Blue Ribbon/Red Ribbon for International Use',
  'Others, pls specify:',
];

async function createQrCodePngDataUrl(value: string): Promise<string | null> {
  try {
    return await QRCode.toDataURL(value || 'TCSD-ALS-VERIFIED', {
      errorCorrectionLevel: 'M',
      width: 240,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
  } catch {
    return null;
  }
}

function createOldEnglishTextPngDataUrl(
  text: string,
  fontSizePx: number,
  color: string
): { dataUrl: string; width: number; height: number } | null {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const fontSpec = `${fontSizePx}px "Old English Text MT", "Old English MT", "UnifrakturMaguntia", serif`;
    ctx.font = fontSpec;
    const metrics = ctx.measureText(text);
    const padX = Math.ceil(fontSizePx * 0.4);
    const padY = Math.ceil(fontSizePx * 0.35);
    canvas.width = Math.max(10, Math.ceil(metrics.width + padX * 2));
    canvas.height = Math.max(10, Math.ceil(fontSizePx * 1.35 + padY));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = fontSpec;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}

function RealQrCodeImg({ value }: { value: string }) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    createQrCodePngDataUrl(value).then((url) => {
      if (active) {
        setQrDataUrl(url || '');
      }
    });
    return () => {
      active = false;
    };
  }, [value]);

  if (!qrDataUrl) {
    return null;
  }

  return (
    <div className="bg-white border border-slate-200 rounded-md p-1 inline-flex items-center justify-center shadow-2xs">
      <img
        src={qrDataUrl}
        alt={`Official verification QR code for ${value}`}
        title={value}
        className="w-14 h-14 block object-contain"
      />
    </div>
  );
}

interface TcsdAlsVerificationAndCertificationViewProps {
  passerList: PasserDetailedRecord[];
  learningCenters?: LearningCenter[];
  onNavigateToTable?: () => void;
  onSyncFromSheet?: () => Promise<PasserDetailedRecord[] | null | void> | void;
  isSyncing?: boolean;
  onUpdatePasserBirthdate?: (passer: PasserDetailedRecord, birthdate: string) => Promise<boolean> | boolean;
  initialSearchQuery?: string;
  initialSelectedPasser?: PasserDetailedRecord | null;
}

export function TcsdAlsVerificationAndCertificationView({
  passerList,
  learningCenters = [],
  onNavigateToTable,
  onSyncFromSheet,
  isSyncing: externalSyncing = false,
  onUpdatePasserBirthdate,
  initialSearchQuery = '',
  initialSelectedPasser = null
}: TcsdAlsVerificationAndCertificationViewProps) {
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery || '');
  const [selectedPasserId, setSelectedPasserId] = useState<string>(initialSelectedPasser?.recordId || '');
  const [documentType, setDocumentType] = useState<'verification_slip' | 'cav_certification' | 'certified_true_copy'>('verification_slip');
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [selectedRequestedDocuments, setSelectedRequestedDocuments] = useState<string[]>(['Verification Slip & Certification']);
  const [isReqDocDropdownOpen, setIsReqDocDropdownOpen] = useState<boolean>(false);
  const reqDocDropdownRef = useRef<HTMLDivElement>(null);
  const [selectedPurposeOfRequest, setSelectedPurposeOfRequest] = useState<string>('Employment / Further Education');
  const [customPurposeText, setCustomPurposeText] = useState<string>('');
  const [dateIssuedInput, setDateIssuedInput] = useState<string>(() => getLocalTodayIsoDate());
  const [dateOfBirthInput, setDateOfBirthInput] = useState<string>('');
  const [ctcDocumentReferenceInput, setCtcDocumentReferenceInput] = useState<string>('');
  const [ctcOriginalDocTitleInput, setCtcOriginalDocTitleInput] = useState<string>('');
  const [cavDoc1Input, setCavDoc1Input] = useState<string>('');
  const [cavDoc2Input, setCavDoc2Input] = useState<string>('');
  const [cavDoc3Input, setCavDoc3Input] = useState<string>('');
  const [syncedPasserOverrides, setSyncedPasserOverrides] = useState<Record<string, PasserDetailedRecord>>({});
  const [isLocalSyncing, setIsLocalSyncing] = useState<boolean>(false);
  const [isSavingBirthdate, setIsSavingBirthdate] = useState<boolean>(false);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [showPrintOutputModal, setShowPrintOutputModal] = useState<boolean>(false);
  const [printOutputHtml, setPrintOutputHtml] = useState<string>('');
  const [printStatus, setPrintStatus] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);
  const watermarkPngRef = useRef<{ dataUrl: string; width: number; height: number } | null>(null);
  const depedSealPngRef = useRef<{ dataUrl: string; width: number; height: number } | null>(null);
  const footerPngRef = useRef<{ dataUrl: string; width: number; height: number } | null>(null);

  useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
    }
    if (initialSelectedPasser?.recordId) {
      setSelectedPasserId(initialSelectedPasser.recordId);
    } else if (!initialSearchQuery) {
      setSelectedPasserId('');
    }
  }, [initialSearchQuery, initialSelectedPasser?.recordId]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 300;
        canvas.height = img.naturalHeight || 253;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 0.08;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        watermarkPngRef.current = {
          dataUrl: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height,
        };
      } catch {
        // Ignore watermark preload failure
      }
    };
    img.src = ALS_WATERMARK_LOGO_PATH;

    const sealImg = new Image();
    sealImg.crossOrigin = 'anonymous';
    sealImg.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = sealImg.naturalWidth || 256;
        canvas.height = sealImg.naturalHeight || 256;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(sealImg, 0, 0, canvas.width, canvas.height);
        depedSealPngRef.current = {
          dataUrl: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height,
        };
      } catch {
        // Ignore DepEd seal preload failure
      }
    };
    sealImg.src = DEPED_SEAL_LOGO_PATH;

    const footerImg = new Image();
    footerImg.crossOrigin = 'anonymous';
    footerImg.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = footerImg.naturalWidth || 1200;
        canvas.height = footerImg.naturalHeight || 110;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(footerImg, 0, 0, canvas.width, canvas.height);
        footerPngRef.current = {
          dataUrl: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height,
        };
      } catch {
        // Ignore footer image preload failure
      }
    };
    footerImg.src = DEPED_FOOTER_LOGO_PATH;
  }, []);

  const showPrintNotice = (text: string, type: 'success' | 'info' | 'error' = 'info') => {
    setPrintStatus({ text, type });
    window.setTimeout(() => {
      setPrintStatus((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  // Filtered search candidates (supports "Surname, First Name, Middle Name" as well as LRN, barcode, or certificate number)
  const filteredCandidates = useMemo(() => {
    if (!searchQuery.trim()) return passerList.slice(0, 12);
    const raw = searchQuery.toLowerCase().trim();

    if (raw.includes(',')) {
      const parts = raw.split(',').map(part => part.trim());
      const qSurname = parts[0] || '';
      const qFirst = parts[1] || '';
      const qMiddle = parts[2] || '';

      return passerList
        .filter(p => {
          const surname = (p.surname || '').toLowerCase();
          const firstName = (p.firstName || '').toLowerCase();
          const middleName = (p.middleName || '').toLowerCase();
          const firstAndMiddle = `${firstName} ${middleName}`.trim();

          const matchSurname = !qSurname || surname.includes(qSurname);
          const matchFirst = !qFirst || (qMiddle ? firstName.includes(qFirst) : (firstName.includes(qFirst) || firstAndMiddle.includes(qFirst)));
          const matchMiddle = !qMiddle || middleName.includes(qMiddle);
          return matchSurname && matchFirst && matchMiddle;
        })
        .slice(0, 25);
    }

    const tokens = raw.split(/\s+/).filter(Boolean);
    return passerList
      .filter(p => {
        const surname = (p.surname || '').toLowerCase();
        const firstName = (p.firstName || '').toLowerCase();
        const middleName = (p.middleName || '').toLowerCase();
        const combinedName = `${surname} ${firstName} ${middleName}`.trim();

        const matchesAllTokens = tokens.length > 0 && tokens.every(t => combinedName.includes(t));
        const matchesIdField =
          (p.lrn || '').toLowerCase().includes(raw) ||
          (p.qrCode || p.barcode || '').toLowerCase().includes(raw) ||
          (p.portfolioCertificateNumber || '').toLowerCase().includes(raw) ||
          (p.recordId || '').toLowerCase().includes(raw);

        return matchesAllTokens || matchesIdField;
      })
      .slice(0, 25);
  }, [passerList, searchQuery]);

  // Selected Passer Record (enriched with any freshly synced override)
  const rawActivePasser: PasserDetailedRecord | null = useMemo(() => {
    if (selectedPasserId) {
      const foundInFiltered = filteredCandidates.find(p => p.recordId === selectedPasserId);
      if (foundInFiltered) return foundInFiltered;
      const found = passerList.find(p => p.recordId === selectedPasserId);
      if (found) return found;
    }
    if (filteredCandidates.length > 0) return filteredCandidates[0];
    return passerList.length > 0 ? passerList[0] : null;
  }, [passerList, selectedPasserId, filteredCandidates]);

  const activePasser: PasserDetailedRecord | null = useMemo(() => {
    if (!rawActivePasser) return null;
    const override = syncedPasserOverrides[rawActivePasser.recordId];
    return override ? { ...rawActivePasser, ...override } : rawActivePasser;
  }, [rawActivePasser, syncedPasserOverrides]);

  const { sheetQrCode: resolvedSheetQrCode, qrPayload: resolvedQrCodeValue } = useMemo(
    () => resolvePasserQrCode(activePasser),
    [activePasser]
  );

  const requestedDocumentOptions = useMemo(() => {
    const set = new Set<string>(BASE_REQUESTED_DOCUMENTS);
    passerList.forEach(p => {
      const val = (p.requestedDocument || '').trim();
      if (!val) return;
      val.split(/,\s*/).forEach(part => {
        const cleaned = part.trim();
        if (cleaned && !EXCLUDED_REQUESTED_DOCUMENTS.has(cleaned.toLowerCase())) {
          set.add(cleaned);
        }
      });
    });
    return Array.from(set);
  }, [passerList]);

  const purposeOfRequestOptions = useMemo(() => {
    const set = new Set<string>(BASE_PURPOSES_OF_REQUEST);
    passerList.forEach(p => {
      const val = (p.purposeOfRequest || '').trim();
      if (val) set.add(val);
    });
    return Array.from(set);
  }, [passerList]);

  useEffect(() => {
    if (!isReqDocDropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (reqDocDropdownRef.current && !reqDocDropdownRef.current.contains(event.target as Node)) {
        setIsReqDocDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsReqDocDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isReqDocDropdownOpen]);

  useEffect(() => {
    if (!activePasser) return;
    const rawDoc = activePasser.requestedDocument?.trim() || '';
    const parsedDocs = rawDoc
      ? rawDoc
          .split(/,\s*/)
          .map((item) => item.trim())
          .filter((item) => Boolean(item) && !EXCLUDED_REQUESTED_DOCUMENTS.has(item.toLowerCase()))
      : [];
    setSelectedRequestedDocuments(parsedDocs.length > 0 ? parsedDocs : ['Verification Slip & Certification']);
    setIsReqDocDropdownOpen(false);
    setSelectedPurposeOfRequest(activePasser.purposeOfRequest?.trim() || 'Employment / Further Education');
    setCustomPurposeText('');
    setCtcDocumentReferenceInput('');
    setCtcOriginalDocTitleInput('');
    setCavDoc1Input('');
    setCavDoc2Input('');
    setCavDoc3Input('');
  }, [activePasser?.recordId]);

  useEffect(() => {
    if (!activePasser) {
      setDateOfBirthInput('');
      return;
    }
    setDateOfBirthInput(activePasser.birthdate?.trim() || '');
  }, [activePasser?.recordId, activePasser?.birthdate]);

  const rawActiveDoc = (activePasser?.requestedDocument || '').trim();
  const filteredActiveDocs = rawActiveDoc
    ? rawActiveDoc
        .split(/,\s*/)
        .map((item) => item.trim())
        .filter((item) => Boolean(item) && !EXCLUDED_REQUESTED_DOCUMENTS.has(item.toLowerCase()))
    : [];
  const safeActiveDoc =
    filteredActiveDocs.length > 0 ? filteredActiveDocs.join(', ') : 'Verification Slip & Certification';
  const effectiveRequestedDocument =
    selectedRequestedDocuments.length > 0 ? selectedRequestedDocuments.join(', ') : safeActiveDoc;

  const toggleRequestedDocumentOption = (option: string) => {
    setSelectedRequestedDocuments((prev) =>
      prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option]
    );
  };
  const effectivePurposeOfRequest =
    selectedPurposeOfRequest === 'Others, pls specify:' && customPurposeText.trim()
      ? customPurposeText.trim()
      : selectedPurposeOfRequest || activePasser?.purposeOfRequest || 'Employment / Further Education';
  const effectiveDateIssued = formatIssuedDateLabel(dateIssuedInput);
  const effectiveBirthdate = dateOfBirthInput.trim() || activePasser?.birthdate?.trim() || 'Not Indicated';
  const effectiveCtcDocumentReference =
    ctcDocumentReferenceInput.trim() ||
    `${effectiveRequestedDocument} (Portfolio / COR Reference No. ${activePasser?.portfolioCertificateNumber || 'N/A'})`;
  const effectiveCtcOriginalDocTitle =
    ctcOriginalDocTitleInput.trim() ||
    ctcDocumentReferenceInput.trim() ||
    `${effectiveRequestedDocument} (Original Record on File)`;

  const handleSyncBirthdateFromSheet = async () => {
    setIsLocalSyncing(true);
    try {
      let freshRecords: PasserDetailedRecord[] | null = null;
      if (onSyncFromSheet) {
        const result = await onSyncFromSheet();
        if (Array.isArray(result)) {
          freshRecords = result;
        }
      }

      if (!freshRecords) {
        const res = await fetch(`/api/passers/fetch?_=${Date.now()}`);
        if (res.ok) {
          const payload = await res.json();
          if (payload.success && Array.isArray(payload.records)) {
            freshRecords = payload.records;
          }
        }
      }

      if (freshRecords && activePasser) {
        const freshMatch = freshRecords.find((r: PasserDetailedRecord) =>
          (activePasser.recordId && r.recordId === activePasser.recordId) ||
          (activePasser.lrn && r.lrn === activePasser.lrn && r.surname?.toLowerCase() === activePasser.surname?.toLowerCase()) ||
          (r.surname?.toLowerCase() === activePasser.surname?.toLowerCase() && r.firstName?.toLowerCase() === activePasser.firstName?.toLowerCase())
        );
        if (freshMatch) {
          setSyncedPasserOverrides((prev) => ({
            ...prev,
            [activePasser.recordId]: freshMatch,
          }));
          setDateOfBirthInput(freshMatch.birthdate?.trim() || '');
          showPrintNotice(
            freshMatch.birthdate
              ? `Synced latest Date of Birth (${freshMatch.birthdate}) from Registry & Google Sheet.`
              : 'Synced with Registry & Google Sheet (Birthdate is currently blank for this record).',
            'success'
          );
          return;
        }
      }
      showPrintNotice('Synchronized with Registry & Google Sheet.', 'success');
    } catch {
      showPrintNotice('Unable to reach Google Sheet right now; showing cached Registry data.', 'error');
    } finally {
      setIsLocalSyncing(false);
    }
  };

  const handleSaveBirthdateUpdate = async () => {
    if (!activePasser) return;
    const trimmed = dateOfBirthInput.trim();
    setIsSavingBirthdate(true);
    try {
      setSyncedPasserOverrides((prev) => ({
        ...prev,
        [activePasser.recordId]: { ...activePasser, birthdate: trimmed },
      }));
      if (onUpdatePasserBirthdate) {
        const ok = await onUpdatePasserBirthdate(activePasser, trimmed);
        if (ok) {
          showPrintNotice(`Date of Birth updated to "${trimmed || 'Not Indicated'}" and synced.`, 'success');
        }
      } else {
        const res = await fetch('/api/passers/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...activePasser, birthdate: trimmed }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to update Date of Birth.');
        }
        showPrintNotice(`Date of Birth saved to Registry (${trimmed || 'Not Indicated'}).`, 'success');
      }
    } catch (err: any) {
      showPrintNotice(err?.message || 'Failed to update Date of Birth.', 'error');
    } finally {
      setIsSavingBirthdate(false);
    }
  };

  const buildPrintableDocumentHtml = async (passer: PasserDetailedRecord): Promise<string> => {
    const completeName = `${passer.surname || ''}, ${passer.firstName || ''} ${passer.middleName || ''}${passer.middleInitial ? ` (${passer.middleInitial})` : ''}`.replace(/\s+/g, ' ').trim();
    const recordId = passer.recordId || 'REC-TCSD-ALS';
    const dcn = passer.documentControlNo || 'DCN-VERIFIED';
    const { sheetQrCode, qrPayload: qrCodeValue } = resolvePasserQrCode(passer);
    const qrCodePng = await createQrCodePngDataUrl(qrCodeValue);
    const verifiedBy = formatVerifierName(passer.verifiedBy);
    const issuedDate = effectiveDateIssued;

    const depedLogoSrc = typeof window !== 'undefined' ? `${window.location.origin}${DEPED_SEAL_LOGO_PATH}` : DEPED_SEAL_LOGO_PATH;
    const footerLogoSrc = typeof window !== 'undefined' ? `${window.location.origin}${DEPED_FOOTER_LOGO_PATH}` : DEPED_FOOTER_LOGO_PATH;
    const headerHtml = `
      <div class="doc-header">
        <img class="deped-logo" src="${depedLogoSrc}" alt="Department of Education Official Seal" />
        <div class="rep">Republic of the Philippines</div>
        <div class="deped">Department of Education</div>
        <div class="region">Region III &bull; Central Luzon</div>
        <div class="division">Tarlac City Schools Division</div>
        <div class="cid">Curriculum Implementation Division (CID) &bull; Alternative Learning System</div>
      </div>
    `;

    const bodyHtml = documentType === 'verification_slip'
      ? `
        <div class="doc-title-block">
          <h1>Official ALS Rating &amp; Completion Verification Slip</h1>
          <p>Pursuant to DepEd Order No. 27, s. 2022 &bull; Alternative Learning System (ALS) Certification Guidelines</p>
        </div>

        <div class="ribbon">
          <div class="ribbon-item">
            <strong>${escapeHtml(recordId)}</strong>
          </div>
          <div class="ribbon-qr">
            ${
              sheetQrCode
                ? `<div class="qr-meta">
                    <span class="lbl">QR Code</span>
                    <strong>${escapeHtml(sheetQrCode)}</strong>
                  </div>`
                : ''
            }
            ${qrCodePng ? `<img class="qr-img" src="${qrCodePng}" alt="Official verification QR code" />` : ''}
          </div>
        </div>

        <div class="panel">
          <div class="sec-head">
            <span>I. Learner Identification</span>
            <span class="badge-green">Identity Verified</span>
          </div>
          <div class="grid-2">
            <div class="cell">
              <div class="field">
                <span class="flbl">Complete Name</span>
                <div class="fval name-val">${escapeHtml(completeName)}</div>
              </div>
              <div class="subgrid-2">
                <div class="field">
                  <span class="flbl">Learner Reference No.</span>
                  <div class="fval mono">${escapeHtml(passer.lrn || 'N/A')}</div>
                </div>
                <div class="field">
                  <span class="flbl">Gender</span>
                  <div class="fval">${escapeHtml(passer.gender || 'N/A')}</div>
                </div>
              </div>
            </div>
            <div class="cell">
              <div class="field">
                <span class="flbl">Date of Birth</span>
                <div class="fval">${escapeHtml(effectiveBirthdate)}</div>
              </div>
              <div class="field">
                <span class="flbl">Curriculum Framework</span>
                <div class="fval">${escapeHtml(passer.curriculum || 'ALS K-to-12 Basic Education Curriculum')}</div>
              </div>
            </div>
          </div>

          <div class="sec-head">
            <span>II. Academic Program &amp; Assessment Records</span>
            <span class="badge-blue">Official Division Pass Record</span>
          </div>
          <div class="grid-2">
            <div class="cell">
              <div class="field">
                <span class="flbl">Program Completed</span>
                <div class="fval strong-blue">${escapeHtml(passer.programCompleted || 'ALS Secondary Level')}</div>
              </div>
              <div class="field">
                <span class="flbl">School Year</span>
                <div class="fval bold">${escapeHtml(passer.schoolYear || 'N/A')}</div>
              </div>
              <div class="field">
                <span class="flbl">Type of Assessment</span>
                <div class="fval">${escapeHtml(passer.typeOfAssessment || 'Accreditation & Equivalency Test')}</div>
              </div>
            </div>
            <div class="cell">
              <div class="field">
                <span class="flbl">Portfolio Certificate No.</span>
                <div class="fval mono bold">${escapeHtml(passer.portfolioCertificateNumber || 'N/A')}</div>
              </div>
              <div class="field">
                <span class="flbl">Community Learning Center</span>
                <div class="fval">${escapeHtml(passer.communityLearningCenter || 'Tarlac City CLC')}</div>
              </div>
              <div class="field">
                <span class="flbl">Assessment Venue &amp; Date</span>
                <div class="fval">${escapeHtml(passer.placeOfAssessment || 'Tarlac City')} &bull; ${escapeHtml(passer.dateOfAssessment || 'N/A')}</div>
              </div>
            </div>
          </div>

          <div class="sec-head">
            <span>III. Request Purpose &amp; Issuance Particulars</span>
          </div>
          <div class="grid-3">
            <div class="field">
              <span class="flbl">Requested Document</span>
              <div class="fval bold">${escapeHtml(effectiveRequestedDocument)}</div>
            </div>
            <div class="field">
              <span class="flbl">Purpose of Request</span>
              <div class="fval">${escapeHtml(effectivePurposeOfRequest)}</div>
            </div>
            <div class="field">
              <span class="flbl">Official Remarks</span>
              <div class="fval remark-green">&#10003; ${escapeHtml(passer.remarks || 'Certified Passer')}</div>
            </div>
          </div>
        </div>

        <div class="cert-statement">
          This is to certify that, based on the official records of the
          <strong>Schools Division Office of Tarlac City &ndash; Curriculum Implementation Division (Alternative Learning System Unit)</strong>
          and pursuant to existing DepEd ALS Guidelines, the learner named herein has successfully satisfied all program requirements and passed the
          <strong>${escapeHtml(resolveProgramCertificationLabel(passer.programCompleted))}</strong>.
        </div>

        <div class="cert-reference">
          ${resolveReferenceDetails(passer)
            .map((line, idx) =>
              idx === 0
                ? `<div><span class="ref-title">Reference :</span> ${escapeHtml(line)}</div>`
                : `<div>${escapeHtml(line)}</div>`
            )
            .join('')}
        </div>

        <div class="cert-date-issued">
          <span class="ref-title">Date Issued :</span> ${escapeHtml(effectiveDateIssued)}
        </div>

        <div class="signatures single-sig">
          <div class="sig-box">
            <div class="verified-lbl">Verified by:</div>
            <div class="sig-line preserve-case">${escapeHtml(verifiedBy)}</div>
            <div class="sig-role">Education Program Specialist II - ALS</div>
          </div>
        </div>
      `
      : documentType === 'certified_true_copy'
      ? `
        <div class="doc-title-block">
          <h1>Certified True Copy</h1>
          <p>Official Records Authentication &bull; Alternative Learning System (ALS) Division Archive</p>
        </div>

        <div class="ribbon">
          <div class="ribbon-item">
            <span class="lbl">Record ID / LRN</span>
            <strong>${escapeHtml(recordId)} &bull; ${escapeHtml(passer.lrn || 'N/A')}</strong>
          </div>
          <div class="ribbon-qr">
            ${
              sheetQrCode
                ? `<div class="qr-meta">
                    <span class="lbl">QR Code</span>
                    <strong>${escapeHtml(sheetQrCode)}</strong>
                  </div>`
                : ''
            }
            ${qrCodePng ? `<img class="qr-img" src="${qrCodePng}" alt="Official verification QR code" />` : ''}
          </div>
          <div class="ribbon-item right">
            <span class="lbl">Document Control No.</span>
            <strong class="dcn">${escapeHtml(dcn)}</strong>
          </div>
        </div>

        <div class="cav-body ctc-body">
          <p><strong>TO WHOM IT MAY CONCERN:</strong></p>
          <p>
            THIS IS TO CERTIFY that the attached copy of the
            <strong>${escapeHtml(
              ctcDocumentReferenceInput.trim() ||
                `${effectiveRequestedDocument} (Portfolio / COR Reference No. ${passer.portfolioCertificateNumber || 'N/A'})`
            )}</strong>
            in favor of
            <strong class="u-name">${escapeHtml(completeName.toUpperCase())}</strong>,
            with Learner Reference Number (LRN) <strong class="mono">${escapeHtml(passer.lrn || 'N/A')}</strong>,
            who successfully satisfied all program requirements for the
            <strong>${escapeHtml(resolveCtcProgramLabel(passer.programCompleted))}</strong>
            under the <strong>${escapeHtml(passer.curriculum || 'ALS K to 12 Basic Education Curriculum')}</strong>
            for School Year <strong>${escapeHtml(passer.schoolYear || 'N/A')}</strong>
            and passed the <strong>${escapeHtml(formatCtcAssessmentLabel(passer.typeOfAssessment))}</strong>
            administered at <strong>${escapeHtml(passer.placeOfAssessment || 'Tarlac City')}</strong>
            on <strong>${escapeHtml(passer.dateOfAssessment || 'N/A')}</strong>,
            is a <strong>CERTIFIED TRUE AND EXACT COPY</strong> of the official record on file at the
            <strong>Schools Division Office of Tarlac City &ndash; Curriculum Implementation Division (Alternative Learning System Unit)</strong>.
          </p>
          <p>
            Issued this <strong>${escapeHtml(issuedDate)}</strong> at Tarlac City, Philippines, upon request for
            <strong>${escapeHtml(effectivePurposeOfRequest)}</strong> and for whatever official or legal purpose it may serve.
          </p>
        </div>

        <div class="panel ctc-summary">
          <div class="sec-head">
            <span>Authenticated Record Summary &amp; Issuance Details</span>
            <span class="badge-green">&#10003; Original Verified on File</span>
          </div>
          <table class="ctc-table">
            <thead>
              <tr>
                <th style="width: 38%;">Item</th>
                <th style="width: 62%;">Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="ctc-item-cell">Original Verified on File</td>
                <td class="ctc-val-cell bold">${escapeHtml(
                  ctcOriginalDocTitleInput.trim() ||
                    ctcDocumentReferenceInput.trim() ||
                    `${effectiveRequestedDocument} (Original Record on File)`
                )}</td>
              </tr>
              <tr>
                <td class="ctc-item-cell">Community Learning Center</td>
                <td class="ctc-val-cell">${escapeHtml(passer.communityLearningCenter || 'Tarlac City Community Learning Center')}</td>
              </tr>
              <tr>
                <td class="ctc-item-cell">Official Remarks</td>
                <td class="ctc-val-cell remark-green">&#10003; ${escapeHtml(passer.remarks || 'Passed')}</td>
              </tr>
              <tr>
                <td class="ctc-item-cell">Policy Reference</td>
                <td class="ctc-val-cell">${escapeHtml(resolveReferenceDetails(passer)[0] || 'DepEd Order No. 27, s. 2022')}</td>
              </tr>
              <tr>
                <td class="ctc-item-cell">Date Issued</td>
                <td class="ctc-val-cell bold">${escapeHtml(issuedDate)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="signatures cav-sig ctc-sig">
          <div class="sig-box">
            <div class="ctc-stamp-box">
              <div class="ctc-stamp-title">CERTIFIED TRUE COPY</div>
              <div class="ctc-stamp-sub">From Original Record on File</div>
              <div class="ctc-stamp-unit">SDO Tarlac City &bull; CID-ALS Unit</div>
              <div class="ctrl-mono">${escapeHtml(formatTcsdDivisionCode(passer.recordId))}</div>
            </div>
          </div>
          <div class="sig-box">
            <div class="verified-lbl">Certified &amp; Verified Correct:</div>
            <div class="sig-line preserve-case">${escapeHtml(verifiedBy)}</div>
            <div class="sig-role">Education Program Specialist II - ALS</div>
            <div class="sig-sub">Tarlac City Schools Division</div>
          </div>
        </div>
      `
      : `
        <div class="doc-title-block">
          <h1>Certificate of Authentication and Verification (CAV)</h1>
          <p>Division Certification Series &bull; Alternative Learning System Program Passer</p>
        </div>

        <div class="cav-body">
          <p><strong>TO WHOM IT MAY CONCERN:</strong></p>
          ${(() => {
            const cav = buildCavContent(passer, issuedDate, [cavDoc1Input, cavDoc2Input, cavDoc3Input]);
            const renderSegments = (segments: CavTextSegment[]) =>
              segments
                .map((seg) => {
                  const safeText = escapeHtml(seg.text);
                  if (seg.underline) return `<strong class="u-name">${safeText}</strong>`;
                  if (seg.mono) return `<strong class="mono">${safeText}</strong>`;
                  if (seg.bold) return `<strong>${safeText}</strong>`;
                  return safeText;
                })
                .join('');
            const docsHtml = cav.submittedDocuments
              .map((docTitle) => `<p class="cav-doc-item">&bull; ${escapeHtml(docTitle)}</p>`)
              .join('');
            return `
              <p class="cav-para">${renderSegments(cav.introParagraph)}</p>
              <p class="cav-para">${renderSegments(cav.documentsIntroParagraph)}</p>
              <div class="cav-doc-list">${docsHtml}</div>
              <p class="cav-para">${renderSegments(cav.specificallyParagraph)}</p>
              <p class="cav-para">${renderSegments(cav.issuedParagraph)}</p>
            `;
          })()}
        </div>

        <div class="signatures cav-sig">
          <div class="sig-box">
            <div class="seal-circle">Official Dry Seal</div>
            <div class="ctrl-mono">${escapeHtml(formatTcsdDivisionCode(passer.recordId))}</div>
          </div>
          <div class="sig-box">
            <div class="sig-line preserve-case">MELISSA S. SANCHEZ, PhD, CESO VI</div>
            <div class="sig-role">Assistant Schools Division Superintendent</div>
            <div class="sig-role">Officer In-charge</div>
            <div class="sig-sub">Office of the Schools Division Superintendent</div>
          </div>
        </div>
      `;

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(
    documentType === 'verification_slip'
      ? `ALS_Verification_Slip_${recordId}`
      : documentType === 'certified_true_copy'
      ? `ALS_Certified_True_Copy_${recordId}`
      : `ALS_CAV_Certificate_${recordId}`
  )}</title>
  <link href="https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: ${documentType === 'verification_slip' ? '0.3cm 12mm 12mm 12mm' : '12mm'}; }
    *, *::before, *::after { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 0; background: #ffffff; color: #0f172a; font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.4; }
    .sheet { position: relative; display: flex; flex-direction: column; width: 100%; max-width: 186mm; min-height: ${documentType === 'verification_slip' ? '268mm' : '262mm'}; margin: 0 auto; padding: ${documentType === 'verification_slip' ? '0.3cm 0 2mm 0' : '4mm 0 2mm 0'}; overflow: hidden; }
    @media print { .sheet { padding-top: ${documentType === 'verification_slip' ? '0' : '4mm'}; } }
    .watermark-layer { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 0; }
    .watermark-layer img { width: 300px; max-width: 65%; height: auto; opacity: 0.08; }
    .sheet-content { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
    .sheet-main { width: 100%; }
    .doc-footer { margin-top: 12px; width: 100%; }
    .doc-footer img { width: 100%; height: auto; display: block; }
    .doc-header { text-align: center; padding-bottom: 10px; border-bottom: 2px solid #0f172a; font-family: Georgia, "Times New Roman", serif; line-height: 1.15; }
    .doc-header .deped-logo { width: 64px; height: 64px; object-fit: contain; display: block; margin: 0 auto 4px; }
    .doc-header .rep { font-family: "Old English Text MT", "Old English MT", "UnifrakturMaguntia", serif; font-size: 13px; color: #1e293b; letter-spacing: normal; text-transform: none; line-height: 1.1; margin: 0; }
    .doc-header .deped { font-family: "Old English Text MT", "Old English MT", "UnifrakturMaguntia", serif; font-size: 20px; font-weight: 400; color: #0f172a; letter-spacing: normal; text-transform: none; margin-top: 0; line-height: 1.1; }
    .doc-header .region { font-size: 11px; color: #334155; margin-top: 0; line-height: 1.2; }
    .doc-header .division { font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 0; line-height: 1.2; }
    .doc-header .cid { font-size: 11px; color: #334155; margin-top: 0; line-height: 1.2; }
    .doc-title-block { text-align: center; margin: 18px 0 14px; font-family: Georgia, "Times New Roman", serif; }
    .doc-title-block h1 { margin: 0; font-size: 16px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.03em; color: #0f172a; }
    .doc-title-block p { margin: 4px 0 0; font-size: 10.5px; color: #64748b; font-style: italic; }
    .ribbon { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; background: rgba(248, 250, 252, 0.92); border: 1px solid #cbd5e1; border-radius: 8px; margin-bottom: 14px; }
    .ribbon-item { font-family: "Courier New", monospace; font-size: 10.5px; }
    .ribbon-item.right { text-align: right; }
    .ribbon-item .lbl { display: block; font-size: 9px; color: #64748b; text-transform: uppercase; }
    .ribbon-item strong { color: #0f172a; font-size: 11px; }
    .ribbon-item strong.dcn { color: #1e3a8a; }
    .ribbon-qr { display: flex; align-items: center; gap: 8px; }
    .ribbon-qr .qr-meta { font-family: "Courier New", monospace; font-size: 10px; text-align: right; }
    .ribbon-qr .qr-meta .lbl { display: block; font-size: 8.5px; color: #64748b; text-transform: uppercase; }
    .ribbon-qr .qr-meta strong { color: #0f172a; font-size: 10.5px; }
    .ribbon-qr .qr-img { width: 52px; height: 52px; display: block; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 3px; object-fit: contain; }
    .panel { border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; background: rgba(255, 255, 255, 0.72); }
    .sec-head { background: rgba(241, 245, 249, 0.92); padding: 7px 12px; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #1e293b; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; display: flex; justify-content: space-between; align-items: center; }
    .sec-head:first-child { border-top: none; }
    .badge-green { color: #047857; text-transform: none; font-weight: 600; }
    .badge-blue { color: #1e3a8a; text-transform: none; font-weight: 600; }
    .grid-2 { display: table; width: 100%; table-layout: fixed; }
    .grid-2 .cell { display: table-cell; width: 50%; padding: 11px 12px; vertical-align: top; }
    .grid-2 .cell + .cell { border-left: 1px solid #e2e8f0; }
    .subgrid-2 { display: table; width: 100%; table-layout: fixed; margin-top: 6px; }
    .subgrid-2 > .field { display: table-cell; width: 50%; vertical-align: top; padding-right: 6px; }
    .grid-3 { display: table; width: 100%; table-layout: fixed; padding: 11px 12px; }
    .grid-3 > .field { display: table-cell; width: 33.33%; vertical-align: top; padding-right: 8px; }
    .field { margin-bottom: 7px; }
    .field:last-child { margin-bottom: 0; }
    .flbl { display: block; font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 1px; }
    .fval { font-size: 11px; color: #0f172a; }
    .name-val { font-size: 13.5px; font-weight: 700; }
    .mono { font-family: "Courier New", monospace; }
    .bold { font-weight: 700; }
    .strong-blue { font-size: 12px; font-weight: 700; color: #172554; }
    .remark-green { font-weight: 700; color: #065f46; }
    .cert-statement { margin: 18px 4px 6px; padding: 10px 14px; font-family: Georgia, "Times New Roman", serif; font-size: 11px; line-height: 1.6; color: #1e293b; text-align: justify; background: rgba(248, 250, 252, 0.78); border-left: 3px solid #1e3a8a; border-radius: 4px; }
    .cert-reference { margin: 8px 6px 4px; text-align: left; font-family: Georgia, "Times New Roman", serif; font-size: 10px; line-height: 1.4; color: #334155; }
    .cert-reference .ref-title { font-weight: 700; color: #0f172a; }
    .cert-date-issued { margin: 4px 6px 2px; text-align: left; font-family: Georgia, "Times New Roman", serif; font-size: 10px; line-height: 1.4; color: #334155; }
    .cert-date-issued .ref-title { font-weight: 700; color: #0f172a; }
    .signatures { display: table; width: 100%; table-layout: fixed; margin-top: 20px; }
    .signatures.single-sig { width: 52%; margin-left: auto; margin-right: auto; }
    .sig-box { display: table-cell; width: 50%; text-align: center; vertical-align: bottom; padding: 0 18px; }
    .verified-lbl { font-size: 10.5px; font-weight: 600; color: #475569; margin-bottom: 18px; text-align: center; }
    .sig-line { font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1.5px solid #0f172a; padding-bottom: 4px; margin-bottom: 4px; font-size: 11px; }
    .sig-line.preserve-case { text-transform: none; letter-spacing: 0.02em; }
    .sig-role { font-size: 10px; color: #334155; }
    .sig-sub { font-size: 9.5px; color: #64748b; }
    .cav-body { font-family: Georgia, "Times New Roman", serif; font-size: 11.5px; line-height: 1.65; text-align: justify; margin-top: 14px; }
    .cav-body p { margin: 0 0 11px; }
    .cav-body p.cav-para { text-indent: 2.5em; }
    .cav-doc-list { margin: 4px 0 12px 3em; }
    .cav-body p.cav-doc-item { margin: 4px 0; text-indent: 0; font-weight: 700; text-align: left; }
    .u-name { text-decoration: underline; text-transform: uppercase; letter-spacing: 0.03em; }
    .cav-sig { margin-top: 32px; font-family: Georgia, "Times New Roman", serif; }
    .seal-circle { width: 74px; height: 74px; margin: 0 auto 6px; border: 2px dashed #94a3b8; border-radius: 9999px; display: flex; align-items: center; justify-content: center; font-family: Arial, sans-serif; font-size: 9px; text-transform: uppercase; color: #64748b; text-align: center; padding: 6px; }
    .ctrl-mono { font-family: "Courier New", monospace; font-size: 9.5px; color: #475569; }
    .ctc-body { font-size: 11.2px; line-height: 1.65; margin-top: 10px; }
    .ctc-body p { margin: 0 0 10px; }
    .ctc-summary { margin-top: 10px; }
    .ctc-table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    .ctc-table th { background: rgba(248, 250, 252, 0.95); color: #475569; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; text-align: left; padding: 6px 12px; border-bottom: 1px solid #cbd5e1; }
    .ctc-table th + th, .ctc-table td + td { border-left: 1px solid #e2e8f0; }
    .ctc-table td { padding: 6px 12px; border-bottom: 1px solid #e2e8f0; color: #0f172a; vertical-align: middle; }
    .ctc-table tbody tr:last-child td { border-bottom: none; }
    .ctc-item-cell { font-weight: 600; color: #334155; }
    .ctc-val-cell { color: #0f172a; }
    .ctc-sig { margin-top: 24px; }
    .ctc-stamp-box { display: inline-block; border: 2px solid #1e3a8a; border-radius: 8px; padding: 8px 14px; background: rgba(239, 246, 255, 0.72); text-align: center; }
    .ctc-stamp-title { font-family: Arial, Helvetica, sans-serif; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; color: #1e3a8a; }
    .ctc-stamp-sub { font-family: Arial, Helvetica, sans-serif; font-size: 8.5px; font-weight: 700; text-transform: uppercase; color: #334155; margin-top: 2px; }
    .ctc-stamp-unit { font-family: Arial, Helvetica, sans-serif; font-size: 8.5px; color: #475569; margin: 2px 0 4px; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="watermark-layer">
      <img src="${typeof window !== 'undefined' ? `${window.location.origin}${ALS_WATERMARK_LOGO_PATH}` : ALS_WATERMARK_LOGO_PATH}" alt="" />
    </div>
    <div class="sheet-content">
      <div class="sheet-main">
        ${headerHtml}
        ${bodyHtml}
      </div>
      <div class="doc-footer">
        <img src="${footerLogoSrc}" alt="Department of Education Tarlac City Schools Division Official Footer" />
      </div>
    </div>
  </div>
</body>
</html>`;
  };

  const exportOfficialPdf = async (passer: PasserDetailedRecord, autoPrintFlag: boolean = false): Promise<boolean> => {
    try {
      const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const marginX = 16;
      const contentW = pageW - marginX * 2;
      let y = documentType === 'verification_slip' ? 3 : 14;

      if (watermarkPngRef.current) {
        const wmW = 92;
        const wmH = (wmW * watermarkPngRef.current.height) / watermarkPngRef.current.width;
        doc.addImage(
          watermarkPngRef.current.dataUrl,
          'PNG',
          (pageW - wmW) / 2,
          (pageH - wmH) / 2,
          wmW,
          wmH
        );
      }

      const recordId = passer.recordId || 'REC-TCSD-ALS';
      const dcn = passer.documentControlNo || 'DCN-VERIFIED';
      const completeName = `${passer.surname || ''}, ${passer.firstName || ''} ${passer.middleName || ''}${passer.middleInitial ? ` (${passer.middleInitial})` : ''}`.replace(/\s+/g, ' ').trim();
      const { sheetQrCode, qrPayload: qrCodeValue } = resolvePasserQrCode(passer);
      const qrCodePng = await createQrCodePngDataUrl(qrCodeValue);

      // Official DepEd Seal Logo (centered on top)
      if (depedSealPngRef.current) {
        const sealSize = 17;
        const sealH = (sealSize * depedSealPngRef.current.height) / depedSealPngRef.current.width;
        doc.addImage(depedSealPngRef.current.dataUrl, 'PNG', (pageW - sealSize) / 2, y, sealSize, sealH);
        y += sealH + 1.2;
      }

      // Official DepEd Header (Old English Text MT rendered cleanly, single-spaced)
      const repImg = createOldEnglishTextPngDataUrl('Republic of the Philippines', 38, '#1e293b');
      if (repImg) {
        const hMm = 4.4;
        const wMm = (hMm * repImg.width) / repImg.height;
        doc.addImage(repImg.dataUrl, 'PNG', (pageW - wMm) / 2, y, wMm, hMm);
        y += hMm;
      } else {
        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59);
        doc.text('Republic of the Philippines', pageW / 2, y + 3, { align: 'center' });
        y += 3.8;
      }

      const depedImg = createOldEnglishTextPngDataUrl('Department of Education', 56, '#0f172a');
      if (depedImg) {
        const hMm = 6.5;
        const wMm = (hMm * depedImg.width) / depedImg.height;
        doc.addImage(depedImg.dataUrl, 'PNG', (pageW - wMm) / 2, y, wMm, hMm);
        y += hMm + 1.2;
      } else {
        doc.setFont('times', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.text('Department of Education', pageW / 2, y + 4, { align: 'center' });
        y += 4.6;
      }

      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      doc.text('Region III • Central Luzon', pageW / 2, y, { align: 'center' });
      y += 3.7;

      doc.setFont('times', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(15, 23, 42);
      doc.text('Tarlac City Schools Division', pageW / 2, y, { align: 'center' });
      y += 3.9;

      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      doc.text('Curriculum Implementation Division (CID) • Alternative Learning System', pageW / 2, y, { align: 'center' });
      y += 3.4;

      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.6);
      doc.line(marginX, y, pageW - marginX, y);
      y += 10;

      if (documentType === 'verification_slip') {
        doc.setFont('times', 'bold');
        doc.setFontSize(13.5);
        doc.setTextColor(15, 23, 42);
        doc.text('OFFICIAL ALS RATING & COMPLETION VERIFICATION SLIP', pageW / 2, y, { align: 'center' });
        y += 5;

        doc.setFont('times', 'italic');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text('Pursuant to DepEd Order No. 27, s. 2022 • Alternative Learning System (ALS) Certification Guidelines', pageW / 2, y, { align: 'center' });
        y += 7;

        // QR Code & Control Ribbon
        const ribbonH = 22;
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.3);
        doc.roundedRect(marginX, y, contentW, ribbonH, 2, 2, 'FD');

        doc.setFont('courier', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(recordId, marginX + 4, y + 12.2);

        if (qrCodePng) {
          const qrSize = 16;
          const qrX = pageW - marginX - 4 - qrSize;
          const qrY = y + (ribbonH - qrSize) / 2;
          doc.setFillColor(255, 255, 255);
          doc.rect(qrX - 0.8, qrY - 0.5, qrSize + 1.6, qrSize + 1, 'F');
          doc.addImage(qrCodePng, 'PNG', qrX, qrY, qrSize, qrSize);
          if (sheetQrCode) {
            doc.setFont('courier', 'normal');
            doc.setFontSize(7.2);
            doc.setTextColor(100, 116, 139);
            doc.text('QR CODE:', qrX - 3, y + 8.5, { align: 'right' });
            doc.setFont('courier', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(15, 23, 42);
            doc.text(sheetQrCode, qrX - 3, y + 14, { align: 'right' });
          }
        } else if (sheetQrCode) {
          doc.setFont('courier', 'normal');
          doc.setFontSize(7.2);
          doc.setTextColor(100, 116, 139);
          doc.text('QR CODE:', pageW - marginX - 4, y + 8.5, { align: 'right' });
          doc.setFont('courier', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(15, 23, 42);
          doc.text(sheetQrCode, pageW - marginX - 4, y + 14, { align: 'right' });
        }
        y += ribbonH + 6;

        const drawSectionBanner = (title: string, badge?: string) => {
          doc.setFillColor(241, 245, 249);
          doc.setDrawColor(203, 213, 225);
          doc.rect(marginX, y, contentW, 7.5, 'FD');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(30, 41, 59);
          doc.text(title.toUpperCase(), marginX + 3.5, y + 5.1);
          if (badge) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(4, 120, 87);
            doc.text(badge, pageW - marginX - 3.5, y + 5.1, { align: 'right' });
          }
          y += 7.5;
        };

        const drawField = (xPos: number, yPos: number, maxW: number, label: string, val: string, bold: boolean = false, fontSize: number = 9.5): number => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          doc.text(label.toUpperCase(), xPos, yPos);
          doc.setFont('helvetica', bold ? 'bold' : 'normal');
          doc.setFontSize(fontSize);
          doc.setTextColor(15, 23, 42);
          const wrapped = doc.splitTextToSize(val || 'N/A', maxW);
          doc.text(wrapped, xPos, yPos + 4);
          return yPos + 4 + wrapped.length * (fontSize * 0.42) + 2.5;
        };

        // Section I
        drawSectionBanner('I. Learner Identification', 'Identity Verified');
        const colW = contentW / 2;
        const leftStart = y + 5;
        let ly = drawField(marginX + 3.5, leftStart, colW - 7, 'Complete Name', completeName, true, 11);
        const lyLrn = drawField(marginX + 3.5, ly, (colW - 10) / 2, 'Learner Reference No.', passer.lrn || 'N/A', true, 9.5);
        const lyGen = drawField(marginX + 3.5 + (colW - 6) / 2, ly, (colW - 10) / 2, 'Gender', passer.gender || 'N/A', false, 9.5);
        ly = Math.max(lyLrn, lyGen);

        let ry = drawField(marginX + colW + 3.5, leftStart, colW - 7, 'Date of Birth', effectiveBirthdate, false, 9.5);
        ry = drawField(marginX + colW + 3.5, ry, colW - 7, 'Curriculum Framework', (passer.curriculum || 'ALS K-to-12 Basic Education Curriculum').replace(/\s+/g, ' ').trim(), false, 9.5);

        const sec1End = Math.max(ly, ry) + 2;
        doc.setDrawColor(203, 213, 225);
        doc.rect(marginX, y, colW, sec1End - y);
        doc.rect(marginX + colW, y, colW, sec1End - y);
        y = sec1End;

        // Section II
        drawSectionBanner('II. Academic Program & Assessment Records', 'Official Division Pass Record');
        const sec2Top = y;
        let ly2 = drawField(marginX + 3.5, y + 5, colW - 7, 'Program Completed', passer.programCompleted || 'ALS Secondary Level', true, 10);
        ly2 = drawField(marginX + 3.5, ly2, colW - 7, 'School Year', passer.schoolYear || 'N/A', true, 9.5);
        ly2 = drawField(marginX + 3.5, ly2, colW - 7, 'Type of Assessment', passer.typeOfAssessment || 'Accreditation & Equivalency Test', false, 9.5);

        let ry2 = drawField(marginX + colW + 3.5, y + 5, colW - 7, 'Portfolio Certificate No.', passer.portfolioCertificateNumber || 'N/A', true, 9.5);
        ry2 = drawField(marginX + colW + 3.5, ry2, colW - 7, 'Community Learning Center', passer.communityLearningCenter || 'Tarlac City CLC', false, 9.5);
        ry2 = drawField(marginX + colW + 3.5, ry2, colW - 7, 'Assessment Venue & Date', `${passer.placeOfAssessment || 'Tarlac City'} • ${passer.dateOfAssessment || 'N/A'}`, false, 9.5);

        const sec2End = Math.max(ly2, ry2) + 2;
        doc.rect(marginX, sec2Top, colW, sec2End - sec2Top);
        doc.rect(marginX + colW, sec2Top, colW, sec2End - sec2Top);
        y = sec2End;

        // Section III
        drawSectionBanner('III. Request Purpose & Issuance Particulars');
        const sec3Top = y;
        const col3W = contentW / 3;
        const c1y = drawField(marginX + 3.5, y + 5, col3W - 6, 'Requested Document', effectiveRequestedDocument, true, 9);
        const c2y = drawField(marginX + col3W + 3.5, y + 5, col3W - 6, 'Purpose of Request', effectivePurposeOfRequest, false, 9);
        const c3y = drawField(marginX + col3W * 2 + 3.5, y + 5, col3W - 6, 'Official Remarks', passer.remarks || 'Certified Passer', true, 9);
        const sec3End = Math.max(c1y, c2y, c3y) + 2;
        doc.rect(marginX, sec3Top, contentW, sec3End - sec3Top);
        y = sec3End + 8;

        // Official Certification Statement before Verified by
        const programCertLabel = resolveProgramCertificationLabel(passer.programCompleted);
        const certRuns: Array<{ text: string; bold: boolean }> = [
          { text: 'This is to certify that, based on the official records of the ', bold: false },
          { text: 'Schools Division Office of Tarlac City - Curriculum Implementation Division (Alternative Learning System Unit)', bold: true },
          { text: ' and pursuant to existing DepEd ALS Guidelines, the learner named herein has successfully satisfied all program requirements and passed the ', bold: false },
          { text: programCertLabel, bold: true },
          { text: '.', bold: false },
        ];
        const certFontSize = 9.5;
        const certLineH = 4.6;
        const certMaxW = contentW - 8;
        const certWords: Array<{ word: string; bold: boolean }> = [];
        certRuns.forEach((run) => {
          const parts = run.text.split(/(\s+)/).filter((p) => p.length > 0);
          parts.forEach((part) => {
            if (/^\s+$/.test(part)) {
              if (certWords.length > 0) {
                certWords[certWords.length - 1].word += ' ';
              }
            } else {
              certWords.push({ word: part, bold: run.bold });
            }
          });
        });

        const certLines: Array<Array<{ word: string; bold: boolean; w: number }>> = [[]];
        let currentLineW = 0;
        certWords.forEach((item) => {
          doc.setFont('times', item.bold ? 'bold' : 'normal');
          doc.setFontSize(certFontSize);
          const wordW = doc.getTextWidth(item.word);
          if (currentLineW + wordW > certMaxW && certLines[certLines.length - 1].length > 0) {
            certLines.push([{ ...item, w: wordW }]);
            currentLineW = wordW;
          } else {
            certLines[certLines.length - 1].push({ ...item, w: wordW });
            currentLineW += wordW;
          }
        });

        const boxH = certLines.length * certLineH + 5;
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(30, 58, 138);
        doc.setLineWidth(0.6);
        doc.rect(marginX, y, contentW, boxH, 'F');
        doc.line(marginX, y, marginX, y + boxH);

        let cy = y + 4.8;
        doc.setTextColor(30, 41, 59);
        certLines.forEach((lineItems) => {
          let cx = marginX + 4;
          lineItems.forEach((item) => {
            doc.setFont('times', item.bold ? 'bold' : 'normal');
            doc.setFontSize(certFontSize);
            doc.text(item.word, cx, cy);
            cx += item.w;
          });
          cy += certLineH;
        });

        y += boxH + 5;

        // Left-aligned Reference block below certification statement
        const refLines = resolveReferenceDetails(passer);
        const refLeftX = marginX + 2;
        const refMaxW = contentW - 4;
        doc.setFontSize(8.2);
        refLines.forEach((line, idx) => {
          if (idx === 0) {
            const prefix = 'Reference : ';
            doc.setFont('times', 'bold');
            const prefixW = doc.getTextWidth(prefix);
            doc.setTextColor(15, 23, 42);
            doc.text(prefix, refLeftX, y);
            doc.setFont('times', 'normal');
            doc.setTextColor(51, 65, 85);
            const wrappedFirst = doc.splitTextToSize(line, Math.max(40, refMaxW - prefixW));
            wrappedFirst.forEach((wLine: string, wIdx: number) => {
              doc.text(wLine, wIdx === 0 ? refLeftX + prefixW : refLeftX, y);
              y += 3.6;
            });
          } else {
            doc.setFont('times', 'normal');
            doc.setTextColor(51, 65, 85);
            const wrapped = doc.splitTextToSize(line, refMaxW);
            wrapped.forEach((wLine: string) => {
              doc.text(wLine, refLeftX, y);
              y += 3.6;
            });
          }
        });

        y += 1.5;
        doc.setFontSize(8.5);
        doc.setFont('times', 'bold');
        doc.setTextColor(15, 23, 42);
        const dateIssuedPrefix = 'Date Issued : ';
        const dateIssuedPrefixW = doc.getTextWidth(dateIssuedPrefix);
        doc.text(dateIssuedPrefix, refLeftX, y);
        doc.setFont('times', 'normal');
        doc.setTextColor(51, 65, 85);
        doc.text(effectiveDateIssued, refLeftX + dateIssuedPrefixW, y);
        y += 4;

        y += 8;

        // Signature (centered)
        const sigCenterX = pageW / 2;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text('Verified by:', sigCenterX, y - 7, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(formatVerifierName(passer.verifiedBy), sigCenterX, y, { align: 'center' });

        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.4);
        doc.line(sigCenterX - 36, y + 1.5, sigCenterX + 36, y + 1.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text('Education Program Specialist II - ALS', sigCenterX, y + 5.5, { align: 'center' });
        y += 8;
      } else if (documentType === 'certified_true_copy') {
        doc.setFont('times', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.text('CERTIFIED TRUE COPY', pageW / 2, y, { align: 'center' });
        y += 4.8;

        doc.setFont('times', 'italic');
        doc.setFontSize(9.5);
        doc.setTextColor(100, 116, 139);
        doc.text('Official Records Authentication • Alternative Learning System (ALS) Division Archive', pageW / 2, y, { align: 'center' });
        y += 8;

        // Control / QR Code Strip
        const ctcRecordId = passer.recordId || 'REC-TCSD-ALS';
        const ctcDcn = passer.documentControlNo || 'DCN-VERIFIED';
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.3);
        doc.roundedRect(marginX, y, contentW, 18.5, 2, 2, 'FD');

        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text('RECORD ID / LRN', marginX + 4, y + 6);
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`${ctcRecordId} • ${passer.lrn || 'N/A'}`, marginX + 4, y + 11.5);

        if (qrCodePng) {
          const qrSize = 13;
          const qrX = pageW / 2 - qrSize / 2;
          const qrY = sheetQrCode ? y + 1.5 : y + (18.5 - qrSize) / 2;
          doc.setFillColor(255, 255, 255);
          doc.rect(qrX - 0.8, qrY - 0.3, qrSize + 1.6, qrSize + 1, 'F');
          doc.addImage(qrCodePng, 'PNG', qrX, qrY, qrSize, qrSize);
          if (sheetQrCode) {
            doc.setFont('courier', 'bold');
            doc.setFontSize(6.2);
            doc.setTextColor(51, 65, 85);
            doc.text(`QR CODE: ${sheetQrCode}`, pageW / 2, y + 17.2, { align: 'center' });
          }
        }

        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text('DOCUMENT CONTROL NO.', pageW - marginX - 4, y + 6, { align: 'right' });
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 58, 138);
        doc.text(ctcDcn, pageW - marginX - 4, y + 11.5, { align: 'right' });

        y += 24;

        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42);
        doc.text('TO WHOM IT MAY CONCERN:', marginX, y);
        y += 7;

        const fullNameUpper = `${passer.surname || ''}, ${passer.firstName || ''} ${passer.middleName || ''}`.replace(/\s+/g, ' ').trim().toUpperCase();
        const progCertLabel = resolveCtcProgramLabel(passer.programCompleted);
        const ctcDocRefText =
          ctcDocumentReferenceInput.trim() ||
          `${effectiveRequestedDocument} (Portfolio / COR Reference No. ${passer.portfolioCertificateNumber || 'N/A'})`;
        const ctcOriginalTitleText =
          ctcOriginalDocTitleInput.trim() ||
          ctcDocumentReferenceInput.trim() ||
          `${effectiveRequestedDocument} (Original Record on File)`;
        const ctcAssessmentLabel = formatCtcAssessmentLabel(passer.typeOfAssessment);
        const ctcParas = [
          `THIS IS TO CERTIFY that the attached copy of the ${ctcDocRefText} in favor of ${fullNameUpper}, with Learner Reference Number (LRN) ${passer.lrn || 'N/A'}, who successfully satisfied all program requirements for the ${progCertLabel} under the ${(passer.curriculum || 'ALS K to 12 Basic Education Curriculum').replace(/\s+/g, ' ').trim()} for School Year ${passer.schoolYear || 'N/A'} and passed the ${ctcAssessmentLabel} administered at ${passer.placeOfAssessment || 'Tarlac City'} on ${passer.dateOfAssessment || 'N/A'}, is a CERTIFIED TRUE AND EXACT COPY of the official record on file at the Schools Division Office of Tarlac City - Curriculum Implementation Division (Alternative Learning System Unit).`,
          `Issued this ${effectiveDateIssued} at Tarlac City, Philippines, upon request for ${effectivePurposeOfRequest} and for whatever official or legal purpose it may serve.`
        ];

        doc.setFont('times', 'normal');
        doc.setFontSize(10.2);
        doc.setTextColor(30, 41, 59);
        ctcParas.forEach((p) => {
          const lines = doc.splitTextToSize(p, contentW);
          doc.text(lines, marginX, y);
          y += lines.length * 4.8 + 4.5;
        });

        y += 2;
        // Summary Table Box
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.3);
        doc.rect(marginX, y, contentW, 6.8, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(30, 41, 59);
        doc.text('AUTHENTICATED RECORD SUMMARY & ISSUANCE DETAILS', marginX + 3, y + 4.6);
        y += 6.8;

        const itemColW = contentW * 0.38;
        const detColW = contentW - itemColW;
        const headerRowH = 6;
        doc.setFillColor(248, 250, 252);
        doc.rect(marginX, y, itemColW, headerRowH, 'FD');
        doc.rect(marginX + itemColW, y, detColW, headerRowH, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(71, 85, 105);
        doc.text('ITEM', marginX + 3, y + 4.2);
        doc.text('DETAILS', marginX + itemColW + 3, y + 4.2);
        y += headerRowH;

        const ctcSummaryRows = [
          { item: 'Original Verified on File', val: ctcOriginalTitleText, bold: true, green: false },
          { item: 'Community Learning Center', val: passer.communityLearningCenter || 'Tarlac City Community Learning Center', bold: false, green: false },
          { item: 'Official Remarks', val: passer.remarks || 'Passed', bold: true, green: true },
          { item: 'Policy Reference', val: resolveReferenceDetails(passer)[0] || 'DepEd Order No. 27, s. 2022', bold: false, green: false },
          { item: 'Date Issued', val: effectiveDateIssued, bold: true, green: false },
        ];

        const rowH = 6.2;
        ctcSummaryRows.forEach((rowItem) => {
          doc.setDrawColor(203, 213, 225);
          doc.rect(marginX, y, itemColW, rowH);
          doc.rect(marginX + itemColW, y, detColW, rowH);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85);
          doc.text(rowItem.item, marginX + 3, y + 4.3);

          doc.setFont('helvetica', rowItem.bold ? 'bold' : 'normal');
          doc.setFontSize(8);
          if (rowItem.green) {
            doc.setTextColor(6, 95, 70);
          } else {
            doc.setTextColor(15, 23, 42);
          }
          const clippedVal = doc.splitTextToSize(rowItem.val, detColW - 6)[0] || '';
          doc.text(clippedVal, marginX + itemColW + 3, y + 4.3);
          y += rowH;
        });

        y += 12;

        // Stamp (Left) & Signature (Right)
        const sigColW = contentW / 2;
        const leftStampX = marginX + sigColW / 2;
        const rightSigX = marginX + sigColW + sigColW / 2;

        doc.setFillColor(239, 246, 255);
        doc.setDrawColor(30, 58, 138);
        doc.setLineWidth(0.7);
        doc.roundedRect(leftStampX - 28, y - 2, 56, 20, 2, 2, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 58, 138);
        doc.text('CERTIFIED TRUE COPY', leftStampX, y + 4, { align: 'center' });
        doc.setFontSize(6.8);
        doc.setTextColor(51, 65, 85);
        doc.text('FROM ORIGINAL RECORD ON FILE', leftStampX, y + 8.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.text('SDO Tarlac City • CID-ALS Unit', leftStampX, y + 12.2, { align: 'center' });
        doc.setFont('courier', 'normal');
        doc.text(formatTcsdDivisionCode(ctcRecordId), leftStampX, y + 16, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text('Certified & Verified Correct:', rightSigX, y + 1, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(formatVerifierName(passer.verifiedBy), rightSigX, y + 10.5, { align: 'center' });
        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.4);
        doc.line(rightSigX - 34, y + 12, rightSigX + 34, y + 12);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(71, 85, 105);
        doc.text('Education Program Specialist II - ALS', rightSigX, y + 16, { align: 'center' });
        doc.setFontSize(7.8);
        doc.text('Tarlac City Schools Division', rightSigX, y + 19.8, { align: 'center' });
        y += 22;
      } else {
        doc.setFont('times', 'bold');
        doc.setFontSize(13.5);
        doc.setTextColor(15, 23, 42);
        doc.text('CERTIFICATE OF AUTHENTICATION AND VERIFICATION (CAV)', pageW / 2, y, { align: 'center' });
        y += 5;

        doc.setFont('times', 'italic');
        doc.setFontSize(9.5);
        doc.setTextColor(100, 116, 139);
        doc.text('Division Certification Series • Alternative Learning System Program Passer', pageW / 2, y, { align: 'center' });
        y += 14;

        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text('TO WHOM IT MAY CONCERN:', marginX, y);
        y += 9;

        const issuedDate = effectiveDateIssued;
        const cavContent = buildCavContent(passer, issuedDate, [cavDoc1Input, cavDoc2Input, cavDoc3Input]);
        const joinSegments = (segments: CavTextSegment[]) =>
          segments.map((seg) => (seg.underline ? seg.text.toUpperCase() : seg.text)).join('');

        const renderIndentedPdfParagraph = (rawText: string) => {
          const normalizedP = rawText.replace(/\s+/g, ' ').trim();
          const firstLineIndent = 12;
          const indentedFirstPass = doc.splitTextToSize(normalizedP, contentW - firstLineIndent) as string[];
          const firstLine = indentedFirstPass[0] || '';
          const canSliceRest = firstLine.length > 0 && normalizedP.startsWith(firstLine);
          const restText = canSliceRest ? normalizedP.slice(firstLine.length).trimStart() : '';
          const restLines = canSliceRest
            ? (restText ? (doc.splitTextToSize(restText, contentW) as string[]) : [])
            : indentedFirstPass.slice(1);

          if (firstLine) {
            doc.text(firstLine, marginX + firstLineIndent, y);
            y += 5.2;
          }
          if (restLines.length > 0) {
            doc.text(restLines, marginX, y);
            y += restLines.length * 5.2;
          }
          y += 4.5;
        };

        doc.setFont('times', 'normal');
        doc.setFontSize(10.5);
        renderIndentedPdfParagraph(joinSegments(cavContent.introParagraph));
        renderIndentedPdfParagraph(joinSegments(cavContent.documentsIntroParagraph));

        doc.setFont('times', 'bold');
        cavContent.submittedDocuments.forEach((docTitle) => {
          const docLines = doc.splitTextToSize(`• ${docTitle}`, contentW - 14) as string[];
          doc.text(docLines, marginX + 14, y);
          y += docLines.length * 5 + 2.5;
        });
        y += 3;

        doc.setFont('times', 'normal');
        renderIndentedPdfParagraph(joinSegments(cavContent.specificallyParagraph));
        renderIndentedPdfParagraph(joinSegments(cavContent.issuedParagraph));

        y += 14;
        const colW = contentW / 2;
        const sigLeftX = marginX + colW / 2;
        const sigRightX = marginX + colW + colW / 2;

        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.4);
        doc.circle(sigLeftX, y, 12);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text('OFFICIAL', sigLeftX, y - 1, { align: 'center' });
        doc.text('DRY SEAL', sigLeftX, y + 3, { align: 'center' });
        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        doc.text(formatTcsdDivisionCode(passer.recordId), sigLeftX, y + 17, { align: 'center' });

        doc.setFont('times', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text('MELISSA S. SANCHEZ, PhD, CESO VI', sigRightX, y + 5, { align: 'center' });
        doc.setDrawColor(15, 23, 42);
        doc.line(marginX + colW + 4, y + 6.5, pageW - marginX - 4, y + 6.5);
        doc.setFont('times', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text('Assistant Schools Division Superintendent', sigRightX, y + 10.5, { align: 'center' });
        doc.text('Officer In-charge', sigRightX, y + 14.3, { align: 'center' });
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text('Office of the Schools Division Superintendent', sigRightX, y + 18.1, { align: 'center' });
        y += 20;
      }

      if (footerPngRef.current) {
        const footerW = contentW;
        const footerH = (footerW * footerPngRef.current.height) / footerPngRef.current.width;
        const bottomTargetY = pageH - 10 - footerH;
        const footerY = y + 6 <= bottomTargetY ? bottomTargetY : (doc.addPage(), pageH - 10 - footerH);
        doc.addImage(footerPngRef.current.dataUrl, 'PNG', marginX, footerY, footerW, footerH);
      }

      if (autoPrintFlag) {
        doc.autoPrint();
      }

      const safeSurname = (passer.surname || 'Passer').replace(/[^a-zA-Z0-9_-]+/g, '_');
      const prefix =
        documentType === 'verification_slip'
          ? 'ALS_Verification_Slip'
          : documentType === 'certified_true_copy'
          ? 'ALS_Certified_True_Copy'
          : 'ALS_CAV_Certificate';
      doc.save(`${prefix}_${safeSurname}.pdf`);
      return true;
    } catch (err) {
      console.error('Official document PDF generation error:', err);
      return false;
    }
  };

  // Open Print Output preview modal when Print Official Document is clicked
  const handlePrint = async () => {
    if (!activePasser) {
      showPrintNotice('Please select a passer record first before printing.', 'error');
      return;
    }
    const html = await buildPrintableDocumentHtml(activePasser);
    setPrintOutputHtml(html);
    setShowPrintOutputModal(true);
  };

  // Trigger browser print dialog directly from Print Output (with PDF fallback in restricted iframes)
  const triggerIframePrint = async () => {
    if (!activePasser) {
      showPrintNotice('Please select a passer record first before printing.', 'error');
      return;
    }

    setIsPrinting(true);
    try {
      const html = printOutputHtml || (await buildPrintableDocumentHtml(activePasser));
      const printFrame = document.createElement('iframe');
      printFrame.style.position = 'fixed';
      printFrame.style.left = '-10000px';
      printFrame.style.top = '0';
      printFrame.style.width = '794px';
      printFrame.style.height = '1123px';
      printFrame.style.border = '0';
      printFrame.style.opacity = '0';
      printFrame.style.pointerEvents = 'none';
      document.body.appendChild(printFrame);

      const frameWin = printFrame.contentWindow;
      const frameDoc = printFrame.contentDocument || frameWin?.document;
      if (!frameWin || !frameDoc) {
        if (document.body.contains(printFrame)) document.body.removeChild(printFrame);
        await exportOfficialPdf(activePasser, true);
        showPrintNotice('Generated and downloaded print-ready A4 PDF document.', 'success');
        setIsPrinting(false);
        return;
      }

      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();

      let beforePrintFired = false;
      const onBeforePrint = () => {
        beforePrintFired = true;
      };
      frameWin.addEventListener('beforeprint', onBeforePrint);

      window.setTimeout(() => {
        try {
          const startedAt = Date.now();
          frameWin.focus();
          frameWin.print();
          const elapsed = Date.now() - startedAt;

          window.setTimeout(async () => {
            if (beforePrintFired || elapsed > 180) {
              showPrintNotice('Official document sent to the browser print dialog.', 'success');
            } else {
              const saved = await exportOfficialPdf(activePasser, true);
              showPrintNotice(
                saved
                  ? 'Browser print dialog is restricted in embedded preview — downloaded print-ready A4 PDF instead.'
                  : 'Unable to open browser print dialog in this frame.',
                saved ? 'info' : 'error'
              );
            }
            setIsPrinting(false);
            window.setTimeout(() => {
              if (document.body.contains(printFrame)) {
                document.body.removeChild(printFrame);
              }
            }, 1000);
          }, 120);
        } catch {
          void (async () => {
            const saved = await exportOfficialPdf(activePasser, true);
            showPrintNotice(
              saved
                ? 'Downloaded print-ready A4 PDF document.'
                : 'Failed to trigger print or PDF export.',
              saved ? 'info' : 'error'
            );
            setIsPrinting(false);
            if (document.body.contains(printFrame)) {
              document.body.removeChild(printFrame);
            }
          })();
        }
      }, 200);
    } catch {
      const saved = await exportOfficialPdf(activePasser, true);
      showPrintNotice(
        saved ? 'Downloaded print-ready A4 PDF document.' : 'Failed to prepare printable document.',
        saved ? 'info' : 'error'
      );
      setIsPrinting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activePasser) {
      showPrintNotice('Please select a passer record first before downloading PDF.', 'error');
      return;
    }
    const ok = await exportOfficialPdf(activePasser, false);
    showPrintNotice(
      ok ? 'Official A4 PDF document downloaded successfully.' : 'Failed to generate PDF document.',
      ok ? 'success' : 'error'
    );
  };

  // Copy Control Number
  const handleCopyControlNo = (ctrlNo: string) => {
    navigator.clipboard.writeText(ctrlNo);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div className="w-full flex flex-col gap-6 font-sans text-slate-800 pb-12 animate-fade-in">
      {/* Print Specific CSS */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: ${documentType === 'verification_slip' ? '0.3cm 12mm 12mm 12mm' : '12mm'};
          }
          body * {
            visibility: hidden;
          }
          #deped-verification-print-doc, #deped-verification-print-doc * {
            visibility: visible;
          }
          #deped-verification-print-doc {
            position: fixed;
            left: 0;
            top: 0;
            width: 100%;
            max-width: 100%;
            margin: 0;
            padding: 16px;
            background: white !important;
            color: black !important;
            border: none !important;
            box-shadow: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Print / PDF Status Notice */}
      {printStatus && (
        <div className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 no-print ${
          printStatus.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : printStatus.type === 'error'
            ? 'bg-rose-50 border-rose-200 text-rose-800'
            : 'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          <span>{printStatus.text}</span>
          <button
            type="button"
            onClick={() => setPrintStatus(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Hero Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-blue-800/40 flex flex-col gap-4 no-print">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 shrink-0">
            <div className="w-12 h-12 rounded-xl bg-blue-600/30 border border-blue-400/40 text-blue-200 flex items-center justify-center shrink-0 shadow-inner">
              <ShieldCheck className="w-7 h-7 text-amber-300" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white">
              Official ALS Verification Slip Portal
            </h2>
          </div>

          <div className="flex flex-col items-start md:items-end md:text-right gap-1.5 md:max-w-xl">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-semibold inline-flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" />
              DepEd Official Authenticated
            </span>
            <p className="text-xs text-blue-200/85 leading-relaxed">
              Official DepEd Division Portal for generating, authenticating, and printing Alternative Learning System (ALS) Rating &amp; Completion Verification Slips.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3.5 border-t border-white/10">
          <button
            type="button"
            onClick={handleSyncBirthdateFromSheet}
            disabled={isLocalSyncing || externalSyncing}
            className="px-3.5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/40 disabled:opacity-50 text-amber-100 text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
            title="Fetch latest Date of Birth and passer details from Registry & Google Sheet"
          >
            <RefreshCw className={`w-4 h-4 ${isLocalSyncing || externalSyncing ? 'animate-spin' : ''}`} />
            <span>{isLocalSyncing || externalSyncing ? 'Syncing Sheet...' : 'Sync Registry & Sheet'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={!activePasser || isPrinting}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
            title="Print the active verification document or CAV certificate"
          >
            <Printer className="w-4 h-4" />
            <span>{isPrinting ? 'Preparing Document...' : 'Print Official Document'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!activePasser}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
            title="Download official document as an A4 Portrait PDF"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF</span>
          </button>

          {onNavigateToTable && (
            <button
              type="button"
              onClick={onNavigateToTable}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer border border-white/20"
            >
              <span>Back to Registry Table</span>
            </button>
          )}
        </div>
      </div>

      {/* Verification Search & Candidate Picker */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 no-print">
        {/* Dynamic Search Box */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelectedPasserId('');
            }}
            placeholder="Surname, First Name, Middle Name"
            aria-label="Search by Surname, First Name, Middle Name"
            className="w-full pl-10 pr-9 py-2.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50 hover:bg-white transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedPasserId('');
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Candidate Selector Dropdown */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-600">Select Passer:</span>
          <select
            value={selectedPasserId || (activePasser?.recordId || '')}
            onChange={(e) => setSelectedPasserId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 max-w-[320px] truncate"
          >
            {filteredCandidates.map(p => (
              <option key={p.recordId} value={p.recordId}>
                {p.surname}, {p.firstName} {p.middleName || ''} &bull; LRN: {p.lrn || p.recordId}
              </option>
            ))}
          </select>
        </div>

        {/* Certificate Style Toggle */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setDocumentType('verification_slip')}
            className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
              documentType === 'verification_slip'
                ? 'bg-white text-blue-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Verification Slip
          </button>
          <button
            type="button"
            onClick={() => setDocumentType('cav_certification')}
            className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
              documentType === 'cav_certification'
                ? 'bg-white text-blue-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            CAV Certificate
          </button>
          <button
            type="button"
            onClick={() => setDocumentType('certified_true_copy')}
            className={`px-3 py-1.5 rounded-lg transition text-xs cursor-pointer ${
              documentType === 'certified_true_copy'
                ? 'bg-white text-blue-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Certified True Copy
          </button>
        </div>
      </div>

      {/* Main Document Preview Card */}
      {activePasser ? (
        <div
          id="deped-verification-print-doc"
          ref={printAreaRef}
          className="bg-white rounded-2xl border border-slate-200 shadow-md p-8 md:p-14 text-slate-900 max-w-4xl mx-auto w-full transition-all relative overflow-hidden"
        >
          {/* Subtle ALS Logo Watermark Stamp in Background */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
            <img
              src={ALS_WATERMARK_LOGO_PATH}
              alt=""
              aria-hidden="true"
              className="w-80 max-w-[65%] h-auto object-contain opacity-[0.08]"
            />
          </div>

          {/* Official DepEd Header */}
          <div className="text-center pb-4 border-b-2 border-slate-900 space-y-0 leading-none relative">
            <img
              src={DEPED_SEAL_LOGO_PATH}
              alt="Department of Education Official Seal"
              className="w-16 h-16 mx-auto mb-1.5 object-contain"
            />
            <p className="font-old-english text-sm sm:text-base text-slate-800 leading-tight">Republic of the Philippines</p>
            <p className="font-old-english text-xl sm:text-2xl text-slate-900 leading-tight">Department of Education</p>
            <p className="text-xs font-serif text-slate-700 leading-tight">Region III &bull; Central Luzon</p>
            <p className="text-sm font-serif font-bold tracking-wide text-slate-900 leading-tight">Tarlac City Schools Division</p>
            <p className="text-xs font-serif text-slate-700 leading-tight">Curriculum Implementation Division (CID) &bull; Alternative Learning System</p>
          </div>

          {documentType === 'verification_slip' ? (
            /* ========================================================= */
            /* DOCUMENT 1: OFFICIAL VERIFICATION SLIP                     */
            /* ========================================================= */
            <div className="pt-8 space-y-8 animate-fade-in relative">
              <div className="text-center space-y-1">
                <h3 className="text-lg font-serif font-extrabold uppercase tracking-wide text-slate-900">
                  Official ALS Rating &amp; Completion Verification Slip
                </h3>
                <p className="text-xs text-slate-500 font-serif italic">
                  Pursuant to DepEd Order No. 27, s. 2022 &bull; Alternative Learning System (ALS) Certification Guidelines
                </p>
              </div>

              {/* Record ID & QR Code Ribbon */}
              <div className="p-3.5 bg-slate-50 border border-slate-300 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                <div className="flex items-center">
                  <strong className="text-slate-900">{activePasser.recordId || 'REC-TCSD-ALS'}</strong>
                </div>
                <div className="flex items-center gap-2.5">
                  {resolvedSheetQrCode && (
                    <div className="text-right">
                      <span className="text-slate-500 block text-[10px] uppercase">QR Code:</span>
                      <strong className="text-slate-900">{resolvedSheetQrCode}</strong>
                    </div>
                  )}
                  <RealQrCodeImg value={resolvedQrCodeValue} />
                </div>
              </div>

              {/* Particulars Grid */}
              <div className="border border-slate-300 rounded-xl divide-y divide-slate-200 text-xs relative">
                {/* Section I */}
                <div className="bg-slate-100 px-4 py-2 rounded-t-xl font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center justify-between">
                  <span>I. Learner Identification</span>
                  <span className="text-emerald-700 font-semibold normal-case">Identity Verified</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                  <div className="p-4 space-y-2">
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Complete Name</span>
                      <span className="text-base font-bold text-slate-900">
                        {activePasser.surname}, {activePasser.firstName} {activePasser.middleName || ''} {activePasser.middleInitial ? `(${activePasser.middleInitial})` : ''}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">Learner Reference No.</span>
                        <span className="font-mono font-bold text-slate-900">{activePasser.lrn || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">Gender</span>
                        <span className="font-medium text-slate-900">{activePasser.gender || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <div>
                      <label htmlFor="verification-dob-input" className="text-slate-500 block text-[10px] uppercase font-semibold mb-1">
                        Date of Birth
                      </label>
                      <div className="flex items-center gap-1.5 no-print">
                        <input
                          id="verification-dob-input"
                          type="text"
                          value={dateOfBirthInput}
                          onChange={(e) => setDateOfBirthInput(e.target.value)}
                          placeholder="e.g. January 1, 1990"
                          className="flex-1 min-w-0 px-2.5 py-1 text-xs font-medium text-slate-900 bg-slate-50 hover:bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                          aria-label="Date of Birth"
                        />
                        <button
                          type="button"
                          onClick={handleSyncBirthdateFromSheet}
                          disabled={isLocalSyncing || externalSyncing}
                          className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-50 cursor-pointer shrink-0"
                          title="Fetch latest Date of Birth from Registry & Google Sheet"
                          aria-label="Fetch Date of Birth from Sheet"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isLocalSyncing || externalSyncing ? 'animate-spin' : ''}`} />
                        </button>
                        {dateOfBirthInput.trim() !== (activePasser.birthdate || '').trim() && (
                          <button
                            type="button"
                            onClick={handleSaveBirthdateUpdate}
                            disabled={isSavingBirthdate}
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50 cursor-pointer shrink-0"
                            title="Save updated Date of Birth to Registry & Google Sheet"
                          >
                            <Save className="w-3 h-3" />
                            <span>{isSavingBirthdate ? '...' : 'Save'}</span>
                          </button>
                        )}
                      </div>
                      <span className="hidden print:inline font-medium text-slate-900">{effectiveBirthdate}</span>
                    </div>
                    <div className="pt-1">
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Curriculum Framework</span>
                      <span className="font-medium text-slate-900">{activePasser.curriculum || 'ALS K-to-12 Basic Education Curriculum'}</span>
                    </div>
                  </div>
                </div>

                {/* Section II */}
                <div className="bg-slate-100 px-4 py-2 font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center justify-between">
                  <span>II. Academic Program &amp; Assessment Records</span>
                  <span className="text-blue-900 font-semibold normal-case">Official Division Pass Record</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                  <div className="p-4 space-y-2">
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Program Completed</span>
                      <span className="text-sm font-bold text-blue-950">{activePasser.programCompleted || 'ALS Secondary Level'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">School Year</span>
                      <span className="font-bold text-slate-900">{activePasser.schoolYear || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Type of Assessment</span>
                      <span className="font-medium text-slate-900">{activePasser.typeOfAssessment || 'Accreditation & Equivalency Test'}</span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Portfolio Certificate No.</span>
                      <span className="font-mono font-bold text-slate-900">{activePasser.portfolioCertificateNumber || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Community Learning Center</span>
                      <span className="font-medium text-slate-900">{activePasser.communityLearningCenter || 'Tarlac City CLC'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Assessment Venue &amp; Date</span>
                      <span className="font-medium text-slate-900">
                        {activePasser.placeOfAssessment || 'Tarlac City'} &bull; {activePasser.dateOfAssessment || 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section III */}
                <div className="bg-slate-100 px-4 py-2 font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  III. Request Purpose &amp; Issuance Particulars
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="relative" ref={reqDocDropdownRef}>
                    <label className="text-slate-500 block text-[10px] uppercase font-semibold mb-1">Requested Document</label>
                    <button
                      type="button"
                      onClick={() => setIsReqDocDropdownOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={isReqDocDropdownOpen}
                      aria-label="Requested Document"
                      className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-slate-50 hover:bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 flex items-center justify-between gap-2 text-left cursor-pointer no-print"
                    >
                      <span className="truncate">
                        {selectedRequestedDocuments.length > 0
                          ? selectedRequestedDocuments.join(', ')
                          : 'Select Requested Document(s)'}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform ${
                          isReqDocDropdownOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isReqDocDropdownOpen && (
                      <div
                        role="listbox"
                        aria-multiselectable="true"
                        aria-label="Requested Document Options"
                        className="absolute left-0 right-0 mt-1 z-40 bg-white border border-slate-300 rounded-xl shadow-xl py-1.5 max-h-60 overflow-y-auto no-print"
                      >
                        {requestedDocumentOptions.map((opt) => {
                          const isChecked = selectedRequestedDocuments.includes(opt);
                          return (
                            <label
                              key={opt}
                              className={`flex items-center gap-2.5 px-3 py-1.5 text-xs cursor-pointer transition ${
                                isChecked
                                  ? 'bg-blue-50/80 text-blue-950 font-semibold'
                                  : 'text-slate-700 hover:bg-slate-50 font-medium'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleRequestedDocumentOption(opt)}
                                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 accent-blue-700 cursor-pointer shrink-0"
                              />
                              <span className="leading-snug">{opt}</span>
                            </label>
                          );
                        })}
                        <div className="mt-1 pt-1.5 px-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
                          <span>{selectedRequestedDocuments.length} selected</span>
                          <button
                            type="button"
                            onClick={() => setIsReqDocDropdownOpen(false)}
                            className="font-bold text-blue-700 hover:text-blue-900 cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}

                    <span className="hidden print:inline font-semibold text-slate-900">{effectiveRequestedDocument}</span>
                  </div>
                  <div>
                    <label className="text-slate-500 block text-[10px] uppercase font-semibold mb-1">Purpose of Request</label>
                    <select
                      value={selectedPurposeOfRequest}
                      onChange={(e) => setSelectedPurposeOfRequest(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 hover:bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 no-print"
                      aria-label="Purpose of Request"
                    >
                      {purposeOfRequestOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {selectedPurposeOfRequest === 'Others, pls specify:' && (
                      <input
                        type="text"
                        value={customPurposeText}
                        onChange={(e) => setCustomPurposeText(e.target.value)}
                        placeholder="Specify purpose..."
                        className="mt-1.5 w-full px-2.5 py-1 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white no-print"
                      />
                    )}
                    <span className="hidden print:inline font-medium text-slate-800">{effectivePurposeOfRequest}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold mb-1">Official Remarks</span>
                    <span className="font-bold text-emerald-800 flex items-center gap-1 pt-1">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                      {activePasser.remarks || 'Certified Passer'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Official Certification Statement */}
              <div className="px-4 py-3 bg-slate-50/80 border-l-4 border-blue-900 rounded-r-lg text-xs font-serif leading-relaxed text-slate-800 text-justify">
                This is to certify that, based on the official records of the{' '}
                <strong className="font-bold text-slate-900">
                  Schools Division Office of Tarlac City &ndash; Curriculum Implementation Division (Alternative Learning System Unit)
                </strong>{' '}
                and pursuant to existing DepEd ALS Guidelines, the learner named herein has successfully satisfied all program requirements and passed the{' '}
                <strong className="font-bold text-slate-900">
                  {resolveProgramCertificationLabel(activePasser.programCompleted)}
                </strong>.
              </div>

              {/* Left-aligned Reference Block */}
              <div className="flex justify-start px-1">
                <div className="text-left font-serif text-[11px] leading-snug text-slate-700 space-y-0.5 max-w-full">
                  {resolveReferenceDetails(activePasser).map((line, idx) => (
                    <p key={`${idx}-${line}`}>
                      {idx === 0 ? (
                        <>
                          <span className="font-bold text-slate-900">Reference : </span>
                          <span>{line}</span>
                        </>
                      ) : (
                        line
                      )}
                    </p>
                  ))}
                </div>
              </div>

              {/* Date Issued (below Reference content) */}
              <div className="flex flex-wrap items-center gap-2 px-1 font-serif text-[11px] text-slate-700">
                <label htmlFor="date-issued-input" className="font-bold text-slate-900">
                  Date Issued :
                </label>
                <input
                  id="date-issued-input"
                  type="date"
                  value={dateIssuedInput}
                  onChange={(e) => setDateIssuedInput(e.target.value)}
                  className="px-2 py-0.5 text-xs font-sans font-medium text-slate-800 bg-slate-50 hover:bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 no-print"
                  aria-label="Date Issued"
                />
                <span className="hidden print:inline font-medium text-slate-900">
                  {effectiveDateIssued}
                </span>
              </div>

              {/* Signatures */}
              <div className="pt-4 flex justify-center text-center text-xs">
                <div className="space-y-1 w-full max-w-xs">
                  <p className="text-[11px] font-semibold text-slate-600 mb-4">Verified by:</p>
                  <p className="font-bold text-slate-900 tracking-wider border-b border-slate-900 pb-1 mx-4">
                    {formatVerifierName(activePasser.verifiedBy)}
                  </p>
                  <p className="text-[11px] text-slate-600">Education Program Specialist II - ALS</p>
                </div>
              </div>
            </div>
          ) : documentType === 'certified_true_copy' ? (
            /* ========================================================= */
            /* DOCUMENT 3: CERTIFIED TRUE COPY CERTIFICATION             */
            /* ========================================================= */
            <div className="pt-6 space-y-5 animate-fade-in relative">
              <div className="text-center space-y-1">
                <h3 className="text-lg font-serif font-extrabold uppercase tracking-wide text-slate-900">
                  Certified True Copy
                </h3>
                <p className="text-xs text-slate-500 font-serif italic">
                  Official Records Authentication &bull; Alternative Learning System (ALS) Division Archive
                </p>
              </div>

              {/* Control & QR Code Ribbon */}
              <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 bg-slate-50/90 border border-slate-200 rounded-xl text-xs font-mono">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Record ID / LRN</span>
                  <strong className="text-slate-900">
                    {activePasser.recordId} &bull; {activePasser.lrn || 'N/A'}
                  </strong>
                </div>
                <div className="flex items-center gap-2.5">
                  {resolvedSheetQrCode && (
                    <div className="text-right">
                      <span className="text-slate-500 block text-[10px] uppercase">QR Code</span>
                      <strong className="text-slate-800">{resolvedSheetQrCode}</strong>
                    </div>
                  )}
                  <RealQrCodeImg value={resolvedQrCodeValue} />
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block text-[10px] uppercase">Document Control No.</span>
                  <div className="flex items-center justify-end gap-1.5">
                    <strong className="text-blue-900 font-bold">{activePasser.documentControlNo || 'DCN-VERIFIED'}</strong>
                    <button
                      type="button"
                      onClick={() => handleCopyControlNo(activePasser.documentControlNo || activePasser.recordId)}
                      className="text-slate-400 hover:text-blue-700 p-1 rounded no-print cursor-pointer"
                      title="Copy Control No"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Certified True Copy Body */}
              <div className="space-y-4 text-xs font-serif leading-relaxed text-slate-900 text-justify pt-2">
                <p>
                  <strong>TO WHOM IT MAY CONCERN:</strong>
                </p>
                <p>
                  THIS IS TO CERTIFY that the attached copy of the{' '}
                  <span className="inline-flex items-center align-baseline no-print">
                    <input
                      type="text"
                      value={ctcDocumentReferenceInput}
                      onChange={(e) => setCtcDocumentReferenceInput(e.target.value)}
                      placeholder="Document Title — e.g., Accreditation & Equivalency (A&E) Test Result / Certificate of Rating (COR)"
                      aria-label="Document Title"
                      className="inline-block min-w-[280px] sm:min-w-[420px] max-w-full px-2 py-0.5 text-xs font-sans font-semibold text-slate-900 bg-blue-50/50 hover:bg-white focus:bg-white border-b-2 border-blue-600/70 focus:border-blue-800 rounded-t focus:outline-none"
                    />
                  </span>
                  <strong className="hidden print:inline">{effectiveCtcDocumentReference}</strong>{' '}
                  in favor of{' '}
                  <strong className="underline uppercase tracking-wide">
                    {`${activePasser.surname || ''}, ${activePasser.firstName || ''} ${activePasser.middleName || ''}`.replace(/\s+/g, ' ').trim()}
                  </strong>,{' '}
                  with Learner Reference Number (LRN){' '}
                  <strong className="font-mono">{activePasser.lrn || 'N/A'}</strong>, who successfully satisfied all program requirements for the{' '}
                  <strong>{resolveCtcProgramLabel(activePasser.programCompleted)}</strong> under the{' '}
                  <strong>{activePasser.curriculum || 'ALS K to 12 Basic Education Curriculum'}</strong> for School Year{' '}
                  <strong>{activePasser.schoolYear || 'N/A'}</strong> and passed the{' '}
                  <strong>{formatCtcAssessmentLabel(activePasser.typeOfAssessment)}</strong> administered at{' '}
                  <strong>{activePasser.placeOfAssessment || 'Tarlac City'}</strong> on{' '}
                  <strong>{activePasser.dateOfAssessment || 'N/A'}</strong>, is a{' '}
                  <strong>CERTIFIED TRUE AND EXACT COPY</strong> of the official record on file at the{' '}
                  <strong>Schools Division Office of Tarlac City &ndash; Curriculum Implementation Division (Alternative Learning System Unit)</strong>.
                </p>
                <p>
                  Issued this <strong>{effectiveDateIssued}</strong> at Tarlac City, Philippines, upon request for{' '}
                  <strong>{effectivePurposeOfRequest}</strong> and for whatever official or legal purpose it may serve.
                </p>
              </div>

              {/* Summary & Issuance Details */}
              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs bg-white/75">
                <div className="bg-slate-100 px-4 py-2 font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center justify-between">
                  <span>Authenticated Record Summary &amp; Issuance Details</span>
                  <span className="text-emerald-700 flex items-center gap-1 font-semibold normal-case">
                    <CheckCircle className="w-3.5 h-3.5" /> Original Verified on File
                  </span>
                </div>
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                      <th className="text-left px-4 py-2 w-[38%] border-r border-slate-200">Item</th>
                      <th className="text-left px-4 py-2 w-[62%]">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 border-r border-slate-200">
                        Original Verified on File
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={ctcOriginalDocTitleInput}
                          onChange={(e) => setCtcOriginalDocTitleInput(e.target.value)}
                          placeholder="Original document title"
                          aria-label="Original document title"
                          className="w-full px-2.5 py-1 text-xs font-sans font-semibold text-slate-900 bg-blue-50/40 hover:bg-white focus:bg-white border border-slate-300 focus:border-blue-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 no-print"
                        />
                        <span className="hidden print:inline font-semibold text-slate-900">
                          {effectiveCtcOriginalDocTitle}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 border-r border-slate-200">
                        Community Learning Center
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-800">
                        {activePasser.communityLearningCenter || 'Tarlac City Community Learning Center'}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 border-r border-slate-200">
                        Official Remarks
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-bold text-emerald-800 inline-flex items-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                          {activePasser.remarks || 'Passed'}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 border-r border-slate-200">
                        Policy Reference
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-800">
                        {resolveReferenceDetails(activePasser)[0] || 'DepEd Order No. 27, s. 2022'}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 border-r border-slate-200">
                        Date Issued
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="date"
                          value={dateIssuedInput}
                          onChange={(e) => setDateIssuedInput(e.target.value)}
                          className="px-2.5 py-1 text-xs font-sans font-medium text-slate-800 bg-slate-50 hover:bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 no-print"
                          aria-label="Date Issued"
                        />
                        <span className="hidden print:inline font-semibold text-slate-900">{effectiveDateIssued}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Stamp & Signature */}
              <div className="pt-8 grid grid-cols-1 sm:grid-cols-2 gap-8 items-center text-center text-xs">
                <div className="flex justify-center">
                  <div className="border-2 border-blue-900 bg-blue-50/75 rounded-lg px-5 py-3 text-center shadow-2xs">
                    <p className="text-xs font-extrabold tracking-widest text-blue-900 uppercase">CERTIFIED TRUE COPY</p>
                    <p className="text-[10px] font-bold text-slate-700 uppercase mt-0.5">From Original Record on File</p>
                    <p className="text-[10px] text-slate-600 mt-0.5">SDO Tarlac City &bull; CID-ALS Unit</p>
                    <p className="text-[10px] font-mono text-slate-500 mt-1">{formatTcsdDivisionCode(activePasser.recordId)}</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-slate-600 mb-4">Certified &amp; Verified Correct:</p>
                  <p className="font-bold text-slate-900 tracking-wider border-b border-slate-900 pb-1 mx-6 font-serif">
                    {formatVerifierName(activePasser.verifiedBy)}
                  </p>
                  <p className="text-[11px] text-slate-600 font-serif">Education Program Specialist II - ALS</p>
                  <p className="text-[10px] text-slate-500 font-serif">Tarlac City Schools Division</p>
                </div>
              </div>
            </div>
          ) : (
            /* ========================================================= */
            /* DOCUMENT 2: CAV (CERTIFICATION, AUTHENTICATION & VERIFY)  */
            /* ========================================================= */
            <div className="pt-8 space-y-8 animate-fade-in relative text-justify">
              <div className="text-center space-y-1">
                <h3 className="text-lg font-serif font-extrabold uppercase tracking-wide text-slate-900">
                  Certificate of Authentication and Verification (CAV)
                </h3>
                <p className="text-xs text-slate-500 font-serif italic">
                  Division Certification Series &bull; Alternative Learning System Program Passer
                </p>
              </div>

              <div className="space-y-4 text-xs font-serif leading-relaxed text-slate-900 pt-4">
                <p>
                  <strong>TO WHOM IT MAY CONCERN:</strong>
                </p>
                {(() => {
                  const cav = buildCavContent(activePasser, effectiveDateIssued, [
                    cavDoc1Input,
                    cavDoc2Input,
                    cavDoc3Input,
                  ]);
                  const renderSegs = (segments: CavTextSegment[]) =>
                    segments.map((seg, sIdx) => {
                      if (seg.underline) {
                        return (
                          <strong key={sIdx} className="underline uppercase tracking-wide">
                            {seg.text}
                          </strong>
                        );
                      }
                      if (seg.mono) {
                        return (
                          <strong key={sIdx} className="font-mono">
                            {seg.text}
                          </strong>
                        );
                      }
                      if (seg.bold) {
                        return <strong key={sIdx}>{seg.text}</strong>;
                      }
                      return <React.Fragment key={sIdx}>{seg.text}</React.Fragment>;
                    });

                  return (
                    <>
                      <p className="indent-8">{renderSegs(cav.introParagraph)}</p>
                      <p className="indent-8">{renderSegs(cav.documentsIntroParagraph)}</p>

                      <div className="pl-8 space-y-2 no-print">
                        <input
                          type="text"
                          value={cavDoc1Input}
                          onChange={(e) => setCavDoc1Input(e.target.value)}
                          placeholder="Document 1 — e.g., Accreditation & Equivalency (A&E) Test Result / Certificate of Rating (COR)"
                          aria-label="Document 1"
                          className="w-full px-3 py-1.5 text-xs font-sans font-semibold text-slate-900 bg-blue-50/40 hover:bg-white focus:bg-white border border-slate-300 focus:border-blue-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                        <input
                          type="text"
                          value={cavDoc2Input}
                          onChange={(e) => setCavDoc2Input(e.target.value)}
                          placeholder="Document 2 — e.g., ALS Certificate of Completion / Diploma"
                          aria-label="Document 2"
                          className="w-full px-3 py-1.5 text-xs font-sans font-semibold text-slate-900 bg-blue-50/40 hover:bg-white focus:bg-white border border-slate-300 focus:border-blue-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                        <input
                          type="text"
                          value={cavDoc3Input}
                          onChange={(e) => setCavDoc3Input(e.target.value)}
                          placeholder="Additional document, if applicable"
                          aria-label="Additional document, if applicable"
                          className="w-full px-3 py-1.5 text-xs font-sans font-semibold text-slate-900 bg-blue-50/40 hover:bg-white focus:bg-white border border-slate-300 focus:border-blue-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>

                      <div className="hidden print:block pl-8 space-y-1 font-bold text-left">
                        {cav.submittedDocuments.map((docTitle, idx) => (
                          <p key={idx}>&bull; {docTitle}</p>
                        ))}
                      </div>

                      <p className="indent-8">{renderSegs(cav.specificallyParagraph)}</p>
                      <p className="indent-8">{renderSegs(cav.issuedParagraph)}</p>
                    </>
                  );
                })()}
              </div>

              {/* Seal and Certification Stamps */}
              <div className="pt-10 grid grid-cols-2 gap-8 text-center text-xs">
                <div className="space-y-1">
                  <div className="w-20 h-20 mx-auto rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400 font-sans uppercase">
                    Official Dry Seal
                  </div>
                  <p className="text-[10px] text-slate-500 pt-2 font-mono">{formatTcsdDivisionCode(activePasser.recordId)}</p>
                </div>

                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 tracking-wide border-b border-slate-900 pb-1 mx-2 font-serif">
                    MELISSA S. SANCHEZ, PhD, CESO VI
                  </p>
                  <p className="text-[11px] text-slate-700 font-serif leading-tight pt-0.5">
                    Assistant Schools Division Superintendent
                  </p>
                  <p className="text-[11px] text-slate-700 font-serif leading-tight">
                    Officer In-charge
                  </p>
                  <p className="text-[10px] text-slate-600 font-serif leading-tight">
                    Office of the Schools Division Superintendent
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Official DepEd MATATAG & Bagong Pilipinas Footer across all 3 documents */}
          <div className="mt-10 pt-4 relative">
            <img
              src={DEPED_FOOTER_LOGO_PATH}
              alt="DepEd MATATAG Bagong Pilipinas - Tarlac City Schools Division Official Footer"
              className="w-full h-auto object-contain select-none"
            />
          </div>
        </div>
      ) : (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center">
          <p className="text-slate-500 text-sm">No passer selected. Search for a learner above to issue an official verification document.</p>
        </div>
      )}

      {/* Print Output Modal */}
      {showPrintOutputModal && activePasser && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-output-modal-title"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Printer className="w-4 h-4 text-blue-300" />
                <div>
                  <h3 id="print-output-modal-title" className="text-sm font-bold tracking-tight">
                    Print Output
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {documentType === 'verification_slip'
                      ? 'Official ALS Rating & Completion Verification Slip (A4 Portrait)'
                      : documentType === 'certified_true_copy'
                      ? 'Certified True Copy Certification (A4 Portrait)'
                      : 'Certificate of Authentication and Verification (A4 Portrait)'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerIframePrint}
                  disabled={isPrinting}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isPrinting ? 'Printing...' : 'Print Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintOutputModal(false)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  aria-label="Close Print Output"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-200 p-4 sm:p-6 overflow-y-auto flex justify-center">
              <div className="bg-white shadow-xl border border-slate-300 w-full max-w-[794px] min-h-[1040px]">
                <iframe
                  srcDoc={printOutputHtml}
                  title="Print Output"
                  className="w-full h-[1060px] border-0 bg-white block"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
