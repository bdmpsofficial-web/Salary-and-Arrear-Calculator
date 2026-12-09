import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Download,
  Pencil,
  PlusCircle,
  Printer,
  Search,
  XCircle,
} from 'lucide-react';
import type {
  ComputedMonthRow,
  MonthStatus,
  SessionFilter,
} from '../types';
import {
  computeSessionSummary,
  exportDifferenceCsv,
  exportSessionCsv,
  formatINR,
} from '../utils/salaryMath';
import { SessionFilterBar } from './DashboardSummary';
import { OfficialArrearReport } from './OfficialArrearReport';

interface SessionStatementProps {
  selectedSession: SessionFilter;
  onSelectSession: (session: SessionFilter) => void;
  rows: ComputedMonthRow[];
  allRows?: ComputedMonthRow[];
  teacherLoginId: string;
  onEditMonth: (row: ComputedMonthRow) => void;
  onRecordReceiptForMonth: (row: ComputedMonthRow) => void;
}

type StatusFilter = 'All' | MonthStatus;

function StatusTag({ status }: { status: MonthStatus }) {
  if (status === 'Paid') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-xs font-medium whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        Paid
      </span>
    );
  }
  if (status === 'Partial Arrear') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-xs font-medium whitespace-nowrap">
        <Clock3 className="w-3 h-3 shrink-0" />
        Partial Arrear
      </span>
    );
  }
  if (status === 'Not Entered') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-medium whitespace-nowrap">
        Not Entered
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 text-red-700 text-xs font-medium whitespace-nowrap">
      <XCircle className="w-3 h-3 shrink-0" />
      Unpaid
    </span>
  );
}

export function SessionStatement({
  selectedSession,
  onSelectSession,
  rows,
  allRows,
  teacherLoginId,
  onEditMonth,
  onRecordReceiptForMonth,
}: SessionStatementProps) {
  const [reportTab, setReportTab] = useState<'full' | 'difference' | 'official'>('full');
  const [onlyRemainingMonths, setOnlyRemainingMonths] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (
        reportTab === 'difference' &&
        onlyRemainingMonths &&
        (!r.isPersisted ||
          (r.basicPending === 0 &&
            r.daPending === 0 &&
            r.hraPending === 0 &&
            r.medicalPending === 0 &&
            r.netArrear === 0))
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.monthLabel.toLowerCase().includes(q) ||
        r.session.toLowerCase().includes(q) ||
        r.billNo.toLowerCase().includes(q) ||
        r.remarks.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, searchQuery, reportTab, onlyRemainingMonths]);

  const summary = useMemo(() => computeSessionSummary(filtered), [filtered]);

  return (
    <div className="space-y-5">
      {/* Header & Session Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            {reportTab === 'official'
              ? 'Official Arrear & NPS Statement (सरकारी प्रपत्र)'
              : reportTab === 'difference'
              ? selectedSession === 'All Sessions'
                ? 'All Sessions Remaining Difference Table'
                : `Session ${selectedSession} Remaining Difference Table`
              : selectedSession === 'All Sessions'
              ? 'All Sessions Month-by-Month Statement'
              : `Session ${selectedSession} Salary Statement`}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {reportTab === 'official'
              ? 'Consolidated summary, session-wise Due / Paid difference, and 10% Employee + 14% Employer NPS arrear statement'
              : reportTab === 'difference'
              ? 'Clean table-wise view showing only Remaining Basic, Remaining DA, Remaining HRA, Medical, and Net Arrear'
              : 'Every month displayed with absentee LWP pro-ration, separate DA & HRA, and pending arrears'}
          </p>
        </div>
        {reportTab !== 'official' && (
          <SessionFilterBar
            selectedSession={selectedSession}
            onSelectSession={onSelectSession}
          />
        )}
      </div>

      {/* Report Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            onClick={() => setReportTab('full')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              reportTab === 'full'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Full Statement
          </button>
          <button
            type="button"
            onClick={() => setReportTab('difference')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              reportTab === 'difference'
                ? 'bg-[#1D4ED8] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Remaining Differences Only (Table)
          </button>
          <button
            type="button"
            onClick={() => setReportTab('official')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              reportTab === 'official'
                ? 'bg-[#163A5F] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Official Arrear &amp; NPS Format
          </button>
        </div>

        {reportTab === 'difference' && (
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyRemainingMonths}
              onChange={(e) => setOnlyRemainingMonths(e.target.checked)}
              className="rounded border-slate-300 text-[#1D4ED8]"
            />
            <span>Show months with remaining balance only</span>
          </label>
        )}
      </div>

      {reportTab === 'official' ? (
        <OfficialArrearReport
          allRows={allRows ?? rows}
          initialSession={selectedSession}
        />
      ) : (
        <>
      {/* Compact Component Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <div className="text-xs text-slate-500">Net Payable</div>
          <div className="mt-1 text-base font-bold font-mono-num text-slate-900">
            {formatINR(summary.totalDue)}
          </div>
          <div className="text-[10px] font-mono-num text-slate-400">
            Gross {formatINR(summary.grossDue)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <div className="text-xs text-slate-500">Net Received</div>
          <div className="mt-1 text-base font-bold font-mono-num text-emerald-700">
            {formatINR(summary.totalReceived)}
          </div>
          <div className="text-[10px] font-mono-num text-red-600">
            Ded {formatINR(summary.totalDeductionReceived)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <div className="text-xs text-slate-500">Net Arrear</div>
          <div className="mt-1 text-base font-bold font-mono-num text-amber-700">
            {formatINR(summary.netArrear)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <div className="text-xs text-slate-500">Basic Arrear</div>
          <div className="mt-1 text-base font-bold font-mono-num text-slate-800">
            {formatINR(summary.basicArrear)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <div className="text-xs text-slate-500">DA Arrear</div>
          <div className="mt-1 text-base font-bold font-mono-num text-slate-800">
            {formatINR(summary.daArrear)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <div className="text-xs text-slate-500">HRA Arrear</div>
          <div className="mt-1 text-base font-bold font-mono-num text-slate-800">
            {formatINR(summary.hraArrear)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <div className="text-xs text-slate-500">Med / Ded Due</div>
          <div className="mt-1 text-sm font-bold font-mono-num text-slate-800">
            +{formatINR(summary.medicalDue)}
          </div>
          <div className="text-[11px] font-mono-num text-red-600">
            −{formatINR(summary.totalDeductionDue)}
          </div>
        </div>
      </div>

      {/* Filters & Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search month, bill, remarks..."
              className="w-full sm:w-60 pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Paid', 'Partial Arrear', 'Unpaid', 'Not Entered'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              reportTab === 'difference'
                ? exportDifferenceCsv(filtered, teacherLoginId, selectedSession)
                : exportSessionCsv(filtered, teacherLoginId, selectedSession)
            }
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium whitespace-nowrap min-h-[40px] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {reportTab === 'difference' ? 'Export Difference CSV' : 'Export CSV'}
            </span>
          </button>
          {reportTab === 'difference' && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium whitespace-nowrap min-h-[40px] cursor-pointer print:hidden"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
          )}
        </div>
      </div>

      {reportTab === 'difference' ? (
        /* Dedicated Table-Wise Remaining Differences Report (All Screen Sizes) */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                  <th className="py-3 px-4 whitespace-nowrap">Month</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Remaining Basic</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Remaining DA</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Remaining HRA</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Remaining Med</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Ded Diff</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Net Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-slate-500">
                      No months match your current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr key={r.monthKey} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{r.monthLabel}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.session}
                          {r.transferSplit?.isTransferMonth
                            ? ` · Transfer (${r.transferSplit.prevSchoolDays}d/${r.transferSplit.newSchoolDays}d)`
                            : r.isPersisted
                            ? ` · ${r.workingDays}/${r.totalDaysInMonth}d`
                            : ' · Not Entered'}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num whitespace-nowrap ${
                          r.basicPending > 0 ? 'font-semibold text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {formatINR(r.basicPending)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num whitespace-nowrap ${
                          r.daPending > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'
                        }`}
                      >
                        {formatINR(r.daPending)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num whitespace-nowrap ${
                          r.hraPending > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'
                        }`}
                      >
                        {formatINR(r.hraPending)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num whitespace-nowrap ${
                          r.medicalPending > 0 ? 'font-semibold text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {formatINR(r.medicalPending)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num whitespace-nowrap ${
                          r.deductionPending !== 0 ? 'text-red-700' : 'text-slate-400'
                        }`}
                      >
                        {r.deductionPending > 0
                          ? `−${formatINR(r.deductionPending)}`
                          : formatINR(r.deductionPending)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                          r.netArrear > 0
                            ? 'text-[#1D4ED8]'
                            : r.netArrear < 0
                            ? 'text-red-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {formatINR(r.netArrear)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-xs sm:text-sm text-slate-900">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    Total ({filtered.length} months)
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono-num whitespace-nowrap">
                    {formatINR(summary.basicArrear)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono-num text-amber-700 whitespace-nowrap">
                    {formatINR(summary.daArrear)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono-num text-amber-700 whitespace-nowrap">
                    {formatINR(summary.hraArrear)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono-num whitespace-nowrap">
                    {formatINR(summary.medicalArrear)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono-num text-red-700 whitespace-nowrap">
                    {summary.deductionArrear > 0
                      ? `−${formatINR(summary.deductionArrear)}`
                      : formatINR(summary.deductionArrear)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-[#1D4ED8] whitespace-nowrap">
                    {formatINR(summary.netArrear)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop High-Density Financial Statement Table */}
      <div className="hidden lg:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Month &amp; Remarks</th>
                <th className="py-3 px-3 text-right">Work / LWP</th>
                <th className="py-3 px-3 text-right">Basic (Due / Rec / Pend)</th>
                <th className="py-3 px-3 text-right">DA (Rate / Due / Rec / Pend)</th>
                <th className="py-3 px-3 text-right">HRA (Rule / Due / Rec / Pend)</th>
                <th className="py-3 px-3 text-right">Med &amp; Ded (NPS+GIS+Tax)</th>
                <th className="py-3 px-3 text-right">Net (Due / Rec)</th>
                <th className="py-3 px-3 text-right">Net Arrear &amp; Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((r) => (
                <tr key={r.monthKey} className="hover:bg-slate-50/80 transition-colors align-top">
                  <td className="py-3.5 px-4 max-w-[230px]">
                    <div className="font-semibold text-sm text-slate-900">
                      {r.monthLabel}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      Session {r.session}
                      {r.billNo ? ` · Bill ${r.billNo}` : ''}
                      {r.paidDate ? ` · ${r.paidDate}` : ''}
                    </div>
                    {r.transferSplit?.isTransferMonth && (
                      <div className="mt-1 inline-block px-2 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] text-[10px] font-medium">
                        Transfer: {r.transferSplit.prevSchoolName || 'Old'} {r.transferSplit.prevSchoolDays}d ({r.transferSplit.prevSchoolPaid ? 'Paid' : 'Unpaid'}) + {r.transferSplit.newSchoolName || 'New'} {r.transferSplit.newSchoolDays}d ({r.transferSplit.newSchoolPaid ? 'Paid' : 'Unpaid'})
                      </div>
                    )}
                    {r.remarks && (
                      <div className="text-slate-600 mt-1 line-clamp-2">{r.remarks}</div>
                    )}
                  </td>

                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    <div className="font-mono-num font-medium text-slate-900">
                      {r.workingDays}/{r.totalDaysInMonth} d
                    </div>
                    <div
                      className={`font-mono-num mt-0.5 ${
                        r.lwpDays > 0 ? 'text-red-700 font-medium' : 'text-slate-400'
                      }`}
                    >
                      {r.lwpDays} LWP
                    </div>
                  </td>

                  <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono-num">
                    <div className="text-slate-800">{formatINR(r.basicDue)}</div>
                    <div className="text-emerald-700">{formatINR(r.basicReceived)}</div>
                    <div className={r.basicPending > 0 ? 'text-amber-700 font-semibold' : 'text-slate-400'}>
                      {formatINR(r.basicPending)}
                    </div>
                  </td>

                  <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono-num">
                    <div className="text-slate-800">
                      <span className="text-slate-500 font-sans mr-1">{r.daPercent}%</span>
                      {formatINR(r.daDue)}
                    </div>
                    <div className="text-emerald-700">{formatINR(r.daReceived)}</div>
                    <div className={r.daPending > 0 ? 'text-amber-700 font-semibold' : 'text-slate-400'}>
                      {formatINR(r.daPending)}
                    </div>
                  </td>

                  <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono-num">
                    <div className="text-slate-800">
                      <span className="text-slate-500 font-sans mr-1">
                        {r.hraType === 'percent' ? `${r.hraValue}%` : 'Fix'}
                      </span>
                      {formatINR(r.hraDue)}
                    </div>
                    <div className="text-emerald-700">{formatINR(r.hraReceived)}</div>
                    <div className={r.hraPending > 0 ? 'text-amber-700 font-semibold' : 'text-slate-400'}>
                      {formatINR(r.hraPending)}
                    </div>
                  </td>

                  <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono-num">
                    <div className="text-slate-800">+{formatINR(r.medicalDue)}</div>
                    <div className="text-red-700">−{formatINR(r.totalDeductionDue)}</div>
                    <div className="text-[10px] text-slate-500">
                      Rec Med {formatINR(r.medicalReceived)}
                      {r.serviceTaxDeductionDue > 0 && (
                        <span className="text-red-600 ml-1">
                          · Tax {formatINR(r.serviceTaxDeductionDue)}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono-num">
                    <div className="text-slate-900 font-medium">{formatINR(r.totalDue)}</div>
                    <div className="text-emerald-700 mt-0.5">{formatINR(r.totalReceived)}</div>
                  </td>

                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    <div
                      className={`font-mono-num text-sm font-bold ${
                        r.netArrear > 0 ? 'text-amber-700' : 'text-slate-900'
                      }`}
                    >
                      {formatINR(r.netArrear)}
                    </div>
                    <div className="mt-1">
                      <StatusTag status={r.status} />
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditMonth(r)}
                        title="Edit month absentee & salary"
                        className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRecordReceiptForMonth(r)}
                        title="Record receipt or arrear payment"
                        className="p-2 rounded-lg border border-slate-200 hover:bg-[#1E3A8A]/10 text-[#1E3A8A] cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-xs text-slate-900">
                <td className="py-3.5 px-4">
                  Totals ({filtered.length} months)
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num">—</td>
                <td className="py-3.5 px-3 text-right font-mono-num">
                  <div>{formatINR(summary.basicDue)}</div>
                  <div className="text-emerald-700">{formatINR(summary.basicReceived)}</div>
                  <div className="text-amber-700">{formatINR(summary.basicArrear)}</div>
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num">
                  <div>{formatINR(summary.daDue)}</div>
                  <div className="text-emerald-700">{formatINR(summary.daReceived)}</div>
                  <div className="text-amber-700">{formatINR(summary.daArrear)}</div>
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num">
                  <div>{formatINR(summary.hraDue)}</div>
                  <div className="text-emerald-700">{formatINR(summary.hraReceived)}</div>
                  <div className="text-amber-700">{formatINR(summary.hraArrear)}</div>
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num">
                  <div className="text-slate-800">+{formatINR(summary.medicalDue)}</div>
                  <div className="text-red-700">−{formatINR(summary.totalDeductionDue)}</div>
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num">
                  <div>{formatINR(summary.totalDue)}</div>
                  <div className="text-emerald-700">{formatINR(summary.totalReceived)}</div>
                </td>
                <td className="py-3.5 px-3 text-right font-mono-num text-sm font-bold text-amber-700">
                  {formatINR(summary.netArrear)}
                </td>
                <td className="py-3.5 px-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Mobile Touch-First Cards */}
      <div className="lg:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
            No months match your current filter.
          </div>
        ) : (
          filtered.map((r) => (
            <div
              key={r.monthKey}
              className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-slate-900">{r.monthLabel}</span>
                    <StatusTag status={r.status} />
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {r.session} · {r.workingDays}/{r.totalDaysInMonth} working days · {r.lwpDays} LWP
                  </div>
                  {r.transferSplit?.isTransferMonth && (
                    <div className="mt-1 inline-block px-2 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] text-[10px] font-medium">
                      Transfer: {r.transferSplit.prevSchoolName || 'Old'} {r.transferSplit.prevSchoolDays}d ({r.transferSplit.prevSchoolPaid ? 'Paid' : 'Unpaid'}) + {r.transferSplit.newSchoolName || 'New'} {r.transferSplit.newSchoolDays}d ({r.transferSplit.newSchoolPaid ? 'Paid' : 'Unpaid'})
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-slate-500">Net Arrear</div>
                  <div
                    className={`text-base font-bold font-mono-num ${
                      r.status === 'Not Entered'
                        ? 'text-slate-500'
                        : r.netArrear > 0
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatINR(r.netArrear)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Basic</div>
                  <div className="font-mono-num text-slate-900 mt-0.5">
                    Due {formatINR(r.basicDue)}
                  </div>
                  <div className="font-mono-num text-emerald-700">
                    Rec {formatINR(r.basicReceived)}
                  </div>
                  <div className="font-mono-num font-semibold text-amber-700">
                    Pend {formatINR(r.basicPending)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">DA ({r.daPercent}%)</div>
                  <div className="font-mono-num text-slate-900 mt-0.5">
                    Due {formatINR(r.daDue)}
                  </div>
                  <div className="font-mono-num text-emerald-700">
                    Rec {formatINR(r.daReceived)}
                  </div>
                  <div className="font-mono-num font-semibold text-amber-700">
                    Pend {formatINR(r.daPending)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">
                    HRA ({r.hraType === 'percent' ? `${r.hraValue}%` : 'Fix'})
                  </div>
                  <div className="font-mono-num text-slate-900 mt-0.5">
                    Due {formatINR(r.hraDue)}
                  </div>
                  <div className="font-mono-num text-emerald-700">
                    Rec {formatINR(r.hraReceived)}
                  </div>
                  <div className="font-mono-num font-semibold text-amber-700">
                    Pend {formatINR(r.hraPending)}
                  </div>
                </div>
              </div>

              {(r.medicalDue > 0 || r.totalDeductionDue > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-2 border-t border-slate-100 text-slate-600">
                  <span>
                    Medical: <strong className="font-mono-num text-slate-900">+{formatINR(r.medicalDue)}</strong> (Rec {formatINR(r.medicalReceived)})
                  </span>
                  <span className="text-red-700">
                    Deduction: <strong className="font-mono-num">−{formatINR(r.totalDeductionDue)}</strong> (NPS {formatINR(r.npsDeductionDue)} + GIS {formatINR(r.gisDeductionDue)}
                    {r.serviceTaxDeductionDue > 0
                      ? ` + S.Tax ${formatINR(r.serviceTaxDeductionDue)}`
                      : ''}
                    )
                  </span>
                </div>
              )}

              {(r.billNo || r.paidDate || r.remarks) && (
                <div className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                  {r.billNo && <span className="font-medium">Bill {r.billNo}</span>}
                  {r.billNo && r.paidDate && ' · '}
                  {r.paidDate && <span>Paid {r.paidDate}</span>}
                  {(r.billNo || r.paidDate) && r.remarks && ' — '}
                  {r.remarks}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onEditMonth(r)}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Month</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRecordReceiptForMonth(r)}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E3A8A]/10 text-xs font-medium text-[#1E3A8A] hover:bg-[#1E3A8A]/15 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add Receipt</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
        </>
      )}
        </>
      )}
    </div>
  );
}
