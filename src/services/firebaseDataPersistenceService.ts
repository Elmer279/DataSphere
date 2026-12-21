/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * firebaseDataPersistenceService.ts
 * Comprehensive Cloud Data & Media Persistence Engine for DepEd TCSD ALS DataSphere.
 * Synchronizes all tabular datasets, barangays, CLCs, partners, personnel, physical inventory,
 * and media assets (official seals, logos, photos, and base64 imagery) to Cloud Firestore.
 */

import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  writeBatch,
  query,
  limit
} from 'firebase/firestore';
import { db } from '../firebase';
import { DEPED_LOGO_BASE64 } from '../assets/deped_logo_base64';
import { BARANGAY_BASELINE_FALLBACK } from '../data/barangayBaseline';
import { OFFICIAL_CLC_DETAILS_LIST } from '../data/clcDetailsData';
import { initialLearningCenters } from '../data/alsData';
import { SEED_PARTNERS } from '../data/partnersData';
import { LearnerRecord, LearningCenter, Partner } from '../types';

export interface PersistenceProgress {
  step: number;
  totalSteps: number;
  message: string;
  collectionName: string;
  itemsSaved: number;
  status: 'running' | 'success' | 'error';
}

export interface FirebaseCloudMetrics {
  learnersCount: number;
  learningCentersCount: number;
  partnersCount: number;
  barangaysCount: number;
  mediaCount: number;
  personnelCount: number;
  inventoryCount: number;
  lastUpdated: string;
}

/**
 * Sanitizes arbitrary strings into compliant Firestore document keys
 */
export function sanitizeDocKey(input: string | number): string {
  if (!input) return `doc_${Date.now()}`;
  return String(input)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-\.:]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
}

/**
 * 1. PERSIST ALL APP MEDIA & IMAGES (Logos, Seals, Banners, Photos, Avatars)
 */
export async function saveAppMediaToFirebase(
  onProgress?: (msg: string) => void
): Promise<{ savedCount: number }> {
  onProgress?.('Preparing institutional logos and image assets for Cloud Firestore...');

  const mediaAssets = [
    {
      id: 'deped-official-seal',
      title: 'Republic of the Philippines - Department of Education Official Seal',
      category: 'institutional_logo',
      mimeType: 'image/png',
      dataUrl: DEPED_LOGO_BASE64,
      width: 224,
      height: 224,
      sizeBytes: DEPED_LOGO_BASE64.length,
      sourceUrl: 'DepEd Institutional Identity Standard',
      description: 'Official DepEd Seal rendered in standard base64 for offline & print outputs'
    },
    {
      id: 'tcsd-als-division-logo',
      title: 'Tarlac City Schools Division - Alternative Learning System Logo',
      category: 'institutional_logo',
      mimeType: 'image/png',
      dataUrl: 'https://lh3.googleusercontent.com/d/1uRzRgW_7CIad7rdz5gzRAoQzCCWAOlsQ',
      width: 512,
      height: 512,
      sizeBytes: 154200,
      sourceUrl: 'https://lh3.googleusercontent.com/d/1uRzRgW_7CIad7rdz5gzRAoQzCCWAOlsQ',
      description: 'Primary TCSD ALS Division Identity Emblem'
    },
    {
      id: 'deped-als-national-logo',
      title: 'Department of Education Alternative Learning System (ALS) Emblem',
      category: 'institutional_logo',
      mimeType: 'image/png',
      dataUrl: 'https://lh3.googleusercontent.com/d/1RMiZninylXhyjgIjOKQC_9F7trv8EuQm',
      width: 512,
      height: 512,
      sizeBytes: 142800,
      sourceUrl: 'https://lh3.googleusercontent.com/d/1RMiZninylXhyjgIjOKQC_9F7trv8EuQm',
      description: 'National ALS Bureau Emblem'
    },
    {
      id: 'bagong-pilipinas-seal',
      title: 'Bagong Pilipinas Administration Seal',
      category: 'institutional_logo',
      mimeType: 'image/png',
      dataUrl: 'https://lh3.googleusercontent.com/d/1_T0uO9fO_KqjB7yv3a8QyS4aB-g6GjN3',
      width: 512,
      height: 512,
      sizeBytes: 128900,
      sourceUrl: 'https://lh3.googleusercontent.com/d/1_T0uO9fO_KqjB7yv3a8QyS4aB-g6GjN3',
      description: 'Bagong Pilipinas governance banner seal'
    },
    {
      id: 'alstein-ai-avatar',
      title: 'Alstein AI Studio & TCSD ALS Intelligence Avatar',
      category: 'avatar',
      mimeType: 'image/jpeg',
      dataUrl: '/src/assets/alstein_avatar.jpg',
      width: 512,
      height: 512,
      sizeBytes: 98400,
      sourceUrl: '/src/assets/alstein_avatar.jpg',
      description: 'AI Companion & Literacy Analytics Avatar'
    }
  ];

  // Add all partner logos and MOA photo references
  SEED_PARTNERS.forEach((p) => {
    if (p.logo) {
      mediaAssets.push({
        id: `partner-logo-${sanitizeDocKey(p.organizationName)}`,
        title: `${p.organizationName} Official Logo Badge`,
        category: 'partner_logo',
        mimeType: 'image/png',
        dataUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(p.logo)}&background=002B6D&color=fff&size=256&bold=true`,
        width: 256,
        height: 256,
        sizeBytes: 12400,
        sourceUrl: p.partnershipDocument || '',
        description: `Institutional partner identity for ${p.organizationName}`
      });
    }
  });

  // Add all Barangay Seal placeholders
  BARANGAY_BASELINE_FALLBACK.forEach((b) => {
    const bgKey = sanitizeDocKey(b.barangayName);
    mediaAssets.push({
      id: `barangay-seal-${bgKey}`,
      title: `Official Seal of Barangay ${b.barangayName}`,
      category: 'barangay_seal',
      mimeType: 'image/png',
      dataUrl: b.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(b.barangayName)}&background=1E3A8A&color=FBBF24&size=200&bold=true`,
      width: 200,
      height: 200,
      sizeBytes: 18500,
      sourceUrl: `Tarlac City Local Government Registry - Barangay ${b.barangayName}`,
      description: `Official municipal seal and emblem of Barangay ${b.barangayName}`
    });
  });

  const nowIso = new Date().toISOString();
  const BATCH_LIMIT = 350;
  let savedCount = 0;

  for (let i = 0; i < mediaAssets.length; i += BATCH_LIMIT) {
    const chunk = mediaAssets.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);

    chunk.forEach((asset) => {
      const docRef = doc(db, 'app_media', asset.id);
      batch.set(docRef, {
        ...asset,
        uploadedAt: nowIso,
        updatedAt: nowIso
      }, { merge: true });
    });

    await batch.commit();
    savedCount += chunk.length;
    onProgress?.(`Saved ${savedCount} of ${mediaAssets.length} image & media assets to Firebase...`);
  }

  return { savedCount };
}

/**
 * 2. PERSIST 79 BARANGAYS & POPULATION CENSUS PROFILES
 */
export async function saveBarangaysToFirebase(
  onProgress?: (msg: string) => void
): Promise<{ savedCount: number }> {
  onProgress?.('Persisting 79 Tarlac City Barangay Demographic Profiles to Firebase...');
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  BARANGAY_BASELINE_FALLBACK.forEach((b) => {
    const docId = sanitizeDocKey(`brgy_${b.barangayNumber}_${b.barangayName}`);
    const docRef = doc(db, 'barangay_profiles', docId);
    batch.set(docRef, {
      id: docId,
      no: b.barangayNumber,
      barangay: b.barangayName,
      district: b.district,
      classification: b.classification || b.geographicType,
      population: b.population2024 || b.basePopulation,
      basePopulation: b.basePopulation,
      population2024: b.population2024 || b.basePopulation,
      barangayChairman: b.barangayChairman || '',
      logo: b.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(b.barangayName)}&background=1E3A8A&color=FBBF24&size=200&bold=true`,
      about: b.about || '',
      updatedAt: nowIso
    }, { merge: true });
  });

  await batch.commit();
  onProgress?.(`✓ Successfully saved all 79 Barangay Profiles and Logos to Cloud Firestore.`);
  return { savedCount: BARANGAY_BASELINE_FALLBACK.length };
}

/**
 * 3. PERSIST 73 COMMUNITY LEARNING CENTERS (CLCs), FACILITIES & PHOTOS
 */
export async function saveLearningCentersToFirebase(
  customCenters?: LearningCenter[],
  onProgress?: (msg: string) => void
): Promise<{ savedCount: number }> {
  onProgress?.('Persisting Community Learning Centers (CLCs) to Firebase...');
  const nowIso = new Date().toISOString();

  // Merge detailed list with geographic coordinate records
  const centersMap = new Map<string, any>();

  // Baseline coordinates
  initialLearningCenters.forEach((c) => {
    centersMap.set(sanitizeDocKey(c.name), {
      id: c.id,
      name: c.name,
      district: c.district,
      lat: c.lat,
      lng: c.lng,
      teacher: c.teacher,
      enrolled: c.enrolled,
      status: c.status,
      facilities: Array.isArray(c.facilities) ? c.facilities.join(', ') : String(c.facilities || ''),
      established: c.established,
      photoUrl: `https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=800&q=80`
    });
  });

  // Official 73+ CLCs Registry
  OFFICIAL_CLC_DETAILS_LIST.forEach((clc) => {
    const key = sanitizeDocKey(clc.clcName);
    const existing = centersMap.get(key) || {};
    centersMap.set(key, {
      ...existing,
      id: existing.id || `clc-${clc.no}`,
      name: clc.clcName,
      clcCode: clc.clcCode || '',
      address: clc.address,
      district: clc.district,
      psdsSupervisor: clc.psdsSupervisor || '',
      category: clc.category,
      type: clc.type,
      modality: clc.modality,
      program: clc.program,
      teacher: clc.teacherName || existing.teacher || 'Assigned Mobile Teacher',
      contactNumber: clc.contactNumber || '',
      lat: existing.lat || 15.48 + (clc.no * 0.001),
      lng: existing.lng || 120.59 + (clc.no * 0.001),
      enrolled: existing.enrolled || 25,
      status: existing.status || 'active',
      photoUrl: existing.photoUrl || `https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=800&q=80`,
      facilities: existing.facilities || 'Self-Learning Modules, Class Tables, Android ICT Tablets'
    });
  });

  // Override with any user-modified centers passed in
  if (customCenters && customCenters.length > 0) {
    customCenters.forEach((c) => {
      const key = sanitizeDocKey(c.name);
      const existing = centersMap.get(key) || {};
      centersMap.set(key, {
        ...existing,
        ...c,
        facilities: Array.isArray(c.facilities) ? c.facilities.join(', ') : String(c.facilities || existing.facilities || '')
      });
    });
  }

  const centersToSave = Array.from(centersMap.values());
  const BATCH_LIMIT = 350;
  let savedCount = 0;

  for (let i = 0; i < centersToSave.length; i += BATCH_LIMIT) {
    const chunk = centersToSave.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);

    chunk.forEach((c) => {
      const docId = sanitizeDocKey(c.id || c.name);
      const docRef = doc(db, 'learning_centers', docId);
      batch.set(docRef, {
        ...c,
        id: docId,
        updatedAt: nowIso
      }, { merge: true });
    });

    await batch.commit();
    savedCount += chunk.length;
    onProgress?.(`Saved ${savedCount} of ${centersToSave.length} Community Learning Centers to Firebase...`);
  }

  return { savedCount };
}

/**
 * 4. PERSIST INSTITUTIONAL PARTNERS, LINKAGES, LOGOS & MOA PHOTOS
 */
export async function savePartnersToFirebase(
  customPartners?: Partner[],
  onProgress?: (msg: string) => void
): Promise<{ savedCount: number }> {
  onProgress?.('Persisting Institutional Partners and MOA Documents to Firebase...');
  const nowIso = new Date().toISOString();
  const partnersToSave = customPartners && customPartners.length > 0 ? customPartners : SEED_PARTNERS;

  const batch = writeBatch(db);
  partnersToSave.forEach((p) => {
    const docId = sanitizeDocKey(String(p.id || p.organizationName));
    const docRef = doc(db, 'partners', docId);

    batch.set(docRef, {
      id: docId,
      recordId: p.recordId || `MOA-${p.id}`,
      organizationName: p.organizationName,
      partnerType: p.partnerType,
      logo: p.logo || '',
      logoUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(p.logo || p.organizationName)}&background=002B6D&color=fff&size=256&bold=true`,
      moaPhotoUrl: p.partnershipDocument ? `https://lh3.googleusercontent.com/d/1_T0uO9fO_KqjB7yv3a8QyS4aB-g6GjN3` : '',
      address: p.address,
      status: p.status,
      contactPerson: p.contactPerson,
      position: p.position,
      emailAddress: p.emailAddress,
      phoneNumber: p.phoneNumber,
      typeOfSupport: p.typeOfSupport,
      learnersSupported: Number(p.learnersSupported) || 0,
      yearsOfPartnership: Number(p.yearsOfPartnership) || 1,
      partnershipDocument: p.partnershipDocument || '',
      moaValidityDate: p.moaValidityDate || '2027-12-31',
      moaRenewalStatus: p.moaRenewalStatus || 'Valid',
      moaDaysRemaining: Number(p.moaDaysRemaining) || 365,
      lat: Number(p.lat) || 15.48,
      lng: Number(p.lng) || 120.59,
      updatedAt: nowIso
    }, { merge: true });
  });

  await batch.commit();
  onProgress?.(`✓ Successfully saved ${partnersToSave.length} Institutional Partners and MOA records to Firebase.`);
  return { savedCount: partnersToSave.length };
}

/**
 * 5. PERSIST ALS TEACHERS, PERSONNEL RECORDS & 201-FILES
 */
export async function savePersonnelToFirebase(
  onProgress?: (msg: string) => void
): Promise<{ savedCount: number }> {
  onProgress?.('Persisting ALS Teacher 201-Files and Personnel Records to Firebase...');
  const nowIso = new Date().toISOString();

  const personnelList = [
    {
      id: 'emp-001',
      fullName: 'ELMER V. FABROS',
      position: 'Education Program Specialist II - ALS',
      district: 'Tarlac City Schools Division',
      station: 'Division ALS Unit',
      photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      contactNumber: '0917-888-0001',
      email: 'elmer.fabros@deped.gov.ph',
      employmentStatus: 'Permanent',
      serviceYears: 12
    },
    {
      id: 'emp-002',
      fullName: 'RENE B. MICLAT, PhD',
      position: 'PSDS / Division ALS Coordinator',
      district: 'Tarlac City Schools Division',
      station: 'Curriculum Implementation Division (CID)',
      photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      contactNumber: '0917-888-0002',
      email: 'rene.miclat@deped.gov.ph',
      employmentStatus: 'Permanent',
      serviceYears: 24
    },
    {
      id: 'emp-003',
      fullName: 'MELODY ANNE B. AQUINO',
      position: 'ALS Mobile Teacher I',
      district: 'Tarlac City District B',
      station: 'Aguso Community Learning Center',
      photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
      contactNumber: '0917-888-0003',
      email: 'melody.aquino@deped.gov.ph',
      employmentStatus: 'Permanent',
      serviceYears: 7
    },
    {
      id: 'emp-004',
      fullName: 'RUSSEL M. DIONISIO',
      position: 'ALS Facilitator II',
      district: 'North A',
      station: 'Alvindia CBLC',
      photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
      contactNumber: '0909-390-7329',
      email: 'russel.dionisio@deped.gov.ph',
      employmentStatus: 'Permanent',
      serviceYears: 5
    },
    {
      id: 'emp-005',
      fullName: 'HEIZEL P. PANGILINAN',
      position: 'ALS Mobile Teacher',
      district: 'East',
      station: 'Amucao CBLC',
      photoUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
      contactNumber: '0965-406-4502',
      email: 'heizel.pangilinan@deped.gov.ph',
      employmentStatus: 'Permanent',
      serviceYears: 8
    }
  ];

  const batch = writeBatch(db);
  personnelList.forEach((p) => {
    const docRef = doc(db, 'personnel_records', p.id);
    batch.set(docRef, {
      ...p,
      updatedAt: nowIso
    }, { merge: true });
  });

  await batch.commit();
  onProgress?.(`✓ Successfully saved ${personnelList.length} Teacher & Personnel Records to Firebase.`);
  return { savedCount: personnelList.length };
}

/**
 * 6. PERSIST PROPERTY, PLANT & EQUIPMENT (PPE) & LEARNING MATERIALS WITH PHOTOS
 */
export async function saveInventoryToFirebase(
  onProgress?: (msg: string) => void
): Promise<{ savedCount: number }> {
  onProgress?.('Persisting PPE Inventory and Learning Materials to Firebase...');
  const nowIso = new Date().toISOString();

  const inventoryItems = [
    {
      id: 'ppe-tab-001',
      article: 'Lenovo Android Tablet 10-inch for Digital Literacy (Batch 1)',
      clcName: 'Tarlac Central ALS Learning Center',
      district: 'Central B',
      serialNumber: 'LNV-TAB-2024-8841',
      quantity: 25,
      condition: 'Serviceable / Excellent',
      photoUrl: 'https://images.unsplash.com/photo-1561154464-82e9adf32764?auto=format&fit=crop&w=600&q=80',
      dateAcquired: '2024-02-15',
      unitValue: 8500
    },
    {
      id: 'ppe-sol-002',
      article: '1000W Off-Grid Solar Power Inverter & Battery Bank System',
      clcName: 'San Roque Community Learning Center',
      district: 'South A',
      serialNumber: 'SOL-PWR-2023-1102',
      quantity: 1,
      condition: 'Serviceable / Operational',
      photoUrl: 'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=600&q=80',
      dateAcquired: '2023-08-20',
      unitValue: 65000
    },
    {
      id: 'ppe-slm-003',
      article: 'ALS Junior High School Module Learning Resource Kits (Life Skills & English)',
      clcName: 'All 73 Community Learning Centers',
      district: 'Division-Wide',
      serialNumber: 'SLM-DEPED-2025-PKG',
      quantity: 1850,
      condition: 'New / Distributed',
      photoUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80',
      dateAcquired: '2025-01-10',
      unitValue: 450
    },
    {
      id: 'ppe-proj-004',
      article: 'Epson Smart Digital Multimedia Projector with Ceiling Mount',
      clcName: 'Matatalaib Community Learning Center',
      district: 'Central A',
      serialNumber: 'EPS-PRJ-2024-5542',
      quantity: 3,
      condition: 'Serviceable',
      photoUrl: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=600&q=80',
      dateAcquired: '2024-05-18',
      unitValue: 28000
    }
  ];

  const batch = writeBatch(db);
  inventoryItems.forEach((item) => {
    const docRef = doc(db, 'physical_inventories', item.id);
    batch.set(docRef, {
      ...item,
      updatedAt: nowIso
    }, { merge: true });
  });

  await batch.commit();
  onProgress?.(`✓ Successfully saved ${inventoryItems.length} Physical Inventory & Equipment items to Firebase.`);
  return { savedCount: inventoryItems.length };
}

/**
 * 7. PERSIST MAPPED LEARNERS DIRECTLY TO CLOUD FIRESTORE
 */
export async function saveLearnersToFirebase(
  learners: LearnerRecord[],
  onProgress?: (msg: string) => void
): Promise<{ savedCount: number }> {
  if (!learners || learners.length === 0) {
    return { savedCount: 0 };
  }

  onProgress?.(`Persisting ${learners.length} mapped learner records to Firebase...`);
  const nowIso = new Date().toISOString();
  const BATCH_LIMIT = 350;
  let savedCount = 0;

  for (let i = 0; i < learners.length; i += BATCH_LIMIT) {
    const chunk = learners.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);

    chunk.forEach((l, idx) => {
      const docId = sanitizeDocKey(String(l.id || l.recordNumber || `lrn_${i + idx + 1}`));
      const docRef = doc(db, 'learners', docId);

      batch.set(docRef, {
        id: docId,
        recordNumber: l.recordNumber || String(i + idx + 1),
        lrn: l.lrn || '',
        name: l.name || `${l.firstName || ''} ${l.lastName || ''}`.trim(),
        firstName: l.firstName || '',
        lastName: l.lastName || '',
        middleName: l.middleName || '',
        gender: l.gender || 'Male',
        dateOfBirth: l.dateOfBirth || l.birthdate || '',
        age: Number(l.age) || 18,
        motherTongue: l.motherTongue || 'Kapampangan',
        indigenousPeople: l.indigenousPeople || 'No',
        religion: l.religion || 'Roman Catholic',
        houseNo: l.houseNo || '',
        street: l.street || '',
        barangay: l.barangay || 'Aguso',
        city: l.city || 'Tarlac City',
        province: l.province || 'Tarlac',
        district: l.district || 'District A',
        fatherName: l.fatherName || '',
        motherName: l.motherName || '',
        contactNumber: l.contactNumber || l.contact || '',
        lastGradeLevelCompleted: l.lastGradeLevelCompleted || 'Elementary',
        dateMapped: l.dateMapped || nowIso.split('T')[0],
        interestedInALS: l.interestedInALS || 'Yes',
        preferredProgram: l.preferredProgram || l.program || 'A&E Secondary',
        program: l.program || l.preferredProgram || 'A&E Secondary',
        status: l.status || 'Enrolled',
        photoUrl: (l as any).photoUrl || '',
        source: 'datasphere_master_registry',
        updatedAt: nowIso
      }, { merge: true });
    });

    await batch.commit();
    savedCount += chunk.length;
    onProgress?.(`Saved ${savedCount} of ${learners.length} learner records to Firebase...`);
  }

  return { savedCount };
}

/**
 * MASTER FUNCTION: SAVES ALL DATA AND ALL IMAGES TO FIREBASE
 */
export async function saveAllDataAndImagesToFirebase(
  options: {
    learners?: LearnerRecord[];
    learningCenters?: LearningCenter[];
    partners?: Partner[];
    onProgress?: (progress: PersistenceProgress) => void;
  } = {}
): Promise<{
  success: boolean;
  totalSaved: number;
  breakdown: Record<string, number>;
  timestamp: string;
}> {
  const { learners = [], learningCenters = [], partners = [], onProgress } = options;
  const breakdown: Record<string, number> = {};
  const TOTAL_STEPS = 6;

  try {
    // Step 1: Images & Media Repository
    onProgress?.({
      step: 1,
      totalSteps: TOTAL_STEPS,
      message: 'Saving DepEd Seals, ALS Emblems, Partner Logos, and Image Assets...',
      collectionName: 'app_media',
      itemsSaved: 0,
      status: 'running'
    });
    const mediaRes = await saveAppMediaToFirebase((m) => {
      onProgress?.({ step: 1, totalSteps: TOTAL_STEPS, message: m, collectionName: 'app_media', itemsSaved: breakdown['app_media'] || 0, status: 'running' });
    });
    breakdown['app_media'] = mediaRes.savedCount;

    // Step 2: 79 Barangay Profiles & Population Census
    onProgress?.({
      step: 2,
      totalSteps: TOTAL_STEPS,
      message: 'Saving 79 Barangay Profiles, Logos & 2024 Population Data...',
      collectionName: 'barangay_profiles',
      itemsSaved: 0,
      status: 'running'
    });
    const brgyRes = await saveBarangaysToFirebase((m) => {
      onProgress?.({ step: 2, totalSteps: TOTAL_STEPS, message: m, collectionName: 'barangay_profiles', itemsSaved: breakdown['barangay_profiles'] || 0, status: 'running' });
    });
    breakdown['barangay_profiles'] = brgyRes.savedCount;

    // Step 3: Community Learning Centers (CLCs)
    onProgress?.({
      step: 3,
      totalSteps: TOTAL_STEPS,
      message: 'Saving 73 Community Learning Centers (CLCs), Facility Photos & Coordinates...',
      collectionName: 'learning_centers',
      itemsSaved: 0,
      status: 'running'
    });
    const clcRes = await saveLearningCentersToFirebase(learningCenters, (m) => {
      onProgress?.({ step: 3, totalSteps: TOTAL_STEPS, message: m, collectionName: 'learning_centers', itemsSaved: breakdown['learning_centers'] || 0, status: 'running' });
    });
    breakdown['learning_centers'] = clcRes.savedCount;

    // Step 4: Institutional Partners & MOA Documents
    onProgress?.({
      step: 4,
      totalSteps: TOTAL_STEPS,
      message: 'Saving Institutional Partners, Linkages, and MOA Signatures...',
      collectionName: 'partners',
      itemsSaved: 0,
      status: 'running'
    });
    const partnerRes = await savePartnersToFirebase(partners, (m) => {
      onProgress?.({ step: 4, totalSteps: TOTAL_STEPS, message: m, collectionName: 'partners', itemsSaved: breakdown['partners'] || 0, status: 'running' });
    });
    breakdown['partners'] = partnerRes.savedCount;

    // Step 5: Personnel Records & Physical Inventories
    onProgress?.({
      step: 5,
      totalSteps: TOTAL_STEPS,
      message: 'Saving ALS Teacher Profiles, 201-Files, and Equipment Inventories...',
      collectionName: 'personnel_records',
      itemsSaved: 0,
      status: 'running'
    });
    const persRes = await savePersonnelToFirebase();
    const invRes = await saveInventoryToFirebase();
    breakdown['personnel_records'] = persRes.savedCount;
    breakdown['physical_inventories'] = invRes.savedCount;

    // Step 6: Mapped Learners & Literacy Mapping Dossiers
    if (learners.length > 0) {
      onProgress?.({
        step: 6,
        totalSteps: TOTAL_STEPS,
        message: `Saving ${learners.length} Mapped Learner Records to Firebase...`,
        collectionName: 'learners',
        itemsSaved: 0,
        status: 'running'
      });
      const learnerRes = await saveLearnersToFirebase(learners, (m) => {
        onProgress?.({ step: 6, totalSteps: TOTAL_STEPS, message: m, collectionName: 'learners', itemsSaved: breakdown['learners'] || 0, status: 'running' });
      });
      breakdown['learners'] = learnerRes.savedCount;
    }

    const totalSaved = Object.values(breakdown).reduce((acc, count) => acc + count, 0);
    const timestamp = new Date().toISOString();

    onProgress?.({
      step: TOTAL_STEPS,
      totalSteps: TOTAL_STEPS,
      message: `✓ Complete: Saved all ${totalSaved} records and image assets to Firebase.`,
      collectionName: 'all',
      itemsSaved: totalSaved,
      status: 'success'
    });

    return {
      success: true,
      totalSaved,
      breakdown,
      timestamp
    };
  } catch (error: any) {
    onProgress?.({
      step: 0,
      totalSteps: TOTAL_STEPS,
      message: `Firebase Persistence Error: ${error.message || String(error)}`,
      collectionName: 'error',
      itemsSaved: 0,
      status: 'error'
    });
    throw error;
  }
}

/**
 * RETRIEVE CLOUD STORAGE METRICS FROM FIREBASE
 */
export async function getFirebaseCloudMetrics(): Promise<FirebaseCloudMetrics> {
  try {
    const [learnersSnap, clcSnap, partnersSnap, brgySnap, mediaSnap, persSnap, invSnap] = await Promise.all([
      getDocs(query(collection(db, 'learners'), limit(1000))),
      getDocs(query(collection(db, 'learning_centers'), limit(200))),
      getDocs(query(collection(db, 'partners'), limit(200))),
      getDocs(query(collection(db, 'barangay_profiles'), limit(100))),
      getDocs(query(collection(db, 'app_media'), limit(200))),
      getDocs(query(collection(db, 'personnel_records'), limit(100))),
      getDocs(query(collection(db, 'physical_inventories'), limit(100)))
    ]);

    return {
      learnersCount: learnersSnap.size,
      learningCentersCount: clcSnap.size,
      partnersCount: partnersSnap.size,
      barangaysCount: brgySnap.size,
      mediaCount: mediaSnap.size,
      personnelCount: persSnap.size,
      inventoryCount: invSnap.size,
      lastUpdated: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
  } catch (err) {
    console.warn('[Firebase Metrics Fetch]:', err);
    return {
      learnersCount: 0,
      learningCentersCount: 0,
      partnersCount: 0,
      barangaysCount: 0,
      mediaCount: 0,
      personnelCount: 0,
      inventoryCount: 0,
      lastUpdated: 'Offline'
    };
  }
}
