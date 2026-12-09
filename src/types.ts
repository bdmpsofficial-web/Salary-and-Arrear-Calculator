export type SessionId = '2023-24' | '2024-25' | '2025-26' | '2026-27';
export type SessionFilter = 'All Sessions' | SessionId;

export type HraType = 'percent' | 'fixed';
export type RuleScope = 'full' | 'basic' | 'hra';
export type MonthStatus = 'Paid' | 'Partial Arrear' | 'Unpaid' | 'Not Entered';
export type ReceiptType = 'Regular Salary' | 'Basic Arrear' | 'DA Remaining' | 'HRA Remaining';

export type AppView =
  | 'dashboard'
  | 'structure'
  | 'entry'
  | 'difference'
  | 'reports'
  | 'arrears'
  | 'dachart'
  | 'export'
  | 'settings';

export interface TeacherProfile {
  ownerId: string;
  teacherName: string;
  designation: string;
  schoolName: string;
  udiseCode: string;
  pranOrEmpId: string;
  bankAccount: string;
  ifsc: string;
  joiningSession: SessionId;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RateRule {
  id: string;
  ownerId: string;
  effectiveFrom: string; // YYYY-MM
  ruleScope?: RuleScope;
  basicPay: number;
  daPercent: number;
  hraType: HraType;
  hraValue: number;
  medicalAllowance?: number;
  npsPercent?: number;
  gisDeduction?: number;
  serviceTaxSeptember?: number;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DaChartEntry {
  id: string;
  ownerId: string;
  effectiveFrom: string; // YYYY-MM
  daPercent: number;
  orderRef: string;
  remarks: string;
  createdAt?: string;
}

export interface TransferSplit {
  isTransferMonth: boolean;
  prevSchoolName: string;
  prevSchoolDays: number;
  prevSchoolPaid: boolean;
  newSchoolName: string;
  newSchoolDays: number;
  newSchoolPaid: boolean;
}

export interface MonthRecord {
  ownerId: string;
  monthKey: string; // YYYY-MM
  session: SessionId;
  totalDaysInMonth: number;
  workingDays: number;
  lwpDays: number;
  baseMonthlyPay: number;
  daPercent: number;
  hraType: HraType;
  hraValue: number;
  medicalAllowance?: number;
  npsPercent?: number;
  gisDeduction?: number;
  serviceTaxDeduction?: number;
  basicDue: number;
  daDue: number;
  hraDue: number;
  medicalDue?: number;
  npsDeductionDue?: number;
  gisDeductionDue?: number;
  serviceTaxDeductionDue?: number;
  basicReceived: number;
  daReceived: number;
  hraReceived: number;
  medicalReceived?: number;
  deductionReceived?: number;
  billNo: string;
  paidDate: string;
  remarks: string;
  isLocked?: boolean;
  transferSplit?: TransferSplit;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ComputedMonthRow {
  monthKey: string;
  monthLabel: string;
  shortMonthLabel: string;
  session: SessionId;
  totalDaysInMonth: number;
  workingDays: number;
  lwpDays: number;
  baseMonthlyPay: number;
  daPercent: number;
  hraType: HraType;
  hraValue: number;
  hraRuleLabel: string;
  medicalAllowance: number;
  npsPercent: number;
  gisDeduction: number;
  serviceTaxDeduction: number;
  basicDue: number;
  daDue: number;
  hraDue: number;
  medicalDue: number;
  grossDue: number;
  npsDeductionDue: number;
  gisDeductionDue: number;
  serviceTaxDeductionDue: number;
  totalDeductionDue: number;
  totalDue: number; // Net Payable In-Hand (Gross Due - Total Deduction Due)
  basicReceived: number;
  daReceived: number;
  hraReceived: number;
  medicalReceived: number;
  grossReceived: number;
  deductionReceived: number;
  totalReceived: number; // Net In-Hand Received (Gross Received - Deduction Received)
  basicPending: number;
  daPending: number;
  hraPending: number;
  medicalPending: number;
  deductionPending: number;
  netArrear: number; // Net Due - Net Received
  status: MonthStatus;
  billNo: string;
  paidDate: string;
  remarks: string;
  isPersisted: boolean;
  isLocked: boolean;
  transferSplit?: TransferSplit;
}

export interface SalaryReceipt {
  id: string;
  ownerId: string;
  receiptType: ReceiptType;
  receiptDate: string;
  billNo: string;
  monthKeys: string[];
  basicAmount: number;
  daAmount: number;
  hraAmount: number;
  medicalAmount?: number;
  deductionAmount?: number;
  totalAmount: number;
  remarks: string;
  createdAt?: unknown;
}

export interface SessionSummary {
  totalDue: number;
  totalReceived: number;
  netArrear: number;
  grossDue: number;
  grossReceived: number;
  totalDeductionDue: number;
  totalDeductionReceived: number;
  basicDue: number;
  basicReceived: number;
  basicArrear: number;
  daDue: number;
  daReceived: number;
  daArrear: number;
  hraDue: number;
  hraReceived: number;
  hraArrear: number;
  medicalDue: number;
  medicalReceived: number;
  medicalArrear: number;
  deductionArrear: number;
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
  notEnteredCount: number;
  enteredCount: number;
  monthCount: number;
}

export interface ReceiptAllocationInput {
  monthKey: string;
  totalDaysInMonth: number;
  workingDays: number;
  lwpDays: number;
  baseMonthlyPay: number;
  daPercent: number;
  hraType: HraType;
  hraValue: number;
  medicalAllowance: number;
  npsPercent: number;
  gisDeduction: number;
  serviceTaxDeduction: number;
  basicDue: number;
  daDue: number;
  hraDue: number;
  medicalDue: number;
  npsDeductionDue: number;
  gisDeductionDue: number;
  serviceTaxDeductionDue: number;
  currentBasicReceived: number;
  currentDaReceived: number;
  currentHraReceived: number;
  currentMedicalReceived: number;
  currentDeductionReceived: number;
  addBasic: number;
  addDa: number;
  addHra: number;
  addMedical: number;
  addDeduction: number;
  existingBillNo: string;
  existingPaidDate: string;
  existingRemarks: string;
  existsInDb: boolean;
}
