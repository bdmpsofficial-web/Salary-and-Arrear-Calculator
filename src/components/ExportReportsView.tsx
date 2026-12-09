import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import type { ComputedMonthRow, SessionFilter } from '../types';
import {
  computeSessionSummary,
  exportDifferenceCsv,
  exportSessionCsv,
  formatINR,
  SESSION_FILTERS,
} from '../utils/salaryMath';
import { OfficialArrearReport } from './OfficialArrearReport';

interface ExportReportsViewProps {
  allRows: ComputedMonthRow[];
  teacherLoginId: string;
}

export function ExportReportsView({
  allRows,
  teacherLoginId,
}: ExportReportsViewProps) {
  const [exportSession, setExportSession] = useState<SessionFilter>('All Sessions');
  const [reportFormat, setReportFormat] = useState<'full' | 'difference' | 'official'>('official');
  const [onlyEntered, setOnlyEntered] = useState(true);

  const reportRows = useMemo(() => {
    return allRows.filter((r) => {
      if (exportSession !== 'All Sessions' && r.session !== exportSession) return false;
      if (onlyEntered && !r.isPersisted) return false;
      return true;
    });
  }, [allRows, exportSession, onlyEntered]);

  const summary = useMemo(() => computeSessionSummary(reportRows), [reportRows]);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          Export Reports
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Generate official bilingual Arrear &amp; NPS statements, Excel-compatible CSVs, or printable PDFs
        </p>
      </div>

      {/* Format Selector Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl print:hidden">
        <button
          type="button"
          onClick={() => setReportFormat('official')}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            reportFormat === 'official'
              ? 'bg-[#163A5F] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Official Arrear &amp; NPS Statement
        </button>
        <button
          type="button"
          onClick={() => setReportFormat('difference')}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            reportFormat === 'difference'
              ? 'bg-[#1D4ED8] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Remaining Differences Only
        </button>
        <button
          type="button"
          onClick={() => setReportFormat('full')}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            reportFormat === 'full'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Full Salary Statement
        </button>
      </div>

      {reportFormat === 'official' ? (
        <OfficialArrearReport allRows={allRows} initialSession={exportSession} />
      ) : (
        <>
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Report Format
            </label>
            <select
              value={reportFormat}
              onChange={(e) =>
                setReportFormat(e.target.value as 'full' | 'difference' | 'official')
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl"
            >
              <option value="official">Official Arrear &amp; NPS Statement (PDF Format)</option>
              <option value="full">Full Salary Statement</option>
              <option value="difference">Remaining Differences Only (Basic / DA / HRA)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Select Financial Session
            </label>
            <select
              value={exportSession}
              onChange={(e) => setExportSession(e.target.value as SessionFilter)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl"
            >
              {SESSION_FILTERS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer pb-2">
              <input
                type="checkbox"
                checked={onlyEntered}
                onChange={(e) => setOnlyEntered(e.target.checked)}
                className="rounded border-slate-300 text-[#1D4ED8]"
              />
              <span>Include entered months only</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={reportRows.length === 0}
            onClick={() =>
              reportFormat === 'difference'
                ? exportDifferenceCsv(reportRows, teacherLoginId, exportSession)
                : exportSessionCsv(reportRows, teacherLoginId, exportSession)
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium min-h-[42px] disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {reportFormat === 'difference'
                ? 'Download Difference CSV'
                : 'Download Excel / CSV'}
            </span>
          </button>
          <button
            type="button"
            disabled={reportRows.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium min-h-[42px] disabled:opacity-50 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Report Preview ({exportSession})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Login ID: <span className="font-mono-num">{teacherLoginId}</span> · {reportRows.length} rows
            </p>
          </div>
          <div className="text-xs font-mono-num text-slate-700">
            Due {formatINR(summary.totalDue)} · Rec {formatINR(summary.totalReceived)} · Diff{' '}
            <strong>{formatINR(summary.netArrear)}</strong>
          </div>
        </div>

        {reportRows.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-slate-900">
              Nothing to export yet
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Record monthly salary entries first, or uncheck &ldquo;Include entered months only&rdquo; to preview empty session templates.
            </p>
          </div>
        ) : reportFormat === 'difference' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-3 text-right">Remaining Basic</th>
                  <th className="py-3 px-3 text-right">Remaining DA</th>
                  <th className="py-3 px-3 text-right">Remaining HRA</th>
                  <th className="py-3 px-3 text-right">Remaining Med</th>
                  <th className="py-3 px-3 text-right">Ded Diff</th>
                  <th className="py-3 px-4 text-right">Net Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {reportRows.map((r) => (
                  <tr key={r.monthKey}>
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {r.monthLabel}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatINR(r.basicPending)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-amber-700 whitespace-nowrap">
                      {formatINR(r.daPending)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-amber-700 whitespace-nowrap">
                      {formatINR(r.hraPending)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatINR(r.medicalPending)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-red-700 whitespace-nowrap">
                      {r.deductionPending > 0
                        ? `−${formatINR(r.deductionPending)}`
                        : formatINR(r.deductionPending)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-[#1D4ED8] whitespace-nowrap">
                      {formatINR(r.netArrear)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-xs text-slate-900">
                  <td className="py-3 px-4">Total ({reportRows.length} months)</td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatINR(summary.basicArrear)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-amber-700">
                    {formatINR(summary.daArrear)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-amber-700">
                    {formatINR(summary.hraArrear)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatINR(summary.medicalArrear)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-red-700">
                    {summary.deductionArrear > 0
                      ? `−${formatINR(summary.deductionArrear)}`
                      : formatINR(summary.deductionArrear)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num text-[#1D4ED8]">
                    {formatINR(summary.netArrear)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-3 text-right">Work/LWP</th>
                  <th className="py-3 px-3 text-right">Basic Due/Rec</th>
                  <th className="py-3 px-3 text-right">DA Due/Rec</th>
                  <th className="py-3 px-3 text-right">HRA Due/Rec</th>
                  <th className="py-3 px-3 text-right">Med / Ded</th>
                  <th className="py-3 px-4 text-right">Net Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {reportRows.map((r) => (
                  <tr key={r.monthKey}>
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {r.monthLabel}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {r.workingDays}/{r.totalDaysInMonth} ({r.lwpDays} LWP)
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatINR(r.basicDue)} / {formatINR(r.basicReceived)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatINR(r.daDue)} / {formatINR(r.daReceived)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatINR(r.hraDue)} / {formatINR(r.hraReceived)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      <span className="text-slate-800">+{formatINR(r.medicalDue)}</span>{' '}
                      <span className="text-red-700">−{formatINR(r.totalDeductionDue)}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-amber-700 whitespace-nowrap">
                      {formatINR(r.netArrear)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
}
