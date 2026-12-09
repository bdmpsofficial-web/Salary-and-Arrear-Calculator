import { useMemo } from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  Lightbulb,
  MinusCircle,
  PlusCircle,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  AppView,
  ComputedMonthRow,
  DaChartEntry,
  RateRule,
  SalaryReceipt,
  SessionFilter,
  SessionId,
} from '../types';
import {
  computeSessionSummary,
  formatINR,
  SESSION_FILTERS,
  SESSION_PERIOD_LABELS,
  SESSIONS,
} from '../utils/salaryMath';

interface DashboardSummaryProps {
  allRows: ComputedMonthRow[];
  rateRules: RateRule[];
  daChartEntries: DaChartEntry[];
  receipts: SalaryReceipt[];
  onNavigate: (view: AppView) => void;
  onOpenSessionReport: (session: SessionId) => void;
  onOpenQuickEntry: () => void;
}

export function SessionFilterBar({
  selectedSession,
  onSelectSession,
}: {
  selectedSession: SessionFilter;
  onSelectSession: (session: SessionFilter) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70">
        {SESSION_FILTERS.map((session) => {
          const active = selectedSession === session;
          return (
            <button
              key={session}
              type="button"
              onClick={() => onSelectSession(session)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors min-h-[38px] cursor-pointer ${
                active
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              {session}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ActivityItem {
  id: string;
  dateLabel: string;
  title: string;
  tone: 'green' | 'blue' | 'purple';
}

export function DashboardSummary({
  allRows,
  rateRules,
  daChartEntries,
  receipts,
  onNavigate,
  onOpenSessionReport,
  onOpenQuickEntry,
}: DashboardSummaryProps) {
  const enteredRows = useMemo(
    () => allRows.filter((r) => r.isPersisted),
    [allRows]
  );

  const summary = useMemo(() => computeSessionSummary(allRows), [allRows]);

  const lastEnteredRow = enteredRows.length > 0 ? enteredRows[enteredRows.length - 1] : null;
  const lastMonthDifference = lastEnteredRow ? lastEnteredRow.netArrear : 0;

  const periodRangeLabel = useMemo(() => {
    if (enteredRows.length === 0) return 'No entries recorded yet';
    if (enteredRows.length === 1) return enteredRows[0].monthLabel;
    return `${enteredRows[0].monthLabel} – ${enteredRows[enteredRows.length - 1].monthLabel}`;
  }, [enteredRows]);

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }, []);

  // Real-only Recent Activity feed (completely empty when zero data)
  const recentActivities = useMemo<ActivityItem[]>(() => {
    const items: Array<ActivityItem & { sortKey: string }> = [];

    for (const r of receipts) {
      items.push({
        id: `rcpt-${r.id}`,
        sortKey: r.receiptDate || String(r.createdAt || ''),
        dateLabel: r.receiptDate || 'Receipt',
        title: `${r.receiptType} (${formatINR(r.totalAmount)})`,
        tone: 'green',
      });
    }

    for (const m of enteredRows) {
      items.push({
        id: `m-${m.monthKey}`,
        sortKey: m.paidDate || m.monthKey,
        dateLabel: m.monthLabel,
        title: `Monthly Entry (${formatINR(m.totalReceived)} rec.)`,
        tone: 'blue',
      });
    }

    for (const rule of rateRules) {
      items.push({
        id: `rule-${rule.id}`,
        sortKey: rule.effectiveFrom,
        dateLabel: rule.effectiveFrom,
        title: `Structure (${rule.ruleScope === 'basic' ? `Basic ${formatINR(rule.basicPay)}` : `DA ${rule.daPercent}%`})`,
        tone: 'purple',
      });
    }

    for (const d of daChartEntries) {
      items.push({
        id: `da-${d.id}`,
        sortKey: d.effectiveFrom,
        dateLabel: d.effectiveFrom,
        title: `DA Chart (${d.daPercent}%)`,
        tone: 'blue',
      });
    }

    return items
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .slice(0, 4);
  }, [receipts, enteredRows, rateRules, daChartEntries]);

  // SVG Trend Chart scaling
  const trendRows = enteredRows.slice(-12);
  const maxTrendVal = useMemo(() => {
    const peak = Math.max(
      0,
      ...trendRows.map((r) => Math.max(r.totalDue, r.totalReceived))
    );
    return peak > 0 ? Math.ceil(peak / 10000) * 10000 : 60000;
  }, [trendRows]);

  const chartW = 520;
  const chartH = 165;
  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const expectedPoints = useMemo(() => {
    if (trendRows.length === 0) return '';
    return trendRows
      .map((r, i) => {
        const x =
          trendRows.length === 1
            ? padL + plotW / 2
            : padL + (i / (trendRows.length - 1)) * plotW;
        const y = padT + plotH - (r.totalDue / maxTrendVal) * plotH;
        return `${x},${y}`;
      })
      .join(' ');
  }, [trendRows, maxTrendVal, plotW, plotH]);

  const receivedPoints = useMemo(() => {
    if (trendRows.length === 0) return '';
    return trendRows
      .map((r, i) => {
        const x =
          trendRows.length === 1
            ? padL + plotW / 2
            : padL + (i / (trendRows.length - 1)) * plotW;
        const y = padT + plotH - (r.totalReceived / maxTrendVal) * plotH;
        return `${x},${y}`;
      })
      .join(' ');
  }, [trendRows, maxTrendVal, plotW, plotH]);

  const sessionSummaries = useMemo(
    () =>
      SESSIONS.map((sessionId) => ({
        sessionId,
        periodLabel: SESSION_PERIOD_LABELS[sessionId],
        summary: computeSessionSummary(allRows.filter((r) => r.session === sessionId)),
      })),
    [allRows]
  );

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* Top Status / As-on-Date Strip (Zero fake teacher profile) */}
      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFC] border border-blue-100 rounded-2xl px-4 py-3 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h1 className="text-base sm:text-2xl font-bold text-slate-900 tracking-tight truncate">
            Salary &amp; Arrear Dashboard
          </h1>
          <p className="text-[11px] sm:text-sm text-slate-600 mt-0.5 truncate">
            Session-wise salary, DA/HRA &amp; arrear overview
          </p>
        </div>
        <div className="inline-flex items-center gap-2 bg-white border border-blue-100 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 shrink-0">
          <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1D4ED8]" />
          <div className="text-left">
            <div className="text-[9px] sm:text-[10px] text-slate-500 leading-none">As on Date</div>
            <div className="text-[11px] sm:text-sm font-semibold font-mono-num text-slate-900 mt-0.5 whitespace-nowrap">
              {todayFormatted}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Royal Blue Hero Banner matching mobile & desktop mockups */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0F3D99] via-[#1D4ED8] to-[#2563EB] text-white px-4 py-4 sm:px-7 sm:py-6 shadow-xs">
        <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-5">
          <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
            {/* Rupee Money Bag / Coins Graphic matching mobile mockup left side */}
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 48 48" className="w-9 h-9 sm:w-10 sm:h-10" fill="none" aria-hidden="true">
                <path
                  d="M19 10H29L27 15H21L19 10Z"
                  fill="#FDE047"
                  stroke="#FACC15"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M14 27C14 20 18 16 24 16C30 16 34 20 34 27C34 34 30 38 24 38C18 38 14 34 14 27Z"
                  fill="#FACC15"
                />
                <text
                  x="24"
                  y="31.5"
                  textAnchor="middle"
                  fill="#0F3D99"
                  fontSize="14"
                  fontWeight="800"
                >
                  ₹
                </text>
              </svg>
            </div>
            <div className="h-11 w-px bg-white/25 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-medium text-blue-100 truncate">
                Total Salary Difference
              </div>
              <div className="text-2xl sm:text-4xl font-bold font-mono-num text-[#FACC15] leading-tight mt-0.5">
                {formatINR(summary.netArrear)}
              </div>
              <div className="text-[11px] sm:text-xs text-blue-100/90 mt-0.5 truncate">
                ({periodRangeLabel})
              </div>
            </div>
          </div>

          {/* Rising Growth Bars Accent */}
          <div className="flex items-center shrink-0 opacity-90" aria-hidden="true">
            <svg viewBox="0 0 88 56" className="w-16 h-11 sm:w-24 sm:h-14" fill="none">
              <rect x="6" y="34" width="10" height="16" rx="2" fill="#FFFFFF" fillOpacity="0.18" />
              <rect x="22" y="27" width="10" height="23" rx="2" fill="#FFFFFF" fillOpacity="0.24" />
              <rect x="38" y="20" width="10" height="30" rx="2" fill="#FFFFFF" fillOpacity="0.30" />
              <rect x="54" y="13" width="10" height="37" rx="2" fill="#FFFFFF" fillOpacity="0.36" />
              <path
                d="M8 24L34 14L52 16L76 5"
                stroke="#60A5FA"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M70 5H77V12"
                stroke="#60A5FA"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* 4 Pastel-Tinted KPI Cards (2x2 horizontal cards on mobile matching mockup, 4-col on lg) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-3 sm:p-4 flex lg:flex-col items-center lg:text-center gap-2.5 sm:gap-3 lg:gap-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl lg:rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shrink-0 lg:mb-2">
            <Calculator className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-800 leading-tight">
              Expected Salary
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 leading-tight">
              (Till Date)
            </div>
            <div className="mt-1 text-base sm:text-2xl font-bold font-mono-num text-[#0F172A] truncate">
              {formatINR(summary.totalDue)}
            </div>
          </div>
        </div>

        <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl p-3 sm:p-4 flex lg:flex-col items-center lg:text-center gap-2.5 sm:gap-3 lg:gap-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0 lg:mb-2">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-800 leading-tight">
              Actual Received
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 leading-tight">
              (Till Date)
            </div>
            <div className="mt-1 text-base sm:text-2xl font-bold font-mono-num text-[#0F172A] truncate">
              {formatINR(summary.totalReceived)}
            </div>
          </div>
        </div>

        <div className="bg-[#FFF7ED] border border-[#FED7AA] rounded-2xl p-3 sm:p-4 flex lg:flex-col items-center lg:text-center gap-2.5 sm:gap-3 lg:gap-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0 lg:mb-2">
            <MinusCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-800 leading-tight">
              Monthly Difference
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 leading-tight truncate">
              {lastEnteredRow ? `(${lastEnteredRow.monthLabel})` : '(Last Month)'}
            </div>
            <div className="mt-1 text-base sm:text-2xl font-bold font-mono-num text-[#DC2626] truncate">
              {formatINR(lastMonthDifference)}
            </div>
          </div>
        </div>

        <div className="bg-[#F5F3FF] border border-[#DDD6FE] rounded-2xl p-3 sm:p-4 flex lg:flex-col items-center lg:text-center gap-2.5 sm:gap-3 lg:gap-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl lg:rounded-full bg-[#6D28D9] text-white flex items-center justify-center shrink-0 lg:mb-2">
            <CalendarCheck2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-800 leading-tight">
              Payment Entries
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 leading-tight">
              Total
            </div>
            <div className="mt-1 text-base sm:text-2xl font-bold font-mono-num text-[#0F172A] truncate">
              {summary.enteredCount} {summary.enteredCount === 1 ? 'Month' : 'Months'}
            </div>
          </div>
        </div>
      </section>

      {/* Middle Section: Salary Trend (Month Wise) + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-stretch">
        {/* Salary Trend (Month Wise) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
              <TrendingUp className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                Salary Trend (Month Wise)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('difference')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View Details</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center justify-center gap-5 pt-2.5 text-[11px] sm:text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" /> Expected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> Received
            </span>
          </div>

          <div className="flex-1 pt-2">
            {trendRows.length === 0 ? (
              <div className="relative w-full">
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-36 sm:h-44">
                  {[0, 0.33, 0.66, 1].map((ratio, idx) => {
                    const y = padT + plotH - ratio * plotH;
                    const labelVal = Math.round((ratio * 60000) / 1000);
                    return (
                      <g key={idx}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke={ratio === 0 ? '#94A3B8' : '#E2E8F0'}
                        />
                        <text
                          x={padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="#64748B"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {labelVal}k
                        </text>
                      </g>
                    );
                  })}
                  <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#94A3B8" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                  <div className="bg-white/90 px-3 py-1.5 rounded-lg border border-slate-200/80 text-xs font-medium text-slate-600">
                    No monthly entries yet (₹0)
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[300px] h-40 sm:h-48">
                  {[0, 0.33, 0.66, 1].map((ratio, idx) => {
                    const y = padT + plotH - ratio * plotH;
                    const labelVal = Math.round((ratio * maxTrendVal) / 1000);
                    return (
                      <g key={idx}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke={ratio === 0 ? '#94A3B8' : '#E2E8F0'}
                        />
                        <text
                          x={padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="#64748B"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {labelVal}k
                        </text>
                      </g>
                    );
                  })}
                  <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#94A3B8" />

                  <polyline
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={expectedPoints}
                  />
                  <polyline
                    fill="none"
                    stroke="#16A34A"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={receivedPoints}
                  />

                  {trendRows.map((r, i) => {
                    const x =
                      trendRows.length === 1
                        ? padL + plotW / 2
                        : padL + (i / (trendRows.length - 1)) * plotW;
                    const yExp = padT + plotH - (r.totalDue / maxTrendVal) * plotH;
                    const yRec = padT + plotH - (r.totalReceived / maxTrendVal) * plotH;
                    return (
                      <g key={r.monthKey}>
                        <circle cx={x} cy={yExp} r="3.5" fill="#1D4ED8" stroke="#FFF" strokeWidth="1.5" />
                        <circle cx={x} cy={yRec} r="3.5" fill="#16A34A" stroke="#FFF" strokeWidth="1.5" />
                        <text
                          x={x}
                          y={chartH - 6}
                          textAnchor="middle"
                          fontSize="9.5"
                          fill="#475569"
                        >
                          {r.shortMonthLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>
        </section>

        {/* Quick Actions 2x2 Grid matching mobile mockup */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
            <Zap className="w-4 h-4 text-[#1D4ED8]" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900">Quick Actions</h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mt-3 flex-1">
            <button
              type="button"
              onClick={() => onNavigate('structure')}
              className="p-2.5 sm:p-3.5 rounded-xl bg-[#EFF6FF] hover:bg-blue-100/80 border border-blue-200/80 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer min-h-[58px] sm:min-h-[76px]"
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                  <Calculator className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                    Salary Structure
                  </div>
                  <div className="hidden sm:block text-[11px] text-slate-600 mt-0.5">
                    Set Expected
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenQuickEntry}
              className="p-2.5 sm:p-3.5 rounded-xl bg-[#ECFDF5] hover:bg-emerald-100/80 border border-emerald-200/80 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer min-h-[58px] sm:min-h-[76px]"
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                  <PlusCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                    Add Payment
                  </div>
                  <div className="hidden sm:block text-[11px] text-slate-600 mt-0.5">
                    Enter Actual
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#16A34A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="p-2.5 sm:p-3.5 rounded-xl bg-[#F5F3FF] hover:bg-violet-100/80 border border-violet-200/80 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer min-h-[58px] sm:min-h-[76px]"
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#6D28D9] text-white flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                    Session Reports
                  </div>
                  <div className="hidden sm:block text-[11px] text-slate-600 mt-0.5">
                    Year Wise
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6D28D9] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('export')}
              className="p-2.5 sm:p-3.5 rounded-xl bg-[#FFF7ED] hover:bg-orange-100/80 border border-orange-200/80 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer min-h-[58px] sm:min-h-[76px]"
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                    Detailed Report
                  </div>
                  <div className="hidden sm:block text-[11px] text-slate-600 mt-0.5">
                    PDF / Excel
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#EA580C] shrink-0" />
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Section: Financial Year Sessions + Recent Activity (Side-by-side on mobile >= 360px matching mockup) */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-12 gap-2.5 sm:gap-5 items-stretch">
        {/* Financial Year Sessions */}
        <section className="min-[360px]:col-span-7 bg-white border border-slate-200 rounded-2xl p-3 sm:p-5">
          <div className="flex items-center gap-1.5 sm:gap-2 pb-2.5 border-b border-slate-100">
            <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1D4ED8] shrink-0" />
            <h2 className="text-xs sm:text-base font-bold text-slate-900 truncate">
              Financial Year Sessions
            </h2>
          </div>

          <div className="divide-y divide-slate-100 mt-1">
            {sessionSummaries.map(({ sessionId, periodLabel, summary: s }) => {
              const statusLabel =
                s.enteredCount === 0
                  ? '0/12'
                  : s.netArrear > 0
                  ? 'Pending'
                  : 'Settled';
              const desktopStatusLabel =
                s.enteredCount === 0
                  ? 'No Entries'
                  : s.netArrear > 0
                  ? 'Pending Arrear'
                  : 'Settled';
              const statusClass =
                s.enteredCount === 0
                  ? 'bg-slate-100 text-slate-600'
                  : s.netArrear > 0
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-emerald-50 text-emerald-700';

              return (
                <button
                  key={sessionId}
                  type="button"
                  onClick={() => onOpenSessionReport(sessionId)}
                  className="w-full py-2.5 sm:py-3.5 flex items-center justify-between gap-1.5 sm:gap-3 text-left hover:bg-slate-50/80 rounded-xl px-1.5 -mx-1.5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-6 h-6 sm:w-9 sm:h-9 rounded-full sm:rounded-lg bg-slate-100 text-[#1D4ED8] flex items-center justify-center shrink-0">
                      <Calendar className="w-3 h-3 sm:w-4 sm:h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] sm:text-sm font-bold text-slate-900 font-mono-num truncate">
                        FY {sessionId}
                      </div>
                      <div className="text-[9px] sm:text-xs text-slate-500 truncate">
                        <span className="sm:hidden">{periodLabel}</span>
                        <span className="hidden sm:inline">
                          ({periodLabel}) · {s.enteredCount}/12 months
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                    {s.enteredCount > 0 && (
                      <span className="text-xs font-mono-num font-semibold text-slate-800 hidden md:inline">
                        {formatINR(s.netArrear)}
                      </span>
                    )}
                    <span className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium whitespace-nowrap ${statusClass}`}>
                      <span className="sm:hidden">{statusLabel}</span>
                      <span className="hidden sm:inline">{desktopStatusLabel}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 hidden sm:block" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Activity (Empty by default) */}
        <section className="min-[360px]:col-span-5 bg-white border border-slate-200 rounded-2xl p-3 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between gap-1.5 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <Clock3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1D4ED8] shrink-0" />
              <h2 className="text-xs sm:text-base font-bold text-slate-900 truncate">
                Recent Activity
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('arrears')}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer shrink-0"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentActivities.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-5 sm:py-8 px-1">
              <Clock3 className="w-6 h-6 sm:w-7 sm:h-7 text-slate-300 mb-1.5" />
              <div className="text-[11px] sm:text-sm font-medium text-slate-700">
                No activity yet
              </div>
              <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 leading-snug">
                Entries &amp; updates appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 mt-1">
              {recentActivities.map((item) => (
                <div key={item.id} className="py-2 sm:py-3 flex items-start gap-2 sm:gap-3">
                  <div
                    className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      item.tone === 'green'
                        ? 'bg-emerald-100 text-emerald-700'
                        : item.tone === 'purple'
                        ? 'bg-violet-100 text-violet-700'
                        : 'bg-blue-100 text-[#1D4ED8]'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] sm:text-xs font-mono-num font-semibold text-slate-500 truncate">
                      {item.dateLabel}
                    </div>
                    <div className="text-[11px] sm:text-sm font-medium text-slate-800 mt-0.5 leading-snug">
                      {item.title}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Tip Banner matching desktop layout */}
      <section className="rounded-2xl bg-gradient-to-r from-[#ECFDF5] via-[#EFF6FF] to-[#DBEAFE] border border-blue-200/80 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Lightbulb className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-bold text-slate-900">Tip</div>
            <p className="text-[11px] sm:text-sm text-slate-700 mt-0.5">
              पहले Expected Salary सेट करें, फिर हर महीने Actual Payment दर्ज करें, ताकि सही अंतर और पूरा Arrear रिपोर्ट मिल सके।
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('structure')}
          className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#0A1E4A] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-[42px] transition-colors cursor-pointer"
        >
          <span>Start Now</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}
