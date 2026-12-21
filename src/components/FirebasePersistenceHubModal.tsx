/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * FirebasePersistenceHubModal.tsx
 * Interactive Cloud Control Hub for Saving All Data & Media/Images to Firebase Cloud Firestore.
 */

import React, { useState, useEffect } from 'react';
import { 
  Database, 
  Cloud, 
  CloudUpload, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  X, 
  Image as ImageIcon, 
  Building2, 
  Users, 
  Handshake, 
  Briefcase, 
  Package, 
  FileText, 
  ShieldCheck, 
  ExternalLink,
  Sparkles
} from 'lucide-react';
import { 
  saveAllDataAndImagesToFirebase, 
  getFirebaseCloudMetrics, 
  FirebaseCloudMetrics, 
  PersistenceProgress 
} from '../services/firebaseDataPersistenceService';
import { LearnerRecord, LearningCenter, Partner } from '../types';

interface FirebasePersistenceHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  learners: LearnerRecord[];
  learningCenters: LearningCenter[];
  partners: Partner[];
}

export const FirebasePersistenceHubModal: React.FC<FirebasePersistenceHubModalProps> = ({
  isOpen,
  onClose,
  learners,
  learningCenters,
  partners
}) => {
  const [metrics, setMetrics] = useState<FirebaseCloudMetrics>({
    learnersCount: 0,
    learningCentersCount: 0,
    partnersCount: 0,
    barangaysCount: 0,
    mediaCount: 0,
    personnelCount: 0,
    inventoryCount: 0,
    lastUpdated: 'Checking...'
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [progress, setProgress] = useState<PersistenceProgress | null>(null);
  const [saveSuccessSummary, setSaveSuccessSummary] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchMetrics = async () => {
    setIsRefreshing(true);
    try {
      const data = await getFirebaseCloudMetrics();
      setMetrics(data);
    } catch (e: any) {
      console.warn('Failed to load metrics:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchMetrics();
    }
  }, [isOpen]);

  const handleSaveAll = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    setSaveSuccessSummary(null);

    try {
      const result = await saveAllDataAndImagesToFirebase({
        learners,
        learningCenters,
        partners,
        onProgress: (p) => setProgress(p)
      });
      setSaveSuccessSummary(result);
      await fetchMetrics();
    } catch (err: any) {
      console.error('Firebase save failed:', err);
      setErrorMessage(err.message || 'An error occurred while saving data to Firebase.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto animate-fade-in font-sans">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden text-slate-800">
        
        {/* Header Ribbon */}
        <div className="bg-gradient-to-r from-[#002B6D] via-[#023e9c] to-[#002B6D] text-white p-5 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
              <CloudUpload className="w-6 h-6 text-[#002B6D]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black tracking-tight text-white uppercase">
                  Firebase Cloud Data & Media Persistence Hub
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-400 text-slate-950 uppercase tracking-wider">
                  Live Cloud Firestore
                </span>
              </div>
              <p className="text-xs text-sky-200/90 font-medium mt-0.5">
                Database: <span className="font-mono text-amber-300 font-bold">ai-studio-tcsdalsdataspher-57a40909-6033-4625-bb6d-ed1c3de468bd</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-sky-200 hover:text-white rounded-xl hover:bg-white/10 transition cursor-pointer"
            title="Close Hub"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          
          {/* Quick Notice Banner */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-700">
            <ShieldCheck className="w-5 h-5 text-[#002B6D] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-[#002B6D]">
                Complete System Persistence: Tabular Datasets & Institutional Imagery
              </p>
              <p className="text-slate-600 leading-relaxed">
                Clicking <strong>"Save All Data & Images to Firebase"</strong> securely uploads and synchronizes all DepEd TCSD ALS DataSphere datasets: <strong>Official Seals & Logos (Base64 & Hosted)</strong>, <strong>79 Barangay Profiles & Census</strong>, <strong>73 Community Learning Centers & Facility Photos</strong>, <strong>Institutional Partners & MOA Signatures</strong>, <strong>Teacher 201-Files</strong>, <strong>Equipment Inventories</strong>, and <strong>Mapped ALS Learners</strong> directly into Cloud Firestore.
              </p>
            </div>
          </div>

          {/* Cloud Storage Current Metrics Grid */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center gap-1.5 font-mono">
                <Database className="w-4 h-4 text-[#002B6D]" /> Current Cloud Firestore Collection Metrics
              </h4>
              <button
                type="button"
                onClick={fetchMetrics}
                disabled={isRefreshing}
                className="text-[11px] font-bold text-[#002B6D] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Refreshing...' : 'Refresh Status'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Media & Images</span>
                  <ImageIcon className="w-4 h-4 text-purple-600" />
                </div>
                <div className="text-xl font-black text-slate-900">{metrics.mediaCount}</div>
                <div className="text-[10px] text-slate-500">Seals, Logos & Photos</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Barangay Profiles</span>
                  <Building2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-xl font-black text-slate-900">{metrics.barangaysCount}</div>
                <div className="text-[10px] text-slate-500">79 Tarlac City Barangays</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Learning Centers</span>
                  <Building2 className="w-4 h-4 text-sky-600" />
                </div>
                <div className="text-xl font-black text-slate-900">{metrics.learningCentersCount}</div>
                <div className="text-[10px] text-slate-500">73 CLCs & Facilities</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Partners & Linkages</span>
                  <Handshake className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-xl font-black text-slate-900">{metrics.partnersCount}</div>
                <div className="text-[10px] text-slate-500">Institutional MOAs</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Teachers & Staff</span>
                  <Briefcase className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-xl font-black text-slate-900">{metrics.personnelCount}</div>
                <div className="text-[10px] text-slate-500">201-Files & Photos</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">PPE & Equipment</span>
                  <Package className="w-4 h-4 text-teal-600" />
                </div>
                <div className="text-xl font-black text-slate-900">{metrics.inventoryCount}</div>
                <div className="text-[10px] text-slate-500">Physical Inventories</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1 col-span-2">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Enrolled & Mapped Learners</span>
                  <Users className="w-4 h-4 text-[#002B6D]" />
                </div>
                <div className="text-xl font-black text-[#002B6D]">{metrics.learnersCount}</div>
                <div className="text-[10px] text-slate-500">Dossiers in Cloud Firestore ({learners.length} active in memory)</div>
              </div>
            </div>
          </div>

          {/* Active Live Progress Feedback */}
          {isSaving && progress && (
            <div className="p-5 rounded-2xl bg-blue-50/80 border border-blue-200 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-[#002B6D] flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
                  Step {progress.step} of {progress.totalSteps}: {progress.collectionName.toUpperCase()}
                </span>
                <span className="font-mono text-blue-800 font-bold">
                  {Math.round((progress.step / progress.totalSteps) * 100)}%
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-blue-200/60 rounded-full h-2.5 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 h-2.5 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.step / progress.totalSteps) * 100}%` }}
                />
              </div>

              <p className="text-xs text-blue-900 font-medium">
                {progress.message}
              </p>
            </div>
          )}

          {/* Success Banner */}
          {saveSuccessSummary && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-xs text-emerald-900 animate-fade-in">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-emerald-800">
                  All Data and Images Successfully Saved to Firebase!
                </p>
                <p className="text-emerald-700">
                  Total of <strong>{saveSuccessSummary.totalSaved}</strong> records & assets committed across collections:
                  Media ({saveSuccessSummary.breakdown['app_media'] || 0}), 
                  Barangays ({saveSuccessSummary.breakdown['barangay_profiles'] || 0}), 
                  CLCs ({saveSuccessSummary.breakdown['learning_centers'] || 0}), 
                  Partners ({saveSuccessSummary.breakdown['partners'] || 0}), 
                  Personnel ({saveSuccessSummary.breakdown['personnel_records'] || 0}), 
                  Inventory ({saveSuccessSummary.breakdown['physical_inventories'] || 0}), 
                  Learners ({saveSuccessSummary.breakdown['learners'] || 0}).
                </p>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-900 animate-fade-in">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-rose-800">Persistence Operation Incomplete</p>
                <p className="text-rose-700">{errorMessage}</p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="bg-slate-50 border-t border-slate-200 p-4 px-6 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500 font-mono">
            Last Checked: {metrics.lastUpdated}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
            >
              Close
            </button>

            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSaving}
              className="px-5 py-2.5 bg-gradient-to-r from-[#002B6D] to-[#013586] hover:from-[#001D4A] hover:to-[#002B6D] text-white rounded-xl text-xs font-black transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50 active:scale-98"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                  <span>Saving All Data & Images...</span>
                </>
              ) : (
                <>
                  <CloudUpload className="w-4 h-4 text-amber-300" />
                  <span>Save All Data & Images to Firebase</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
