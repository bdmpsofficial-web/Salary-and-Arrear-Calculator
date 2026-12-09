import type {
  ComputedMonthRow,
  DaChartEntry,
  HraType,
  MonthRecord,
  MonthStatus,
  RateRule,
  SessionFilter,
  SessionId,
  SessionSummary,
} from '../types';

export const SESSIONS: SessionId[] = ['2023-24', '2024-25', '2025-26', '2026-27'];
export const SESSION_FILTERS: SessionFilter[] = ['All Sessions', ...SESSIONS];

export const SESSION_PERIOD_LABELS: Record<SessionId, string> = {
  '2023-24': 'Apr 2023 – Mar 2024',
  '2024-25': 'Apr 2024 – Mar 2025',
  '2025-26': 'Apr 2025 – Mar 2026',
  '2026-27': 'Apr 2026 – Mar 2027',
};

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export interface MonthSlot {
  monthKey: string;
  monthLabel: string;
  shortMonthLabel: string;
  session: SessionId;
  totalDaysInMonth: number;
}

export function isSeptemberMonth(monthKey: string): boolean {
  return monthKey.endsWith('-09');
}

export function getDaysInMonth(year: number, month1To12: number): number {
  return new Date(year, month1To12, 0).getDate();
}

export function getSessionForMonthKey(monthKey: string): SessionId {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const startYear = month >= 4 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  const candidate = `${startYear}-${endShort}` as SessionId;
  return SESSIONS.includes(candidate) ? candidate : '2023-24';
}

export function getMonthsForSession(session: SessionId): MonthSlot[] {
  const startYear = Number(session.split('-')[0]);
  const slots: MonthSlot[] = [];

  for (let i = 0; i < 12; i++) {
    const monthIndex0 = (3 + i) % 12; // Apr (3) .. Mar (2)
    const year = monthIndex0 >= 3 ? startYear : startYear + 1;
    const monthNum = monthIndex0 + 1;
    const monthKey = `${year}-${String(monthNum).padStart(2, '0')}`;
    const shortMonth = MONTH_NAMES[monthIndex0];
    slots.push({
      monthKey,
      monthLabel: `${shortMonth} ${year}`,
      shortMonthLabel: shortMonth,
      session,
      totalDaysInMonth: getDaysInMonth(year, monthNum),
    });
  }
  return slots;
}

export function getAllMonthSlots(startSession: SessionId = '2023-24'): MonthSlot[] {
  const startIdx = Math.max(0, SESSIONS.indexOf(startSession));
  return SESSIONS.slice(startIdx).flatMap((s) => getMonthsForSession(s));
}

export function getEffectiveRateRule(
  monthKey: string,
  rateRules: RateRule[],
  daChartEntries: DaChartEntry[] = []
): {
  effectiveFrom: string;
  basicPay: number;
  daPercent: number;
  hraType: HraType;
  hraValue: number;
  medicalAllowance: number;
  npsPercent: number;
  gisDeduction: number;
  serviceTaxSeptember: number;
  note: string;
} | null {
  if (!rateRules.length && !daChartEntries.length) {
    return null;
  }

  const sortedRules = [...rateRules]
    .filter((r) => r.effectiveFrom && r.effectiveFrom <= monthKey)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));

  const sortedDa = [...daChartEntries]
    .filter((d) => d.effectiveFrom && d.effectiveFrom <= monthKey)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));

  // Resolve Basic Pay independently (from 'full' or 'basic' rules)
  let basicRule: RateRule | null = null;
  for (const r of sortedRules) {
    const scope = r.ruleScope ?? 'full';
    if (scope === 'full' || scope === 'basic') {
      basicRule = r;
    }
  }

  // Resolve HRA, Medical, NPS%, GIS independently (from 'full' or 'hra' rules)
  let structureRule: RateRule | null = null;
  let hraRule: RateRule | null = null;
  for (const r of sortedRules) {
    const scope = r.ruleScope ?? 'full';
    if (scope === 'full') {
      structureRule = r;
      hraRule = r;
    } else if (scope === 'hra') {
      hraRule = r;
    }
  }

  // Resolve DA % independently across BOTH full RateRules and Gov DA Chart entries.
  let daPercent = 0;
  let daEffectiveFrom = '';
  for (const r of sortedRules) {
    const scope = r.ruleScope ?? 'full';
    if (scope === 'full') {
      daPercent = r.daPercent;
      daEffectiveFrom = r.effectiveFrom;
    }
  }
  for (const d of sortedDa) {
    if (!daEffectiveFrom || d.effectiveFrom >= daEffectiveFrom) {
      daPercent = d.daPercent;
      daEffectiveFrom = d.effectiveFrom;
    }
  }

  if (!basicRule && !hraRule && !daEffectiveFrom) {
    return null;
  }

  const latestEffective =
    [basicRule?.effectiveFrom ?? '', hraRule?.effectiveFrom ?? '', daEffectiveFrom]
      .sort()
      .pop() ?? '';

  return {
    effectiveFrom: latestEffective,
    basicPay: basicRule?.basicPay ?? 0,
    daPercent,
    hraType: hraRule?.hraType ?? 'percent',
    hraValue: hraRule?.hraValue ?? 0,
    medicalAllowance: structureRule?.medicalAllowance ?? 0,
    npsPercent: structureRule?.npsPercent ?? 0,
    gisDeduction: structureRule?.gisDeduction ?? 0,
    serviceTaxSeptember: structureRule?.serviceTaxSeptember ?? 0,
    note: basicRule?.note || hraRule?.note || '',
  };
}

export function calculateComponentDues(params: {
  totalDaysInMonth: number;
  workingDays: number;
  baseMonthlyPay: number;
  daPercent: number;
  hraType: HraType;
  hraValue: number;
  medicalAllowance?: number;
  npsPercent?: number;
  gisDeduction?: number;
  serviceTaxDeduction?: number;
}): {
  basicDue: number;
  daDue: number;
  hraDue: number;
  medicalDue: number;
  grossDue: number;
  npsDeductionDue: number;
  gisDeductionDue: number;
  serviceTaxDeductionDue: number;
  totalDeductionDue: number;
  netPayableDue: number;
} {
  const {
    totalDaysInMonth,
    workingDays,
    baseMonthlyPay,
    daPercent,
    hraType,
    hraValue,
    medicalAllowance = 0,
    npsPercent = 0,
    gisDeduction = 0,
    serviceTaxDeduction = 0,
  } = params;

  const safeTotal = Math.max(1, totalDaysInMonth);
  const clampedWorking = Math.max(0, Math.min(safeTotal, workingDays));
  const ratio = clampedWorking / safeTotal;

  const basicDue = Math.round(baseMonthlyPay * ratio);
  const daDue = Math.round(basicDue * (daPercent / 100));
  const hraDue =
    hraType === 'percent'
      ? Math.round(basicDue * (hraValue / 100))
      : Math.round(hraValue * ratio);
  const medicalDue = Math.round(medicalAllowance * ratio);

  const grossDue = basicDue + daDue + hraDue + medicalDue;

  // NPS/CPF deduction: configured % of (Basic + DA)
  const npsDeductionDue = Math.round((basicDue + daDue) * (npsPercent / 100));
  // GIS deduction: flat monthly ₹ when working days > 0
  const gisDeductionDue = clampedWorking > 0 ? Math.round(gisDeduction) : 0;
  // Service Tax deduction (September / applicable months) when working days > 0
  const serviceTaxDeductionDue = clampedWorking > 0 ? Math.round(serviceTaxDeduction) : 0;
  const totalDeductionDue = npsDeductionDue + gisDeductionDue + serviceTaxDeductionDue;
  const netPayableDue = Math.max(0, grossDue - totalDeductionDue);

  return {
    basicDue,
    daDue,
    hraDue,
    medicalDue,
    grossDue,
    npsDeductionDue,
    gisDeductionDue,
    serviceTaxDeductionDue,
    totalDeductionDue,
    netPayableDue,
  };
}

export function formatHraRuleLabel(hraType: HraType, hraValue: number): string {
  if (hraValue === 0) return '—';
  return hraType === 'percent' ? `${hraValue}% of Basic` : `${formatINR(hraValue)} Fixed`;
}

export function computeStatus(
  isPersisted: boolean,
  totalDue: number,
  totalReceived: number
): MonthStatus {
  if (!isPersisted && totalDue === 0 && totalReceived === 0) return 'Not Entered';
  const netArrear = totalDue - totalReceived;
  if (totalDue === 0 && totalReceived === 0) return 'Paid';
  if (netArrear <= 0) return 'Paid';
  if (totalReceived > 0) return 'Partial Arrear';
  return 'Unpaid';
}

export function computeMonthRow(
  slot: MonthSlot,
  savedRecord: MonthRecord | undefined,
  rateRules: RateRule[],
  daChartEntries: DaChartEntry[] = []
): ComputedMonthRow {
  if (!savedRecord) {
    const matchedRule = getEffectiveRateRule(slot.monthKey, rateRules, daChartEntries);
    return {
      monthKey: slot.monthKey,
      monthLabel: slot.monthLabel,
      shortMonthLabel: slot.shortMonthLabel,
      session: slot.session,
      totalDaysInMonth: slot.totalDaysInMonth,
      workingDays: slot.totalDaysInMonth,
      lwpDays: 0,
      baseMonthlyPay: matchedRule?.basicPay ?? 0,
      daPercent: matchedRule?.daPercent ?? 0,
      hraType: matchedRule?.hraType ?? 'percent',
      hraValue: matchedRule?.hraValue ?? 0,
      hraRuleLabel: matchedRule ? formatHraRuleLabel(matchedRule.hraType, matchedRule.hraValue) : '—',
      medicalAllowance: matchedRule?.medicalAllowance ?? 0,
      npsPercent: matchedRule?.npsPercent ?? 0,
      gisDeduction: matchedRule?.gisDeduction ?? 0,
      serviceTaxDeduction: isSeptemberMonth(slot.monthKey)
        ? matchedRule?.serviceTaxSeptember ?? 0
        : 0,
      basicDue: 0,
      daDue: 0,
      hraDue: 0,
      medicalDue: 0,
      grossDue: 0,
      npsDeductionDue: 0,
      gisDeductionDue: 0,
      serviceTaxDeductionDue: 0,
      totalDeductionDue: 0,
      totalDue: 0,
      basicReceived: 0,
      daReceived: 0,
      hraReceived: 0,
      medicalReceived: 0,
      grossReceived: 0,
      deductionReceived: 0,
      totalReceived: 0,
      basicPending: 0,
      daPending: 0,
      hraPending: 0,
      medicalPending: 0,
      deductionPending: 0,
      netArrear: 0,
      status: 'Not Entered',
      billNo: '',
      paidDate: '',
      remarks: '',
      isPersisted: false,
      isLocked: false,
    };
  }

  const totalDaysInMonth = savedRecord.totalDaysInMonth ?? slot.totalDaysInMonth;
  const lwpDays = savedRecord.lwpDays ?? 0;
  const workingDays = savedRecord.workingDays ?? Math.max(0, totalDaysInMonth - lwpDays);

  const baseMonthlyPay = savedRecord.baseMonthlyPay;
  const daPercent = savedRecord.daPercent;
  const hraType = savedRecord.hraType;
  const hraValue = savedRecord.hraValue;
  const medicalAllowance = savedRecord.medicalAllowance ?? 0;
  const npsPercent = savedRecord.npsPercent ?? 0;
  const gisDeduction = savedRecord.gisDeduction ?? 0;
  const serviceTaxDeduction = savedRecord.serviceTaxDeduction ?? 0;

  const calculated = calculateComponentDues({
    totalDaysInMonth,
    workingDays,
    baseMonthlyPay,
    daPercent,
    hraType,
    hraValue,
    medicalAllowance,
    npsPercent,
    gisDeduction,
    serviceTaxDeduction,
  });

  const basicDue = savedRecord.basicDue ?? calculated.basicDue;
  const daDue = savedRecord.daDue ?? calculated.daDue;
  const hraDue = savedRecord.hraDue ?? calculated.hraDue;
  const medicalDue = savedRecord.medicalDue ?? calculated.medicalDue;
  const grossDue = basicDue + daDue + hraDue + medicalDue;

  const npsDeductionDue = savedRecord.npsDeductionDue ?? calculated.npsDeductionDue;
  const gisDeductionDue = savedRecord.gisDeductionDue ?? calculated.gisDeductionDue;
  const serviceTaxDeductionDue =
    savedRecord.serviceTaxDeductionDue ?? calculated.serviceTaxDeductionDue;
  const totalDeductionDue = npsDeductionDue + gisDeductionDue + serviceTaxDeductionDue;
  const totalDue = Math.max(0, grossDue - totalDeductionDue);

  const basicReceived = savedRecord.basicReceived ?? 0;
  const daReceived = savedRecord.daReceived ?? 0;
  const hraReceived = savedRecord.hraReceived ?? 0;
  const medicalReceived = savedRecord.medicalReceived ?? 0;
  const grossReceived = basicReceived + daReceived + hraReceived + medicalReceived;
  const deductionReceived = savedRecord.deductionReceived ?? 0;
  const totalReceived = Math.max(0, grossReceived - deductionReceived);

  const basicPending = basicDue - basicReceived;
  const daPending = daDue - daReceived;
  const hraPending = hraDue - hraReceived;
  const medicalPending = medicalDue - medicalReceived;
  const deductionPending = totalDeductionDue - deductionReceived;
  const netArrear = totalDue - totalReceived;

  const status = computeStatus(true, totalDue, totalReceived);

  return {
    monthKey: slot.monthKey,
    monthLabel: slot.monthLabel,
    shortMonthLabel: slot.shortMonthLabel,
    session: slot.session,
    totalDaysInMonth,
    workingDays,
    lwpDays,
    baseMonthlyPay,
    daPercent,
    hraType,
    hraValue,
    hraRuleLabel: formatHraRuleLabel(hraType, hraValue),
    medicalAllowance,
    npsPercent,
    gisDeduction,
    serviceTaxDeduction,
    basicDue,
    daDue,
    hraDue,
    medicalDue,
    grossDue,
    npsDeductionDue,
    gisDeductionDue,
    serviceTaxDeductionDue,
    totalDeductionDue,
    totalDue,
    basicReceived,
    daReceived,
    hraReceived,
    medicalReceived,
    grossReceived,
    deductionReceived,
    totalReceived,
    basicPending,
    daPending,
    hraPending,
    medicalPending,
    deductionPending,
    netArrear,
    status,
    billNo: savedRecord.billNo ?? '',
    paidDate: savedRecord.paidDate ?? '',
    remarks: savedRecord.remarks ?? '',
    isPersisted: true,
    isLocked: Boolean(savedRecord.isLocked),
    transferSplit: savedRecord.transferSplit,
  };
}

export function computeSessionSummary(rows: ComputedMonthRow[]): SessionSummary {
  return rows.reduce<SessionSummary>(
    (acc, r) => {
      if (r.isPersisted) {
        acc.enteredCount += 1;
        acc.totalDue += r.totalDue;
        acc.totalReceived += r.totalReceived;
        acc.netArrear += r.netArrear;

        acc.grossDue += r.grossDue;
        acc.grossReceived += r.grossReceived;
        acc.totalDeductionDue += r.totalDeductionDue;
        acc.totalDeductionReceived += r.deductionReceived;

        acc.basicDue += r.basicDue;
        acc.basicReceived += r.basicReceived;
        acc.basicArrear += r.basicPending;

        acc.daDue += r.daDue;
        acc.daReceived += r.daReceived;
        acc.daArrear += r.daPending;

        acc.hraDue += r.hraDue;
        acc.hraReceived += r.hraReceived;
        acc.hraArrear += r.hraPending;

        acc.medicalDue += r.medicalDue;
        acc.medicalReceived += r.medicalReceived;
        acc.medicalArrear += r.medicalPending;
        acc.deductionArrear += r.deductionPending;
      }

      if (r.status === 'Paid') acc.paidCount += 1;
      else if (r.status === 'Partial Arrear') acc.partialCount += 1;
      else if (r.status === 'Unpaid') acc.unpaidCount += 1;
      else acc.notEnteredCount += 1;

      acc.monthCount += 1;
      return acc;
    },
    {
      totalDue: 0,
      totalReceived: 0,
      netArrear: 0,
      grossDue: 0,
      grossReceived: 0,
      totalDeductionDue: 0,
      totalDeductionReceived: 0,
      basicDue: 0,
      basicReceived: 0,
      basicArrear: 0,
      daDue: 0,
      daReceived: 0,
      daArrear: 0,
      hraDue: 0,
      hraReceived: 0,
      hraArrear: 0,
      medicalDue: 0,
      medicalReceived: 0,
      medicalArrear: 0,
      deductionArrear: 0,
      paidCount: 0,
      partialCount: 0,
      unpaidCount: 0,
      notEnteredCount: 0,
      enteredCount: 0,
      monthCount: 0,
    }
  );
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return inrFormatter.format(safe);
}

export function exportSessionCsv(
  rows: ComputedMonthRow[],
  teacherLoginId: string,
  sessionLabel: string
): void {
  const headers = [
    'Month',
    'Session',
    'Total Days',
    'Working Days',
    'LWP Days',
    'Base Pay (INR)',
    'Basic Due (INR)',
    'Basic Received (INR)',
    'Basic Pending (INR)',
    'DA %',
    'DA Due (INR)',
    'DA Received (INR)',
    'DA Pending (INR)',
    'HRA Rule',
    'HRA Due (INR)',
    'HRA Received (INR)',
    'HRA Pending (INR)',
    'Medical Due (INR)',
    'Medical Received (INR)',
    'Gross Due (INR)',
    'NPS %',
    'NPS Ded Due (INR)',
    'GIS Ded Due (INR)',
    'Service Tax Ded Due (INR)',
    'Total Ded Due (INR)',
    'Ded Recovered (INR)',
    'Net Payable Due (INR)',
    'Net Received (INR)',
    'Net Arrear (INR)',
    'Status',
    'Bill No',
    'Paid Date',
    'Transfer Split',
    'Remarks',
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines: string[] = [];
  if (teacherLoginId) {
    lines.push(`Teacher Login ID,${escapeCsv(teacherLoginId)},Report,${escapeCsv(sessionLabel)}`);
    lines.push('');
  }
  lines.push(headers.map(escapeCsv).join(','));

  for (const r of rows) {
    lines.push(
      [
        r.monthLabel,
        r.session,
        r.totalDaysInMonth,
        r.workingDays,
        r.lwpDays,
        r.baseMonthlyPay,
        r.basicDue,
        r.basicReceived,
        r.basicPending,
        r.daPercent,
        r.daDue,
        r.daReceived,
        r.daPending,
        r.hraRuleLabel,
        r.hraDue,
        r.hraReceived,
        r.hraPending,
        r.medicalDue,
        r.medicalReceived,
        r.grossDue,
        r.npsPercent,
        r.npsDeductionDue,
        r.gisDeductionDue,
        r.serviceTaxDeductionDue,
        r.totalDeductionDue,
        r.deductionReceived,
        r.totalDue,
        r.totalReceived,
        r.netArrear,
        r.status,
        r.billNo,
        r.paidDate,
        r.transferSplit?.isTransferMonth
          ? `${r.transferSplit.prevSchoolName || 'Old School'}: ${r.transferSplit.prevSchoolDays}d (${r.transferSplit.prevSchoolPaid ? 'Paid' : 'Unpaid'}) | ${r.transferSplit.newSchoolName || 'New School'}: ${r.transferSplit.newSchoolDays}d (${r.transferSplit.newSchoolPaid ? 'Paid' : 'Unpaid'})`
          : '',
        r.remarks,
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `salary-arrear-report-${sessionLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportDifferenceCsv(
  rows: ComputedMonthRow[],
  teacherLoginId: string,
  sessionLabel: string
): void {
  const headers = [
    'Month',
    'Session',
    'Remaining Basic (INR)',
    'Remaining DA (INR)',
    'Remaining HRA (INR)',
    'Remaining Medical (INR)',
    'Deduction Diff (INR)',
    'Net Remaining (INR)',
    'Notes',
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines: string[] = [];
  if (teacherLoginId) {
    lines.push(
      `Teacher Login ID,${escapeCsv(teacherLoginId)},Remaining Difference Report,${escapeCsv(sessionLabel)}`
    );
    lines.push('');
  }
  lines.push(headers.map(escapeCsv).join(','));

  const summary = computeSessionSummary(rows);
  for (const r of rows) {
    const noteParts = [
      r.transferSplit?.isTransferMonth
        ? `Transfer: ${r.transferSplit.prevSchoolName || 'Old'} ${r.transferSplit.prevSchoolDays}d (${r.transferSplit.prevSchoolPaid ? 'Paid' : 'Unpaid'}) / ${r.transferSplit.newSchoolName || 'New'} ${r.transferSplit.newSchoolDays}d (${r.transferSplit.newSchoolPaid ? 'Paid' : 'Unpaid'})`
        : '',
      r.remarks,
    ].filter(Boolean);

    lines.push(
      [
        r.monthLabel,
        r.session,
        r.basicPending,
        r.daPending,
        r.hraPending,
        r.medicalPending,
        r.deductionPending,
        r.netArrear,
        noteParts.join(' | '),
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  lines.push(
    [
      `TOTAL (${rows.length} months)`,
      sessionLabel,
      summary.basicArrear,
      summary.daArrear,
      summary.hraArrear,
      summary.medicalArrear,
      summary.deductionArrear,
      summary.netArrear,
      '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `remaining-differences-${sessionLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface OfficialArrearRow extends ComputedMonthRow {
  paymentArrear: number;
  npsArrearBase: number;
  npsEmployeeArrear: number;
  npsEmployerArrear: number;
  npsTotalArrear: number;
}

export interface OfficialSessionAggregate {
  session: SessionId;
  rows: OfficialArrearRow[];
  basicDue: number;
  basicReceived: number;
  basicArrear: number;
  daDue: number;
  daReceived: number;
  daArrear: number;
  hraDue: number;
  hraReceived: number;
  hraArrear: number;
  paymentArrear: number;
  npsBaseArrear: number;
  npsEmployeeArrear: number;
  npsEmployerArrear: number;
  npsTotalArrear: number;
  hasAnyEntered: boolean;
  hasAnyArrear: boolean;
}

export interface OfficialArrearSummary {
  sessions: OfficialSessionAggregate[];
  grandBasicArrear: number;
  grandDaArrear: number;
  grandHraArrear: number;
  grandPaymentArrear: number;
  grandNpsEmployeeArrear: number;
  grandNpsEmployerArrear: number;
  grandNpsTotalArrear: number;
  overallTotal: number;
}

export function computeOfficialArrearSummary(
  rows: ComputedMonthRow[],
  employeeSharePct = 10,
  employerSharePct = 14
): OfficialArrearSummary {
  const safeEmpPct = Number.isFinite(employeeSharePct) ? Math.max(0, employeeSharePct) : 10;
  const safeEmprPct = Number.isFinite(employerSharePct) ? Math.max(0, employerSharePct) : 14;

  const sessionMap = new Map<SessionId, OfficialArrearRow[]>();
  for (const s of SESSIONS) {
    sessionMap.set(s, []);
  }

  for (const r of rows) {
    const basicArrear = r.isPersisted ? r.basicPending : 0;
    const daArrear = r.isPersisted ? r.daPending : 0;
    const hraArrear = r.isPersisted ? r.hraPending : 0;
    const paymentArrear = basicArrear + daArrear + hraArrear;
    const npsArrearBase = r.isPersisted ? Math.max(0, basicArrear + daArrear) : 0;
    const npsEmployeeArrear = Math.round(npsArrearBase * (safeEmpPct / 100));
    const npsEmployerArrear = Math.round(npsArrearBase * (safeEmprPct / 100));
    const npsTotalArrear = npsEmployeeArrear + npsEmployerArrear;

    const list = sessionMap.get(r.session);
    if (list) {
      list.push({
        ...r,
        paymentArrear,
        npsArrearBase,
        npsEmployeeArrear,
        npsEmployerArrear,
        npsTotalArrear,
      });
    }
  }

  const sessions: OfficialSessionAggregate[] = SESSIONS.map((session) => {
    const sRows = sessionMap.get(session) ?? [];
    let basicDue = 0;
    let basicReceived = 0;
    let basicArrear = 0;
    let daDue = 0;
    let daReceived = 0;
    let daArrear = 0;
    let hraDue = 0;
    let hraReceived = 0;
    let hraArrear = 0;
    let paymentArrear = 0;
    let npsBaseArrear = 0;
    let npsEmployeeArrear = 0;
    let npsEmployerArrear = 0;
    let npsTotalArrear = 0;
    let hasAnyEntered = false;
    let hasAnyArrear = false;

    for (const r of sRows) {
      if (r.isPersisted) {
        hasAnyEntered = true;
        basicDue += r.basicDue;
        basicReceived += r.basicReceived;
        basicArrear += r.basicPending;
        daDue += r.daDue;
        daReceived += r.daReceived;
        daArrear += r.daPending;
        hraDue += r.hraDue;
        hraReceived += r.hraReceived;
        hraArrear += r.hraPending;
        paymentArrear += r.paymentArrear;
        npsBaseArrear += r.npsArrearBase;
        npsEmployeeArrear += r.npsEmployeeArrear;
        npsEmployerArrear += r.npsEmployerArrear;
        npsTotalArrear += r.npsTotalArrear;
        if (r.paymentArrear !== 0 || r.npsTotalArrear !== 0) {
          hasAnyArrear = true;
        }
      }
    }

    return {
      session,
      rows: sRows,
      basicDue,
      basicReceived,
      basicArrear,
      daDue,
      daReceived,
      daArrear,
      hraDue,
      hraReceived,
      hraArrear,
      paymentArrear,
      npsBaseArrear,
      npsEmployeeArrear,
      npsEmployerArrear,
      npsTotalArrear,
      hasAnyEntered,
      hasAnyArrear,
    };
  });

  const grandBasicArrear = sessions.reduce((s, a) => s + a.basicArrear, 0);
  const grandDaArrear = sessions.reduce((s, a) => s + a.daArrear, 0);
  const grandHraArrear = sessions.reduce((s, a) => s + a.hraArrear, 0);
  const grandPaymentArrear = sessions.reduce((s, a) => s + a.paymentArrear, 0);
  const grandNpsEmployeeArrear = sessions.reduce((s, a) => s + a.npsEmployeeArrear, 0);
  const grandNpsEmployerArrear = sessions.reduce((s, a) => s + a.npsEmployerArrear, 0);
  const grandNpsTotalArrear = sessions.reduce((s, a) => s + a.npsTotalArrear, 0);
  const overallTotal = grandPaymentArrear + grandNpsTotalArrear;

  return {
    sessions,
    grandBasicArrear,
    grandDaArrear,
    grandHraArrear,
    grandPaymentArrear,
    grandNpsEmployeeArrear,
    grandNpsEmployerArrear,
    grandNpsTotalArrear,
    overallTotal,
  };
}

export function exportOfficialArrearCsv(
  summary: OfficialArrearSummary,
  employeeSharePct: number,
  employerSharePct: number,
  sessionLabel: string
): void {
  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines: string[] = [];
  lines.push('ARREAR STATEMENT - CONSOLIDATED SUMMARY');
  lines.push(`Scope,${escapeCsv(sessionLabel)},Employee NPS %,${employeeSharePct}%,Employer NPS %,${employerSharePct}%`);
  lines.push('');
  lines.push('Session,Basic Arrear (INR),DA Arrear (INR),HRA Arrear (INR),Total Payment Arrear (INR),NPS Employee Share (INR),NPS Employer Share (INR),Total NPS Arrear (INR),Overall Total (INR)');

  for (const s of summary.sessions) {
    lines.push(
      [
        s.session,
        s.basicArrear,
        s.daArrear,
        s.hraArrear,
        s.paymentArrear,
        s.npsEmployeeArrear,
        s.npsEmployerArrear,
        s.npsTotalArrear,
        s.paymentArrear + s.npsTotalArrear,
      ]
        .map(escapeCsv)
        .join(',')
    );
  }
  lines.push(
    [
      'GRAND TOTAL',
      summary.grandBasicArrear,
      summary.grandDaArrear,
      summary.grandHraArrear,
      summary.grandPaymentArrear,
      summary.grandNpsEmployeeArrear,
      summary.grandNpsEmployerArrear,
      summary.grandNpsTotalArrear,
      summary.overallTotal,
    ]
      .map(escapeCsv)
      .join(',')
  );

  lines.push('');
  lines.push('MONTH-WISE DETAILED PAYMENT DIFFERENCE & NPS CONTRIBUTION ARREAR');
  lines.push(
    [
      'Session',
      'Month',
      'Basic Due',
      'Basic Paid',
      'Basic Arrear',
      'DA Due',
      'DA Paid',
      'DA Arrear',
      'HRA Due',
      'HRA Paid',
      'HRA Arrear',
      'Total Payment Arrear',
      'Basic+DA Arrear Base',
      `NPS Employee (${employeeSharePct}%)`,
      `NPS Employer (${employerSharePct}%)`,
      'Total NPS Arrear',
      'Remarks',
    ]
      .map(escapeCsv)
      .join(',')
  );

  for (const s of summary.sessions) {
    for (const r of s.rows) {
      if (!r.isPersisted) continue;
      lines.push(
        [
          r.session,
          r.monthLabel,
          r.basicDue,
          r.basicReceived,
          r.basicPending,
          r.daDue,
          r.daReceived,
          r.daPending,
          r.hraDue,
          r.hraReceived,
          r.hraPending,
          r.paymentArrear,
          r.npsArrearBase,
          r.npsEmployeeArrear,
          r.npsEmployerArrear,
          r.npsTotalArrear,
          r.remarks,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
  }

  // UTF-8 BOM for proper Hindi + INR rendering in Excel
  const blob = new Blob(['\uFEFF' + lines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `official-arrear-nps-statement-${sessionLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

