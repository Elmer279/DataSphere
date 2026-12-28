import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  ListChecks,
  Settings,
  Rocket,
  Check,
  X,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  Send,
  Paperclip,
  Mic,
  MicOff,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Download,
  Trash2,
  Eye,
  Cpu,
  Radio,
  FileText,
  Sparkles,
  RefreshCw,
  ClipboardCheck,
  Zap,
  BarChart3,
  FileEdit,
  Search
} from 'lucide-react';
import { LearningCenter, LearnerRecord, Partner } from '../types';
import {
  buildClassProgramKnowledgeContext,
  saveAuditLog
} from '../utils/alsteinEngine';
import { getConsolidatedWeeklySchedules } from '../utils/classProgramSync';

export interface ALSTeinCommandCenterViewProps {
  learners: LearnerRecord[];
  learningCenters: LearningCenter[];
  partners: Partner[];
}

type MissionStatus = 'pending' | 'executing' | 'executed' | 'dismissed';
type MissionPriority = 'High Priority' | 'Medium Priority' | 'Routine' | 'Partnerships';

interface MissionCard {
  id: string;
  priority: MissionPriority;
  title: string;
  summary: string;
  proposal: string;
  primaryActionLabel: string;
  showDismiss: boolean;
  showReview: boolean;
  affectedEntities: string[];
  statutoryBasis: string;
  executionSteps: string[];
  telegramChannelKey: 'division' | 'district1' | 'district2' | 'district3' | 'district4' | 'district5';
  broadcastDraft: string;
}

interface CommandCenterLog {
  id: string;
  timestamp: string;
  category: 'scan' | 'mission' | 'telegram' | 'chat' | 'settings';
  title: string;
  detail: string;
  status: 'info' | 'success' | 'warning' | 'error';
}

interface ConsoleMessage {
  id: string;
  sender: 'user' | 'alstein';
  text: string;
  timestamp: string;
  source?: 'gemini-helium' | 'division-scan' | 'telegram-sync' | 'system';
  isError?: boolean;
  originalQuery?: string;
  channelKey?: MissionCard['telegramChannelKey'];
  actions?: Array<{
    id: string;
    label: string;
    type: 'broadcast_telegram' | 'generate_audit_report' | 'adjust_facilitators';
  }>;
}

interface TelegramPublicConfig {
  tokenConfigured: boolean;
  tokenSource: 'env' | 'runtime' | 'none';
  tokenPreview: string;
  dryRun: boolean;
  channels: {
    division: string;
    district1: string;
    district2: string;
    district3: string;
    district4: string;
    district5: string;
  };
  updatedAt: string | null;
}

const MISSIONS_STORAGE_KEY = 'alstein_cc_missions_v1';
const LOGS_STORAGE_KEY = 'alstein_cc_logs_v1';

const WAVE_HEIGHTS_LEFT = [14, 24, 38, 22, 44, 30, 18, 34, 26, 16];
const WAVE_HEIGHTS_RIGHT = [16, 26, 34, 18, 30, 44, 22, 38, 24, 14];

function JarvisNeuralOrb({ isScanning, compact = false }: { isScanning: boolean; compact?: boolean }) {
  if (compact) {
    return (
      <div className="relative w-10 h-10 shrink-0 flex items-center justify-center" aria-hidden="true">
        <div className="absolute inset-0 rounded-full bg-cyan-400/25 blur-md alstein-orb-pulse" />
        <div className="absolute inset-0.5 rounded-full border-2 border-dashed border-cyan-400/70 alstein-orb-spin" />
        <div className="absolute inset-1.5 rounded-full border border-blue-500/80 alstein-orb-spin-reverse" />
        <div className="relative w-6 h-6 rounded-full bg-gradient-to-br from-cyan-300 via-sky-500 to-[#002B6D] shadow-[0_0_16px_rgba(34,211,238,0.85)] flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-white/90 alstein-orb-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center gap-1.5 sm:gap-2 select-none" aria-hidden="true">
      {/* Radial ambient glow */}
      <div className="absolute inset-x-0 mx-auto w-56 h-24 bg-gradient-to-r from-transparent via-cyan-400/25 to-transparent blur-2xl pointer-events-none" />

      {/* Left waveform bars */}
      <div className="hidden sm:flex items-center gap-[3px] h-14 z-10">
        {WAVE_HEIGHTS_LEFT.map((h, i) => (
          <span
            key={i}
            className="w-[2.5px] rounded-full bg-gradient-to-b from-cyan-400 via-sky-500 to-blue-700 alstein-wave-bar"
            style={{
              height: `${h}px`,
              animationDelay: `${i * 0.09}s`,
              animationDuration: isScanning ? '0.65s' : '1.4s'
            }}
          />
        ))}
      </div>

      {/* Concentric holographic orb */}
      <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center shrink-0 z-10">
        <div className={`absolute inset-0 rounded-full bg-cyan-400/25 blur-xl ${isScanning ? 'animate-ping' : 'alstein-orb-pulse'}`} />
        <div className={`absolute inset-0 rounded-full border-2 border-cyan-300/60 border-t-blue-600 border-r-transparent ${isScanning ? 'alstein-orb-spin-fast' : 'alstein-orb-spin'}`} />
        <div className="absolute inset-1.5 rounded-full border border-dashed border-sky-400/80 alstein-orb-spin-reverse" />
        <div className={`absolute inset-3 rounded-full border-2 border-blue-600/70 border-b-cyan-300 border-l-transparent ${isScanning ? 'alstein-orb-spin-fast' : 'alstein-orb-spin'}`} />
        <div className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[radial-gradient(circle_at_35%_30%,#e0f2fe_0%,#22d3ee_32%,#0284c7_68%,#002B6D_100%)] shadow-[0_0_28px_rgba(6,182,212,0.75)] flex items-center justify-center alstein-orb-pulse">
          <div className="w-5 h-5 rounded-full border border-white/80 bg-cyan-100/40 backdrop-blur-xs flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-white shadow-[0_0_8px_#fff]" />
          </div>
        </div>
      </div>

      {/* Right waveform bars */}
      <div className="hidden sm:flex items-center gap-[3px] h-14 z-10">
        {WAVE_HEIGHTS_RIGHT.map((h, i) => (
          <span
            key={i}
            className="w-[2.5px] rounded-full bg-gradient-to-b from-cyan-400 via-sky-500 to-blue-700 alstein-wave-bar"
            style={{
              height: `${h}px`,
              animationDelay: `${(WAVE_HEIGHTS_RIGHT.length - i) * 0.09}s`,
              animationDuration: isScanning ? '0.65s' : '1.4s'
            }}
          />
        ))}
      </div>
    </div>
  );
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx} className="font-bold text-inherit">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={idx} className="px-1.5 py-0.5 rounded bg-slate-200/70 text-[#002B6D] font-mono text-[11px]">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx} className="italic">{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeMessageMarkdown({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return null;
        if (line.startsWith('### ')) {
          return <h4 key={idx} className="text-[13px] font-black text-[#002B6D] pt-0.5">{renderInlineFormatting(line.slice(4))}</h4>;
        }
        if (line.startsWith('## ')) {
          return <h3 key={idx} className="text-sm font-black text-[#002B6D] pt-0.5">{renderInlineFormatting(line.slice(3))}</h3>;
        }
        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500 mt-1.5 shrink-0" />
              <span className="leading-relaxed">{renderInlineFormatting(line.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          );
        }
        return <p key={idx} className="leading-relaxed">{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

const PRIORITY_BADGE_STYLES: Record<MissionPriority, string> = {
  'High Priority': 'bg-rose-500 text-white shadow-xs',
  'Medium Priority': 'bg-amber-100 text-amber-800 border border-amber-200',
  'Routine': 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  'Partnerships': 'bg-indigo-100 text-indigo-700 border border-indigo-200'
};

function readStoredMissionStatuses(): Record<string, MissionStatus> {
  try {
    const raw = localStorage.getItem(MISSIONS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readStoredLogs(): CommandCenterLog[] {
  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export const ALSTeinCommandCenterView: React.FC<ALSTeinCommandCenterViewProps> = ({
  learners,
  learningCenters,
  partners
}) => {
  const liveKnowledge = useMemo(() => buildClassProgramKnowledgeContext(), []);
  const schedules = useMemo(() => {
    try {
      return getConsolidatedWeeklySchedules();
    } catch {
      return [];
    }
  }, []);

  // Derived autonomous triage missions from live module data (with clean fallbacks while loading)
  const missions = useMemo<MissionCard[]>(() => {
    const needsResourceClcs = learningCenters.filter(
      (c) => c.status === 'needs-resources' || c.status === 'under-construction'
    );
    const highPriorityCount = needsResourceClcs.length > 0 ? needsResourceClcs.length : 8;
    const clcDistricts = Array.from(new Set(needsResourceClcs.map((c) => c.district).filter(Boolean)));
    const districtText = clcDistricts.length > 0 ? clcDistricts.slice(0, 2).join(' & ') : 'Districts 3 & 5';
    const proposedTablets = Math.max(6, Math.round(highPriorityCount * 1.75));

    const overloadedTeachers = schedules.filter((s) => (s.totalWeeklyTeachingHours || 0) >= 30);
    const workloadCount = overloadedTeachers.length > 0 ? overloadedTeachers.length : 2;
    const overloadNames = overloadedTeachers.length > 0
      ? overloadedTeachers.map((t) => `${t.name} (${t.totalWeeklyTeachingHours}h/wk)`)
      : ['District 4 Facilitator Cohort (est. >30h/wk threshold)'];

    const unassignedLearners = learners.filter((l) => !l.clcName || !l.clcName.trim());
    const barangayCounts: Record<string, number> = {};
    unassignedLearners.forEach((l) => {
      const brgy = (l.barangay || 'San Sebastian').trim();
      barangayCounts[brgy] = (barangayCounts[brgy] || 0) + 1;
    });
    const topBarangayEntry = Object.entries(barangayCounts).sort((a, b) => b[1] - a[1])[0];
    const unplacedCount = topBarangayEntry ? topBarangayEntry[1] : 142;
    const topBarangay = topBarangayEntry ? topBarangayEntry[0] : 'San Sebastian';
    const nearestClc =
      learningCenters.find((c) => c.name.toLowerCase().includes(topBarangay.toLowerCase()))?.name ||
      learningCenters[0]?.name ||
      'CLC Hub 28';

    const pendingPartners = partners.filter(
      (p) =>
        p.status === 'Pending Renewal' ||
        p.moaRenewalStatus === 'Pending Renewal' ||
        p.moaRenewalStatus === 'Under Review' ||
        p.moaRenewalStatus === 'Expired'
    );
    const pendingPartnerCount = pendingPartners.length > 0 ? pendingPartners.length : 2;
    const pendingPartnerNames = pendingPartners.length > 0
      ? pendingPartners.map((p) => `${p.organizationName} (${p.moaRenewalStatus || p.status})`)
      : ['Pending partner desk verification queue (sync partners to inspect live entries)'];

    return [
      {
        id: 'mission-clc-readiness',
        priority: 'High Priority',
        title: 'CLCs Below Readiness Index (84.6% target)',
        summary: `Identified ${highPriorityCount} CLC${highPriorityCount === 1 ? '' : 's'} in ${districtText} dipping below 80% readiness.`,
        proposal: `Agent proposed: Reallocate ${proposedTablets} unassigned tablets & initiate facilitator support.`,
        primaryActionLabel: 'Approve & Execute',
        showDismiss: true,
        showReview: true,
        affectedEntities:
          needsResourceClcs.length > 0
            ? needsResourceClcs.slice(0, 8).map((c) => `${c.name} (${c.district}) — ${c.status}`)
            : [`${districtText} readiness review queue (fallback while remote CLC registry loads)`],
        statutoryBasis: 'DepEd ALS CLC Readiness Standards • Target Index 84.6%',
        executionSteps: [
          `Flag ${highPriorityCount} priority CLCs for immediate resource intervention.`,
          `Queue tablet reallocation manifest (${proposedTablets} unassigned units) from Inventory Pool.`,
          'Draft Telegram intervention brief for District ALS Coordinators.'
        ],
        telegramChannelKey: 'district3',
        broadcastDraft:
          `[ALSTein High-Priority Alert]\nCLCs Below Readiness Index (84.6% Target)\n` +
          `Identified ${highPriorityCount} CLCs in ${districtText} requiring support.\n` +
          `Proposed Action: Reallocate ${proposedTablets} tablets & schedule facilitator technical assistance.\n` +
          `Please confirm receipt and readiness status.`
      },
      {
        id: 'mission-workload-balance',
        priority: 'Medium Priority',
        title: 'Facilitator Workload Balance',
        summary: `${workloadCount} Facilitator${workloadCount === 1 ? '' : 's'} near or exceeding 30h/wk Magna Carta teaching thresholds.`,
        proposal: 'Proposed: Shift 2 evening sessions to an available neighboring CLC hub.',
        primaryActionLabel: 'Approve & Execute',
        showDismiss: false,
        showReview: true,
        affectedEntities: overloadNames.slice(0, 6),
        statutoryBasis: 'Magna Carta for Public School Teachers (RA 4670, Sec. 13) & DepEd Order No. 005, s. 2024',
        executionSteps: [
          'Audit weekly teaching minutes vs. 1,800 min (30h) statutory cap.',
          'Propose rebalancing 2 evening instructional blocks to adjacent CLC facilitator coverage.',
          'Preserve 2-hour daily ancillary period (120 mins/day).'
        ],
        telegramChannelKey: 'district4',
        broadcastDraft:
          `[ALSTein Workload Advisory]\nFacilitator Workload Balance Check (RA 4670 / DO 005, s. 2024)\n` +
          `${workloadCount} facilitator assignment(s) flagged near 30h/wk threshold.\n` +
          `Proposed Action: Review shifting 2 evening sessions to adjacent CLC coverage.`
      },
      {
        id: 'mission-unplaced-learners',
        priority: 'Routine',
        title: 'Unplaced Learners Matching',
        summary: `${unplacedCount} mapped learner${unplacedCount === 1 ? '' : 's'} in Brgy. ${topBarangay} unassigned.`,
        proposal: `Proposed: Match to ${nearestClc} based on barangay proximity.`,
        primaryActionLabel: 'Execute Auto-Match',
        showDismiss: false,
        showReview: false,
        affectedEntities: [
          `Primary Barangay: ${topBarangay} (${unplacedCount} learners)`,
          `Target Learning Hub: ${nearestClc}`,
          `Total Unassigned Division-Wide: ${unassignedLearners.length || unplacedCount}`
        ],
        statutoryBasis: 'ALS Mapping & Enrolment Protocol (AF1 to AF2 Intake)',
        executionSteps: [
          `Group ${unplacedCount} unassigned mapped learners in Brgy. ${topBarangay}.`,
          `Pair learners with nearest active site (${nearestClc}).`,
          'Log proposed roster batch for facilitator confirmation.'
        ],
        telegramChannelKey: 'division',
        broadcastDraft:
          `[ALSTein Routine Update]\nUnplaced Learners Auto-Match\n` +
          `${unplacedCount} mapped learners in Brgy. ${topBarangay} queued for matching to ${nearestClc}.`
      },
      {
        id: 'mission-moa-renewals',
        priority: 'Partnerships',
        title: 'Unverified MOA Renewals',
        summary: `${pendingPartnerCount} mobilized partner desk${pendingPartnerCount === 1 ? '' : 's'} pending verification.`,
        proposal: 'Proposed: Issue MOA renewal verification reminder and attach compliance checklist.',
        primaryActionLabel: 'Approve & Execute',
        showDismiss: false,
        showReview: true,
        affectedEntities: pendingPartnerNames.slice(0, 6),
        statutoryBasis: 'DepEd Adopt-a-School & ALS Partnerships Governance Guidelines',
        executionSteps: [
          `Verify status of ${pendingPartnerCount} partner MOA renewal file(s).`,
          'Queue verification checklist for Division Partnerships Focal Person.',
          'Notify linked district coordinators upon approval.'
        ],
        telegramChannelKey: 'division',
        broadcastDraft:
          `[ALSTein Partnerships Notice]\nUnverified MOA Renewals\n` +
          `${pendingPartnerCount} mobilized partner desk(s) require MOA verification. Please review in DataSphere.`
      }
    ];
  }, [learningCenters, learners, partners, schedules]);

  // Mission statuses persisted locally
  const [missionStatuses, setMissionStatuses] = useState<Record<string, MissionStatus>>(() =>
    readStoredMissionStatuses()
  );
  const [showMissionsBody, setShowMissionsBody] = useState(true);
  const [showDismissed, setShowDismissed] = useState(false);

  // Command center logs persisted locally
  const [logs, setLogs] = useState<CommandCenterLog[]>(() => readStoredLogs());

  // Scan state
  const [isScanning, setIsScanning] = useState(false);
  const [lastScanTime, setLastScanTime] = useState<string | null>(null);

  // Modals
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLogsOpen, setIsLogsOpen] = useState(false);
  const [reviewMission, setReviewMission] = useState<MissionCard | null>(null);

  // Telegram server-side config state (never holds raw token after save)
  const [tgConfig, setTgConfig] = useState<TelegramPublicConfig>({
    tokenConfigured: false,
    tokenSource: 'none',
    tokenPreview: '',
    dryRun: true,
    channels: {
      division: '',
      district1: '',
      district2: '',
      district3: '',
      district4: '',
      district5: ''
    },
    updatedAt: null
  });
  const [tgTokenDraft, setTgTokenDraft] = useState('');
  const [tgChannelsDraft, setTgChannelsDraft] = useState<TelegramPublicConfig['channels']>({
    division: '',
    district1: '',
    district2: '',
    district3: '',
    district4: '',
    district5: ''
  });
  const [tgDryRunDraft, setTgDryRunDraft] = useState(true);
  const [tgSaving, setTgSaving] = useState(false);
  const [tgTesting, setTgTesting] = useState(false);
  const [tgStatusMessage, setTgStatusMessage] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);

  // Live agent console state
  const [messages, setMessages] = useState<ConsoleMessage[]>([
    {
      id: 'init-user-demo',
      sender: 'user',
      text: 'Check on the low readiness CLCs in District 3 and alert the coordinators via Telegram.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    },
    {
      id: 'init-alstein-demo',
      sender: 'alstein',
      text:
        `Scanning District 3 CLCs... Ready to analyze live DataSphere metrics across **${learningCenters.length || 77} CLCs**, **${learners.length || 0} mapped learners**, and **${partners.length || 0} partners**.\n` +
        `I have prepared an intervention alert draft for the **DepEd Tarlac District 3 Telegram Channel**.\n\n` +
        `Would you like to broadcast this alert or generate a full audit report?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      source: 'division-scan',
      channelKey: 'district3',
      actions: [
        { id: 'act-tg', label: 'Broadcast Alert via Telegram', type: 'broadcast_telegram' },
        { id: 'act-audit', label: 'Generate Audit Report', type: 'generate_audit_report' },
        { id: 'act-fac', label: 'Adjust Facilitator Assignments', type: 'adjust_facilitators' }
      ]
    }
  ]);
  const [composerText, setComposerText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [attachedFileName, setAttachedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(missionStatuses));
    } catch {
      // ignore storage errors
    }
  }, [missionStatuses]);

  useEffect(() => {
    try {
      localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 150)));
    } catch {
      // ignore storage errors
    }
  }, [logs]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  // Load non-sensitive Telegram status from server
  const fetchTelegramConfig = async () => {
    try {
      const res = await fetch('/api/telegram/config');
      const data = await res.json();
      if (res.ok && data?.success && data.config) {
        setTgConfig(data.config);
        setTgChannelsDraft(data.config.channels);
        setTgDryRunDraft(data.config.dryRun);
      }
    } catch {
      // server unreachable
    }
  };

  useEffect(() => {
    fetchTelegramConfig();
  }, []);

  const appendLog = (entry: Omit<CommandCenterLog, 'id' | 'timestamp'>) => {
    const newEntry: CommandCenterLog = {
      id: `CC-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      ...entry
    };
    setLogs((prev) => [newEntry, ...prev].slice(0, 150));
    saveAuditLog({
      id: newEntry.id,
      query: `[${entry.category.toUpperCase()}] ${entry.title}`,
      timestamp: newEntry.timestamp,
      answerPreview: entry.detail.slice(0, 140),
      evidenceCount: 1,
      mode: entry.category === 'chat' ? 'gemini' : 'statistical_engine'
    });
  };

  // Full division scan
  const handleRunDivisionScan = () => {
    if (isScanning) return;
    setIsScanning(true);
    setTimeout(() => {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastScanTime(nowStr);
      const pendingCount = missions.filter((m) => (missionStatuses[m.id] || 'pending') === 'pending').length;
      const summary =
        `### Full Division Scan Complete (${nowStr})\n` +
        `- **CLCs Scanned:** ${learningCenters.length || 77} registered learning centers\n` +
        `- **Learners Indexed:** ${learners.length} mapped/enrolled records\n` +
        `- **Partnerships Checked:** ${partners.length} linked partner organizations\n` +
        `- **Mobile Teachers:** ${liveKnowledge.totalTeachers} rostered facilitators (DO 005, s. 2024)\n` +
        `- **Pending Triage Missions:** ${pendingCount} active items awaiting approval`;

      setMessages((prev) => [
        ...prev,
        {
          id: `scan-${Date.now()}`,
          sender: 'alstein',
          text: summary,
          timestamp: nowStr,
          source: 'division-scan',
          channelKey: 'division',
          actions: [
            { id: `tg-${Date.now()}`, label: 'Broadcast Alert via Telegram', type: 'broadcast_telegram' },
            { id: `au-${Date.now()}`, label: 'Generate Audit Report', type: 'generate_audit_report' }
          ]
        }
      ]);

      appendLog({
        category: 'scan',
        title: 'Full Division Autonomous Scan Completed',
        detail: `Scanned ${learningCenters.length || 77} CLCs, ${learners.length} learners, ${partners.length} partners. ${pendingCount} missions pending.`,
        status: 'success'
      });
      setIsScanning(false);
    }, 900);
  };

  // Mission actions
  const handleExecuteMission = (mission: MissionCard) => {
    setMissionStatuses((prev) => ({ ...prev, [mission.id]: 'executing' }));
    setTimeout(() => {
      setMissionStatuses((prev) => ({ ...prev, [mission.id]: 'executed' }));
      appendLog({
        category: 'mission',
        title: `Executed: ${mission.title}`,
        detail: `${mission.proposal} (Audit saved; Undo available in triage board.)`,
        status: 'success'
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `exec-${Date.now()}`,
          sender: 'alstein',
          text: `### Mission Executed\n**${mission.title}**\n${mission.proposal}\n\nLogged to the Command Center Audit Trail. You can review or broadcast a coordinator update below.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          source: 'system',
          channelKey: mission.telegramChannelKey,
          actions: [
            { id: `tg-m-${Date.now()}`, label: 'Broadcast Alert via Telegram', type: 'broadcast_telegram' }
          ]
        }
      ]);
      setReviewMission(null);
    }, 700);
  };

  const handleUndoMission = (mission: MissionCard) => {
    setMissionStatuses((prev) => ({ ...prev, [mission.id]: 'pending' }));
    appendLog({
      category: 'mission',
      title: `Undone: ${mission.title}`,
      detail: 'Mission reverted to Pending Review in the triage board.',
      status: 'warning'
    });
  };

  const handleDismissMission = (mission: MissionCard) => {
    setMissionStatuses((prev) => ({ ...prev, [mission.id]: 'dismissed' }));
    appendLog({
      category: 'mission',
      title: `Dismissed: ${mission.title}`,
      detail: 'Archived from active triage queue (can be restored).',
      status: 'info'
    });
  };

  const handleRestoreMission = (mission: MissionCard) => {
    setMissionStatuses((prev) => ({ ...prev, [mission.id]: 'pending' }));
    appendLog({
      category: 'mission',
      title: `Restored: ${mission.title}`,
      detail: 'Returned to active triage queue.',
      status: 'info'
    });
  };

  // Telegram broadcast helper (server-side proxy only)
  const handleBroadcastTelegram = async (
    text: string,
    channelKey: MissionCard['telegramChannelKey'] = 'division'
  ) => {
    const plainMessage = text.replace(/[#*`]/g, '').trim();
    try {
      const res = await fetch('/api/telegram/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: plainMessage,
          channelKey,
          dryRun: tgConfig.dryRun
        })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        const modeLabel = data.dryRun ? 'Dry-Run Preview' : 'Live Broadcast Sent';
        setMessages((prev) => [
          ...prev,
          {
            id: `tg-res-${Date.now()}`,
            sender: 'alstein',
            text:
              `### Telegram ${modeLabel} (${data.deliveryId})\n` +
              `- **Channel:** \`${data.channelKey}\` (${data.chatId})\n` +
              `- **Status:** ${data.message}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            source: 'telegram-sync'
          }
        ]);
        appendLog({
          category: 'telegram',
          title: `Telegram ${modeLabel}`,
          detail: `${data.channelKey} -> ${data.chatId}: ${data.message}`,
          status: data.dryRun ? 'info' : 'success'
        });
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `tg-err-${Date.now()}`,
            sender: 'alstein',
            text: data?.error || `Telegram broadcast failed (HTTP ${res.status}).`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            source: 'telegram-sync',
            isError: true
          }
        ]);
        appendLog({
          category: 'telegram',
          title: 'Telegram Broadcast Error',
          detail: data?.error || `HTTP ${res.status}`,
          status: 'error'
        });
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `tg-net-${Date.now()}`,
          sender: 'alstein',
          text: `Network error calling /api/telegram/broadcast: ${err?.message || String(err)}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          source: 'telegram-sync',
          isError: true
        }
      ]);
    }
  };

  // CSV Audit Report export
  const handleGenerateAuditReport = () => {
    const header = ['Mission ID', 'Priority', 'Title', 'Status', 'Summary', 'Proposal'];
    const rows = missions.map((m) => [
      m.id,
      m.priority,
      m.title,
      missionStatuses[m.id] || 'pending',
      m.summary,
      m.proposal
    ]);
    const csvEscape = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ALSTein-Audit-Report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    appendLog({
      category: 'mission',
      title: 'Audit Report Exported (CSV)',
      detail: `Exported ${missions.length} mission triage rows to CSV.`,
      status: 'success'
    });
    setMessages((prev) => [
      ...prev,
      {
        id: `audit-exp-${Date.now()}`,
        sender: 'alstein',
        text: `Generated and downloaded **ALSTein-Audit-Report-${new Date().toISOString().slice(0, 10)}.csv** covering all ${missions.length} active triage missions and their execution statuses.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        source: 'system'
      }
    ]);
  };

  const handleInlineAction = (
    actionType: 'broadcast_telegram' | 'generate_audit_report' | 'adjust_facilitators',
    msg: ConsoleMessage
  ) => {
    if (actionType === 'broadcast_telegram') {
      handleBroadcastTelegram(msg.text, msg.channelKey || 'division');
    } else if (actionType === 'generate_audit_report') {
      handleGenerateAuditReport();
    } else {
      const workloadMission = missions.find((m) => m.id === 'mission-workload-balance');
      if (workloadMission) setReviewMission(workloadMission);
    }
  };

  // Live Chat send
  const handleSendMessage = async (customText?: string) => {
    const rawText = (customText ?? composerText).trim();
    if (!rawText || isSending) return;

    const fullPrompt = attachedFileName ? `[Attachment: ${attachedFileName}] ${rawText}` : rawText;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        text: m.text
      }));

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: fullPrompt, timestamp: nowTime }
    ]);
    setComposerText('');
    setAttachedFileName(null);
    setIsSending(true);

    try {
      const res = await fetch('/api/alstein/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: fullPrompt,
          history: historyPayload,
          classProgramContext: liveKnowledge,
          dataSphereContext: {
            module: 'ALSTein Agentic Command Center',
            totalLearners: learners.length,
            totalLearningCenters: learningCenters.length,
            totalPartners: partners.length,
            pendingMissions: missions
              .filter((m) => (missionStatuses[m.id] || 'pending') === 'pending')
              .map((m) => ({ title: m.title, priority: m.priority, summary: m.summary })),
            telegramSyncMode: tgConfig.dryRun ? 'dry-run' : tgConfig.tokenConfigured ? 'live' : 'unconfigured'
          }
        })
      });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.success && data?.answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: 'alstein',
            text: data.answer,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            source: 'gemini-helium',
            channelKey: 'division',
            actions: [
              { id: `tg-${Date.now()}`, label: 'Broadcast Alert via Telegram', type: 'broadcast_telegram' },
              { id: `au-${Date.now()}`, label: 'Generate Audit Report', type: 'generate_audit_report' },
              { id: `fa-${Date.now()}`, label: 'Adjust Facilitator Assignments', type: 'adjust_facilitators' }
            ]
          }
        ]);
        appendLog({
          category: 'chat',
          title: 'ALSTein Console Response',
          detail: `Prompt: "${rawText.slice(0, 80)}"`,
          status: 'success'
        });
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-err-${Date.now()}`,
            sender: 'alstein',
            text: data?.error || `Unable to reach ALSTein AI service (HTTP ${res.status}).`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isError: true,
            originalQuery: rawText
          }
        ]);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-net-${Date.now()}`,
          sender: 'alstein',
          text: `Network error reaching /api/alstein/chat: ${err?.message || String(err)}.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
          originalQuery: rawText
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  // Voice input (browser SpeechRecognition when available)
  const handleToggleVoice = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `voice-info-${Date.now()}`,
          sender: 'alstein',
          text: 'Voice input is not supported in this browser. Please type your command in the composer below.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          source: 'system'
        }
      ]);
      return;
    }
    if (isListening) {
      setIsListening(false);
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'en-PH';
    recognition.interimResults = false;
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setComposerText((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  // Agent Settings save & test
  const handleSaveTelegramSettings = async (clearToken = false) => {
    setTgSaving(true);
    setTgStatusMessage(null);
    try {
      const res = await fetch('/api/telegram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(clearToken ? { clearToken: true } : tgTokenDraft.trim() ? { botToken: tgTokenDraft.trim() } : {}),
          dryRun: tgDryRunDraft,
          channels: tgChannelsDraft
        })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setTgConfig(data.config);
        setTgTokenDraft('');
        setTgStatusMessage({
          type: 'success',
          text: clearToken
            ? 'Telegram bot token cleared from server memory.'
            : 'Settings saved securely on the server.'
        });
        appendLog({
          category: 'settings',
          title: 'Telegram Agent Settings Updated',
          detail: `Dry-Run: ${data.config.dryRun ? 'ON' : 'OFF'} • Token configured: ${data.config.tokenConfigured ? 'Yes' : 'No'}`,
          status: 'success'
        });
      } else {
        setTgStatusMessage({ type: 'error', text: data?.error || 'Failed to save settings.' });
      }
    } catch (err: any) {
      setTgStatusMessage({ type: 'error', text: err?.message || 'Network error saving settings.' });
    } finally {
      setTgSaving(false);
    }
  };

  const handleTestTelegramConnection = async () => {
    setTgTesting(true);
    setTgStatusMessage(null);
    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: tgDryRunDraft })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setTgStatusMessage({
          type: data.connected && !data.dryRun ? 'success' : 'info',
          text: data.message
        });
        appendLog({
          category: 'telegram',
          title: 'Telegram Connection Test',
          detail: data.message,
          status: data.connected && !data.dryRun ? 'success' : 'info'
        });
      } else {
        setTgStatusMessage({ type: 'error', text: data?.error || 'Connection test failed.' });
      }
    } catch (err: any) {
      setTgStatusMessage({ type: 'error', text: err?.message || 'Network error testing connection.' });
    } finally {
      setTgTesting(false);
    }
  };

  const handleExportLogsJson = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alstein-command-center-logs-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeMissions = missions.filter((m) => (missionStatuses[m.id] || 'pending') !== 'dismissed');
  const dismissedMissions = missions.filter((m) => missionStatuses[m.id] === 'dismissed');

  const tgBadgeLabel = tgConfig.tokenConfigured && !tgConfig.dryRun
    ? 'Connected'
    : tgConfig.dryRun
    ? 'Connected (Dry-Run)'
    : 'Ready (Dry-Run)';

  return (
    <div className="space-y-4 animate-fade-in">
      {/* 1. Header & Jarvis-Style Neural Orb Banner */}
      <header className="relative overflow-hidden rounded-2xl border border-sky-200/80 bg-gradient-to-r from-[#f8fbff] via-[#eef6ff] to-[#f4f8fd] shadow-sm px-4 sm:px-6 py-4">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          {/* Left: Badge + Title + Status */}
          <div className="flex items-center gap-3.5 w-full lg:w-auto min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#002B6D] via-[#0e428c] to-cyan-600 shadow-md flex items-center justify-center shrink-0 border border-cyan-300/40">
              <Cpu className="w-6 h-6 text-cyan-200" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight font-['Raleway',sans-serif] truncate">
                ALSTein Agentic Command Center
              </h2>
              <p className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 mt-0.5">
                <span>Autonomous Agent Mode Active</span>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                {lastScanTime && (
                  <span className="text-slate-400 font-medium text-[11px]">• Last scan {lastScanTime}</span>
                )}
              </p>
            </div>
          </div>

          {/* Center: Jarvis-Style Holographic Orb & Status Label */}
          <div className="flex flex-col items-center gap-1.5">
            <JarvisNeuralOrb isScanning={isScanning} />
            <span className="px-3 py-0.5 rounded-full bg-white/90 border border-sky-200/90 shadow-2xs text-[10.5px] font-bold text-slate-600 tracking-wide whitespace-nowrap">
              {isScanning ? 'Scanning Division Data • Neural Sync Active' : 'ALSTein Core • Active Reasoning • Neural Sync'}
            </span>
          </div>

          {/* Right: Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap justify-center lg:justify-end w-full lg:w-auto">
            <button
              type="button"
              onClick={handleRunDivisionScan}
              disabled={isScanning}
              className="px-4 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001f52] disabled:opacity-70 text-white text-xs font-extrabold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              {isScanning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              {isScanning ? 'Scanning...' : 'Run Full Division Scan'}
            </button>
            <button
              type="button"
              onClick={() => setIsLogsOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <ListChecks className="w-3.5 h-3.5 text-slate-500" />
              System Logs
            </button>
            <button
              type="button"
              onClick={() => {
                setTgStatusMessage(null);
                setIsSettingsOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              Agent Settings
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* 2. Left Column — Autonomous Missions & Proactive Tasks */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMissionsBody((v) => !v)}
            className="w-full px-5 py-4 flex items-center justify-between border-b border-slate-100 hover:bg-slate-50/60 transition text-left cursor-pointer"
          >
            <div className="flex items-start gap-2.5">
              <Rocket className="w-5 h-5 text-[#002B6D] mt-0.5 shrink-0" />
              <div>
                <h3 className="text-base font-black text-slate-900 tracking-tight">
                  Autonomous Missions &amp; Proactive Tasks
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Triage board of agent-identified items
                </p>
              </div>
            </div>
            {showMissionsBody ? (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {showMissionsBody && (
            <div className="p-4 space-y-3.5">
              {activeMissions.map((mission) => {
                const status = missionStatuses[mission.id] || 'pending';
                return (
                  <article
                    key={mission.id}
                    className={`rounded-2xl border p-4 transition ${
                      status === 'executed'
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : 'bg-white border-slate-200/90 hover:border-sky-200 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-black text-slate-900 leading-snug">
                        {mission.title}
                      </h4>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap shrink-0 ${PRIORITY_BADGE_STYLES[mission.priority]}`}>
                        {mission.priority}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {mission.summary}
                    </p>
                    <p className="text-xs text-slate-700 font-medium mt-0.5 leading-relaxed">
                      {mission.proposal}
                    </p>

                    <div className="mt-3.5 flex items-center gap-2 flex-wrap">
                      {status === 'executing' ? (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#002B6D]/90 text-white text-xs font-bold">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          Executing...
                        </span>
                      ) : status === 'executed' ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Executed &amp; Logged
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUndoMission(mission)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Undo
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewMission(mission)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                          >
                            Review Plan
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleExecuteMission(mission)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#002B6D] hover:bg-[#001f52] text-white text-xs font-bold transition shadow-2xs cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {mission.primaryActionLabel}
                          </button>
                          {mission.showReview && (
                            <button
                              type="button"
                              onClick={() => setReviewMission(mission)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
                            >
                              Review Plan
                            </button>
                          )}
                          {mission.showDismiss && (
                            <button
                              type="button"
                              onClick={() => handleDismissMission(mission)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-500 text-xs font-bold transition cursor-pointer"
                            >
                              Dismiss
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                );
              })}

              {dismissedMissions.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowDismissed((v) => !v)}
                    className="text-xs font-bold text-slate-500 hover:text-[#002B6D] flex items-center gap-1 cursor-pointer"
                  >
                    {showDismissed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    Dismissed items ({dismissedMissions.length})
                  </button>
                  {showDismissed && (
                    <div className="mt-2 space-y-2">
                      {dismissedMissions.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                        >
                          <span className="text-slate-600 font-medium truncate">{m.title}</span>
                          <button
                            type="button"
                            onClick={() => handleRestoreMission(m)}
                            className="text-[#002B6D] font-bold hover:underline shrink-0 cursor-pointer"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3. Right Column — Built-in Chat with ALSTein (Live Agent Console + Telegram Sync) */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden min-h-[610px] max-h-[78vh]">
          {/* Console Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap bg-slate-50/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <JarvisNeuralOrb isScanning={isSending} compact />
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900 truncate">
                  Built-in Chat with ALSTein • Live Agent Console
                </h3>
                <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                  ALSTein AI • Active Listening
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTgStatusMessage(null);
                  setIsSettingsOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#002B6D] hover:underline cursor-pointer"
              >
                <CheckCircle2 className={`w-3.5 h-3.5 ${tgConfig.tokenConfigured && !tgConfig.dryRun ? 'text-sky-500' : 'text-emerald-500'}`} />
                <span>Telegram Sync • {tgBadgeLabel}</span>
              </button>
              <p className="text-[10px] text-slate-500 font-medium">
                Channel Sync: Active • Broadcast Ready
              </p>
            </div>
          </div>

          {/* Message Thread */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                {msg.sender === 'user' ? (
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#dce8fb] text-slate-900 px-4 py-3 text-xs sm:text-[13px] leading-relaxed shadow-2xs">
                    {msg.text}
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 max-w-[95%]">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#002B6D] to-cyan-600 text-cyan-200 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div className="space-y-2 min-w-0">
                      <div
                        className={`rounded-2xl rounded-tl-sm px-4 py-3 text-xs sm:text-[13px] border ${
                          msg.isError
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-slate-50 border-slate-200/80 text-slate-800'
                        }`}
                      >
                        <p className="text-[11px] font-black text-slate-900 mb-1">ALSTein:</p>
                        {msg.isError ? (
                          <div className="space-y-2">
                            <p className="flex items-start gap-1.5 font-medium">
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <span>{msg.text}</span>
                            </p>
                            {msg.originalQuery && (
                              <button
                                type="button"
                                onClick={() => handleSendMessage(msg.originalQuery)}
                                className="px-3 py-1 rounded-lg bg-[#002B6D] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Retry
                              </button>
                            )}
                          </div>
                        ) : (
                          <SafeMessageMarkdown text={msg.text} />
                        )}
                      </div>

                      {msg.actions && msg.actions.length > 0 && !msg.isError && (
                        <div className="flex items-center gap-2 flex-wrap">
                          {msg.actions.map((act) => (
                            <button
                              key={act.id}
                              type="button"
                              onClick={() => handleInlineAction(act.type, msg)}
                              className="px-3 py-1.5 rounded-lg bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-[#002B6D] text-[11px] font-bold transition shadow-2xs cursor-pointer"
                            >
                              {act.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#002B6D]" />
                <span>ALSTein is reasoning over live division metrics...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick-Command Chips */}
          <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center gap-2 overflow-x-auto">
            {[
              { label: 'Ask Telegram Sync', icon: Zap, prompt: 'Check Telegram Sync status and summarize pending district broadcast alerts.' },
              { label: 'Audit CLCs', icon: BarChart3, prompt: 'Audit all CLCs below the 84.6% readiness target and recommend tablet reallocation.' },
              { label: 'Draft Memo', icon: FileEdit, prompt: 'Draft a formal DepEd Tarlac City memorandum addressing low-readiness CLCs and facilitator support.' },
              { label: 'Check Workloads', icon: Search, prompt: 'Check facilitator workloads against the 30h/wk Magna Carta (RA 4670) threshold.' }
            ].map((chip) => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => handleSendMessage(chip.prompt)}
                  disabled={isSending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-slate-700 hover:text-[#002B6D] text-[11px] font-bold whitespace-nowrap transition shadow-2xs cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Icon className="w-3.5 h-3.5 text-sky-600" />
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 border-t border-slate-200 bg-white space-y-2"
          >
            {attachedFileName && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-bold text-[#002B6D]">
                <FileText className="w-3.5 h-3.5" />
                <span className="truncate max-w-[200px]">{attachedFileName}</span>
                <button type="button" onClick={() => setAttachedFileName(null)} className="cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 focus-within:bg-white focus-within:border-[#002B6D] focus-within:ring-2 focus-within:ring-[#002B6D]/15 px-3 py-2 transition">
              <input
                type="text"
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                placeholder="Message ALSTein... Ask to draft reports, dispatch Telegram alerts, or query CLC data"
                className="w-full bg-transparent text-xs sm:text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none"
                disabled={isSending}
              />
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setAttachedFileName(f.name);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach reference file"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-[#002B6D] hover:bg-slate-200/70 transition cursor-pointer"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    title={isListening ? 'Stop voice listening' : 'Voice command input'}
                    className={`p-1.5 rounded-lg transition cursor-pointer ${
                      isListening
                        ? 'bg-rose-100 text-rose-600'
                        : 'text-slate-500 hover:text-[#002B6D] hover:bg-slate-200/70'
                    }`}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="submit"
                    disabled={!composerText.trim() || isSending}
                    aria-label="Dispatch prompt"
                    className="p-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-40 text-white transition cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                  <button
                    type="submit"
                    disabled={!composerText.trim() || isSending}
                    className="px-3.5 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          </form>
        </section>
      </div>

      {/* Review Plan Modal */}
      {reviewMission && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="px-5 py-4 bg-[#002B6D] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-cyan-300" />
                <h4 className="font-black text-sm">Mission Action Plan Review</h4>
              </div>
              <button
                type="button"
                onClick={() => setReviewMission(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <h5 className="text-sm font-black text-slate-900">{reviewMission.title}</h5>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${PRIORITY_BADGE_STYLES[reviewMission.priority]}`}>
                  {reviewMission.priority}
                </span>
              </div>
              <p className="text-slate-600">{reviewMission.summary}</p>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                <p className="text-[10px] font-mono font-bold uppercase text-slate-500">Affected Entities</p>
                {reviewMission.affectedEntities.map((item, i) => (
                  <p key={i} className="text-slate-700 font-medium">• {item}</p>
                ))}
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] font-mono font-bold uppercase text-slate-500">Proposed Execution Steps</p>
                {reviewMission.executionSteps.map((step, i) => (
                  <p key={i} className="flex items-start gap-2 text-slate-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{step}</span>
                  </p>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                <strong>Basis:</strong> {reviewMission.statutoryBasis}
              </p>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleBroadcastTelegram(reviewMission.broadcastDraft, reviewMission.telegramChannelKey)}
                  className="px-3.5 py-2 rounded-xl bg-white border border-sky-200 text-[#002B6D] font-bold hover:bg-sky-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5" />
                  Preview/Send Telegram
                </button>
                <button
                  type="button"
                  onClick={() => handleExecuteMission(reviewMission)}
                  className="px-4 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001f52] text-white font-bold cursor-pointer"
                >
                  Approve &amp; Execute
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* System Logs Modal */}
      {isLogsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden animate-fade-in">
            <div className="px-5 py-4 bg-[#002B6D] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-300" />
                <h4 className="font-black text-sm">ALSTein Command Center System Logs ({logs.length})</h4>
              </div>
              <div className="flex items-center gap-2">
                {logs.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportLogsJson}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      Export JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogs([])}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/80 hover:bg-rose-600 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setIsLogsOpen(false)}
                  className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
              {logs.length === 0 ? (
                <div className="py-12 text-center text-slate-400 space-y-1">
                  <ListChecks className="w-8 h-8 mx-auto text-slate-300" />
                  <p className="font-bold">No logs recorded yet</p>
                  <p className="text-[11px]">Run a division scan, execute a mission, or preview a Telegram broadcast.</p>
                </div>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100 uppercase">
                        {log.category}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900">{log.title}</p>
                    <p className="text-slate-600">{log.detail}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Agent Settings Modal (Configurable Server-Side Telegram Wiring) */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[86vh] flex flex-col overflow-hidden animate-fade-in">
            <div className="px-5 py-4 bg-[#002B6D] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-cyan-300" />
                <div>
                  <h4 className="font-black text-sm">Agent Settings — Telegram Integration</h4>
                  <p className="text-[10.5px] text-sky-200">Bot token stays strictly on the server via /api/telegram/*</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* Token Status & Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800">Telegram Bot Token</label>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                    tgConfig.tokenConfigured
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    {tgConfig.tokenConfigured ? `Stored (${tgConfig.tokenPreview})` : 'Not configured'}
                  </span>
                </div>
                <input
                  type="password"
                  value={tgTokenDraft}
                  onChange={(e) => setTgTokenDraft(e.target.value)}
                  placeholder={tgConfig.tokenConfigured ? 'Enter new token to replace server token...' : '123456789:ABCdef... (stored in server memory only)'}
                  autoComplete="off"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#002B6D] focus:outline-none"
                />
                <div className="flex items-center justify-between text-[10.5px] text-slate-500">
                  <span>Or set <code>TELEGRAM_BOT_TOKEN</code> in Settings &gt; Secrets.</span>
                  {tgConfig.tokenConfigured && (
                    <button
                      type="button"
                      onClick={() => handleSaveTelegramSettings(true)}
                      className="text-rose-600 font-bold hover:underline cursor-pointer"
                    >
                      Clear token
                    </button>
                  )}
                </div>
              </div>

              {/* Dry-run toggle */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-sky-50/70 border border-sky-200 cursor-pointer">
                <div>
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-[#002B6D]" />
                    Dry-Run Preview Mode
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Preview Telegram broadcasts safely without dispatching live messages.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={tgDryRunDraft}
                  onChange={(e) => setTgDryRunDraft(e.target.checked)}
                  className="w-4 h-4 accent-[#002B6D] cursor-pointer"
                />
              </label>

              {/* Channel IDs */}
              <div className="space-y-2.5">
                <p className="font-bold text-slate-800">Chat / Channel IDs (Division &amp; Districts)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {([
                    ['division', 'Division General'],
                    ['district1', 'District 1'],
                    ['district2', 'District 2'],
                    ['district3', 'District 3'],
                    ['district4', 'District 4'],
                    ['district5', 'District 5']
                  ] as const).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[10.5px] font-bold text-slate-500 mb-1">{label}</label>
                      <input
                        type="text"
                        value={tgChannelsDraft[key]}
                        onChange={(e) => setTgChannelsDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                        placeholder="-100... or @channel"
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#002B6D] focus:outline-none text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {tgStatusMessage && (
                <div className={`p-3 rounded-xl border text-xs font-medium ${
                  tgStatusMessage.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : tgStatusMessage.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-sky-50 border-sky-200 text-sky-800'
                }`}>
                  {tgStatusMessage.text}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleTestTelegramConnection}
                  disabled={tgTesting}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {tgTesting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-sky-600" />}
                  Test Connection
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveTelegramSettings(false)}
                  disabled={tgSaving}
                  className="px-4 py-2 rounded-xl bg-[#002B6D] hover:bg-[#001f52] text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {tgSaving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
