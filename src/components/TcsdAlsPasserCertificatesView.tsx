/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Award,
  ShieldCheck,
  Search,
  Printer,
  CheckCircle,
  FileCheck,
  Building,
  User,
  Calendar,
  X,
  Copy,
  Check,
  Star,
  Sparkles,
  FileText,
  RotateCcw,
  Eye,
  ExternalLink,
  ChevronDown,
  Layers
} from 'lucide-react';
import { PasserDetailedRecord } from './TcsdAlsListOfPassersView';
import { LearningCenter } from '../types';
import { formatSignatoryName } from '../data/clcDetailsData';

interface TcsdAlsPasserCertificatesViewProps {
  passerList: PasserDetailedRecord[];
  learningCenters?: LearningCenter[];
  onNavigateToTable?: () => void;
  initialSearchQuery?: string;
  initialSelectedPasser?: PasserDetailedRecord | null;
}

export type CertificateTemplateType = 'certification_passer' | 'good_moral' | 'both_certificates';
export type CertificationCurriculumCohort = 'pre_2019' | 'sy_2019_present';

interface CertificateFormData {
  certType: CertificateTemplateType;
  curriculumCohort: CertificationCurriculumCohort;
  schoolYear: string;
  learnerName: string;
  genderPronoun: 'female' | 'male';
  assessmentType: string;
  programLevel: string;
  completerTitle: string;
  clcName: string;
  dateOfAssessment: string;
  legalBasisMemo: string;
  depedOrderRef: string;
  curriculumStatement: string;
  assessmentOutcomeNoun: string;
  eligibilityBullets: string[];
  shsOptionStatement: string;
  dayOfIssuance: string;
  monthOfIssuance: string;
  yearOfIssuance: string;
  issuancePurpose: string;
  k12LegalBasisParagraph: string;
  k12EligibilityOptions: string[];
  k12Purpose: string;
  k12DateOfIssuance: string;
  k12IssuingLocation: string;
  signatoryName: string;
  signatoryTitle: string;
}

const DEFAULT_K12_LEGAL_BASIS_PARAGRAPH =
  'DepEd Order No. 13, s. 2019, otherwise known as the Policy Guidelines on the Implementation of the Enhanced Alternative Learning System (ALS) 2.0, and Republic Act No. 11510, otherwise known as the Alternative Learning System Act, all ALS learners who have passed the ALS Assessment, whether through the Accreditation and Equivalency (A&E) Test or the Presentation Portfolio Assessment (PPA), shall be governed by the provisions of the ALS K to 12 Basic Education Curriculum.';

const DEFAULT_K12_ELIGIBILITY_OPTIONS = [
  'Higher Education, subject to the admission and documentary requirements of the accepting Higher Education Institution (HEI); or',
  'Skills Development and Technical-Vocational Education and Training (TVET) Programs, subject to the admission and documentary requirements of the accepting institution or training provider.'
];

const DEFAULT_SAMPLE_FORM_DATA: CertificateFormData = {
  certType: 'certification_passer',
  curriculumCohort: 'pre_2019',
  schoolYear: '2017-2018',
  learnerName: 'JOHN CEDRICK M. CASTAÑEDA',
  genderPronoun: 'male',
  assessmentType: 'Accreditation and Equivalency (A&E) Test',
  programLevel: 'HIGH SCHOOL LEVEL',
  completerTitle: 'High School Graduate',
  clcName: 'Sto. Cristo Integrated School in Barangay Sto. Cristo, Tarlac City',
  dateOfAssessment: 'November 19, 2017',
  legalBasisMemo: 'DepED Memorandum No. 76, s. 2018 and DepED Memorandum No. 102, s. 2018',
  depedOrderRef: 'DepED Order No. 027, s. 2018',
  curriculumStatement:
    'ALS under the Old Basic Education Curriculum prior to the implementation of the Senior High School in K to 12',
  assessmentOutcomeNoun: 'examination',
  eligibilityBullets: [
    'College/University, subject to the policies and requirements of the accepting Higher Education Institution.',
    'Skills development training programs'
  ],
  shsOptionStatement:
    'may also opt to take Senior High School (SHS) education and enroll in public Senior High School or in a recognized private school offering Senior High School, subject to the latter’s admission requirements.',
  dayOfIssuance: '3rd',
  monthOfIssuance: 'November',
  yearOfIssuance: '2026',
  issuancePurpose: 'for all legal intents and purposes',
  k12LegalBasisParagraph: DEFAULT_K12_LEGAL_BASIS_PARAGRAPH,
  k12EligibilityOptions: DEFAULT_K12_ELIGIBILITY_OPTIONS,
  k12Purpose: 'employment, further education, and other official or legal purposes',
  k12DateOfIssuance: 'December 4, 2026',
  k12IssuingLocation: 'Schools Division Office of Tarlac City, Brgy. Binauganan, Tarlac City',
  signatoryName: 'MELISSA S. SANCHEZ, PhD, CESO VI',
  signatoryTitle: 'Assistant Schools Division Superintendent\nOfficer In-charge\nOffice of the Schools Division Superintendent'
};

function isSy2019ToPresentPasser(passer: PasserDetailedRecord): boolean {
  const schoolYear = (passer.schoolYear || '').trim();
  const assessmentDate = (passer.dateOfAssessment || '').trim();
  const curriculumRaw = (passer.curriculum || '').replace(/\s+/g, ' ').trim().toLowerCase();

  const isExplicitBec =
    curriculumRaw.includes('2002') ||
    curriculumRaw.includes('basic education curriculum (bec)') ||
    (/\bbec\b/i.test(curriculumRaw) && !curriculumRaw.includes('k to 12') && !curriculumRaw.includes('k-12'));

  const syRangePattern = /\b((?:19|20)\d{2})\s*[-–—/]\s*((?:19|20)\d{2})\b/;
  const syRangeMatch = schoolYear.match(syRangePattern) || `${schoolYear} ${assessmentDate}`.match(syRangePattern);
  if (syRangeMatch) {
    const syStartYear = Number(syRangeMatch[1]);
    const syEndYear = Number(syRangeMatch[2]);
    if (syStartYear >= 2019 || syEndYear >= 2020) {
      return true;
    }
    if (syStartYear <= 2018 && syEndYear <= 2019) {
      return false;
    }
  }

  const syOnlyYears = (schoolYear.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);
  if (syOnlyYears.length > 0) {
    const maxSyYear = Math.max(...syOnlyYears);
    if (maxSyYear >= 2019 && !isExplicitBec) return true;
    if (maxSyYear <= 2018) return false;
  }

  const assessmentYears = (assessmentDate.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);
  if (assessmentYears.length > 0) {
    const maxAssessYear = Math.max(...assessmentYears);
    if (maxAssessYear >= 2020) return true;
    if (maxAssessYear <= 2018) return false;
  }

  if (
    curriculumRaw.includes('k to 12') ||
    curriculumRaw.includes('k-12') ||
    curriculumRaw.includes('als 2.0') ||
    curriculumRaw.includes('11510') ||
    curriculumRaw.includes('13, s. 2019')
  ) {
    return true;
  }

  return false;
}

function formatK12AssessmentLabel(rawAssessment?: string): string {
  const raw = (rawAssessment || '').trim();
  if (!raw) return 'Accreditation and Equivalency (A&E) Test';
  const hasPpa = /portfolio|\bppa\b/i.test(raw);
  const hasAe = /a&e|accreditation\s*(&|and)\s*equivalency/i.test(raw);
  if (hasPpa && hasAe) {
    return 'Accreditation and Equivalency (A&E) Test / Presentation Portfolio Assessment (PPA)';
  }
  if (hasPpa) {
    return 'Presentation Portfolio Assessment (PPA)';
  }
  if (hasAe) {
    return 'Accreditation and Equivalency (A&E) Test';
  }
  return raw;
}

function splitOrdinalDay(rawDay: string): { num: string; suffix: string } {
  const trimmed = (rawDay || '').trim();
  const match = trimmed.match(/^(\d+)\s*(st|nd|rd|th)$/i);
  if (!match) {
    return { num: trimmed, suffix: '' };
  }
  return { num: match[1], suffix: match[2].toLowerCase() };
}

export function TcsdAlsPasserCertificatesView({
  passerList,
  learningCenters = [],
  onNavigateToTable,
  initialSearchQuery = '',
  initialSelectedPasser = null
}: TcsdAlsPasserCertificatesViewProps) {
  // Search & Selector State
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery || '');
  const [selectedPasserId, setSelectedPasserId] = useState<string>(initialSelectedPasser?.recordId || '');
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);
  const printOutputRef = useRef<HTMLDivElement>(null);

  // Form State: Initialized with official DepEd template matching user's PDF attachment
  const [formData, setFormData] = useState<CertificateFormData>(DEFAULT_SAMPLE_FORM_DATA);

  // Filtered search list from passers (supports "Surname, First Name" and multi-token search)
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return passerList.slice(0, 15);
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
        const combinedName = `${(p.surname || '').toLowerCase()} ${(p.firstName || '').toLowerCase()} ${(p.middleName || '').toLowerCase()} ${(p.completeName || '').toLowerCase()}`.trim();
        const matchesTokens = tokens.length > 0 && tokens.every(t => combinedName.includes(t));
        const matchesIdField =
          (p.lrn || '').toLowerCase().includes(raw) ||
          (p.recordId || '').toLowerCase().includes(raw) ||
          (p.qrCode || p.barcode || '').toLowerCase().includes(raw) ||
          (p.portfolioCertificateNumber || '').toLowerCase().includes(raw);
        return matchesTokens || matchesIdField;
      })
      .slice(0, 25);
  }, [passerList, searchQuery]);

  // Load Passer record directly into form fields
  const handleLoadPasserToForm = (passer: PasserDetailedRecord) => {
    setSelectedPasserId(passer.recordId);
    const cleanMi = (passer.middleInitial || '').replace(/\.+$/, '').trim();
    const middleDisplay = cleanMi ? `${cleanMi}.` : (passer.middleName || '').trim();
    const nameUpper = [passer.firstName, middleDisplay, passer.surname]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();

    const isMale = (passer.gender || '').toLowerCase().startsWith('m');
    const isElem = (passer.programCompleted || '').toLowerCase().includes('elem');
    const assessmentRaw = (passer.typeOfAssessment || '').trim();
    const isPpaOnly =
      /portfolio/i.test(assessmentRaw) && !/a&e|accreditation\s*(&|and)\s*equivalency\s*test/i.test(assessmentRaw);
    const is2019Plus = isSy2019ToPresentPasser(passer);

    const resolvedVenue = (passer.placeOfAssessment || '').trim()
      || (passer.communityLearningCenter ? `${passer.communityLearningCenter}, Tarlac City` : '');
    const rawPurpose = (passer.purposeOfRequest || '').trim();
    const formattedPurpose = rawPurpose
      ? (/^for\b/i.test(rawPurpose) ? rawPurpose : `for ${rawPurpose}`)
      : 'for all legal intents and purposes';
    const strippedK12Purpose = rawPurpose
      ? rawPurpose.replace(/^for\s+/i, '').trim()
      : 'employment, further education, and other official or legal purposes';

    setFormData(prev => ({
      ...prev,
      curriculumCohort: is2019Plus ? 'sy_2019_present' : 'pre_2019',
      schoolYear: (passer.schoolYear || '').trim() || prev.schoolYear,
      learnerName: nameUpper || prev.learnerName,
      genderPronoun: isMale ? 'male' : 'female',
      programLevel: isElem
        ? 'ELEMENTARY LEVEL'
        : is2019Plus
          ? 'JUNIOR HIGH SCHOOL LEVEL'
          : 'HIGH SCHOOL LEVEL',
      completerTitle: isElem
        ? 'Elementary Graduate'
        : is2019Plus
          ? 'Junior High School Completer'
          : 'High School Graduate',
      clcName: resolvedVenue || (is2019Plus ? 'Sto. Cristo Integrated School, Barangay Sto. Cristo, Tarlac City' : prev.clcName),
      dateOfAssessment: passer.dateOfAssessment || prev.dateOfAssessment,
      assessmentType: is2019Plus
        ? formatK12AssessmentLabel(assessmentRaw)
        : (assessmentRaw || 'Accreditation and Equivalency (A&E) Test'),
      assessmentOutcomeNoun: isPpaOnly ? 'assessment' : 'examination',
      legalBasisMemo: isPpaOnly
        ? 'Joint Memorandum DM-OUCI-2021-316'
        : 'DepED Memorandum No. 76, s. 2018 and DepED Memorandum No. 102, s. 2018',
      depedOrderRef: isPpaOnly ? 'DepED Order No. 013, s. 2019' : 'DepED Order No. 027, s. 2018',
      curriculumStatement: isPpaOnly
        ? 'ALS under the K to 12 Basic Education Curriculum'
        : 'ALS under the Old Basic Education Curriculum prior to the implementation of the Senior High School in K to 12',
      issuancePurpose: formattedPurpose,
      k12Purpose: strippedK12Purpose
    }));
  };

  useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
    }
    if (initialSelectedPasser) {
      handleLoadPasserToForm(initialSelectedPasser);
    }
  }, [initialSearchQuery, initialSelectedPasser?.recordId]);

  const handleCohortChange = (nextCohort: CertificationCurriculumCohort) => {
    setFormData(prev => {
      const isElem = prev.programLevel.toLowerCase().includes('elem');
      const nextProgramLevel = isElem
        ? 'ELEMENTARY LEVEL'
        : nextCohort === 'sy_2019_present'
          ? 'JUNIOR HIGH SCHOOL LEVEL'
          : 'HIGH SCHOOL LEVEL';
      return {
        ...prev,
        curriculumCohort: nextCohort,
        programLevel: nextProgramLevel
      };
    });
  };

  // Reset to default sample from attached PDF
  const handleResetToSample = () => {
    setFormData(DEFAULT_SAMPLE_FORM_DATA);
    setSelectedPasserId('');
  };

  const handlePrint = () => {
    window.print();
  };

  const subjectPronoun = formData.genderPronoun === 'female' ? 'she' : 'he';
  const subjectPronounCap = formData.genderPronoun === 'female' ? 'She' : 'He';
  const ordinalDay = splitOrdinalDay(formData.dayOfIssuance);
  const isK12Cohort = formData.curriculumCohort === 'sy_2019_present';
  const isElemProgram = formData.programLevel.toLowerCase().includes('elem');
  const k12AssessmentLevelLabel = isElemProgram ? 'Elementary Level Assessment' : 'Junior High School Level Assessment';
  const k12CompletedProgramLabel = isElemProgram ? 'ALS Elementary Program' : 'ALS Junior High School Program';
  const k12NextLevelProgramLabel = isElemProgram ? 'Junior High School Program' : 'Senior High School Program';

  const formattedSignatoryName = formatSignatoryName(formData.signatoryName);

  const handleCopyText = () => {
    const issuanceLine = `This certificate is issued this ${formData.dayOfIssuance} day of ${formData.monthOfIssuance} ${formData.yearOfIssuance}, ${formData.issuancePurpose}.`;

    const pre2019CertificationText = `C E R T I F I C A T I O N\n\nThis is to certify that ${formData.learnerName} has taken the ${formData.assessmentType}, ${formData.programLevel} at ${formData.clcName} on ${formData.dateOfAssessment}.\n\nThis further certifies, based in ${formData.legalBasisMemo}, that ${subjectPronoun} PASSED the said ${formData.assessmentOutcomeNoun} in accordance with ${formData.depedOrderRef}, as a completer of ${formData.curriculumStatement}, ${subjectPronoun} is a ${formData.completerTitle} eligible for admission to:\n• ${formData.eligibilityBullets.join('\n• ')}\n\n${subjectPronounCap} ${formData.shsOptionStatement}\n\n${issuanceLine}\n\n${formattedSignatoryName}\n${formData.signatoryTitle}\n\nNOT VALID WITHOUT SEAL`;

    const k12QualificationHeading = isElemProgram
      ? `Upon successful completion of the Senior High School Program and compliance with all applicable requirements, ${subjectPronoun} may qualify for:`
      : `Upon successful completion of the Senior High School Program and compliance with all applicable requirements, ${subjectPronoun} may qualify for:`;

    const k12CertificationText = `C E R T I F I C A T I O N\n\nThis is to certify that ${formData.learnerName} has taken the ${formData.assessmentType} and PASSED the ${k12AssessmentLevelLabel} at ${formData.clcName}, on ${formData.dateOfAssessment}.\n\nThis further certifies that, pursuant to ${formData.k12LegalBasisParagraph}\n\nUpon completion of the ${k12CompletedProgramLabel}, the learner shall be eligible to proceed to the ${k12NextLevelProgramLabel} as the next level of basic education.\n\n${k12QualificationHeading}\n\n1. ${formData.k12EligibilityOptions[0] || ''}\n2. ${formData.k12EligibilityOptions[1] || ''}\n\nThis certification is issued upon the request of the above-named learner for ${formData.k12Purpose}.\n\nIssued this ${formData.k12DateOfIssuance} at ${formData.k12IssuingLocation}.\n\n${formattedSignatoryName}\n${formData.signatoryTitle}\n\nNOT VALID WITHOUT SEAL`;

    const certificationText = isK12Cohort ? k12CertificationText : pre2019CertificationText;

    const goodMoralText = `CERTIFICATE OF GOOD MORAL CHARACTER\n\nThis is to certify that ${formData.learnerName} has taken the ${formData.assessmentType}, ${formData.programLevel} at ${formData.clcName} on ${formData.dateOfAssessment}.\n\nFurthermore, ${subjectPronoun} has no records of misbehavior or any derogatory record kept/filed in this office.\n\n${issuanceLine}\n\n${formattedSignatoryName}\n${formData.signatoryTitle}`;

    const textContent =
      formData.certType === 'good_moral'
        ? goodMoralText
        : formData.certType === 'both_certificates'
          ? `${certificationText}\n\n----------------------------------------\n\n${goodMoralText}`
          : certificationText;

    navigator.clipboard.writeText(textContent);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  return (
    <div className="w-full flex flex-col gap-8 font-sans text-slate-800 pb-16 animate-fade-in">
      {/* Print Specific CSS to print ONLY the display output matching user's PDF */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 1cm;
          }
          body * {
            visibility: hidden;
          }
          #official-pdf-display-output, #official-pdf-display-output * {
            visibility: visible;
          }
          #official-pdf-display-output {
            position: absolute;
            left: 0;
            top: 0;
            width: 100% !important;
            margin: 0 !important;
            padding: 16px 24px !important;
            background: white !important;
            color: black !important;
            box-shadow: none !important;
            border: none !important;
          }
          .no-print {
            display: none !important;
          }
          .page-break:not(:last-child) {
            page-break-after: always;
            break-after: page;
          }
        }
      `}</style>

      {/* Hero Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-blue-800/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 no-print">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0 shadow-inner">
            <Award className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold tracking-tight text-white">
                Certificate of Passers &amp; Good Moral Certificate
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-xs font-semibold flex items-center gap-1">
                <Star className="w-3.5 h-3.5" />
                DepEd Standard Template
              </span>
            </div>
            <p className="text-xs text-blue-200/80 mt-1 max-w-2xl">
              Fill out the form below or autofill from registered passers to generate and print official DepEd ALS Passers Certifications and Certificates of Good Moral Character matching official division records.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 self-end md:self-center shrink-0">
          <a
            href="/assets/aistudio/ALS-CERTIFICATION-final-format-Female__1__ffe7d10c.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-blue-100 text-xs font-semibold transition flex items-center gap-1.5 border border-white/20"
            title="View attached official format reference PDF"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Attached PDF</span>
          </a>

          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
            title="Print the official document generated below"
          >
            <Printer className="w-4 h-4" />
            <span>Print Official Certificate</span>
          </button>
        </div>
      </div>

      {/* ============================================================= */}
      {/* SECTION 1: CERTIFICATE DESIGN FORM (AT THE TOP)               */}
      {/* ============================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 no-print flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-blue-700" />
              <span>Certificate Configuration Form</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize learner particulars, CLC venue, assessment date, memorandum, and signatories. Changes reflect instantly on the display output below.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetToSample}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
              title="Reset to sample data from attached PDF (John Cedrick M. Castañeda)"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Reset to Sample PDF</span>
            </button>
          </div>
        </div>

        {/* Quick Search & Autofill from Passers Database */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 shrink-0">
            <Search className="w-4 h-4 text-blue-700" />
            <span>Autofill from Registry:</span>
          </div>

          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by learner surname, first name, LRN, or QR Code to autofill..."
              className="w-full pl-3 pr-8 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={selectedPasserId}
            onChange={(e) => {
              const found = passerList.find(p => p.recordId === e.target.value);
              if (found) handleLoadPasserToForm(found);
            }}
            className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 max-w-[280px] truncate"
          >
            <option value="">-- Choose Registered Passer --</option>
            {searchResults.map(p => (
              <option key={p.recordId} value={p.recordId}>
                {p.surname}, {p.firstName} &bull; LRN: {p.lrn || p.recordId}
              </option>
            ))}
          </select>
        </div>

        {/* Form Fields Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Certificate Type Selection */}
          <div className="space-y-1.5 md:col-span-3">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Document Output Type
            </label>
            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, certType: 'certification_passer' }))}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  formData.certType === 'certification_passer'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Award className="w-4 h-4 text-amber-400" />
                <span>1. C E R T I F I C A T I O N (PPA Completer / Passer)</span>
              </button>
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, certType: 'good_moral' }))}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  formData.certType === 'good_moral'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>2. CERTIFICATE OF GOOD MORAL CHARACTER</span>
              </button>
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, certType: 'both_certificates' }))}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  formData.certType === 'both_certificates'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Layers className="w-4 h-4 text-blue-300" />
                <span>3. Both Documents (2-Page Official Set)</span>
              </button>
            </div>
          </div>

          {/* School Year Cohort Format Selector */}
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Certification Policy Cohort (Auto-Detected by School Year)
            </label>
            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => handleCohortChange('pre_2019')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  !isK12Cohort
                    ? 'bg-indigo-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>SY 2018-2019 &amp; Below (Old BEC Format)</span>
              </button>
              <button
                type="button"
                onClick={() => handleCohortChange('sy_2019_present')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  isK12Cohort
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>SY 2019-2020 to Present (ALS K to 12 / RA 11510)</span>
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Learner School Year
            </label>
            <input
              type="text"
              value={formData.schoolYear}
              onChange={(e) => {
                const nextSy = e.target.value;
                const syRange = nextSy.match(/\b((?:19|20)\d{2})\s*[-–—/]\s*((?:19|20)\d{2})\b/);
                const singleYears = (nextSy.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);
                setFormData(prev => {
                  let nextCohort = prev.curriculumCohort;
                  if (syRange) {
                    const sY = Number(syRange[1]);
                    const eY = Number(syRange[2]);
                    if (sY >= 2019 || eY >= 2020) nextCohort = 'sy_2019_present';
                    else if (sY <= 2018 && eY <= 2019) nextCohort = 'pre_2019';
                  } else if (singleYears.length > 0) {
                    const maxY = Math.max(...singleYears);
                    if (maxY >= 2019) nextCohort = 'sy_2019_present';
                    else if (maxY <= 2018) nextCohort = 'pre_2019';
                  }
                  const isElem = prev.programLevel.toLowerCase().includes('elem');
                  return {
                    ...prev,
                    schoolYear: nextSy,
                    curriculumCohort: nextCohort,
                    programLevel: isElem
                      ? 'ELEMENTARY LEVEL'
                      : nextCohort === 'sy_2019_present'
                        ? 'JUNIOR HIGH SCHOOL LEVEL'
                        : 'HIGH SCHOOL LEVEL'
                  };
                });
              }}
              placeholder="e.g. 2019-2020"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 font-semibold"
            />
          </div>

          {/* Learner Complete Name */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Learner Complete Name (In Bold Caps)
            </label>
            <input
              type="text"
              value={formData.learnerName}
              onChange={(e) => setFormData(prev => ({ ...prev, learnerName: e.target.value.toUpperCase() }))}
              placeholder="e.g. JOHN CEDRICK M. CASTAÑEDA"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 font-bold"
            />
          </div>

          {/* Gender Pronoun */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Gender Pronoun
            </label>
            <select
              value={formData.genderPronoun}
              onChange={(e) => setFormData(prev => ({ ...prev, genderPronoun: e.target.value as 'female' | 'male' }))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
            >
              <option value="male">Male (he / He)</option>
              <option value="female">Female (she / She)</option>
            </select>
          </div>

          {/* Assessment Type */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Assessment Type
            </label>
            <input
              type="text"
              value={formData.assessmentType}
              onChange={(e) => setFormData(prev => ({ ...prev, assessmentType: e.target.value }))}
              placeholder="Accreditation and Equivalency (A&E) Test"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Program Level */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Program Level (In Caps)
            </label>
            <input
              type="text"
              value={formData.programLevel}
              onChange={(e) => setFormData(prev => ({ ...prev, programLevel: e.target.value.toUpperCase() }))}
              placeholder="HIGH SCHOOL LEVEL"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 font-bold"
            />
          </div>

          {/* Completer Title */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Completer Title (Bold &amp; Underlined)
            </label>
            <input
              type="text"
              value={formData.completerTitle}
              onChange={(e) => setFormData(prev => ({ ...prev, completerTitle: e.target.value }))}
              placeholder="High School Graduate"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Date of Assessment */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Date of Assessment / Examination
            </label>
            <input
              type="text"
              value={formData.dateOfAssessment}
              onChange={(e) => setFormData(prev => ({ ...prev, dateOfAssessment: e.target.value }))}
              placeholder="November 19, 2017"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Testing Venue / Community Learning Center */}
          <div className="space-y-1 md:col-span-2">
            <label className="text-xs font-semibold text-slate-700">
              Testing Center / Community Learning Center Venue
            </label>
            <input
              type="text"
              value={formData.clcName}
              onChange={(e) => setFormData(prev => ({ ...prev, clcName: e.target.value }))}
              placeholder="Sto. Cristo Integrated School in Barangay Sto. Cristo, Tarlac City"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {isK12Cohort ? (
            <>
              {/* Legal Basis & Curriculum Paragraph (SY 2019-2020 to Present) */}
              <div className="space-y-1 md:col-span-3">
                <label className="text-xs font-semibold text-slate-700">
                  Legal Basis &amp; Curriculum Clause (follows &quot;This further certifies that, pursuant to ...&quot;)
                </label>
                <textarea
                  rows={3}
                  value={formData.k12LegalBasisParagraph}
                  onChange={(e) => setFormData(prev => ({ ...prev, k12LegalBasisParagraph: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
                />
              </div>

              {/* Qualification Option 1 & 2 */}
              <div className="space-y-1 md:col-span-3">
                <label className="text-xs font-semibold text-slate-700">
                  Qualification Item 1 (Senior High School Track Completion)
                </label>
                <input
                  type="text"
                  value={formData.k12EligibilityOptions[0] || ''}
                  onChange={(e) =>
                    setFormData(prev => ({
                      ...prev,
                      k12EligibilityOptions: [e.target.value, prev.k12EligibilityOptions[1] || '']
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1 md:col-span-3">
                <label className="text-xs font-semibold text-slate-700">
                  Qualification Item 2 (Skills Development / TVET Track)
                </label>
                <input
                  type="text"
                  value={formData.k12EligibilityOptions[1] || ''}
                  onChange={(e) =>
                    setFormData(prev => ({
                      ...prev,
                      k12EligibilityOptions: [prev.k12EligibilityOptions[0] || '', e.target.value]
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Purpose, Date of Issuance, Issuing Office */}
              <div className="space-y-1 md:col-span-3">
                <label className="text-xs font-semibold text-slate-700">
                  Purpose (follows &quot;upon the request of the above-named learner for ...&quot;)
                </label>
                <input
                  type="text"
                  value={formData.k12Purpose}
                  onChange={(e) => setFormData(prev => ({ ...prev, k12Purpose: e.target.value }))}
                  placeholder="employment, further education, and other official or legal purposes"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Date of Issuance (Certification)
                </label>
                <input
                  type="text"
                  value={formData.k12DateOfIssuance}
                  onChange={(e) => setFormData(prev => ({ ...prev, k12DateOfIssuance: e.target.value }))}
                  placeholder="December 4, 2026"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-semibold text-slate-700">
                  Issuing Office / Location (Certification)
                </label>
                <input
                  type="text"
                  value={formData.k12IssuingLocation}
                  onChange={(e) => setFormData(prev => ({ ...prev, k12IssuingLocation: e.target.value }))}
                  placeholder="Schools Division Office of Tarlac City, Brgy. Binauganan, Tarlac City"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </>
          ) : (
            <>
              {/* Assessment Outcome Noun */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Said Outcome Term (&quot;said ...&quot;)
                </label>
                <input
                  type="text"
                  value={formData.assessmentOutcomeNoun}
                  onChange={(e) => setFormData(prev => ({ ...prev, assessmentOutcomeNoun: e.target.value }))}
                  placeholder="examination"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Legal Basis Memoranda */}
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-semibold text-slate-700">
                  Legal Basis Memoranda (&quot;based in ...&quot;)
                </label>
                <input
                  type="text"
                  value={formData.legalBasisMemo}
                  onChange={(e) => setFormData(prev => ({ ...prev, legalBasisMemo: e.target.value }))}
                  placeholder="DepED Memorandum No. 76, s. 2018 and DepED Memorandum No. 102, s. 2018"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* DepED Order Reference */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  DepED Order Reference (&quot;in accordance with ...&quot;)
                </label>
                <input
                  type="text"
                  value={formData.depedOrderRef}
                  onChange={(e) => setFormData(prev => ({ ...prev, depedOrderRef: e.target.value }))}
                  placeholder="DepED Order No. 027, s. 2018"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Curriculum Statement */}
              <div className="space-y-1 md:col-span-3">
                <label className="text-xs font-semibold text-slate-700">
                  Curriculum Completion Clause (&quot;as a completer of ...&quot;)
                </label>
                <input
                  type="text"
                  value={formData.curriculumStatement}
                  onChange={(e) => setFormData(prev => ({ ...prev, curriculumStatement: e.target.value }))}
                  placeholder="ALS under the Old Basic Education Curriculum prior to the implementation of the Senior High School in K to 12"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* Eligibility Bullet 1 & Bullet 2 */}
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-semibold text-slate-700">
                  Eligibility Bullet 1
                </label>
                <input
                  type="text"
                  value={formData.eligibilityBullets[0] || ''}
                  onChange={(e) =>
                    setFormData(prev => ({
                      ...prev,
                      eligibilityBullets: [e.target.value, prev.eligibilityBullets[1] || '']
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Eligibility Bullet 2
                </label>
                <input
                  type="text"
                  value={formData.eligibilityBullets[1] || ''}
                  onChange={(e) =>
                    setFormData(prev => ({
                      ...prev,
                      eligibilityBullets: [prev.eligibilityBullets[0] || '', e.target.value]
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {/* SHS Option Paragraph (Certification Page 1) */}
              <div className="space-y-1 md:col-span-3">
                <label className="text-xs font-semibold text-slate-700">
                  Senior High School Option Clause (follows &quot;He / She&quot; on Certification)
                </label>
                <input
                  type="text"
                  value={formData.shsOptionStatement}
                  onChange={(e) => setFormData(prev => ({ ...prev, shsOptionStatement: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </>
          )}

          {/* Date of Issuance (Day, Month, Year - Pre-2019 Certification & Good Moral Certificate) */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Day of Issuance {isK12Cohort ? '(Good Moral)' : ''}
            </label>
            <input
              type="text"
              value={formData.dayOfIssuance}
              onChange={(e) => setFormData(prev => ({ ...prev, dayOfIssuance: e.target.value }))}
              placeholder="3rd"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Month of Issuance {isK12Cohort ? '(Good Moral)' : ''}
            </label>
            <input
              type="text"
              value={formData.monthOfIssuance}
              onChange={(e) => setFormData(prev => ({ ...prev, monthOfIssuance: e.target.value }))}
              placeholder="November"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Year of Issuance {isK12Cohort ? '(Good Moral)' : ''}
            </label>
            <input
              type="text"
              value={formData.yearOfIssuance}
              onChange={(e) => setFormData(prev => ({ ...prev, yearOfIssuance: e.target.value }))}
              placeholder="2026"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Issuance Purpose */}
          <div className="space-y-1 md:col-span-2">
            <label className="text-xs font-semibold text-slate-700">
              Issuance Purpose {isK12Cohort ? '(Good Moral)' : ''}
            </label>
            <input
              type="text"
              value={formData.issuancePurpose}
              onChange={(e) => setFormData(prev => ({ ...prev, issuancePurpose: e.target.value }))}
              placeholder="for all legal intents and purposes"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Signatory Name & Title */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Signatory Full Name
            </label>
            <input
              type="text"
              value={formData.signatoryName}
              onChange={(e) => setFormData(prev => ({ ...prev, signatoryName: e.target.value }))}
              placeholder="MELISSA S. SANCHEZ, PhD, CESO VI"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 font-bold"
            />
          </div>

          <div className="space-y-1 md:col-span-3">
            <label className="text-xs font-semibold text-slate-700">
              Signatory Designation
            </label>
            <textarea
              rows={3}
              value={formData.signatoryTitle}
              onChange={(e) => setFormData(prev => ({ ...prev, signatoryTitle: e.target.value }))}
              placeholder={'Assistant Schools Division Superintendent\nOfficer In-charge\nOffice of the Schools Division Superintendent'}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
            />
          </div>
        </div>

        {/* Quick Toolbar on the Form */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>Form synchronized with live preview below</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
              title="Copy official certificate text"
            >
              {copiedSuccess ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSuccess ? 'Copied Wording!' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Output Below</span>
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================= */}
      {/* SECTION 2: DISPLAY OUTPUT (BELOW THE FORM)                     */}
      {/* ============================================================= */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-2 no-print">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-800">
              Official Display Output (Exact PDF Layout Reproduction)
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-serif italic">
            Department of Education &bull; Region III &bull; Tarlac City Schools Division
          </span>
        </div>

        {/* Printable Official Document Container */}
        <div
          id="official-pdf-display-output"
          ref={printOutputRef}
          className="flex flex-col gap-12 w-full max-w-4xl mx-auto"
        >
          {/* ========================================================= */}
          {/* DOCUMENT 1: C E R T I F I C A T I O N                     */}
          {/* ========================================================= */}
          {(formData.certType === 'certification_passer' || formData.certType === 'both_certificates') && (
            <div className="bg-white rounded-2xl border border-slate-300 shadow-lg p-10 sm:p-14 md:p-16 text-slate-900 w-full relative flex flex-col justify-between min-h-[1050px] font-sans page-break">
              <div>
                {/* Official Header matching PDF Page 1 */}
                <div className="text-center pb-2 flex flex-col items-center">
                  <img
                    src="/assets/aistudio/DepEd_5c753948.png"
                    alt="Department of Education Official Seal"
                    className="w-16 h-16 sm:w-20 sm:h-20 object-contain mb-1.5"
                  />

                  <p className="font-old-english text-[15px] sm:text-base text-slate-900 leading-tight">
                    Republic of the Philippines
                  </p>
                  <p className="font-old-english text-2xl sm:text-[26px] text-slate-950 leading-tight">
                    Department of Education
                  </p>
                  <p className="text-xs uppercase tracking-wider text-slate-900 font-serif font-bold mt-0.5">
                    REGION III
                  </p>
                  <p className="text-sm font-bold uppercase tracking-wide text-slate-950 font-sans mt-0.5">
                    TARLAC CITY SCHOOLS DIVISION
                  </p>
                </div>

                {/* Divider Line */}
                <hr className="border-t-2 border-slate-900 my-3" />

                {/* Title: C E R T I F I C A T I O N */}
                <div className="text-center my-7">
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[0.35em] text-slate-950 font-sans">
                    C E R T I F I C A T I O N
                  </h1>
                </div>

                {/* Body Paragraphs matching School Year cohort wording */}
                {isK12Cohort ? (
                  <div className="space-y-4 text-[13.5px] sm:text-[14px] leading-[1.68] text-slate-950 text-justify font-sans px-2 sm:px-6">
                    {/* Paragraph 1 */}
                    <p className="indent-12">
                      This is to certify that <strong className="font-bold text-black">{formData.learnerName}</strong> has taken the{' '}
                      {formData.assessmentType} and <strong className="underline font-bold text-black">PASSED</strong> the{' '}
                      {k12AssessmentLevelLabel} at {formData.clcName}, on {formData.dateOfAssessment}.
                    </p>

                    {/* Paragraph 2 */}
                    <p className="indent-12">
                      This further certifies that, pursuant to {formData.k12LegalBasisParagraph}
                    </p>

                    {/* Paragraph 3 */}
                    <p className="indent-12">
                      Upon completion of the {k12CompletedProgramLabel}, the learner shall be eligible to proceed to the{' '}
                      {k12NextLevelProgramLabel} as the next level of basic education.
                    </p>

                    {/* Paragraph 4 */}
                    <p className="indent-12">
                      Upon successful completion of the Senior High School Program and compliance with all applicable requirements,{' '}
                      {subjectPronoun} may qualify for:
                    </p>

                    {/* Numbered Eligibility List */}
                    <ol className="list-decimal pl-16 sm:pl-20 space-y-1.5 text-slate-950">
                      {formData.k12EligibilityOptions.filter(o => o.trim()).map((option, idx) => (
                        <li key={idx} className="leading-relaxed pl-1">
                          {option}
                        </li>
                      ))}
                    </ol>

                    {/* Paragraph 5: Purpose */}
                    <p className="indent-12 pt-1">
                      This certification is issued upon the request of the above-named learner for {formData.k12Purpose}.
                    </p>

                    {/* Paragraph 6: Issuance Date & Location */}
                    <p className="indent-12">
                      Issued this {formData.k12DateOfIssuance} at {formData.k12IssuingLocation}.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6 text-sm sm:text-[15px] leading-[1.75] text-slate-950 text-justify font-sans px-2 sm:px-6">
                    {/* Paragraph 1 */}
                    <p className="indent-12">
                      This is to certify that <strong className="font-bold text-black">{formData.learnerName}</strong> has taken the{' '}
                      {formData.assessmentType}, {formData.programLevel} at {formData.clcName} on {formData.dateOfAssessment}.
                    </p>

                    {/* Paragraph 2 with underlined PASSED and completer title */}
                    <p className="indent-12">
                      This further certifies, based in {formData.legalBasisMemo}, that {subjectPronoun}{' '}
                      <strong className="underline font-bold text-black">PASSED</strong> the said {formData.assessmentOutcomeNoun} in accordance with{' '}
                      {formData.depedOrderRef}, as a completer of {formData.curriculumStatement}, {subjectPronoun} is a{' '}
                      <strong className="underline font-bold text-black">{formData.completerTitle}</strong> eligible for admission to:
                    </p>

                    {/* Bullets */}
                    <ul className="list-disc pl-16 sm:pl-20 space-y-2 text-slate-950">
                      {formData.eligibilityBullets.filter(b => b.trim()).map((bullet, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {bullet}
                        </li>
                      ))}
                    </ul>

                    {/* Paragraph 3 */}
                    <p className="indent-12 pt-1">
                      {subjectPronounCap} {formData.shsOptionStatement}
                    </p>

                    {/* Paragraph 4: Issuance Date Clause */}
                    <p className="indent-12">
                      This certificate is issued this{' '}
                      {ordinalDay.suffix ? (
                        <>
                          {ordinalDay.num}
                          <sup className="text-[0.7em]">{ordinalDay.suffix}</sup>
                        </>
                      ) : (
                        formData.dayOfIssuance
                      )}{' '}
                      day of {formData.monthOfIssuance} {formData.yearOfIssuance}, {formData.issuancePurpose}.
                    </p>
                  </div>
                )}

                {/* Signatory Block */}
                <div className={`${isK12Cohort ? 'mt-10 sm:mt-11' : 'mt-12 sm:mt-14'} text-center flex flex-col items-center`}>
                  <div className="w-96 max-w-full relative">
                    <p className="text-sm sm:text-base font-bold text-slate-950 tracking-tight">
                      {formattedSignatoryName}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-snug mt-0.5">
                      {formData.signatoryTitle}
                    </p>
                  </div>
                </div>

                {/* Seal Notice on Left */}
                <div className={`${isK12Cohort ? 'mt-7 sm:mt-8' : 'mt-10 sm:mt-12'} text-left px-2 sm:px-6`}>
                  <p className="text-xs uppercase font-sans tracking-wide text-slate-500 font-medium">
                    NOT VALID WITHOUT SEAL
                  </p>
                </div>
              </div>

              {/* Official Footer matching attached DepEd footer image */}
              <div className="mt-10 pt-4">
                <img
                  src="/assets/aistudio/Footer_19d57680.png"
                  alt="DepEd MATATAG Bagong Pilipinas - Tarlac City Schools Division Official Footer"
                  className="w-full h-auto object-contain select-none"
                />
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* DOCUMENT 2: CERTIFICATE OF GOOD MORAL CHARACTER           */}
          {/* ========================================================= */}
          {(formData.certType === 'good_moral' || formData.certType === 'both_certificates') && (
            <div className="bg-white rounded-2xl border border-slate-300 shadow-lg p-10 sm:p-14 md:p-16 text-slate-900 w-full relative flex flex-col justify-between min-h-[1050px] font-sans page-break">
              <div>
                {/* Official Header matching PDF Page 2 */}
                <div className="text-center pb-2 flex flex-col items-center">
                  <img
                    src="/assets/aistudio/DepEd_5c753948.png"
                    alt="Department of Education Official Seal"
                    className="w-16 h-16 sm:w-20 sm:h-20 object-contain mb-1.5"
                  />

                  <p className="font-old-english text-[15px] sm:text-base text-slate-900 leading-tight">
                    Republic of the Philippines
                  </p>
                  <p className="font-old-english text-2xl sm:text-[26px] text-slate-950 leading-tight">
                    Department of Education
                  </p>
                  <p className="text-xs uppercase tracking-wider text-slate-900 font-serif font-bold mt-0.5">
                    REGION III
                  </p>
                  <p className="text-sm font-bold uppercase tracking-wide text-slate-950 font-sans mt-0.5">
                    TARLAC CITY SCHOOLS DIVISION
                  </p>
                </div>

                {/* Divider Line */}
                <hr className="border-t-2 border-slate-900 my-3" />

                {/* Title: CERTIFICATE OF GOOD MORAL CHARACTER */}
                <div className="text-center my-8">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 font-sans uppercase">
                    CERTIFICATE OF GOOD MORAL CHARACTER
                  </h1>
                </div>

                {/* Body Paragraphs matching attached PDF Page 2 wording */}
                <div className="space-y-8 text-sm sm:text-[15px] leading-[1.8] text-slate-950 text-justify font-sans px-2 sm:px-6 pt-2">
                  {/* Paragraph 1 */}
                  <p className="indent-12">
                    This is to certify that <strong className="font-bold text-black">{formData.learnerName}</strong> has taken the{' '}
                    {formData.assessmentType}, {formData.programLevel} at {formData.clcName} on {formData.dateOfAssessment}.
                  </p>

                  {/* Paragraph 2 */}
                  <p className="indent-12">
                    Furthermore, {subjectPronoun}{' '}
                    <strong className="font-bold text-black">
                      has no records of misbehavior or any derogatory record kept/filed in this office.
                    </strong>
                  </p>

                  {/* Paragraph 3 */}
                  <p className="indent-12">
                    This certificate is issued this{' '}
                    {ordinalDay.suffix ? (
                      <>
                        {ordinalDay.num}
                        <sup className="text-[0.7em]">{ordinalDay.suffix}</sup>
                      </>
                    ) : (
                      formData.dayOfIssuance
                    )}{' '}
                    day of {formData.monthOfIssuance} {formData.yearOfIssuance}, {formData.issuancePurpose}.
                  </p>
                </div>

                {/* Signatory Block */}
                <div className="mt-20 sm:mt-24 text-center flex flex-col items-center">
                  <div className="w-96 max-w-full relative">
                    <p className="text-sm sm:text-base font-bold text-slate-950 tracking-tight">
                      {formattedSignatoryName}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-snug mt-0.5">
                      {formData.signatoryTitle}
                    </p>
                  </div>
                </div>
              </div>

              {/* Official Footer matching attached DepEd footer image */}
              <div className="mt-16 pt-4">
                <img
                  src="/assets/aistudio/Footer_19d57680.png"
                  alt="DepEd MATATAG Bagong Pilipinas - Tarlac City Schools Division Official Footer"
                  className="w-full h-auto object-contain select-none"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
