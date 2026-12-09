import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  MonthRecord,
  RateRule,
  ReceiptType,
  SalaryReceipt,
  TeacherProfile,
} from '../types';
import { getSessionForMonthKey } from '../utils/salaryMath';

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(n) ? Math.round(n) : min));

const cleanStr = (s: string, maxLen: number) => (s ?? '').trim().slice(0, maxLen);

export async function saveTeacherProfile(
  uid: string,
  profile: Omit<TeacherProfile, 'ownerId' | 'createdAt' | 'updatedAt'>,
  existsInDb: boolean
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const basePayload = {
    ownerId: uid,
    teacherName: cleanStr(profile.teacherName, 100),
    designation: cleanStr(profile.designation, 100),
    schoolName: cleanStr(profile.schoolName, 150),
    udiseCode: cleanStr(profile.udiseCode, 20),
    pranOrEmpId: cleanStr(profile.pranOrEmpId, 40),
    bankAccount: cleanStr(profile.bankAccount, 40),
    ifsc: cleanStr(profile.ifsc, 20).toUpperCase(),
    joiningSession: profile.joiningSession,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existsInDb) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsInDb ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveRateRule(
  uid: string,
  ruleId: string | null,
  rule: Omit<RateRule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = ruleId || `rule-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/rateRules/${id}`;
  const ref = doc(db, 'users', uid, 'rateRules', id);

  const payload = {
    ownerId: uid,
    effectiveFrom: cleanStr(rule.effectiveFrom, 7),
    basicPay: clamp(rule.basicPay, 0, 500000),
    daPercent: clamp(rule.daPercent, 0, 200),
    hraType: rule.hraType === 'fixed' ? 'fixed' : 'percent',
    hraValue: clamp(rule.hraValue, 0, 100000),
    note: cleanStr(rule.note, 200),
    updatedAt: serverTimestamp(),
  };

  try {
    if (ruleId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, ruleId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteRateRule(uid: string, ruleId: string): Promise<void> {
  const path = `users/${uid}/rateRules/${ruleId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'rateRules', ruleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMonthRecord(
  uid: string,
  record: Omit<MonthRecord, 'ownerId' | 'createdAt' | 'updatedAt'>,
  existsInDb: boolean
): Promise<void> {
  const path = `users/${uid}/months/${record.monthKey}`;
  const ref = doc(db, 'users', uid, 'months', record.monthKey);

  const payload = {
    ownerId: uid,
    monthKey: cleanStr(record.monthKey, 7),
    session: record.session,
    totalDaysInMonth: clamp(record.totalDaysInMonth, 28, 31),
    workingDays: clamp(record.workingDays, 0, 31),
    lwpDays: clamp(record.lwpDays, 0, 31),
    baseMonthlyPay: clamp(record.baseMonthlyPay, 0, 500000),
    daPercent: clamp(record.daPercent, 0, 200),
    hraType: record.hraType === 'fixed' ? 'fixed' : 'percent',
    hraValue: clamp(record.hraValue, 0, 100000),
    basicDue: clamp(record.basicDue, 0, 500000),
    daDue: clamp(record.daDue, 0, 500000),
    hraDue: clamp(record.hraDue, 0, 200000),
    basicReceived: clamp(record.basicReceived, 0, 500000),
    daReceived: clamp(record.daReceived, 0, 500000),
    hraReceived: clamp(record.hraReceived, 0, 200000),
    billNo: cleanStr(record.billNo, 60),
    paidDate: cleanStr(record.paidDate, 20),
    remarks: cleanStr(record.remarks, 400),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existsInDb) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsInDb ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export interface ReceiptAllocationInput {
  monthKey: string;
  totalDaysInMonth: number;
  workingDays: number;
  lwpDays: number;
  baseMonthlyPay: number;
  daPercent: number;
  hraType: 'percent' | 'fixed';
  hraValue: number;
  basicDue: number;
  daDue: number;
  hraDue: number;
  currentBasicReceived: number;
  currentDaReceived: number;
  currentHraReceived: number;
  addBasic: number;
  addDa: number;
  addHra: number;
  existingBillNo: string;
  existingPaidDate: string;
  existingRemarks: string;
  existsInDb: boolean;
}

export async function recordSalaryReceipt(params: {
  uid: string;
  receiptType: ReceiptType;
  receiptDate: string;
  billNo: string;
  remarks: string;
  allocations: ReceiptAllocationInput[];
}): Promise<void> {
  const { uid, receiptType, receiptDate, billNo, remarks, allocations } = params;
  if (!allocations.length) return;

  const batch = writeBatch(db);
  const receiptId = `rcpt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const receiptRef = doc(db, 'users', uid, 'receipts', receiptId);

  let totalBasic = 0;
  let totalDa = 0;
  let totalHra = 0;
  const monthKeys: string[] = [];

  for (const item of allocations.slice(0, 24)) {
    const addB = clamp(item.addBasic, 0, 500000);
    const addD = clamp(item.addDa, 0, 500000);
    const addH = clamp(item.addHra, 0, 200000);
    totalBasic += addB;
    totalDa += addD;
    totalHra += addH;
    monthKeys.push(item.monthKey);

    const monthRef = doc(db, 'users', uid, 'months', item.monthKey);
    const noteFragment = cleanStr(
      remarks || `${receiptType}${billNo ? ` (${billNo})` : ''}`,
      140
    );
    const mergedRemarks = item.existingRemarks
      ? cleanStr(`${item.existingRemarks} | ${noteFragment}`, 400)
      : noteFragment;

    const monthPayload = {
      ownerId: uid,
      monthKey: item.monthKey,
      session: getSessionForMonthKey(item.monthKey),
      totalDaysInMonth: clamp(item.totalDaysInMonth, 28, 31),
      workingDays: clamp(item.workingDays, 0, 31),
      lwpDays: clamp(item.lwpDays, 0, 31),
      baseMonthlyPay: clamp(item.baseMonthlyPay, 0, 500000),
      daPercent: clamp(item.daPercent, 0, 200),
      hraType: item.hraType === 'fixed' ? 'fixed' : 'percent',
      hraValue: clamp(item.hraValue, 0, 100000),
      basicDue: clamp(item.basicDue, 0, 500000),
      daDue: clamp(item.daDue, 0, 500000),
      hraDue: clamp(item.hraDue, 0, 200000),
      basicReceived: clamp(item.currentBasicReceived + addB, 0, 500000),
      daReceived: clamp(item.currentDaReceived + addD, 0, 500000),
      hraReceived: clamp(item.currentHraReceived + addH, 0, 200000),
      billNo: cleanStr(billNo || item.existingBillNo, 60),
      paidDate: cleanStr(receiptDate || item.existingPaidDate, 20),
      remarks: mergedRemarks,
      updatedAt: serverTimestamp(),
    };

    if (item.existsInDb) {
      batch.update(monthRef, monthPayload);
    } else {
      batch.set(monthRef, {
        ...monthPayload,
        createdAt: serverTimestamp(),
      });
    }
  }

  batch.set(receiptRef, {
    ownerId: uid,
    receiptType,
    receiptDate: cleanStr(receiptDate, 20),
    billNo: cleanStr(billNo, 60),
    monthKeys,
    basicAmount: clamp(totalBasic, 0, 2000000),
    daAmount: clamp(totalDa, 0, 2000000),
    hraAmount: clamp(totalHra, 0, 1000000),
    totalAmount: clamp(totalBasic + totalDa + totalHra, 0, 5000000),
    remarks: cleanStr(remarks, 400),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/receipts/${receiptId}`);
  }
}

export async function deleteReceipt(uid: string, receipt: SalaryReceipt): Promise<void> {
  const path = `users/${uid}/receipts/${receipt.id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'receipts', receipt.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function applyRateRulesToMonths(params: {
  uid: string;
  monthUpdates: Array<{
    monthKey: string;
    totalDaysInMonth: number;
    workingDays: number;
    lwpDays: number;
    baseMonthlyPay: number;
    daPercent: number;
    hraType: 'percent' | 'fixed';
    hraValue: number;
    basicDue: number;
    daDue: number;
    hraDue: number;
    basicReceived: number;
    daReceived: number;
    hraReceived: number;
    billNo: string;
    paidDate: string;
    remarks: string;
    existsInDb: boolean;
  }>;
}): Promise<void> {
  const { uid, monthUpdates } = params;
  if (!monthUpdates.length) return;

  const batch = writeBatch(db);
  for (const item of monthUpdates) {
    const ref = doc(db, 'users', uid, 'months', item.monthKey);
    const payload = {
      ownerId: uid,
      monthKey: item.monthKey,
      session: getSessionForMonthKey(item.monthKey),
      totalDaysInMonth: clamp(item.totalDaysInMonth, 28, 31),
      workingDays: clamp(item.workingDays, 0, 31),
      lwpDays: clamp(item.lwpDays, 0, 31),
      baseMonthlyPay: clamp(item.baseMonthlyPay, 0, 500000),
      daPercent: clamp(item.daPercent, 0, 200),
      hraType: item.hraType === 'fixed' ? 'fixed' : 'percent',
      hraValue: clamp(item.hraValue, 0, 100000),
      basicDue: clamp(item.basicDue, 0, 500000),
      daDue: clamp(item.daDue, 0, 500000),
      hraDue: clamp(item.hraDue, 0, 200000),
      basicReceived: clamp(item.basicReceived, 0, 500000),
      daReceived: clamp(item.daReceived, 0, 500000),
      hraReceived: clamp(item.hraReceived, 0, 200000),
      billNo: cleanStr(item.billNo, 60),
      paidDate: cleanStr(item.paidDate, 20),
      remarks: cleanStr(item.remarks, 400),
      updatedAt: serverTimestamp(),
    };
    if (item.existsInDb) {
      batch.update(ref, payload);
    } else {
      batch.set(ref, { ...payload, createdAt: serverTimestamp() });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/months`);
  }
}
