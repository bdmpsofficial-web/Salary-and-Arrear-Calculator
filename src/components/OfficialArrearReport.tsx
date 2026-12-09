import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Printer,
  RotateCcw,
} from 'lucide-react';
import type { ComputedMonthRow, SessionFilter, SessionId } from '../types';
import {
  computeOfficialArrearSummary,
  exportOfficialArrearCsv,
  formatINR,
  SESSION_FILTERS,
} from '../utils/salaryMath';

interface OfficialArrearReportProps {
  allRows: ComputedMonthRow[];
  initialSession?: SessionFilter;
}

interface PrintHeaderMeta {
  office: string;
  block: string;
  district: string;
  employeeName: string;
  designation: string;
  school: string;
  schoolCode: string;
  employeeId: string;
  dateOfAppointment: string;
  presentPosting: string;
  blockAndDistrict: string;
  mobile: string;
  payLevel: string;
  referenceNote: string;
}

const EMPTY_META: PrintHeaderMeta = {
  office: '',
  block: '',
  district: '',
  employeeName: '',
  designation: '',
  school: '',
  schoolCode: '',
  employeeId: '',
  dateOfAppointment: '',
  presentPosting: '',
  blockAndDistrict: '',
  mobile: '',
  payLevel: '',
  referenceNote: '',
};

const ENCLOSURE_OPTIONS = [
  { id: 'month_sheet', label: 'Month-wise calculation sheet / माहवार गणना पत्र' },
  { id: 'salary_slips', label: 'Salary slips / वेतन पर्ची' },
  { id: 'bank_stmt', label: 'Bank payment statement / बैंक भुगतान विवरण' },
  { id: 'nps_stmt', label: 'NPS contribution statement / एनपीएस अंशदान विवरण' },
  { id: 'orders', label: 'Relevant orders / संबंधित आदेश' },
] as const;

function BlankLineOrValue({ value, minWidth = 'w-28' }: { value: string; minWidth?: string }) {
  if (value.trim()) {
    return <span className="font-semibold text-slate-900">{value.trim()}</span>;
  }
  return (
    <span
      className={`inline-block border-b border-slate-700 ${minWidth} h-3.5 align-bottom`}
      aria-hidden="true"
    />
  );
}

function formatNumOrDash(amount: number, isBlankMode = false): string {
  if (isBlankMode || amount === 0) return '—';
  return formatINR(amount);
}

export function OfficialArrearReport({
  allRows,
  initialSession = 'All Sessions',
}: OfficialArrearReportProps) {
  const [scopeSession, setScopeSession] = useState<SessionFilter>(initialSession);
  const [fromMonth, setFromMonth] = useState('');
  const [toMonth, setToMonth] = useState('');
  const [employeeNpsPct, setEmployeeNpsPct] = useState('10');
  const [employerNpsPct, setEmployerNpsPct] = useState('14');
  const [onlyArrearMonthsInDetail, setOnlyArrearMonthsInDetail] = useState(false);
  const [includeEmptySessions, setIncludeEmptySessions] = useState(false);
  const [showHeaderEditor, setShowHeaderEditor] = useState(false);
  const [meta, setMeta] = useState<PrintHeaderMeta>(EMPTY_META);
  const [selectedEnclosures, setSelectedEnclosures] = useState<Record<string, boolean>>({});
  const [otherEnclosure, setOtherEnclosure] = useState('');

  const empPctNum = employeeNpsPct === '' ? 10 : Math.max(0, Number(employeeNpsPct) || 0);
  const emprPctNum = employerNpsPct === '' ? 14 : Math.max(0, Number(employerNpsPct) || 0);

  const scopedRows = useMemo(() => {
    return allRows.filter((r) => {
      if (scopeSession !== 'All Sessions' && r.session !== scopeSession) return false;
      if (fromMonth && r.monthKey < fromMonth) return false;
      if (toMonth && r.monthKey > toMonth) return false;
      return true;
    });
  }, [allRows, scopeSession, fromMonth, toMonth]);

  const summary = useMemo(
    () => computeOfficialArrearSummary(scopedRows, empPctNum, emprPctNum),
    [scopedRows, empPctNum, emprPctNum]
  );

  const summarySessionsToShow = useMemo(() => {
    if (scopeSession === 'All Sessions') return summary.sessions;
    return summary.sessions.filter((s) => s.session === scopeSession);
  }, [summary.sessions, scopeSession]);

  const detailSessions = useMemo(() => {
    return summarySessionsToShow.filter((s) => {
      if (includeEmptySessions) return true;
      if (onlyArrearMonthsInDetail) return s.hasAnyArrear;
      return s.hasAnyEntered;
    });
  }, [summarySessionsToShow, includeEmptySessions, onlyArrearMonthsInDetail]);

  const toggleEnclosure = (id: string) => {
    setSelectedEnclosures((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetRange = () => {
    setScopeSession('All Sessions');
    setFromMonth('');
    setToMonth('');
  };

  const formatSessionLabel = (s: SessionId) => s.replace('-', '–');

  return (
    <div className="space-y-5">
      {/* Screen-only Controls & Settings Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Official Arrear &amp; NPS Statement (सरकारी प्रपत्र)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Consolidated summary, session-wise Due / Paid payment difference, and Employee ({empPctNum}%) + Employer ({emprPctNum}%) NPS contribution arrear
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportOfficialArrearCsv(summary, empPctNum, emprPctNum, scopeSession)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#163A5F] hover:bg-[#0F2A47] text-white text-xs sm:text-sm font-semibold min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Session / सत्र
            </label>
            <select
              value={scopeSession}
              onChange={(e) => setScopeSession(e.target.value as SessionFilter)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            >
              {SESSION_FILTERS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              From Month (Optional)
            </label>
            <input
              type="month"
              min="2023-04"
              max="2027-03"
              value={fromMonth}
              onChange={(e) => setFromMonth(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              To Month (Optional)
            </label>
            <input
              type="month"
              min="2023-04"
              max="2027-03"
              value={toMonth}
              onChange={(e) => setToMonth(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              NPS Employee % (Report Only)
            </label>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={employeeNpsPct}
              onChange={(e) => setEmployeeNpsPct(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              NPS Employer % (Report Only)
            </label>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={employerNpsPct}
              onChange={(e) => setEmployerNpsPct(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl font-mono-num"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyArrearMonthsInDetail}
                onChange={(e) => setOnlyArrearMonthsInDetail(e.target.checked)}
                className="rounded border-slate-300 text-[#163A5F]"
              />
              <span>Show only months with pending arrear in detail sheets</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeEmptySessions}
                onChange={(e) => setIncludeEmptySessions(e.target.checked)}
                className="rounded border-slate-300 text-[#163A5F]"
              />
              <span>Include blank 12-month sheets for empty sessions</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            {(scopeSession !== 'All Sessions' || fromMonth || toMonth) && (
              <button
                type="button"
                onClick={resetRange}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filter</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowHeaderEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Office &amp; Employee Details (Optional)</span>
              {showHeaderEditor ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Optional Print Metadata Editor (All blank by default) */}
        {showHeaderEditor && (
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                Leave any field blank to print clean underline spaces for handwriting after printing.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMeta(EMPTY_META);
                  setSelectedEnclosures({});
                  setOtherEnclosure('');
                }}
                className="text-xs font-medium text-red-600 hover:underline cursor-pointer shrink-0"
              >
                Clear All Details
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                value={meta.office}
                onChange={(e) => setMeta((m) => ({ ...m, office: e.target.value }))}
                placeholder="कार्यालय / Office"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.block}
                onChange={(e) => setMeta((m) => ({ ...m, block: e.target.value }))}
                placeholder="प्रखंड / Block"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.district}
                onChange={(e) => setMeta((m) => ({ ...m, district: e.target.value }))}
                placeholder="जिला / District"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.employeeName}
                onChange={(e) => setMeta((m) => ({ ...m, employeeName: e.target.value }))}
                placeholder="कर्मचारी का नाम / Name"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.designation}
                onChange={(e) => setMeta((m) => ({ ...m, designation: e.target.value }))}
                placeholder="पदनाम / Designation"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.school}
                onChange={(e) => setMeta((m) => ({ ...m, school: e.target.value }))}
                placeholder="विद्यालय / School"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.schoolCode}
                onChange={(e) => setMeta((m) => ({ ...m, schoolCode: e.target.value }))}
                placeholder="विद्यालय कोड / School Code"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.employeeId}
                onChange={(e) => setMeta((m) => ({ ...m, employeeId: e.target.value }))}
                placeholder="Employee ID / PRAN"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.dateOfAppointment}
                onChange={(e) => setMeta((m) => ({ ...m, dateOfAppointment: e.target.value }))}
                placeholder="नियुक्ति तिथि / Date of Appointment"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.presentPosting}
                onChange={(e) => setMeta((m) => ({ ...m, presentPosting: e.target.value }))}
                placeholder="वर्तमान पदस्थापन / Present Posting"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.blockAndDistrict}
                onChange={(e) => setMeta((m) => ({ ...m, blockAndDistrict: e.target.value }))}
                placeholder="प्रखंड एवं जिला / Block & District"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.mobile}
                onChange={(e) => setMeta((m) => ({ ...m, mobile: e.target.value }))}
                placeholder="मोबाइल / Contact (Optional)"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.payLevel}
                onChange={(e) => setMeta((m) => ({ ...m, payLevel: e.target.value }))}
                placeholder="वेतन स्तर / Pay Level"
                className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={meta.referenceNote}
                onChange={(e) => setMeta((m) => ({ ...m, referenceNote: e.target.value }))}
                placeholder="Reference / आधार (Order / Pay slip no.)"
                className="sm:col-span-2 px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        )}
      </section>

      {/* ==================== PRINTABLE OFFICIAL ARREAR STATEMENT ==================== */}
      <div className="space-y-8 print:space-y-0">
        {/* PAGE 1: CONSOLIDATED SUMMARY (Exact alignment per user screenshot) */}
        <article className="bg-white border border-slate-300 rounded-2xl p-5 sm:p-8 shadow-xs print-sheet print-page-break">
          {/* Top Centered Office Header */}
          <div className="text-center space-y-1.5 mb-5">
            <div className="text-xs sm:text-sm text-slate-600">
              कार्यालय / OFFICE:{' '}
              <BlankLineOrValue value={meta.office} minWidth="w-56 sm:w-72" />
            </div>
            <div className="text-xs sm:text-sm text-slate-800 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
              <span>
                <strong className="font-semibold">प्रखंड / Block:</strong>{' '}
                <BlankLineOrValue value={meta.block} minWidth="w-28" />
              </span>
              <span>
                <strong className="font-semibold">जिला / District:</strong>{' '}
                <BlankLineOrValue value={meta.district} minWidth="w-28" />
              </span>
            </div>
            <h1 className="text-lg sm:text-2xl font-bold text-[#163A5F] tracking-wide pt-1">
              ARREAR STATEMENT
            </h1>
            <div className="text-xs sm:text-sm font-bold text-slate-900">
              CONSOLIDATED SUMMARY / समेकित बकाया विवरण
            </div>
            {(fromMonth || toMonth) && (
              <div className="text-[11px] text-slate-600 font-mono-num">
                Period: {fromMonth || '2023-04'} to {toMonth || '2027-03'}
              </div>
            )}
          </div>

          {/* EMPLOYEE DETAILS */}
          <div className="mb-5 print-avoid-break">
            <h3 className="text-xs sm:text-sm font-bold text-[#163A5F] mb-1.5">
              EMPLOYEE DETAILS / कर्मचारी विवरण
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-700 text-[11px] sm:text-xs">
                <tbody>
                  <tr>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700 w-[23%]">
                      कर्मचारी का नाम / Name
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700 w-[27%]">
                      <BlankLineOrValue value={meta.employeeName} minWidth="w-24" />
                    </td>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700 w-[23%]">
                      पदनाम / Designation
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700 w-[27%]">
                      <BlankLineOrValue value={meta.designation} minWidth="w-24" />
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700">
                      विद्यालय / School
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700">
                      <BlankLineOrValue value={meta.school} minWidth="w-24" />
                    </td>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700">
                      विद्यालय कोड / School Code
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700">
                      <BlankLineOrValue value={meta.schoolCode} minWidth="w-24" />
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700">
                      Employee ID / Teacher Login ID
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700">
                      <BlankLineOrValue value={meta.employeeId} minWidth="w-24" />
                    </td>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700">
                      नियुक्ति तिथि / Date of Appointment
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700">
                      <BlankLineOrValue value={meta.dateOfAppointment} minWidth="w-24" />
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700">
                      वर्तमान पदस्थापन / Present Posting
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700">
                      <BlankLineOrValue value={meta.presentPosting} minWidth="w-24" />
                    </td>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700">
                      प्रखंड एवं जिला / Block &amp; District
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700">
                      <BlankLineOrValue value={meta.blockAndDistrict} minWidth="w-24" />
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700">
                      मोबाइल / Contact (वैकल्पिक)
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700">
                      <BlankLineOrValue value={meta.mobile} minWidth="w-24" />
                    </td>
                    <td className="bg-[#EEF5FB] font-semibold text-slate-900 px-2.5 py-1.5 border border-slate-700">
                      वेतन स्तर / Pay Level (यदि लागू)
                    </td>
                    <td className="px-2.5 py-1.5 border border-slate-700">
                      <BlankLineOrValue value={meta.payLevel} minWidth="w-24" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* A. PAYMENT ARREAR SUMMARY */}
          <div className="mb-5 print-avoid-break">
            <h3 className="text-xs sm:text-sm font-bold text-[#163A5F] mb-1.5">
              A. PAYMENT ARREAR SUMMARY / भुगतान बकाया सारांश
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-700 text-[11px] sm:text-xs">
                <thead>
                  <tr className="bg-[#163A5F] text-white font-semibold">
                    <th className="px-2.5 py-2 border border-slate-700 text-center w-14">Sl. No.</th>
                    <th className="px-2.5 py-2 border border-slate-700 text-center">Session / सत्र</th>
                    <th className="px-2.5 py-2 border border-slate-700 text-right">Basic (₹)</th>
                    <th className="px-2.5 py-2 border border-slate-700 text-right">DA (₹)</th>
                    <th className="px-2.5 py-2 border border-slate-700 text-right">HRA (₹)</th>
                    <th className="px-2.5 py-2 border border-slate-700 text-right">
                      Total Payment (₹)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summarySessionsToShow.map((s, idx) => (
                    <tr
                      key={s.session}
                      className={idx % 2 === 1 ? 'bg-[#F4F8FC]' : 'bg-white'}
                    >
                      <td className="px-2.5 py-1.5 border border-slate-700 text-center font-mono-num">
                        {idx + 1}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-center font-semibold">
                        {formatSessionLabel(s.session)}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num">
                        {formatNumOrDash(s.basicArrear)}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num">
                        {formatNumOrDash(s.daArrear)}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num">
                        {formatNumOrDash(s.hraArrear)}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num font-bold text-slate-900">
                        {formatNumOrDash(s.paymentArrear)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#DCEAF7] font-bold text-slate-900">
                    <td className="px-2.5 py-2 border border-slate-700" />
                    <td className="px-2.5 py-2 border border-slate-700 text-center">
                      GRAND TOTAL
                    </td>
                    <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num">
                      {formatINR(summary.grandBasicArrear)}
                    </td>
                    <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num">
                      {formatINR(summary.grandDaArrear)}
                    </td>
                    <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num">
                      {formatINR(summary.grandHraArrear)}
                    </td>
                    <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num text-[#163A5F]">
                      {formatINR(summary.grandPaymentArrear)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* B. NPS CONTRIBUTION ARREAR SUMMARY */}
          <div className="mb-5 print-avoid-break">
            <h3 className="text-xs sm:text-sm font-bold text-[#163A5F] mb-1.5">
              B. NPS CONTRIBUTION ARREAR SUMMARY / एनपीएस अंशदान बकाया सारांश
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-700 text-[11px] sm:text-xs">
                <thead>
                  <tr className="bg-[#163A5F] text-white font-semibold">
                    <th className="px-2.5 py-2 border border-slate-700 text-center w-14">Sl. No.</th>
                    <th className="px-2.5 py-2 border border-slate-700 text-center">Session / सत्र</th>
                    <th className="px-2.5 py-2 border border-slate-700 text-right">
                      Employee Share ({empPctNum}%) (₹)
                    </th>
                    <th className="px-2.5 py-2 border border-slate-700 text-right">
                      Employer Share ({emprPctNum}%) (₹)
                    </th>
                    <th className="px-2.5 py-2 border border-slate-700 text-right">
                      Total NPS (₹)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summarySessionsToShow.map((s, idx) => (
                    <tr
                      key={s.session}
                      className={idx % 2 === 1 ? 'bg-[#F4F8FC]' : 'bg-white'}
                    >
                      <td className="px-2.5 py-1.5 border border-slate-700 text-center font-mono-num">
                        {idx + 1}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-center font-semibold">
                        {formatSessionLabel(s.session)}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num">
                        {formatNumOrDash(s.npsEmployeeArrear)}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num">
                        {formatNumOrDash(s.npsEmployerArrear)}
                      </td>
                      <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num font-bold text-slate-900">
                        {formatNumOrDash(s.npsTotalArrear)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#DCEAF7] font-bold text-slate-900">
                    <td className="px-2.5 py-2 border border-slate-700" />
                    <td className="px-2.5 py-2 border border-slate-700 text-center">
                      GRAND TOTAL
                    </td>
                    <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num">
                      {formatINR(summary.grandNpsEmployeeArrear)}
                    </td>
                    <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num">
                      {formatINR(summary.grandNpsEmployerArrear)}
                    </td>
                    <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num text-[#163A5F]">
                      {formatINR(summary.grandNpsTotalArrear)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* C. OVERALL SUMMARY */}
          <div className="print-avoid-break">
            <h3 className="text-xs sm:text-sm font-bold text-[#163A5F] mb-1.5">
              C. OVERALL SUMMARY / कुल सारांश
            </h3>
            <table className="w-full border-collapse border border-slate-700 text-[11px] sm:text-xs">
              <tbody>
                <tr>
                  <td className="px-3 py-2 border border-slate-700 font-semibold text-slate-900 w-[62%]">
                    Total Payment Arrear / कुल भुगतान बकाया (Basic + DA + HRA)
                  </td>
                  <td className="px-3 py-2 border border-slate-700 text-right font-mono-num font-bold text-slate-900">
                    {formatINR(summary.grandPaymentArrear)}
                  </td>
                </tr>
                <tr className="bg-[#F4F8FC]">
                  <td className="px-3 py-2 border border-slate-700 font-semibold text-slate-900">
                    Total NPS Contribution Arrear / कुल NPS अंशदान बकाया ({empPctNum}% + {emprPctNum}%)
                  </td>
                  <td className="px-3 py-2 border border-slate-700 text-right font-mono-num font-bold text-slate-900">
                    {formatINR(summary.grandNpsTotalArrear)}
                  </td>
                </tr>
                <tr className="bg-[#DCEAF7] font-bold">
                  <td className="px-3 py-2 border border-slate-700 text-slate-900">
                    Overall Total (Payment + NPS) / कुल योग
                  </td>
                  <td className="px-3 py-2 border border-slate-700 text-right font-mono-num text-sm text-[#163A5F]">
                    {formatINR(summary.overallTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="text-[11px] text-slate-700 mt-2 leading-relaxed">
              <strong>महत्वपूर्ण / Important:</strong> Payment Arrear और NPS Contribution Arrear अलग-अलग मद हैं। Overall Total में दोनों को केवल एक बार जोड़ा गया है। NPS अंशदान की गणना बकाया (Basic + DA) पर Employee ({empPctNum}%) एवं Employer ({emprPctNum}%) के आधार पर की गई है।
            </p>
          </div>
        </article>

        {/* SESSION-WISE DETAILED PAYMENT DIFFERENCE (Due / Paid + Arrear on 1 Page per Session) */}
        {detailSessions.length === 0 ? (
          <article className="bg-white border border-slate-200 rounded-2xl p-8 text-center print:hidden">
            <div className="text-sm font-semibold text-slate-900">
              No monthly entries in the selected filter yet
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-lg mx-auto">
              Record monthly payments under Monthly Payment Entry to auto-fill session-wise Due / Paid &amp; NPS Arrear sheets, or enable &ldquo;Include blank 12-month sheets for empty sessions&rdquo; above to print empty proforma tables.
            </p>
          </article>
        ) : (
          <>
            {detailSessions.map((sec) => {
              const displayRows = onlyArrearMonthsInDetail
                ? sec.rows.filter((r) => r.isPersisted && r.paymentArrear !== 0)
                : includeEmptySessions
                ? sec.rows
                : sec.rows.filter((r) => r.isPersisted);

              return (
                <article
                  key={`pay-${sec.session}`}
                  className="bg-white border border-slate-300 rounded-2xl p-5 sm:p-8 shadow-xs print-sheet print-page-break"
                >
                  <div className="text-center space-y-1 mb-4">
                    <div className="text-xs text-slate-600">
                      कार्यालय / OFFICE:{' '}
                      <BlankLineOrValue value={meta.office} minWidth="w-56 sm:w-72" />
                    </div>
                    <h2 className="text-base sm:text-xl font-bold text-[#163A5F] tracking-wide">
                      PAYMENT ARREAR DETAILS / भुगतान बकाया विवरण
                    </h2>
                    <div className="text-xs sm:text-sm font-bold text-slate-900">
                      SESSION / सत्र: {formatSessionLabel(sec.session)}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-700 mb-2.5">
                    <strong>नोट:</strong> केवल Basic, DA एवं HRA का देय / प्राप्त (Due / Paid) तथा बकाया अंतर (Arrear) यहाँ दर्शाया गया है। Medical / GIS / Service Tax समय पर कटने के कारण अलग से शामिल नहीं हैं।
                  </p>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-700 text-[11px] sm:text-xs">
                      <thead>
                        <tr className="bg-[#163A5F] text-white font-semibold">
                          <th className="px-2 py-2 border border-slate-700 text-center w-12">
                            Sl. No.
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-left">
                            Month / माह
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-right">
                            Basic (देय / प्राप्त | अंतर)
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-right">
                            DA (देय / प्राप्त | अंतर)
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-right">
                            HRA (देय / प्राप्त | अंतर)
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-right">
                            Total Arrear (₹)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayRows.map((r, idx) => {
                          const isBlank = !r.isPersisted;
                          return (
                            <tr
                              key={r.monthKey}
                              className={idx % 2 === 1 ? 'bg-[#F4F8FC]' : 'bg-white'}
                            >
                              <td className="px-2 py-1.5 border border-slate-700 text-center font-mono-num">
                                {idx + 1}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 whitespace-nowrap">
                                <div className="font-semibold text-slate-900">{r.monthLabel}</div>
                                {!isBlank && (
                                  <div className="text-[10px] text-slate-500">
                                    DA {r.daPercent}%
                                    {r.transferSplit?.isTransferMonth
                                      ? ` · Transfer ${r.transferSplit.prevSchoolDays}d/${r.transferSplit.newSchoolDays}d`
                                      : r.lwpDays > 0
                                      ? ` · ${r.workingDays}/${r.totalDaysInMonth}d`
                                      : ''}
                                  </div>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                                {isBlank ? (
                                  <span className="text-slate-400">—</span>
                                ) : (
                                  <>
                                    <div className="text-slate-900">
                                      {r.basicDue.toLocaleString('en-IN')} /{' '}
                                      {r.basicReceived.toLocaleString('en-IN')}
                                    </div>
                                    <div
                                      className={`text-[10px] font-semibold ${
                                        r.basicPending > 0 ? 'text-[#163A5F]' : 'text-slate-400'
                                      }`}
                                    >
                                      अंतर: {formatINR(r.basicPending)}
                                    </div>
                                  </>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                                {isBlank ? (
                                  <span className="text-slate-400">—</span>
                                ) : (
                                  <>
                                    <div className="text-slate-900">
                                      {r.daDue.toLocaleString('en-IN')} /{' '}
                                      {r.daReceived.toLocaleString('en-IN')}
                                    </div>
                                    <div
                                      className={`text-[10px] font-semibold ${
                                        r.daPending > 0 ? 'text-[#163A5F]' : 'text-slate-400'
                                      }`}
                                    >
                                      अंतर: {formatINR(r.daPending)}
                                    </div>
                                  </>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                                {isBlank ? (
                                  <span className="text-slate-400">—</span>
                                ) : (
                                  <>
                                    <div className="text-slate-900">
                                      {r.hraDue.toLocaleString('en-IN')} /{' '}
                                      {r.hraReceived.toLocaleString('en-IN')}
                                    </div>
                                    <div
                                      className={`text-[10px] font-semibold ${
                                        r.hraPending > 0 ? 'text-[#163A5F]' : 'text-slate-400'
                                      }`}
                                    >
                                      अंतर: {formatINR(r.hraPending)}
                                    </div>
                                  </>
                                )}
                              </td>
                              <td
                                className={`px-2.5 py-1.5 border border-slate-700 text-right font-mono-num font-bold whitespace-nowrap ${
                                  !isBlank && r.paymentArrear > 0
                                    ? 'text-[#163A5F]'
                                    : 'text-slate-500'
                                }`}
                              >
                                {formatNumOrDash(r.paymentArrear, isBlank)}
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="bg-[#DCEAF7] font-bold text-slate-900">
                          <td className="px-2 py-2 border border-slate-700" />
                          <td className="px-2.5 py-2 border border-slate-700">
                            SESSION TOTAL / कुल
                          </td>
                          <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                            <div className="text-[10px] font-normal text-slate-700">
                              {sec.basicDue.toLocaleString('en-IN')} /{' '}
                              {sec.basicReceived.toLocaleString('en-IN')}
                            </div>
                            <div>{formatINR(sec.basicArrear)}</div>
                          </td>
                          <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                            <div className="text-[10px] font-normal text-slate-700">
                              {sec.daDue.toLocaleString('en-IN')} /{' '}
                              {sec.daReceived.toLocaleString('en-IN')}
                            </div>
                            <div>{formatINR(sec.daArrear)}</div>
                          </td>
                          <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                            <div className="text-[10px] font-normal text-slate-700">
                              {sec.hraDue.toLocaleString('en-IN')} /{' '}
                              {sec.hraReceived.toLocaleString('en-IN')}
                            </div>
                            <div>{formatINR(sec.hraArrear)}</div>
                          </td>
                          <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num text-[#163A5F] whitespace-nowrap">
                            {formatINR(sec.paymentArrear)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-2.5 text-[11px] text-slate-700 space-y-1">
                    <div>
                      <strong>Calculation / गणना:</strong> Arrear = (Due − Paid) for Basic + DA + HRA.
                    </div>
                    <div>
                      <strong>Reference / आधार:</strong>{' '}
                      <BlankLineOrValue value={meta.referenceNote} minWidth="w-64 sm:w-96" />
                    </div>
                  </div>
                </article>
              );
            })}

            {/* SESSION-WISE NPS CONTRIBUTION DETAILS (10% Employee + 14% Employer) */}
            {detailSessions.map((sec) => {
              const displayRows = onlyArrearMonthsInDetail
                ? sec.rows.filter((r) => r.isPersisted && r.npsTotalArrear !== 0)
                : includeEmptySessions
                ? sec.rows
                : sec.rows.filter((r) => r.isPersisted);

              return (
                <article
                  key={`nps-${sec.session}`}
                  className="bg-white border border-slate-300 rounded-2xl p-5 sm:p-8 shadow-xs print-sheet print-page-break"
                >
                  <div className="text-center space-y-1 mb-4">
                    <div className="text-xs text-slate-600">
                      कार्यालय / OFFICE:{' '}
                      <BlankLineOrValue value={meta.office} minWidth="w-56 sm:w-72" />
                    </div>
                    <h2 className="text-base sm:text-xl font-bold text-[#163A5F] tracking-wide">
                      NPS CONTRIBUTION DETAILS / एनपीएस अंशदान विवरण
                    </h2>
                    <div className="text-xs sm:text-sm font-bold text-slate-900">
                      SESSION / सत्र: {formatSessionLabel(sec.session)}
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-700 mb-2.5">
                    <strong>नोट:</strong> बकाया (Basic Arrear + DA Arrear) के योग पर Employee Share ({empPctNum}%) एवं Employer Share ({emprPctNum}%) अंशदान बकाया अलग-अलग दर्शाया गया है।
                  </p>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-700 text-[11px] sm:text-xs">
                      <thead>
                        <tr className="bg-[#163A5F] text-white font-semibold">
                          <th className="px-2 py-2 border border-slate-700 text-center w-12">
                            Sl. No.
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-left">
                            Month / माह
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-right">
                            Basic + DA Arrear (₹)
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-right">
                            Employee Share ({empPctNum}%) (₹)
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-right">
                            Employer Share ({emprPctNum}%) (₹)
                          </th>
                          <th className="px-2.5 py-2 border border-slate-700 text-right">
                            Total NPS (₹)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayRows.map((r, idx) => {
                          const isBlank = !r.isPersisted;
                          return (
                            <tr
                              key={r.monthKey}
                              className={idx % 2 === 1 ? 'bg-[#F4F8FC]' : 'bg-white'}
                            >
                              <td className="px-2 py-1.5 border border-slate-700 text-center font-mono-num">
                                {idx + 1}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 font-semibold whitespace-nowrap">
                                {r.monthLabel}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                                {formatNumOrDash(r.npsArrearBase, isBlank)}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                                {formatNumOrDash(r.npsEmployeeArrear, isBlank)}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num whitespace-nowrap">
                                {formatNumOrDash(r.npsEmployerArrear, isBlank)}
                              </td>
                              <td className="px-2.5 py-1.5 border border-slate-700 text-right font-mono-num font-bold text-[#163A5F] whitespace-nowrap">
                                {formatNumOrDash(r.npsTotalArrear, isBlank)}
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="bg-[#DCEAF7] font-bold text-slate-900">
                          <td className="px-2 py-2 border border-slate-700" />
                          <td className="px-2.5 py-2 border border-slate-700">
                            SESSION TOTAL / कुल
                          </td>
                          <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num">
                            {formatINR(sec.npsBaseArrear)}
                          </td>
                          <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num">
                            {formatINR(sec.npsEmployeeArrear)}
                          </td>
                          <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num">
                            {formatINR(sec.npsEmployerArrear)}
                          </td>
                          <td className="px-2.5 py-2 border border-slate-700 text-right font-mono-num text-[#163A5F]">
                            {formatINR(sec.npsTotalArrear)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-2.5 text-[11px] text-slate-700 space-y-1">
                    <div>
                      <strong>Calculation / गणना:</strong> Employee Share = {empPctNum}% of (Basic + DA Arrear) | Employer Share = {emprPctNum}% of (Basic + DA Arrear) | Total NPS = Employee + Employer Share.
                    </div>
                    <div>
                      <strong>Reference / आधार:</strong>{' '}
                      <BlankLineOrValue value={meta.referenceNote} minWidth="w-64 sm:w-96" />
                    </div>
                  </div>
                </article>
              );
            })}
          </>
        )}

        {/* FINAL PAGE: VERIFICATION & CERTIFICATION */}
        <article className="bg-white border border-slate-300 rounded-2xl p-5 sm:p-8 shadow-xs print-sheet print-avoid-break">
          <div className="text-center space-y-1 mb-6">
            <div className="text-xs text-slate-600">
              कार्यालय / OFFICE:{' '}
              <BlankLineOrValue value={meta.office} minWidth="w-56 sm:w-72" />
            </div>
            <h2 className="text-base sm:text-xl font-bold text-[#163A5F] tracking-wide">
              VERIFICATION &amp; CERTIFICATION
            </h2>
            <div className="text-xs sm:text-sm font-bold text-slate-900">
              सत्यापन एवं प्रमाणन
            </div>
          </div>

          <div className="text-xs sm:text-sm text-slate-800 space-y-2 leading-relaxed mb-6">
            <p>
              मैं प्रमाणित करता/करती हूँ कि इस विवरण में अंकित arrear राशि उपलब्ध अभिलेखों, वेतन पर्ची, भुगतान विवरण एवं संबंधित आदेशों के आधार पर तैयार की गई है। सभी राशियों का पुनः मिलान कर लिया गया है।
            </p>
            <p className="text-slate-700">
              I certify that the arrear details stated above have been prepared on the basis of available records and supporting documents, and the calculations have been checked to the best of my knowledge.
            </p>
          </div>

          <div className="overflow-x-auto mb-5">
            <table className="w-full border-collapse border border-slate-700 text-xs">
              <thead>
                <tr className="bg-[#EEF5FB] text-slate-900 font-bold">
                  <th className="px-3 py-2 border border-slate-700 text-left w-1/3">
                    कर्मचारी / Employee
                  </th>
                  <th className="px-3 py-2 border border-slate-700 text-left w-1/3">
                    प्रधानाध्यापक / Head Teacher
                  </th>
                  <th className="px-3 py-2 border border-slate-700 text-left w-1/3">
                    कार्यालय सत्यापन / Office Verification
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-3 py-4 border border-slate-700 align-bottom">
                    हस्ताक्षर / Signature: ____________
                  </td>
                  <td className="px-3 py-4 border border-slate-700 align-bottom">
                    हस्ताक्षर / Signature: ____________
                  </td>
                  <td className="px-3 py-4 border border-slate-700 align-bottom">
                    हस्ताक्षर / Signature: ____________
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 border border-slate-700">
                    नाम / Name: <BlankLineOrValue value={meta.employeeName} minWidth="w-24" />
                  </td>
                  <td className="px-3 py-2.5 border border-slate-700">
                    नाम / Name: ________________
                  </td>
                  <td className="px-3 py-2.5 border border-slate-700">
                    नाम / Name: ________________
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 border border-slate-700">
                    दिनांक / Date: ________________
                  </td>
                  <td className="px-3 py-2.5 border border-slate-700">
                    दिनांक / Date: ________________
                  </td>
                  <td className="px-3 py-2.5 border border-slate-700">
                    दिनांक / Date: ________________
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="text-xs sm:text-sm font-bold text-slate-900 mb-8">
            कार्यालय की मुहर / Office Seal:
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-xs sm:text-sm font-bold text-[#163A5F] mb-2.5">
              ENCLOSURES / संलग्नक (यदि उपलब्ध हों)
            </h3>
            <div className="space-y-2 text-xs text-slate-800">
              {ENCLOSURE_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className="flex items-center gap-2 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(selectedEnclosures[opt.id])}
                    onChange={() => toggleEnclosure(opt.id)}
                    className="rounded border-slate-400 text-[#163A5F]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="checkbox"
                  checked={Boolean(otherEnclosure.trim())}
                  readOnly
                  className="rounded border-slate-400 text-[#163A5F]"
                />
                <span>Other:</span>
                <input
                  type="text"
                  value={otherEnclosure}
                  onChange={(e) => setOtherEnclosure(e.target.value)}
                  placeholder="Optional note..."
                  className="border-b border-slate-400 focus:border-[#163A5F] focus:outline-none px-1 py-0.5 text-xs w-56 print:hidden"
                />
                <span className="hidden print:inline font-medium">
                  {otherEnclosure.trim() ? (
                    otherEnclosure
                  ) : (
                    <span className="inline-block border-b border-slate-700 w-56 h-3" />
                  )}
                </span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
