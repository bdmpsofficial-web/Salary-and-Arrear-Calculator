import { useMemo } from 'react';
import { BarChart3, PlusCircle } from 'lucide-react';
import type { ComputedMonthRow, ReceiptType, SessionFilter } from '../types';
import { computeSessionSummary, formatINR } from '../utils/salaryMath';
import { SessionFilterBar } from './DashboardSummary';

interface SalaryDifferenceViewProps {
  selectedSession: SessionFilter;
  onSelectSession: (session: SessionFilter) => void;
  rows: ComputedMonthRow[];
  onSettleComponent: (receiptType: ReceiptType, monthKey?: string | null) => void;
}

export function SalaryDifferenceView({
  selectedSession,
  onSelectSession,
  rows,
  onSettleComponent,
}: SalaryDifferenceViewProps) {
  const summary = useMemo(() => computeSessionSummary(rows), [rows]);
  const diffRows = useMemo(
    () => rows.filter((r) => r.isPersisted && r.netArrear !== 0),
    [rows]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Salary Difference (Expected vs Received)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Separate Basic, DA, and HRA arrears calculated from your recorded monthly entries
          </p>
        </div>
        <SessionFilterBar
          selectedSession={selectedSession}
          onSelectSession={onSelectSession}
        />
      </div>

      {/* Component Difference Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500">Net Difference (In-Hand)</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-slate-900">
            {formatINR(summary.netArrear)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Net Due {formatINR(summary.totalDue)} · Net Rec {formatINR(summary.totalReceived)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Med +{formatINR(summary.medicalDue)} · Ded −{formatINR(summary.totalDeductionDue)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Basic Difference</span>
            {summary.basicArrear > 0 && (
              <button
                type="button"
                onClick={() => onSettleComponent('Basic Arrear')}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Settle
              </button>
            )}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-slate-900">
            {formatINR(summary.basicArrear)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Due {formatINR(summary.basicDue)} · Rec {formatINR(summary.basicReceived)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">DA Difference</span>
            {summary.daArrear > 0 && (
              <button
                type="button"
                onClick={() => onSettleComponent('DA Remaining')}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Settle
              </button>
            )}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-amber-700">
            {formatINR(summary.daArrear)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Due {formatINR(summary.daDue)} · Rec {formatINR(summary.daReceived)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">HRA Difference</span>
            {summary.hraArrear > 0 && (
              <button
                type="button"
                onClick={() => onSettleComponent('HRA Remaining')}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Settle
              </button>
            )}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-amber-700">
            {formatINR(summary.hraArrear)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Due {formatINR(summary.hraDue)} · Rec {formatINR(summary.hraReceived)}
          </div>
        </div>
      </div>

      {/* Month-Wise Difference Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Months with Pending Difference ({diffRows.length})
          </h2>
        </div>

        {diffRows.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-slate-900">
              No salary difference recorded
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Once you enter monthly salary claims and actual received amounts, any Basic, DA, or HRA difference will be itemized here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-3 text-right">Basic Pend</th>
                  <th className="py-3 px-3 text-right">DA Pend</th>
                  <th className="py-3 px-3 text-right">HRA Pend</th>
                  <th className="py-3 px-3 text-right">Net Difference</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {diffRows.map((r) => (
                  <tr key={r.monthKey} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {r.monthLabel}
                      <div className="text-xs font-normal text-slate-500">
                        {r.session} · DA {r.daPercent}%
                      </div>
                      {r.transferSplit?.isTransferMonth && (
                        <div className="mt-0.5 text-[10px] font-medium text-[#1D4ED8]">
                          Transfer: {r.transferSplit.prevSchoolName || 'Old'} {r.transferSplit.prevSchoolDays}d ({r.transferSplit.prevSchoolPaid ? 'Paid' : 'Unpaid'}) · {r.transferSplit.newSchoolName || 'New'} {r.transferSplit.newSchoolDays}d ({r.transferSplit.newSchoolPaid ? 'Paid' : 'Unpaid'})
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-800 whitespace-nowrap">
                      {formatINR(r.basicPending)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-amber-700 whitespace-nowrap">
                      {formatINR(r.daPending)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-amber-700 whitespace-nowrap">
                      {formatINR(r.hraPending)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                      {formatINR(r.netArrear)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onSettleComponent(
                            r.daPending > 0 && r.basicPending === 0
                              ? 'DA Remaining'
                              : r.hraPending > 0 && r.basicPending === 0
                              ? 'HRA Remaining'
                              : 'Regular Salary',
                            r.monthKey
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] text-xs font-semibold hover:bg-[#1D4ED8]/15 cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Settle</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
