import type {
  DaChartEntry,
  MonthRecord,
  RateRule,
  ReceiptAllocationInput,
  ReceiptType,
  RuleScope,
  SalaryReceipt,
  TransferSplit,
} from '../types';
import {
  calculateComponentDues,
  getEffectiveRateRule,
  getSessionForMonthKey,
} from '../utils/salaryMath';

export interface TeacherLedgerData {
  teacherLoginId: string;
  rateRules: RateRule[];
  daChartEntries: DaChartEntry[];
  savedMonthsMap: Record<string, MonthRecord>;
  receipts: SalaryReceipt[];
}

const ACTIVE_ID_KEY = 'teacher_salary_active_login_id';
const LEDGER_PREFIX = 'teacher_salary_ledger_v2:';

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(n) ? Math.round(n) : min));

const cleanStr = (s: string, maxLen: number) => (s ?? '').trim().slice(0, maxLen);

const sanitizeTransferSplit = (t?: TransferSplit): TransferSplit | undefined => {
  if (!t || !t.isTransferMonth) return undefined;
  return {
    isTransferMonth: true,
    prevSchoolName: cleanStr(t.prevSchoolName, 80),
    prevSchoolDays: clamp(t.prevSchoolDays, 0, 31),
    prevSchoolPaid: Boolean(t.prevSchoolPaid),
    newSchoolName: cleanStr(t.newSchoolName, 80),
    newSchoolDays: clamp(t.newSchoolDays, 0, 31),
    newSchoolPaid: Boolean(t.newSchoolPaid),
  };
};

export function resolveInitialTeacherLoginId(): string {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('teacherId') || params.get('loginId');
    if (fromQuery && fromQuery.trim()) {
      const cleaned = cleanStr(fromQuery, 60);
      window.localStorage.setItem(ACTIVE_ID_KEY, cleaned);
      return cleaned;
    }
    const stored = window.localStorage.getItem(ACTIVE_ID_KEY);
    if (stored && stored.trim()) {
      return stored.trim();
    }
  }
  return 'DEFAULT';
}

export function setActiveTeacherLoginId(loginId: string): string {
  const cleaned = cleanStr(loginId, 60) || 'DEFAULT';
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ACTIVE_ID_KEY, cleaned);
  }
  return cleaned;
}

export function loadTeacherLedger(teacherLoginId: string): TeacherLedgerData {
  const safeId = cleanStr(teacherLoginId, 60) || 'DEFAULT';
  if (typeof window === 'undefined') {
    return {
      teacherLoginId: safeId,
      rateRules: [],
      daChartEntries: [],
      savedMonthsMap: {},
      receipts: [],
    };
  }

  try {
    const raw = window.localStorage.getItem(`${LEDGER_PREFIX}${safeId}`);
    if (!raw) {
      return {
        teacherLoginId: safeId,
        rateRules: [],
        daChartEntries: [],
        savedMonthsMap: {},
        receipts: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<TeacherLedgerData>;
    return {
      teacherLoginId: safeId,
      rateRules: Array.isArray(parsed.rateRules) ? parsed.rateRules : [],
      daChartEntries: Array.isArray(parsed.daChartEntries) ? parsed.daChartEntries : [],
      savedMonthsMap:
        parsed.savedMonthsMap && typeof parsed.savedMonthsMap === 'object'
          ? parsed.savedMonthsMap
          : {},
      receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
    };
  } catch {
    return {
      teacherLoginId: safeId,
      rateRules: [],
      daChartEntries: [],
      savedMonthsMap: {},
      receipts: [],
    };
  }
}

function persistLedger(data: TeacherLedgerData): TeacherLedgerData {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      `${LEDGER_PREFIX}${data.teacherLoginId}`,
      JSON.stringify(data)
    );
  }
  return data;
}

export function clearLocalLedger(teacherLoginId: string): TeacherLedgerData {
  const empty: TeacherLedgerData = {
    teacherLoginId,
    rateRules: [],
    daChartEntries: [],
    savedMonthsMap: {},
    receipts: [],
  };
  return persistLedger(empty);
}

export function exportLocalLedgerJson(data: TeacherLedgerData): void {
  if (typeof window === 'undefined') return;
  const payload = JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      teacherLoginId: data.teacherLoginId,
      rateRules: data.rateRules,
      daChartEntries: data.daChartEntries,
      savedMonthsMap: data.savedMonthsMap,
      receipts: data.receipts,
    },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateTag = new Date().toISOString().slice(0, 10);
  link.download = `salary-ledger-backup-${data.teacherLoginId.toLowerCase()}-${dateTag}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function importLocalLedgerJson(
  current: TeacherLedgerData,
  rawJson: string
): TeacherLedgerData {
  const parsed = JSON.parse(rawJson) as Partial<TeacherLedgerData>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  const hasValidKeys =
    Array.isArray(parsed.rateRules) ||
    Array.isArray(parsed.daChartEntries) ||
    (parsed.savedMonthsMap && typeof parsed.savedMonthsMap === 'object') ||
    Array.isArray(parsed.receipts);

  if (!hasValidKeys) {
    throw new Error('Backup file does not contain valid salary ledger data.');
  }

  const nextData: TeacherLedgerData = {
    teacherLoginId: current.teacherLoginId,
    rateRules: Array.isArray(parsed.rateRules)
      ? parsed.rateRules.map((r) => ({ ...r, ownerId: current.teacherLoginId }))
      : [],
    daChartEntries: Array.isArray(parsed.daChartEntries)
      ? parsed.daChartEntries.map((d) => ({ ...d, ownerId: current.teacherLoginId }))
      : [],
    savedMonthsMap:
      parsed.savedMonthsMap && typeof parsed.savedMonthsMap === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.savedMonthsMap).map(([k, v]) => [
              k,
              { ...v, ownerId: current.teacherLoginId },
            ])
          )
        : {},
    receipts: Array.isArray(parsed.receipts)
      ? parsed.receipts.map((rc) => ({ ...rc, ownerId: current.teacherLoginId }))
      : [],
  };

  return persistLedger(nextData);
}

export function saveLocalRateRule(
  current: TeacherLedgerData,
  ruleId: string | null,
  rule: Omit<RateRule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): TeacherLedgerData {
  const id = ruleId || `rule-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const existing = current.rateRules.find((r) => r.id === id);
  const scope: RuleScope =
    rule.ruleScope === 'basic' || rule.ruleScope === 'hra' ? rule.ruleScope : 'full';

  const nextRule: RateRule = {
    id,
    ownerId: current.teacherLoginId,
    effectiveFrom: cleanStr(rule.effectiveFrom, 7),
    ruleScope: scope,
    basicPay: clamp(rule.basicPay, 0, 500000),
    daPercent: clamp(rule.daPercent, 0, 200),
    hraType: rule.hraType === 'fixed' ? 'fixed' : 'percent',
    hraValue: clamp(rule.hraValue, 0, 100000),
    medicalAllowance: clamp(rule.medicalAllowance ?? 0, 0, 50000),
    npsPercent: clamp(rule.npsPercent ?? 0, 0, 100),
    gisDeduction: clamp(rule.gisDeduction ?? 0, 0, 10000),
    serviceTaxSeptember: clamp(rule.serviceTaxSeptember ?? 0, 0, 50000),
    note: cleanStr(rule.note, 200),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  const nextRules = existing
    ? current.rateRules.map((r) => (r.id === id ? nextRule : r))
    : [...current.rateRules, nextRule];

  return persistLedger({ ...current, rateRules: nextRules });
}

export function deleteLocalRateRule(
  current: TeacherLedgerData,
  ruleId: string
): TeacherLedgerData {
  return persistLedger({
    ...current,
    rateRules: current.rateRules.filter((r) => r.id !== ruleId),
  });
}

export function saveLocalDaChartEntry(
  current: TeacherLedgerData,
  entry: Omit<DaChartEntry, 'id' | 'ownerId' | 'createdAt'>
): TeacherLedgerData {
  const nextEntry: DaChartEntry = {
    id: `da-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ownerId: current.teacherLoginId,
    effectiveFrom: cleanStr(entry.effectiveFrom, 7),
    daPercent: clamp(entry.daPercent, 0, 200),
    orderRef: cleanStr(entry.orderRef, 80),
    remarks: cleanStr(entry.remarks, 200),
    createdAt: new Date().toISOString(),
  };

  return persistLedger({
    ...current,
    daChartEntries: [...current.daChartEntries, nextEntry],
  });
}

export function deleteLocalDaChartEntry(
  current: TeacherLedgerData,
  entryId: string
): TeacherLedgerData {
  return persistLedger({
    ...current,
    daChartEntries: current.daChartEntries.filter((e) => e.id !== entryId),
  });
}

export function saveLocalMonthRecord(
  current: TeacherLedgerData,
  record: Omit<MonthRecord, 'ownerId' | 'createdAt' | 'updatedAt'>
): TeacherLedgerData {
  const now = new Date().toISOString();
  const existing = current.savedMonthsMap[record.monthKey];
  const nextRecord: MonthRecord = {
    ownerId: current.teacherLoginId,
    monthKey: cleanStr(record.monthKey, 7),
    session: record.session,
    totalDaysInMonth: clamp(record.totalDaysInMonth, 28, 31),
    workingDays: clamp(record.workingDays, 0, 31),
    lwpDays: clamp(record.lwpDays, 0, 31),
    baseMonthlyPay: clamp(record.baseMonthlyPay, 0, 500000),
    daPercent: clamp(record.daPercent, 0, 200),
    hraType: record.hraType === 'fixed' ? 'fixed' : 'percent',
    hraValue: clamp(record.hraValue, 0, 100000),
    medicalAllowance: clamp(record.medicalAllowance ?? 0, 0, 50000),
    npsPercent: clamp(record.npsPercent ?? 0, 0, 100),
    gisDeduction: clamp(record.gisDeduction ?? 0, 0, 10000),
    serviceTaxDeduction: clamp(record.serviceTaxDeduction ?? 0, 0, 50000),
    basicDue: clamp(record.basicDue, 0, 500000),
    daDue: clamp(record.daDue, 0, 500000),
    hraDue: clamp(record.hraDue, 0, 200000),
    medicalDue: clamp(record.medicalDue ?? 0, 0, 50000),
    npsDeductionDue: clamp(record.npsDeductionDue ?? 0, 0, 200000),
    gisDeductionDue: clamp(record.gisDeductionDue ?? 0, 0, 10000),
    serviceTaxDeductionDue: clamp(record.serviceTaxDeductionDue ?? 0, 0, 50000),
    basicReceived: clamp(record.basicReceived, 0, 500000),
    daReceived: clamp(record.daReceived, 0, 500000),
    hraReceived: clamp(record.hraReceived, 0, 200000),
    medicalReceived: clamp(record.medicalReceived ?? 0, 0, 50000),
    deductionReceived: clamp(record.deductionReceived ?? 0, 0, 300000),
    billNo: cleanStr(record.billNo, 60),
    paidDate: cleanStr(record.paidDate, 20),
    remarks: cleanStr(record.remarks, 400),
    isLocked: Boolean(record.isLocked),
    transferSplit: sanitizeTransferSplit(record.transferSplit),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  return persistLedger({
    ...current,
    savedMonthsMap: {
      ...current.savedMonthsMap,
      [nextRecord.monthKey]: nextRecord,
    },
  });
}

export function toggleLocalMonthLock(
  current: TeacherLedgerData,
  monthKey: string
): TeacherLedgerData {
  const existing = current.savedMonthsMap[monthKey];
  if (!existing) return current;
  return persistLedger({
    ...current,
    savedMonthsMap: {
      ...current.savedMonthsMap,
      [monthKey]: {
        ...existing,
        isLocked: !existing.isLocked,
        updatedAt: new Date().toISOString(),
      },
    },
  });
}

export function recordLocalSalaryReceipt(
  current: TeacherLedgerData,
  params: {
    receiptType: ReceiptType;
    receiptDate: string;
    billNo: string;
    remarks: string;
    allocations: ReceiptAllocationInput[];
  }
): TeacherLedgerData {
  const { receiptType, receiptDate, billNo, remarks, allocations } = params;
  if (!allocations.length) return current;

  const now = new Date().toISOString();
  const nextMonthsMap = { ...current.savedMonthsMap };

  let totalBasic = 0;
  let totalDa = 0;
  let totalHra = 0;
  let totalMedical = 0;
  let totalDeduction = 0;
  const monthKeys: string[] = [];

  for (const item of allocations.slice(0, 24)) {
    const addB = clamp(item.addBasic, 0, 500000);
    const addD = clamp(item.addDa, 0, 500000);
    const addH = clamp(item.addHra, 0, 200000);
    const addM = clamp(item.addMedical, 0, 50000);
    const addDed = clamp(item.addDeduction, 0, 300000);

    totalBasic += addB;
    totalDa += addD;
    totalHra += addH;
    totalMedical += addM;
    totalDeduction += addDed;
    monthKeys.push(item.monthKey);

    const existing = nextMonthsMap[item.monthKey];
    const noteFragment = cleanStr(
      remarks || `${receiptType}${billNo ? ` (${billNo})` : ''}`,
      140
    );
    const mergedRemarks = item.existingRemarks
      ? cleanStr(`${item.existingRemarks} | ${noteFragment}`, 400)
      : noteFragment;

    nextMonthsMap[item.monthKey] = {
      ownerId: current.teacherLoginId,
      monthKey: item.monthKey,
      session: getSessionForMonthKey(item.monthKey),
      totalDaysInMonth: clamp(item.totalDaysInMonth, 28, 31),
      workingDays: clamp(item.workingDays, 0, 31),
      lwpDays: clamp(item.lwpDays, 0, 31),
      baseMonthlyPay: clamp(item.baseMonthlyPay, 0, 500000),
      daPercent: clamp(item.daPercent, 0, 200),
      hraType: item.hraType === 'fixed' ? 'fixed' : 'percent',
      hraValue: clamp(item.hraValue, 0, 100000),
      medicalAllowance: clamp(item.medicalAllowance, 0, 50000),
      npsPercent: clamp(item.npsPercent, 0, 100),
      gisDeduction: clamp(item.gisDeduction, 0, 10000),
      serviceTaxDeduction: clamp(item.serviceTaxDeduction, 0, 50000),
      basicDue: clamp(item.basicDue, 0, 500000),
      daDue: clamp(item.daDue, 0, 500000),
      hraDue: clamp(item.hraDue, 0, 200000),
      medicalDue: clamp(item.medicalDue, 0, 50000),
      npsDeductionDue: clamp(item.npsDeductionDue, 0, 200000),
      gisDeductionDue: clamp(item.gisDeductionDue, 0, 10000),
      serviceTaxDeductionDue: clamp(item.serviceTaxDeductionDue, 0, 50000),
      basicReceived: clamp(item.currentBasicReceived + addB, 0, 500000),
      daReceived: clamp(item.currentDaReceived + addD, 0, 500000),
      hraReceived: clamp(item.currentHraReceived + addH, 0, 200000),
      medicalReceived: clamp(item.currentMedicalReceived + addM, 0, 50000),
      deductionReceived: clamp(item.currentDeductionReceived + addDed, 0, 300000),
      billNo: cleanStr(billNo || item.existingBillNo, 60),
      paidDate: cleanStr(receiptDate || item.existingPaidDate, 20),
      remarks: mergedRemarks,
      isLocked: Boolean(existing?.isLocked),
      transferSplit: existing?.transferSplit,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
  }

  const netCredited = Math.max(0, totalBasic + totalDa + totalHra + totalMedical - totalDeduction);

  const nextReceipt: SalaryReceipt = {
    id: `rcpt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ownerId: current.teacherLoginId,
    receiptType,
    receiptDate: cleanStr(receiptDate, 20),
    billNo: cleanStr(billNo, 60),
    monthKeys,
    basicAmount: clamp(totalBasic, 0, 2000000),
    daAmount: clamp(totalDa, 0, 2000000),
    hraAmount: clamp(totalHra, 0, 1000000),
    medicalAmount: clamp(totalMedical, 0, 500000),
    deductionAmount: clamp(totalDeduction, 0, 1000000),
    totalAmount: clamp(netCredited, 0, 5000000),
    remarks: cleanStr(remarks, 400),
    createdAt: now,
  };

  return persistLedger({
    ...current,
    savedMonthsMap: nextMonthsMap,
    receipts: [nextReceipt, ...current.receipts],
  });
}

export function deleteLocalReceipt(
  current: TeacherLedgerData,
  receiptId: string
): TeacherLedgerData {
  return persistLedger({
    ...current,
    receipts: current.receipts.filter((r) => r.id !== receiptId),
  });
}

export interface TargetedRecalcResult {
  nextLedger: TeacherLedgerData;
  updatedCount: number;
  skippedLockedCount: number;
  additionalArrear: number;
}

/**
 * Targeted Retrospective DA Update:
 * Only updates unlocked saved months with monthKey >= effectiveFrom.
 * Recalculates DA Due AND NPS Deduction Due (10% of Basic+DA), keeping older months and all Received amounts untouched.
 */
export function applyTargetedDaRevision(
  current: TeacherLedgerData,
  effectiveFrom: string
): TargetedRecalcResult {
  const now = new Date().toISOString();
  const nextMap = { ...current.savedMonthsMap };
  let updatedCount = 0;
  let skippedLockedCount = 0;
  let additionalArrear = 0;

  for (const month of Object.values(current.savedMonthsMap)) {
    if (month.monthKey < effectiveFrom) continue;
    if (month.isLocked) {
      skippedLockedCount += 1;
      continue;
    }

    const effective = getEffectiveRateRule(
      month.monthKey,
      current.rateRules,
      current.daChartEntries
    );
    const nextDaPercent = effective ? effective.daPercent : month.daPercent;
    const npsPercent = month.npsPercent ?? effective?.npsPercent ?? 0;
    const gisDeduction = month.gisDeduction ?? effective?.gisDeduction ?? 0;
    const serviceTaxDeduction = month.serviceTaxDeduction ?? 0;

    const dues = calculateComponentDues({
      totalDaysInMonth: month.totalDaysInMonth,
      workingDays: month.workingDays,
      baseMonthlyPay: month.baseMonthlyPay,
      daPercent: nextDaPercent,
      hraType: month.hraType,
      hraValue: month.hraValue,
      medicalAllowance: month.medicalAllowance ?? 0,
      npsPercent,
      gisDeduction,
      serviceTaxDeduction,
    });

    const oldNps = month.npsDeductionDue ?? 0;
    if (
      nextDaPercent !== month.daPercent ||
      dues.daDue !== month.daDue ||
      dues.npsDeductionDue !== oldNps
    ) {
      const oldNet = month.daDue - oldNps;
      const newNet = dues.daDue - dues.npsDeductionDue;
      additionalArrear += newNet - oldNet;
      updatedCount += 1;
      nextMap[month.monthKey] = {
        ...month,
        daPercent: nextDaPercent,
        daDue: dues.daDue,
        npsDeductionDue: dues.npsDeductionDue,
        updatedAt: now,
      };
    }
  }

  const nextLedger = updatedCount > 0 ? persistLedger({ ...current, savedMonthsMap: nextMap }) : current;
  return { nextLedger, updatedCount, skippedLockedCount, additionalArrear };
}

/**
 * Targeted Structure / Increment Sync:
 * Recalculates unlocked saved months from `fromMonthKey` onward using independent timelines
 * (Basic, DA %, HRA, Medical, NPS %, GIS). Never touches Received amounts or locked months.
 */
export function applyTargetedStructureSync(
  current: TeacherLedgerData,
  fromMonthKey?: string
): TargetedRecalcResult {
  const now = new Date().toISOString();
  const nextMap = { ...current.savedMonthsMap };
  let updatedCount = 0;
  let skippedLockedCount = 0;
  let additionalArrear = 0;

  for (const month of Object.values(current.savedMonthsMap)) {
    if (fromMonthKey && month.monthKey < fromMonthKey) continue;
    if (month.isLocked) {
      skippedLockedCount += 1;
      continue;
    }

    const effective = getEffectiveRateRule(
      month.monthKey,
      current.rateRules,
      current.daChartEntries
    );
    if (!effective) continue;

    const nextBasicPay = effective.basicPay || month.baseMonthlyPay;
    const nextDaPercent = effective.daPercent || month.daPercent;
    const nextHraType = effective.hraValue > 0 ? effective.hraType : month.hraType;
    const nextHraValue = effective.hraValue > 0 ? effective.hraValue : month.hraValue;
    const nextMedical = effective.medicalAllowance || (month.medicalAllowance ?? 0);
    const nextNps = effective.npsPercent || (month.npsPercent ?? 0);
    const nextGis = effective.gisDeduction || (month.gisDeduction ?? 0);
    const isSep = month.monthKey.endsWith('-09');
    const nextServiceTax = isSep
      ? effective.serviceTaxSeptember || (month.serviceTaxDeduction ?? 0)
      : month.serviceTaxDeduction ?? 0;

    const dues = calculateComponentDues({
      totalDaysInMonth: month.totalDaysInMonth,
      workingDays: month.workingDays,
      baseMonthlyPay: nextBasicPay,
      daPercent: nextDaPercent,
      hraType: nextHraType,
      hraValue: nextHraValue,
      medicalAllowance: nextMedical,
      npsPercent: nextNps,
      gisDeduction: nextGis,
      serviceTaxDeduction: nextServiceTax,
    });

    const oldNetDue = Math.max(
      0,
      month.basicDue +
        month.daDue +
        month.hraDue +
        (month.medicalDue ?? 0) -
        ((month.npsDeductionDue ?? 0) +
          (month.gisDeductionDue ?? 0) +
          (month.serviceTaxDeductionDue ?? 0))
    );

    if (
      nextBasicPay !== month.baseMonthlyPay ||
      nextDaPercent !== month.daPercent ||
      nextHraType !== month.hraType ||
      nextHraValue !== month.hraValue ||
      nextMedical !== (month.medicalAllowance ?? 0) ||
      nextNps !== (month.npsPercent ?? 0) ||
      nextGis !== (month.gisDeduction ?? 0) ||
      nextServiceTax !== (month.serviceTaxDeduction ?? 0) ||
      dues.basicDue !== month.basicDue ||
      dues.daDue !== month.daDue ||
      dues.hraDue !== month.hraDue ||
      dues.medicalDue !== (month.medicalDue ?? 0) ||
      dues.npsDeductionDue !== (month.npsDeductionDue ?? 0) ||
      dues.gisDeductionDue !== (month.gisDeductionDue ?? 0) ||
      dues.serviceTaxDeductionDue !== (month.serviceTaxDeductionDue ?? 0)
    ) {
      additionalArrear += dues.netPayableDue - oldNetDue;
      updatedCount += 1;
      nextMap[month.monthKey] = {
        ...month,
        baseMonthlyPay: nextBasicPay,
        daPercent: nextDaPercent,
        hraType: nextHraType,
        hraValue: nextHraValue,
        medicalAllowance: nextMedical,
        npsPercent: nextNps,
        gisDeduction: nextGis,
        serviceTaxDeduction: nextServiceTax,
        basicDue: dues.basicDue,
        daDue: dues.daDue,
        hraDue: dues.hraDue,
        medicalDue: dues.medicalDue,
        npsDeductionDue: dues.npsDeductionDue,
        gisDeductionDue: dues.gisDeductionDue,
        serviceTaxDeductionDue: dues.serviceTaxDeductionDue,
        updatedAt: now,
      };
    }
  }

  const nextLedger = updatedCount > 0 ? persistLedger({ ...current, savedMonthsMap: nextMap }) : current;
  return { nextLedger, updatedCount, skippedLockedCount, additionalArrear };
}
