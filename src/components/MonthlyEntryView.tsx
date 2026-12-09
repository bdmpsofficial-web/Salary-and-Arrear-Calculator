import { useMemo, useState } from 'react';
import { CalendarPlus, Check, Lock, Pencil, PlusCircle, Unlock } from 'lucide-react';
import type { ComputedMonthRow, DaChartEntry, RateRule, SessionFilter } from '../types';
import { formatINR } from '../utils/salaryMath';
import { SessionFilterBar } from './DashboardSummary';

interface MonthlyEntryViewProps {
  selectedSession: SessionFilter;
  onSelectSession: (session: SessionFilter) => void;
  rows: ComputedMonthRow[];
  rateRules: RateRule[];
  daChartEntries: DaChartEntry[];
  onEditMonth: (row: ComputedMonthRow) => void;
  onRecordReceiptForMonth: (row: ComputedMonthRow) => void;
  onToggleMonthLock: (monthKey: string) => void;
}

export function MonthlyEntryView({
  selectedSession,
  onSelectSession,
  rows,
  rateRules,
  daChartEntries,
  onEditMonth,
  onRecordReceiptForMonth,
  onToggleMonthLock,
}: MonthlyEntryViewProps) {
  const [onlyUnentered, setOnlyUnentered] = useState(false);

  const visibleRows = useMemo(() => {
    if (!onlyUnentered) return rows;
    return rows.filter((r) => !r.isPersisted);
  }, [rows, onlyUnentered]);

  const enteredCount = rows.filter((r) => r.isPersisted).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Monthly Payment Entry
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Enter absentee working/LWP days, expected dues, and actual Basic, DA, and HRA received per month ({enteredCount} entered)
          </p>
        </div>
        <SessionFilterBar
          selectedSession={selectedSession}
          onSelectSession={onSelectSession}
        />
      </div>

      {rateRules.length === 0 && daChartEntries.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs sm:text-sm text-blue-900">
          Tip: You have not set a Salary Structure rule yet — you can still enter Basic, DA %, and HRA manually per month, or configure <strong>My Salary Structure</strong> first to auto-fill dues.
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyUnentered}
            onChange={(e) => setOnlyUnentered(e.target.checked)}
            className="rounded border-slate-300 text-[#1D4ED8]"
          />
          <span>Show unentered months only</span>
        </label>
        <span className="text-xs text-slate-500">
          Showing {visibleRows.length} months
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {visibleRows.map((r) => (
          <div
            key={r.monthKey}
            className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900">{r.monthLabel}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Session {r.session}
                  {r.isPersisted ? ` · ${r.workingDays}/${r.totalDaysInMonth} d · ${r.lwpDays} LWP` : ''}
                </div>
                {r.transferSplit?.isTransferMonth && (
                  <div className="mt-1 inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] text-[10px] font-medium">
                    Transfer: {r.transferSplit.prevSchoolName || 'Old'} {r.transferSplit.prevSchoolDays}d ({r.transferSplit.prevSchoolPaid ? 'Paid' : 'Unpaid'}) + {r.transferSplit.newSchoolName || 'New'} {r.transferSplit.newSchoolDays}d ({r.transferSplit.newSchoolPaid ? 'Paid' : 'Unpaid'})
                  </div>
                )}
              </div>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                  r.status === 'Paid'
                    ? 'bg-emerald-50 text-emerald-800'
                    : r.status === 'Partial Arrear'
                    ? 'bg-amber-50 text-amber-800'
                    : r.status === 'Unpaid'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {r.status}
              </span>
            </div>

            {r.isPersisted ? (
              <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Expected</div>
                  <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                    {formatINR(r.totalDue)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Received</div>
                  <div className="font-mono-num font-semibold text-emerald-700 mt-0.5">
                    {formatINR(r.totalReceived)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Difference</div>
                  <div className="font-mono-num font-bold text-amber-700 mt-0.5">
                    {formatINR(r.netArrear)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-3 border-y border-slate-100 text-xs text-slate-400">
                No entry recorded for this month
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onEditMonth(r)}
                className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                {r.isPersisted ? (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Entry</span>
                  </>
                ) : (
                  <>
                    <CalendarPlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span>Enter Month</span>
                  </>
                )}
              </button>
              {r.isPersisted && r.netArrear > 0 && (
                <button
                  type="button"
                  onClick={() => onRecordReceiptForMonth(r)}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#1D4ED8]/10 hover:bg-[#1D4ED8]/15 text-xs font-semibold text-[#1D4ED8] cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Pay</span>
                </button>
              )}
              {r.isPersisted && r.netArrear <= 0 && (
                <span className="inline-flex items-center gap-1 px-2 text-xs font-medium text-emerald-700">
                  <Check className="w-3.5 h-3.5" />
                  Done
                </span>
              )}
              {r.isPersisted && (
                <button
                  type="button"
                  onClick={() => onToggleMonthLock(r.monthKey)}
                  title={
                    r.isLocked
                      ? 'Unlock month (allow future DA/increment updates)'
                      : 'Lock month (protect from future auto-updates)'
                  }
                  className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border cursor-pointer ${
                    r.isLocked
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : 'border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {r.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
