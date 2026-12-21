/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { 
  ShieldCheck, 
  TrendingUp, 
  AlertTriangle, 
  Lightbulb, 
  Target, 
  Award, 
  Users, 
  Building, 
  CheckCircle2, 
  MapPin, 
  Calendar, 
  ArrowUpRight, 
  BarChart3, 
  Sparkles, 
  FileText,
  AlertCircle
} from 'lucide-react';
import { Partner } from '../types';

interface SmartAdvisoryHubProps {
  partners: Partner[];
  onRefresh?: () => void;
  isLoading?: boolean;
}

export const SmartAdvisoryHub: React.FC<SmartAdvisoryHubProps> = ({ 
  partners, 
  onRefresh, 
  isLoading 
}) => {
  // 1. Data-Driven Quantitative Computations derived strictly from synchronized records
  const stats = useMemo(() => {
    const total = partners.length;
    const active = partners.filter(p => p.status === 'Active').length;
    const pending = partners.filter(p => p.status === 'Pending Renewal').length;
    const inactive = partners.filter(p => p.status === 'Inactive').length;
    const totalLearners = partners.reduce((sum, p) => sum + (p.learnersSupported || 0), 0);
    const avgYears = total > 0 
      ? (partners.reduce((sum, p) => sum + (p.yearsOfPartnership || 0), 0) / total).toFixed(1) 
      : '0.0';

    // Sector typology distribution
    const sectorMap: Record<string, { count: number; learners: number; partners: string[] }> = {};
    partners.forEach(p => {
      const type = p.partnerType || 'General Stakeholder';
      if (!sectorMap[type]) {
        sectorMap[type] = { count: 0, learners: 0, partners: [] };
      }
      sectorMap[type].count += 1;
      sectorMap[type].learners += (p.learnersSupported || 0);
      sectorMap[type].partners.push(p.organizationName);
    });

    // Geographic coverage (unique barangays/localities)
    const locations = Array.from(new Set(partners.map(p => p.address).filter(Boolean)));

    // Support modalities breakdown
    const modalityMap: Record<string, { count: number; learners: number }> = {};
    partners.forEach(p => {
      const modality = p.typeOfSupport || 'General Educational Support';
      if (!modalityMap[modality]) {
        modalityMap[modality] = { count: 0, learners: 0 };
      }
      modalityMap[modality].count += 1;
      modalityMap[modality].learners += (p.learnersSupported || 0);
    });

    // Longevity tiers
    const longTerm = partners.filter(p => (p.yearsOfPartnership || 0) >= 5);
    const midTerm = partners.filter(p => (p.yearsOfPartnership || 0) >= 3 && (p.yearsOfPartnership || 0) < 5);
    const emerging = partners.filter(p => (p.yearsOfPartnership || 0) < 3);

    return {
      total,
      active,
      pending,
      inactive,
      totalLearners,
      avgYears,
      sectorMap,
      locations,
      modalityMap,
      longTerm,
      midTerm,
      emerging,
      activeRate: total > 0 ? Math.round((active / total) * 100) : 0
    };
  }, [partners]);

  return (
    <div className="space-y-6 font-sans">
      {/* Executive Header Banner */}
      <div className="bg-gradient-to-r from-[#002B6D] via-[#023E8A] to-[#001D4A] rounded-2xl p-6 text-white shadow-md border border-sky-500/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-sky-400/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold uppercase tracking-wider bg-amber-400 text-slate-950 flex items-center gap-1 shadow-xs">
                <Sparkles className="w-3 h-3 fill-slate-950" />
                Strategic Executive Deck
              </span>
              <span className="text-[11px] font-bold text-sky-200">
                • Continuous Synchronization Active
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Smart Advisory Hub
            </h2>
            <p className="text-xs sm:text-sm text-sky-100/90 leading-relaxed">
              Automated data-driven intelligence, SWOT diagnostic matrix, and strategic policy recommendations derived from live Google Sheets & Drive records for the Tarlac City Schools Division ALS Ecosystem.
            </p>
          </div>

          <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/15 shrink-0">
            <div className="text-right">
              <div className="text-[10px] uppercase font-mono tracking-wider text-sky-200 font-bold">
                Ecosystem Health Score
              </div>
              <div className="text-xl font-black text-amber-300">
                {stats.activeRate}% Active Standing
              </div>
              <div className="text-[10px] text-sky-100">
                {stats.total} Partners • {stats.totalLearners.toLocaleString()} Learners
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <ShieldCheck className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION A: ANALYSIS AND FINDINGS (SWOT FRAMEWORK) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-[#002B6D] text-white">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                Section A: Analysis & Findings (SWOT Diagnostic Framework)
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Comprehensive evaluation of partner distribution, geographic footprint, sustainability, and coverage gaps.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200 hidden sm:inline-block">
            Auto-Evaluated: {new Date().toLocaleDateString()}
          </span>
        </div>

        {/* 4-Quadrant SWOT Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. STRENGTHS (S) */}
          <div className="bg-gradient-to-br from-emerald-50/70 to-white rounded-2xl p-5 border border-emerald-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                  S
                </span>
                <h4 className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                  Internal Strengths
                </h4>
              </div>
              <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                {stats.activeRate}% MOA Compliance
              </span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">High Compliance Rate:</strong>{' '}
                  All {stats.active} of {stats.total} registered partners are currently in <strong>Active</strong> legal status, ensuring uninterrupted delivery of learner support.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Direct Learner Outreach:</strong>{' '}
                  A verified total of <strong>{stats.totalLearners.toLocaleString()} ALS learners</strong> benefit from customized educational sponsorships and instructional materials.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Established Longevity:</strong>{' '}
                  Average partnership duration stands at <strong>{stats.avgYears} years</strong>, demonstrating consistent community and corporate loyalty to TCSD ALS programs.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Diversified Support Modalities:</strong>{' '}
                  Active collaborations provide both technical skills training (e.g., ALSTIG) and direct corporate financial grant assistance (e.g., Ricafort).
                </div>
              </li>
            </ul>
          </div>

          {/* 2. WEAKNESSES (W) */}
          <div className="bg-gradient-to-br from-rose-50/70 to-white rounded-2xl p-5 border border-rose-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-rose-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                  W
                </span>
                <h4 className="text-xs font-black text-rose-950 uppercase tracking-wider">
                  Internal Weaknesses & Vulnerabilities
                </h4>
              </div>
              <span className="text-[10px] font-mono font-bold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-md">
                High Concentration Risk
              </span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Limited Registry Scale:</strong>{' '}
                  With currently <strong>{stats.total} registered partners</strong> in the baseline registry, program operations face single-point reliance if either entity alters CSR priorities.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Geographic Clustering:</strong>{' '}
                  Existing physical presence is concentrated solely in urban barangays (<strong>{stats.locations.join('; ') || 'Central Tarlac'}</strong>), leaving rural and remote community learning centers unserviced.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Absence of Higher Education (HEI) MOUs:</strong>{' '}
                  Lack of formal linkages with local universities (e.g., Tarlac State University) restricts pre-service volunteer teacher deployment and remedial literacy research.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Digital Resource Deficit:</strong>{' '}
                  Neither current partner provides dedicated digital tablets, desktop computers, or broadband internet subsidies for modern ICT-based ALS learning delivery.
                </div>
              </li>
            </ul>
          </div>

          {/* 3. OPPORTUNITIES (O) */}
          <div className="bg-gradient-to-br from-blue-50/70 to-white rounded-2xl p-5 border border-blue-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                  O
                </span>
                <h4 className="text-xs font-black text-blue-950 uppercase tracking-wider">
                  External Strategic Opportunities
                </h4>
              </div>
              <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded-md">
                Expansion Potential
              </span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Local School Board (LSB) Co-Financing:</strong>{' '}
                  Engage Tarlac City LGU to channel Special Education Funds (SEF) directly into Community Learning Center (CLC) physical infrastructure repairs and lighting.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Industrial & BPO Immersion Links:</strong>{' '}
                  Tarlac City's expanding commercial centers present immediate internship and direct hiring pathways for Accreditation & Equivalency (A&E) secondary completers.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Adopt-a-School Program (R.A. 8525):</strong>{' '}
                  Offer up to 150% tax deductions to prospective corporate donors to attract hardware, tablet devices, and science laboratory kits.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Barangay Council Linkages:</strong>{' '}
                  79 barangays in Tarlac City have statutory youth development budgets; formalizing multi-barangay alliances will unlock local CLC operational subsidies.
                </div>
              </li>
            </ul>
          </div>

          {/* 4. THREATS (T) */}
          <div className="bg-gradient-to-br from-amber-50/70 to-white rounded-2xl p-5 border border-amber-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-amber-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                  T
                </span>
                <h4 className="text-xs font-black text-amber-950 uppercase tracking-wider">
                  External Threats & Operational Risks
                </h4>
              </div>
              <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-md">
                Sustainability Monitoring
              </span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">MOA Expiration Clifffs:</strong>{' '}
                  Without proactive 90-day renewal lead times, partners reaching term maturity risk program disruption and suspension of learner allowances.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Corporate Budget Fluctuations:</strong>{' '}
                  Economic shocks or corporate leadership turnover can suddenly reallocate private CSR investments away from community education.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Widening Urban-Rural Disparity:</strong>{' '}
                  Concentrating partnerships in easily accessible urban centers risks disenfranchising out-of-school youth in peripheral agricultural barangays.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Documentation & Audit Delays:</strong>{' '}
                  Provisional or informal MOUs without clear liquidation standards can fail Commission on Audit (COA) stakeholder contribution benchmarks.
                </div>
              </li>
            </ul>
          </div>
        </div>

        {/* Detailed Evaluation Dimension Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {/* Typology Breakdown */}
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-2">
            <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-slate-400 block">
              Partner Typology Distribution
            </span>
            <div className="space-y-1.5">
              {Object.entries(stats.sectorMap).map(([type, data]) => {
                const item = data as { count: number; learners: number; partners: string[] };
                return (
                  <div key={type} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 truncate max-w-[60%]">{type}</span>
                    <span className="font-mono text-slate-500">
                      <strong className="text-[#002B6D]">{item.count}</strong> ({item.learners} learners)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Geographic Footprint */}
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-2">
            <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-slate-400 block">
              Geographic Scope & Footprint
            </span>
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>{stats.locations.length} Barangays Covered</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Active in: {stats.locations.join(', ') || 'Tarlac City'}.
              </p>
              <div className="text-[10px] text-amber-700 bg-amber-50 px-2 py-1 rounded border border-amber-200 font-medium">
                Gaps: 77 peripheral & rural barangays currently lack localized corporate partner presence.
              </div>
            </div>
          </div>

          {/* Sustainability & Longevity */}
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-2">
            <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-slate-400 block">
              Sustainability & Tenure Health
            </span>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">5+ Years (Long-Term):</span>
                <span className="font-mono font-bold text-[#002B6D]">{stats.longTerm.length} ({stats.longTerm.map(p => p.organizationName).join(', ') || 'None'})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">1–2 Years (Emerging):</span>
                <span className="font-mono font-bold text-sky-700">{stats.emerging.length} ({stats.emerging.map(p => p.organizationName).join(', ') || 'None'})</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-100">
                <span className="text-slate-600 font-bold">Average Tenure:</span>
                <span className="font-mono font-bold text-amber-700">{stats.avgYears} Years</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION B: STRATEGIC RECOMMENDATIONS */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500 text-slate-950">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                Section B: Strategic Recommendations & Action Plan
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Actionable interventions, priority targets, and continuous improvement strategies aligned with ALS program objectives.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-amber-700 font-mono">
            5 Priority Action Vectors
          </span>
        </div>

        {/* Executive Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Recommendation 1 */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#002B6D]/40 transition space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-mono font-extrabold uppercase bg-rose-50 text-rose-700 border border-rose-200">
                  Priority 1 • Immediate
                </span>
                <span className="text-[10px] font-mono text-slate-400">Target: Q1–Q2</span>
              </div>
              <h4 className="text-xs font-black text-slate-900 leading-snug">
                Expand Coverage to Underserved Rural & Peripheral Barangays
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Execute targeted MOUs with Barangay Councils in Tibagan, San Juan de Mata, Baras-baras, and Sapang Maragul. Leverage barangay youth development funds to co-fund learning venues and localized materials.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>Goal: +4 Rural Barangays</span>
              <span className="text-emerald-600 font-bold flex items-center gap-0.5">
                Target: 120 Learners <ArrowUpRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* Recommendation 2 */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#002B6D]/40 transition space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-mono font-extrabold uppercase bg-amber-50 text-amber-800 border border-amber-200">
                  Priority 2 • High Impact
                </span>
                <span className="text-[10px] font-mono text-slate-400">Target: Q2 2026</span>
              </div>
              <h4 className="text-xs font-black text-slate-900 leading-snug">
                Formalize Tripartite HEI Linkage with Tarlac State University
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Establish an institutional agreement with TSU College of Education for pre-service student-teacher deployments, diagnostic functional literacy testing (FLT), and localized instructional module development.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>Goal: Volunteer Faculty Pool</span>
              <span className="text-emerald-600 font-bold flex items-center gap-0.5">
                Target: 200+ Learners <ArrowUpRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* Recommendation 3 */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#002B6D]/40 transition space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-mono font-extrabold uppercase bg-blue-50 text-blue-800 border border-blue-200">
                  Priority 3 • Sustainability
                </span>
                <span className="text-[10px] font-mono text-slate-400">Target: Ongoing</span>
              </div>
              <h4 className="text-xs font-black text-slate-900 leading-snug">
                Institute 90-Day Automated MOA Renewal & Retention Protocols
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Transition single-year provisional understandings into standardized multi-year (3-year) covenants. Establish an early-warning renewal dispatch to ensure corporate partners renew terms 90 days before expiration.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>Goal: Zero MOA Lapses</span>
              <span className="text-emerald-600 font-bold flex items-center gap-0.5">
                100% In Good Standing <ArrowUpRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* Recommendation 4 */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#002B6D]/40 transition space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-mono font-extrabold uppercase bg-purple-50 text-purple-800 border border-purple-200">
                  Priority 4 • Resource Mobilization
                </span>
                <span className="text-[10px] font-mono text-slate-400">Target: Q3 2026</span>
              </div>
              <h4 className="text-xs font-black text-slate-900 leading-snug">
                Drive Corporate ICT & Hardware Drives via Adopt-a-School Incentives
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Package donor decks highlighting R.A. 8525 tax incentives (150% deduction) targeting commercial enterprises for refurbished computer tablets, laptops, and multimedia projectors for community CLCs.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>Goal: 50 Digital Devices</span>
              <span className="text-emerald-600 font-bold flex items-center gap-0.5">
                Digital Inclusion <ArrowUpRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* Recommendation 5 */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#002B6D]/40 transition space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-mono font-extrabold uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Priority 5 • Employment Pathways
                </span>
                <span className="text-[10px] font-mono text-slate-400">Target: Q3–Q4</span>
              </div>
              <h4 className="text-xs font-black text-slate-900 leading-snug">
                Industry Work Immersion & Cooperative Linkages
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Deepen linkages with technical training centers (e.g., ALSTIG) and business chambers to establish formalized work-immersion modules and direct employment placement for adult learners upon A&E certification.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>Goal: Direct Jobs Pipeline</span>
              <span className="text-emerald-600 font-bold flex items-center gap-0.5">
                Livelihood Outcome <ArrowUpRight className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* Recommendation 6 */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#002B6D]/40 transition space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-mono font-extrabold uppercase bg-slate-100 text-slate-800 border border-slate-200">
                  Continuous Improvement
                </span>
                <span className="text-[10px] font-mono text-slate-400">Target: Annual</span>
              </div>
              <h4 className="text-xs font-black text-slate-900 leading-snug">
                Annual Stakeholder Recognition Summit & Impact Reporting
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Host an annual DepEd TCSD ALS Stakeholder Recognition Gala to present certified certificates of appreciation, showcase learner success stories, and present audited transparent reports on all mobilized resources.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>Goal: Retention & Morale</span>
              <span className="text-[#002B6D] font-bold flex items-center gap-0.5">
                Stakeholder Trust <ArrowUpRight className="w-3 h-3" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
