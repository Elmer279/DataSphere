/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  AETestRegistration,
  AEAssessmentLevel,
  AEExamType,
  AERegistrationStatus
} from '../types';

export const AE_REGISTRATIONS_COLLECTION = 'ae_test_registrations';
export const ADMIN_EMAIL = 'tcsdalstarlaccity@gmail.com';

export enum AEFirestoreOperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

interface FirestoreErrorInfo {
  error: string;
  operationType: AEFirestoreOperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleAEFirestoreError(
  error: unknown,
  operationType: AEFirestoreOperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    }
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isCurrentUserAEAdmin(): boolean {
  const current = auth.currentUser;
  return Boolean(current && current.emailVerified && current.email === ADMIN_EMAIL);
}

function clampString(value: string | undefined, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function formatTimestamp(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    const secs = Number((val as { seconds: number }).seconds);
    if (!Number.isNaN(secs)) return new Date(secs * 1000).toISOString();
  }
  return null;
}

export interface AETestRegistrationInput {
  registrationNo: string;
  lrn?: string;
  lastName: string;
  firstName: string;
  middleName?: string;
  gender: 'Male' | 'Female';
  dateOfBirth?: string;
  contactNumber?: string;
  barangay?: string;
  district: string;
  clcName: string;
  teacherName?: string;
  assessmentLevel: AEAssessmentLevel;
  schoolYear: string;
  testingCenter?: string;
  assessmentDate?: string;
  examType: AEExamType;
  status: AERegistrationStatus;
  remarks?: string;
}

function buildSanitizedFields(input: AETestRegistrationInput) {
  const lastName = clampString(input.lastName, 100);
  const firstName = clampString(input.firstName, 100);
  const middleName = clampString(input.middleName, 100);
  const fullName = clampString(
    `${lastName}, ${firstName}${middleName ? ` ${middleName}` : ''}`.trim(),
    250
  );

  if (!lastName || !firstName) {
    throw new Error('Both First Name and Last Name are required.');
  }

  const registrationNo = clampString(input.registrationNo, 64);
  const district = clampString(input.district, 80);
  const clcName = clampString(input.clcName, 200);
  const schoolYear = clampString(input.schoolYear, 20);

  if (!registrationNo || !district || !clcName || schoolYear.length < 4) {
    throw new Error('Registration No., District, Community Learning Center, and School Year are required.');
  }

  return {
    registrationNo,
    lrn: clampString(input.lrn, 20),
    lastName,
    firstName,
    middleName,
    fullName,
    gender: input.gender === 'Female' ? 'Female' : 'Male',
    dateOfBirth: clampString(input.dateOfBirth, 20),
    contactNumber: clampString(input.contactNumber, 30),
    barangay: clampString(input.barangay, 100),
    district,
    clcName,
    teacherName: clampString(input.teacherName, 150),
    assessmentLevel: input.assessmentLevel,
    schoolYear,
    testingCenter: clampString(input.testingCenter, 200),
    assessmentDate: clampString(input.assessmentDate, 20),
    examType: input.examType,
    status: input.status,
    remarks: clampString(input.remarks, 500)
  };
}

export async function listAETestRegistrations(maxRows = 250): Promise<AETestRegistration[]> {
  const current = auth.currentUser;
  if (!current) return [];

  try {
    const colRef = collection(db, AE_REGISTRATIONS_COLLECTION);
    const q = isCurrentUserAEAdmin()
      ? query(colRef, limit(maxRows))
      : query(colRef, where('createdBy', '==', current.uid), limit(maxRows));

    const snap = await getDocs(q);
    const rows: AETestRegistration[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, any>;
      return {
        id: d.id,
        registrationNo: String(data.registrationNo || ''),
        lrn: String(data.lrn || ''),
        lastName: String(data.lastName || ''),
        firstName: String(data.firstName || ''),
        middleName: String(data.middleName || ''),
        fullName: String(data.fullName || ''),
        gender: data.gender === 'Female' ? 'Female' : 'Male',
        dateOfBirth: String(data.dateOfBirth || ''),
        contactNumber: String(data.contactNumber || ''),
        barangay: String(data.barangay || ''),
        district: String(data.district || ''),
        clcName: String(data.clcName || ''),
        teacherName: String(data.teacherName || ''),
        assessmentLevel: data.assessmentLevel as AEAssessmentLevel,
        schoolYear: String(data.schoolYear || ''),
        testingCenter: String(data.testingCenter || ''),
        assessmentDate: String(data.assessmentDate || ''),
        examType: data.examType as AEExamType,
        status: data.status as AERegistrationStatus,
        remarks: String(data.remarks || ''),
        createdBy: String(data.createdBy || ''),
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt)
      };
    });

    rows.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
    return rows;
  } catch (err) {
    handleAEFirestoreError(err, AEFirestoreOperationType.LIST, AE_REGISTRATIONS_COLLECTION);
  }
}

export async function createAETestRegistration(
  input: AETestRegistrationInput
): Promise<AETestRegistration> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in with Google to register examinees in Cloud Firestore.');
  }

  const sanitized = buildSanitizedFields(input);
  const id = `ae-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const docPath = `${AE_REGISTRATIONS_COLLECTION}/${id}`;

  try {
    await setDoc(doc(db, AE_REGISTRATIONS_COLLECTION, id), {
      id,
      ...sanitized,
      createdBy: current.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    const nowIso = new Date().toISOString();
    return {
      id,
      ...sanitized,
      createdBy: current.uid,
      createdAt: nowIso,
      updatedAt: nowIso
    };
  } catch (err) {
    handleAEFirestoreError(err, AEFirestoreOperationType.CREATE, docPath);
  }
}

export async function updateAETestRegistration(
  id: string,
  input: AETestRegistrationInput
): Promise<Partial<AETestRegistration>> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in with Google to update registrations in Cloud Firestore.');
  }

  const sanitized = buildSanitizedFields(input);
  const docPath = `${AE_REGISTRATIONS_COLLECTION}/${id}`;

  try {
    await updateDoc(doc(db, AE_REGISTRATIONS_COLLECTION, id), {
      ...sanitized,
      updatedAt: serverTimestamp()
    });
    return {
      ...sanitized,
      updatedAt: new Date().toISOString()
    };
  } catch (err) {
    handleAEFirestoreError(err, AEFirestoreOperationType.UPDATE, docPath);
  }
}

export async function deleteAETestRegistration(id: string): Promise<void> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in with Google to delete registrations.');
  }

  const docPath = `${AE_REGISTRATIONS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, AE_REGISTRATIONS_COLLECTION, id));
  } catch (err) {
    handleAEFirestoreError(err, AEFirestoreOperationType.DELETE, docPath);
  }
}
