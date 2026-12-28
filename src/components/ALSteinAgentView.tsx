import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Send,
  Sparkles,
  BrainCircuit,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  Download,
  RotateCcw,
  Users,
  Building2,
  Handshake,
  BookOpen,
  MessageSquare,
  Sliders,
  Calculator
} from 'lucide-react';
import alsteinAvatarImg from '../assets/alstein_avatar.jpg';
import { LearningCenter, LearnerRecord, Partner } from '../types';
import {
  buildClassProgramKnowledgeContext,
  processLocalAlsteinQuery,
  saveAuditLog,
  getAuditLogs,
  clearAuditLogs,
  AlsteinAnalysisResult,
  AlsteinAuditLog
} from '../utils/alsteinEngine';

export interface ALSteinAgentViewProps {
  learners: LearnerRecord[];
  learningCenters: LearningCenter[];
  partners: Partner[];
  activeModule?: string;
}

interface AgentMessage {
  id: string;
  sender: 'user' | 'alstein';
  text: string;
  timestamp: string;
  auditTrailId?: string;
  modelUsed?: string;
  evidenceBasis?: string[];
  metrics?: AlsteinAnalysisResult['metrics'];
  isError?: boolean;
  originalQuery?: string;
}

interface PromptGroup {
  label: string;
  prompts: string[];
}

const PROMPT_GROUPS: PromptGroup[] = [
  {
    label: 'Division & Learners',
    prompts: [
      'Summarize our live TCSD ALS DataSphere counts and key priorities.',
      'What recommendations do you have for balancing learner enrollment across districts?'
    ]
  },
  {
    label: 'Class Program & DO 005',
    prompts: [
      'Check compliance with DepEd Order No. 005, s. 2024 and RA 4670.',
      'Highlight potential schedule conflicts or teacher load optimizations.'
    ]
  },
  {
    label: 'Simulations & Stats',
    prompts: [
      'What if enrollment increases by 20% next semester?',
      'What is the correlation between attendance and completion rates?'
    ]
  },
  {
    label: 'CLCs & Partnerships',
    prompts: [
      'Analyze our CLC coverage and suggest where partner MOAs can help most.',
      'Draft a concise division executive briefing for our next ALS review meeting.'
    ]
  }
];

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-inherit">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-200/70 text-[#002B6D] font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeMarkdownContent({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let orderedItems: string[] = [];

  const flushLists = (keyPrefix: number) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`ul-${keyPrefix}`} className="list-disc pl-5 space-y-1">
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineFormatting(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
    if (orderedItems.length > 0) {
      blocks.push(
        <ol key={`ol-${keyPrefix}`} className="list-decimal pl-5 space-y-1">
          {orderedItems.map((item, i) => (
            <li key={i}>{renderInlineFormatting(item)}</li>
          ))}
        </ol>
      );
      orderedItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushLists(idx);
      return;
    }

    if (line.startsWith('### ')) {
      flushLists(idx);
      blocks.push(
        <h4 key={idx} className="text-sm font-black text-[#002B6D] pt-1">
          {renderInlineFormatting(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      flushLists(idx);
      blocks.push(
        <h3 key={idx} className="text-base font-black text-[#002B6D] pt-1">
          {renderInlineFormatting(line.slice(3))}
        </h3>
      );
    } else if (line.startsWith('# ')) {
      flushLists(idx);
      blocks.push(
        <h2 key={idx} className="text-lg font-black text-[#002B6D] pt-1">
          {renderInlineFormatting(line.slice(2))}
        </h2>
      );
    } else if (/^[-*•]\s+/.test(line)) {
      if (orderedItems.length > 0) flushLists(idx);
      listItems.push(line.replace(/^[-*•]\s+/, ''));
    } else if (/^\d+\.\s+/.test(line)) {
      if (listItems.length > 0) flushLists(idx);
      orderedItems.push(line.replace(/^\d+\.\s+/, ''));
    } else {
      flushLists(idx);
      blocks.push(
        <p key={idx} className="leading-relaxed">
          {renderInlineFormatting(line)}
        </p>
      );
    }
  });

  flushLists(lines.length);
  return <div className="space-y-2">{blocks}</div>;
}

function buildWelcomeMessage(
  learnerCount: number,
  clcCount: number,
  partnerCount: number,
  teacherCount: number
): AgentMessage {
  return {
    id: 'alstein-welcome',
    sender: 'alstein',
    text:
      `### Salutations! I am ALStein - TCSD ALS AI Agent.\n\n` +
      `I am connected to the live **TCSD ALS DataSphere** context (**${learnerCount}** learners, **${clcCount}** CLCs, **${partnerCount}** partners, and **${teacherCount}** mobile teachers) alongside statutory guidelines under **DepEd Order No. 005, s. 2024** and **RA 4670**.\n\n` +
      `Ask me to:\n` +
      `- Analyze division metrics, district coverage, and enrollment trends\n` +
      `- Audit Class Program workloads and schedule compliance\n` +
      `- Run scenario simulations, probability assessments, and correlation analyses\n` +
      `- Draft executive briefings, meeting notes, and partner linkage strategies`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    auditTrailId: 'ALS-INIT-AGENT',
    modelUsed: 'ALStein Ready',
    evidenceBasis: [
      'DepEd Order No. 005, s. 2024',
      'Magna Carta for Public School Teachers (RA 4670)',
      'TCSD ALS DataSphere Live Context'
    ]
  };
}

export const ALSteinAgentView: React.FC<ALSteinAgentViewProps> = ({
  learners,
  learningCenters,
  partners,
  activeModule = 'ALStein - TCSD ALS AI Agent'
}) => {
  const liveKnowledge = useMemo(() => buildClassProgramKnowledgeContext(), []);

  const [messages, setMessages] = useState<AgentMessage[]>(() => [
    buildWelcomeMessage(
      learners.length,
      learningCenters.length,
      partners.length,
      liveKnowledge.totalTeachers
    )
  ]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [panelTab, setPanelTab] = useState<'context' | 'audit' | 'knowledge'>('context');
  const [auditLogs, setAuditLogs] = useState<AlsteinAuditLog[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [focusArea, setFocusArea] = useState<string>('Division-Wide');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAuditLogs(getAuditLogs());
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const dataSphereSummary = useMemo(() => {
    const byDistrict: Record<string, number> = {};
    const byProgram: Record<string, number> = {};
    let maleCount = 0;
    let femaleCount = 0;

    learners.forEach((l) => {
      const dist = l.district || 'Unassigned';
      byDistrict[dist] = (byDistrict[dist] || 0) + 1;
      const prog = l.program || l.preferredProgram || 'Unspecified';
      byProgram[prog] = (byProgram[prog] || 0) + 1;
      if (l.gender === 'Male') maleCount++;
      else if (l.gender === 'Female') femaleCount++;
    });

    const partnerTypes: Record<string, number> = {};
    partners.forEach((p) => {
      const t = p.partnerType || 'Partner';
      partnerTypes[t] = (partnerTypes[t] || 0) + 1;
    });

    return {
      activeModule,
      focusArea,
      totalLearners: learners.length,
      genderBreakdown: { male: maleCount, female: femaleCount },
      learnersByDistrict: byDistrict,
      learnersByProgram: byProgram,
      totalLearningCenters: learningCenters.length,
      totalPartners: partners.length,
      partnersByType: partnerTypes
    };
  }, [learners, learningCenters, partners, activeModule, focusArea]);

  const runLocalAnalysis = (textToRun: string) => {
    const localResult = processLocalAlsteinQuery(textToRun);
    const localMsg: AgentMessage = {
      id: `msg-${Date.now()}-local`,
      sender: 'alstein',
      text: localResult.answer,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      auditTrailId: localResult.auditTrailId,
      modelUsed: `${localResult.modelUsed} (Offline Engine)`,
      evidenceBasis: localResult.evidenceBasis,
      metrics: localResult.metrics
    };
    setMessages((prev) => [...prev, localMsg]);
    saveAuditLog({
      id: localResult.auditTrailId,
      query: textToRun,
      timestamp: localResult.timestamp,
      answerPreview: localResult.answer.slice(0, 140) + '...',
      evidenceCount: localResult.evidenceBasis.length,
      mode: 'statistical_engine'
    });
    setAuditLogs(getAuditLogs());
  };

  const handleSendMessage = async (customText?: string) => {
    const textToSend = (customText ?? query).trim();
    if (!textToSend || isLoading) return;

    const userMessage: AgentMessage = {
      id: `msg-${Date.now()}-user`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'alstein-welcome' && !m.isError)
      .slice(-10)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        text: m.text
      }));

    setMessages((prev) => [...prev, userMessage]);
    setQuery('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/alstein/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: textToSend,
          history: historyPayload,
          classProgramContext: liveKnowledge,
          dataSphereContext: dataSphereSummary
        })
      });

      const data = await response.json().catch(() => null);

      if (response.ok && data?.success && data?.answer) {
        const aiMessage: AgentMessage = {
          id: `msg-${Date.now()}-alstein`,
          sender: 'alstein',
          text: data.answer,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          auditTrailId: data.auditTrailId,
          modelUsed: data.modelUsed || 'gemini-helium',
          evidenceBasis: data.evidenceBasis || []
        };
        setMessages((prev) => [...prev, aiMessage]);
        saveAuditLog({
          id: data.auditTrailId || `ALS-AUDIT-${Date.now()}`,
          query: textToSend,
          timestamp: data.timestamp || new Date().toISOString(),
          answerPreview: data.answer.slice(0, 140) + '...',
          evidenceCount: data.evidenceBasis?.length || 0,
          mode: 'gemini'
        });
        setAuditLogs(getAuditLogs());
      } else {
        const errorText =
          data?.error ||
          `Unable to complete request (HTTP ${response.status}). Please try again or run the offline statistical engine.`;
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-err`,
            sender: 'alstein',
            text: errorText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            auditTrailId: data?.auditTrailId,
            isError: true,
            originalQuery: textToSend
          }
        ]);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-err`,
          sender: 'alstein',
          text: `Network error reaching /api/alstein/chat: ${err?.message || String(err)}. You can retry or run the offline statistical engine below.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
          originalQuery: textToSend
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([
      buildWelcomeMessage(
        learners.length,
        learningCenters.length,
        partners.length,
        liveKnowledge.totalTeachers
      )
    ]);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportAudit = () => {
    const blob = new Blob([JSON.stringify(auditLogs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alstein-audit-trail-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex flex-col gap-4 animate-fade-in">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#002B6D] via-[#00388D] to-[#001F52] rounded-2xl p-5 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-white/50 shadow-lg shrink-0 relative">
            <img
              src={alsteinAvatarImg}
              alt="ALStein - TCSD ALS AI Agent"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <span className="absolute bottom-1 right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#002B6D]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black tracking-tight font-['Raleway',sans-serif]">
                ALStein - TCSD ALS AI Agent
              </h2>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-extrabold bg-sky-400/25 text-sky-100 border border-sky-300/30">
                DIVISION AGENT
              </span>
            </div>
            <p className="text-xs text-blue-100/90 mt-0.5">
              Audit-ready intelligence across Literacy Mapping, CLCs, Class Program (DO 005, s. 2024), Partners &amp; ALS Outcomes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            aria-label="Focus Area"
            className="bg-white/10 hover:bg-white/15 border border-white/25 text-white text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-300/50 cursor-pointer"
          >
            <option value="Division-Wide" className="text-slate-900">Focus: Division-Wide</option>
            <option value="Literacy Mapping" className="text-slate-900">Focus: Literacy Mapping</option>
            <option value="Class Program" className="text-slate-900">Focus: Class Program</option>
            <option value="CLC Operations" className="text-slate-900">Focus: CLC Operations</option>
            <option value="Partners & Linkages" className="text-slate-900">Focus: Partners &amp; Linkages</option>
            <option value="ALS Passers & Tracing" className="text-slate-900">Focus: Passers &amp; Tracing</option>
          </select>

          <button
            type="button"
            onClick={handleResetChat}
            title="Start New Conversation"
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-[600px]">
        {/* Left: Chat Console */}
        <section className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden min-h-[600px] max-h-[76vh]">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 mb-1 px-1 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {msg.sender === 'user' ? 'You' : 'ALStein'}
                  </span>
                  <span className="text-[10px] text-slate-400">{msg.timestamp}</span>
                  {msg.auditTrailId && (
                    <span className="text-[9.5px] font-mono font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                      {msg.auditTrailId}
                    </span>
                  )}
                </div>

                <div
                  className={`rounded-2xl p-4 max-w-[92%] sm:max-w-[85%] text-xs sm:text-[13px] ${
                    msg.sender === 'user'
                      ? 'bg-[#002B6D] text-white rounded-br-sm'
                      : msg.isError
                      ? 'bg-amber-50 border border-amber-200 text-amber-950 rounded-bl-sm'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-bl-sm shadow-2xs'
                  }`}
                >
                  {msg.isError ? (
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <p className="leading-relaxed font-medium">{msg.text}</p>
                      </div>
                      {msg.originalQuery && (
                        <div className="flex items-center gap-2 flex-wrap pt-1">
                          <button
                            type="button"
                            onClick={() => handleSendMessage(msg.originalQuery)}
                            className="px-3 py-1.5 rounded-lg bg-[#002B6D] text-white text-[11px] font-bold hover:bg-[#001F52] transition cursor-pointer"
                          >
                            Retry AI Request
                          </button>
                          <button
                            type="button"
                            onClick={() => runLocalAnalysis(msg.originalQuery!)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-[11px] font-bold hover:bg-amber-100 transition flex items-center gap-1 cursor-pointer"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            Run Offline Statistical Engine
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <SafeMarkdownContent text={msg.text} />

                      {msg.evidenceBasis && msg.evidenceBasis.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200/80 space-y-1.5">
                          <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Evidence &amp; Basis
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.evidenceBasis.map((ev, i) => (
                              <span
                                key={i}
                                className="text-[10px] bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md font-medium"
                              >
                                {ev}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {msg.metrics && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.metrics.probabilityAssessment && (
                            <div className="bg-white p-2.5 rounded-xl border border-blue-100 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold text-[#002B6D]">Probability</span>
                                <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                                  {(msg.metrics.probabilityAssessment.probability * 100).toFixed(0)}% ({msg.metrics.probabilityAssessment.level})
                                </span>
                              </div>
                              <p className="text-[10.5px] text-slate-600">{msg.metrics.probabilityAssessment.scenario}</p>
                            </div>
                          )}
                          {msg.metrics.correlationAnalysis && (
                            <div className="bg-white p-2.5 rounded-xl border border-emerald-100 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold text-emerald-800">Correlation</span>
                                <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                                  r = {msg.metrics.correlationAnalysis.coefficient}
                                </span>
                              </div>
                              <p className="text-[10.5px] text-slate-600">{msg.metrics.correlationAnalysis.interpretation}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {msg.sender === 'alstein' && (
                        <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
                          <span className="font-mono">{msg.modelUsed || 'gemini-helium'}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.text, msg.id)}
                            className="hover:text-slate-700 transition flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-600 font-bold">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2.5 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl w-fit text-slate-600 text-xs">
                <RefreshCw className="w-4 h-4 animate-spin text-[#002B6D]" />
                <span className="font-semibold">ALStein is analyzing TCSD ALS DataSphere context...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompt Bar */}
          <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center gap-2 overflow-x-auto">
            <Sparkles className="w-3.5 h-3.5 text-[#002B6D] shrink-0" />
            {PROMPT_GROUPS.flatMap((g) => g.prompts).map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(prompt)}
                disabled={isLoading}
                className="px-3 py-1.5 bg-white hover:bg-blue-50 text-slate-700 hover:text-[#002B6D] border border-slate-200 hover:border-blue-200 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer shrink-0 disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2.5"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Ask ALStein about ${focusArea.toLowerCase()}, DepEd orders, schedules, or simulations...`}
              className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#002B6D]/20 focus:border-[#002B6D] transition"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={!query.trim() || isLoading}
              className="px-4 py-2.5 bg-[#002B6D] hover:bg-[#001F52] disabled:opacity-40 text-white rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Ask ALStein</span>
            </button>
          </form>
        </section>

        {/* Right: Context, Audit Trail & Knowledge Panel */}
        <aside className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden max-h-[76vh]">
          <div className="grid grid-cols-3 border-b border-slate-100 bg-slate-50/80 p-1.5 gap-1 text-[11px]">
            <button
              type="button"
              onClick={() => setPanelTab('context')}
              className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                panelTab === 'context'
                  ? 'bg-white text-[#002B6D] shadow-2xs border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Context
            </button>
            <button
              type="button"
              onClick={() => setPanelTab('audit')}
              className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                panelTab === 'audit'
                  ? 'bg-white text-[#002B6D] shadow-2xs border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Audit ({auditLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setPanelTab('knowledge')}
              className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                panelTab === 'knowledge'
                  ? 'bg-white text-[#002B6D] shadow-2xs border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <BrainCircuit className="w-3.5 h-3.5" />
              Rules
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {panelTab === 'context' && (
              <>
                <div>
                  <h5 className="font-extrabold text-slate-900">Live DataSphere Snapshot</h5>
                  <p className="text-[11px] text-slate-500">
                    Summary metrics shared with ALStein on each inquiry.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400">
                      <Users className="w-3.5 h-3.5 text-[#002B6D]" />
                      Learners
                    </div>
                    <p className="text-xl font-black text-slate-900 mt-1">{learners.length}</p>
                    <p className="text-[10px] text-slate-500">
                      M: {dataSphereSummary.genderBreakdown.male} / F: {dataSphereSummary.genderBreakdown.female}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400">
                      <Building2 className="w-3.5 h-3.5 text-[#002B6D]" />
                      CLCs
                    </div>
                    <p className="text-xl font-black text-slate-900 mt-1">{learningCenters.length}</p>
                    <p className="text-[10px] text-slate-500">
                      {liveKnowledge.districts.length} Districts
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400">
                      <Handshake className="w-3.5 h-3.5 text-[#002B6D]" />
                      Partners
                    </div>
                    <p className="text-xl font-black text-slate-900 mt-1">{partners.length}</p>
                    <p className="text-[10px] text-slate-500">Active registry</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400">
                      <BookOpen className="w-3.5 h-3.5 text-[#002B6D]" />
                      Teachers
                    </div>
                    <p className="text-xl font-black text-slate-900 mt-1">{liveKnowledge.totalTeachers}</p>
                    <p className="text-[10px] text-slate-500">Class Program</p>
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 block">
                    Suggested Prompts by Domain
                  </span>
                  {PROMPT_GROUPS.map((group) => (
                    <div key={group.label} className="space-y-1.5">
                      <p className="text-[11px] font-extrabold text-[#002B6D] flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        {group.label}
                      </p>
                      {group.prompts.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => handleSendMessage(p)}
                          disabled={isLoading}
                          className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-[11px] text-slate-700 hover:text-[#002B6D] transition cursor-pointer disabled:opacity-50"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </>
            )}

            {panelTab === 'audit' && (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 gap-2">
                  <div>
                    <h5 className="font-extrabold text-slate-900">Compliance Audit Trail</h5>
                    <p className="text-[10.5px] text-slate-500">Local inquiry log for verification.</p>
                  </div>
                  {auditLogs.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportAudit}
                        className="text-[10px] font-bold text-[#002B6D] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          clearAuditLogs();
                          setAuditLogs([]);
                        }}
                        className="text-[10px] font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                {auditLogs.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 space-y-1">
                    <ShieldCheck className="w-8 h-8 mx-auto text-slate-300" />
                    <p className="font-bold">No Audit Records Yet</p>
                    <p className="text-[11px]">Ask ALStein a question to record your first audit entry.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9px] font-extrabold text-blue-700 bg-blue-50 border border-blue-100 px-1.5 py-0.5 rounded truncate">
                            {log.id}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono shrink-0">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 text-[11px]">Q: &quot;{log.query}&quot;</p>
                        <p className="text-[10.5px] text-slate-600 leading-snug">{log.answerPreview}</p>
                        <div className="flex items-center justify-between pt-1 text-[9.5px] text-slate-400 border-t border-slate-200/60">
                          <span>Mode: {log.mode.toUpperCase()}</span>
                          <span className="text-emerald-700 font-bold">Logged</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {panelTab === 'knowledge' && (
              <>
                <div>
                  <h5 className="font-extrabold text-slate-900">Statutory Rules &amp; Baselines</h5>
                  <p className="text-[11px] text-slate-500">
                    Policy standards embedded in ALStein&apos;s compliance engine.
                  </p>
                </div>

                <div className="space-y-2">
                  {liveKnowledge.statutoryRules.map((rule, idx) => (
                    <div
                      key={idx}
                      className="bg-blue-50/50 border border-blue-100 rounded-xl p-2.5 text-[11px] text-slate-700 flex items-start gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#002B6D] shrink-0 mt-0.5" />
                      <span>{rule}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
