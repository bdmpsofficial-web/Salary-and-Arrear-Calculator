import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, RefreshCw, Unlock, X } from 'lucide-react';
import type {
  ComputedMonthRow,
  DaChartEntry,
  HraType,
  MonthRecord,
  RateRule,
  ReceiptAllocationInput,
  ReceiptType,
  SessionId,
  TransferSplit,
} from '../types';
import {
  calculateComponentDues,
  getAllMonthSlots,
  getEffectiveRateRule,
  getMonthsForSession,
  formatINR,
  SESSIONS,
} from '../utils/salaryMath';

export type EntryMode = 'month' | 'receipt';

interface EntryModalProps {
  isOpen: boolean;
  initialMode: EntryMode;
  initialReceiptType?: ReceiptType;
  initialMonthKey: string | null;
  initialSession: SessionId;
  joiningSession: SessionId;
  allRowsMap: Record<string, ComputedMonthRow>;
  savedMonthsMap: Record<string, MonthRecord>;
  rateRules: RateRule[];
  daChartEntries: DaChartEntry[];
  onClose: () => void;
  onSaveMonth: (
    record: Omit<MonthRecord, 'ownerId' | 'createdAt' | 'updatedAt'>,
    existsInDb: boolean
  ) => Promise<void>;
  onSaveReceipt: (params: {
    receiptType: ReceiptType;
    receiptDate: string;
    billNo: string;
    remarks: string;
    allocations: ReceiptAllocationInput[];
  }) => Promise<void>;
}

const RECEIPT_TYPES: ReceiptType[] = [
  'Regular Salary',
  'Basic Arrear',
  'DA Remaining',
  'HRA Remaining',
];

interface AllocItem {
  basic: number;
  da: number;
  hra: number;
  medical: number;
  deduction: number;
}

export function EntryModal({
  isOpen,
  initialMode,
  initialReceiptType = 'DA Remaining',
  initialMonthKey,
  initialSession,
  joiningSession,
  allRowsMap,
  savedMonthsMap,
  rateRules,
  daChartEntries,
  onClose,
  onSaveMonth,
  onSaveReceipt,
}: EntryModalProps) {
  const [mode, setMode] = useState<EntryMode>(initialMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- Mode 1: Month Edit State ---
  const allSlots = useMemo(() => getAllMonthSlots(joiningSession), [joiningSession]);
  const [monthKey, setMonthKey] = useState<string>(
    initialMonthKey || allSlots[0]?.monthKey || '2023-04'
  );
  const [totalDaysInMonth, setTotalDaysInMonth] = useState(30);
  const [workingDays, setWorkingDays] = useState(30);
  const [lwpDays, setLwpDays] = useState(0);
  const [baseMonthlyPay, setBaseMonthlyPay] = useState(0);
  const [daPercent, setDaPercent] = useState(0);
  const [hraType, setHraType] = useState<HraType>('percent');
  const [hraValue, setHraValue] = useState(0);
  const [medicalAllowance, setMedicalAllowance] = useState(0);
  const [npsPercent, setNpsPercent] = useState(0);
  const [gisDeduction, setGisDeduction] = useState(0);
  const [serviceTaxDeduction, setServiceTaxDeduction] = useState(0);

  const [basicReceived, setBasicReceived] = useState(0);
  const [daReceived, setDaReceived] = useState(0);
  const [hraReceived, setHraReceived] = useState(0);
  const [medicalReceived, setMedicalReceived] = useState(0);
  const [deductionReceived, setDeductionReceived] = useState(0);

  const [billNo, setBillNo] = useState('');
  const [paidDate, setPaidDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isLocked, setIsLocked] = useState(false);

  // --- Transfer Month (2-School Split) State ---
  const [isTransferMonth, setIsTransferMonth] = useState(false);
  const [prevSchoolName, setPrevSchoolName] = useState('');
  const [prevSchoolDays, setPrevSchoolDays] = useState(0);
  const [prevSchoolPaid, setPrevSchoolPaid] = useState(true);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolDays, setNewSchoolDays] = useState(0);
  const [newSchoolPaid, setNewSchoolPaid] = useState(false);

  // --- Paid-Rate Selector State (for Received & Deductions) ---
  type PaymentPreset = 'unpaid' | 'full' | 'customRate' | 'manual';
  const [paymentPreset, setPaymentPreset] = useState<PaymentPreset>('unpaid');
  const [changeBasic, setChangeBasic] = useState(false);
  const [changeDa, setChangeDa] = useState(false);
  const [changeHra, setChangeHra] = useState(false);
  const [changeMedical, setChangeMedical] = useState(false);
  const [changeServiceTax, setChangeServiceTax] = useState(false);
  const [paidBasicRate, setPaidBasicRate] = useState(0);
  const [paidDaPercent, setPaidDaPercent] = useState(0);
  const [paidHraType, setPaidHraType] = useState<HraType>('percent');
  const [paidHraValue, setPaidHraValue] = useState(0);
  const [paidMedicalRate, setPaidMedicalRate] = useState(0);
  const [paidServiceTax, setPaidServiceTax] = useState(0);
  const [autoCalcDeduction, setAutoCalcDeduction] = useState(true);

  // --- Mode 2: Receipt State ---
  const [receiptType, setReceiptType] = useState<ReceiptType>('DA Remaining');
  const [receiptSession, setReceiptSession] = useState<SessionId>(initialSession);
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [allocMap, setAllocMap] = useState<Record<string, AllocItem>>({});
  const [receiptDate, setReceiptDate] = useState('');
  const [receiptBillNo, setReceiptBillNo] = useState('');
  const [receiptRemarks, setReceiptRemarks] = useState('');

  const hydrateMonthFields = (key: string) => {
    const row = allRowsMap[key];
    if (!row) return;
    const rule = !row.isPersisted
      ? getEffectiveRateRule(key, rateRules, daChartEntries)
      : null;
    const effBasic = rule ? rule.basicPay : row.baseMonthlyPay;
    const effDa = rule ? rule.daPercent : row.daPercent;
    const effHraType = rule ? rule.hraType : row.hraType;
    const effHraVal = rule ? rule.hraValue : row.hraValue;
    const effMed = rule ? rule.medicalAllowance : row.medicalAllowance;
    const isSep = key.endsWith('-09');
    const effServiceTax = rule
      ? isSep
        ? rule.serviceTaxSeptember
        : 0
      : row.serviceTaxDeduction;

    setTotalDaysInMonth(row.totalDaysInMonth);
    setWorkingDays(row.workingDays);
    setLwpDays(row.lwpDays);
    setBaseMonthlyPay(effBasic);
    setDaPercent(effDa);
    setHraType(effHraType);
    setHraValue(effHraVal);
    setMedicalAllowance(rule ? rule.medicalAllowance : row.medicalAllowance);
    setNpsPercent(rule ? rule.npsPercent : row.npsPercent);
    setGisDeduction(rule ? rule.gisDeduction : row.gisDeduction);
    setServiceTaxDeduction(effServiceTax);
    setBasicReceived(row.basicReceived);
    setDaReceived(row.daReceived);
    setHraReceived(row.hraReceived);
    setMedicalReceived(row.medicalReceived);
    setDeductionReceived(row.deductionReceived);
    setBillNo(row.billNo);
    setPaidDate(row.paidDate);
    setRemarks(row.remarks);
    setIsLocked(row.isLocked);

    const ts: TransferSplit | undefined = row.transferSplit;
    setIsTransferMonth(Boolean(ts?.isTransferMonth));
    setPrevSchoolName(ts?.prevSchoolName ?? '');
    setPrevSchoolDays(ts?.prevSchoolDays ?? 0);
    setPrevSchoolPaid(ts?.prevSchoolPaid ?? true);
    setNewSchoolName(ts?.newSchoolName ?? '');
    setNewSchoolDays(ts?.newSchoolDays ?? 0);
    setNewSchoolPaid(ts?.newSchoolPaid ?? false);

    // Initialize Paid-Rate selector state safely without overwriting saved values
    setPaidBasicRate(effBasic);
    setPaidDaPercent(effDa);
    setPaidHraType(effHraType);
    setPaidHraValue(effHraVal);
    setPaidMedicalRate(effMed);
    setPaidServiceTax(effServiceTax);
    setChangeBasic(false);
    setChangeDa(false);
    setChangeHra(false);
    setChangeMedical(false);
    setChangeServiceTax(false);
    setAutoCalcDeduction(true);

    if (
      !row.isPersisted ||
      (row.basicReceived === 0 &&
        row.daReceived === 0 &&
        row.hraReceived === 0 &&
        row.medicalReceived === 0 &&
        row.deductionReceived === 0)
    ) {
      setPaymentPreset('unpaid');
    } else if (
      row.totalDue > 0 &&
      row.basicReceived === row.basicDue &&
      row.daReceived === row.daDue &&
      row.hraReceived === row.hraDue &&
      row.medicalReceived === row.medicalDue &&
      row.deductionReceived === row.totalDeductionDue
    ) {
      setPaymentPreset('full');
    } else {
      setPaymentPreset('manual');
    }
  };

  const buildDefaultAlloc = (r: ComputedMonthRow | undefined, type: ReceiptType): AllocItem => {
    if (!r) return { basic: 0, da: 0, hra: 0, medical: 0, deduction: 0 };
    const b =
      type === 'Regular Salary' || type === 'Basic Arrear' ? Math.max(0, r.basicPending) : 0;
    const d =
      type === 'Regular Salary' || type === 'DA Remaining' ? Math.max(0, r.daPending) : 0;
    const h =
      type === 'Regular Salary' || type === 'HRA Remaining' ? Math.max(0, r.hraPending) : 0;
    const m = type === 'Regular Salary' ? Math.max(0, r.medicalPending) : 0;
    const ded =
      type === 'Regular Salary'
        ? Math.max(0, r.deductionPending)
        : type === 'Basic Arrear' || type === 'DA Remaining'
        ? Math.round((b + d) * (r.npsPercent / 100))
        : 0;
    return { basic: b, da: d, hra: h, medical: m, deduction: ded };
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setMode(initialMode);
    const targetKey = initialMonthKey || allSlots[0]?.monthKey || '2023-04';
    setMonthKey(targetKey);
    hydrateMonthFields(targetKey);

    setReceiptType(initialReceiptType);
    setReceiptSession(initialSession);
    if (initialMonthKey && allRowsMap[initialMonthKey]) {
      const r = allRowsMap[initialMonthKey];
      setSelectedMonths([initialMonthKey]);
      setAllocMap({
        [initialMonthKey]: buildDefaultAlloc(r, initialReceiptType),
      });
    } else if (initialMode === 'receipt') {
      const slots = getMonthsForSession(initialSession);
      const pendingKeys = slots
        .map((s) => allRowsMap[s.monthKey])
        .filter((r): r is ComputedMonthRow => {
          if (!r) return false;
          if (initialReceiptType === 'Basic Arrear') return r.basicPending > 0;
          if (initialReceiptType === 'DA Remaining') return r.daPending > 0;
          if (initialReceiptType === 'HRA Remaining') return r.hraPending > 0;
          return r.netArrear > 0;
        })
        .map((r) => r.monthKey);

      const nextAlloc: Record<string, AllocItem> = {};
      for (const k of pendingKeys) {
        nextAlloc[k] = buildDefaultAlloc(allRowsMap[k], initialReceiptType);
      }
      setSelectedMonths(pendingKeys);
      setAllocMap(nextAlloc);
    } else {
      setSelectedMonths([]);
      setAllocMap({});
    }
    setReceiptBillNo('');
    setReceiptRemarks('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialMode, initialReceiptType, initialMonthKey, initialSession]);

  const handleSelectMonthChange = (newKey: string) => {
    setMonthKey(newKey);
    hydrateMonthFields(newKey);
  };

  const handleApplyEffectiveRate = () => {
    const rule = getEffectiveRateRule(monthKey, rateRules, daChartEntries);
    const isSep = monthKey.endsWith('-09');
    setBaseMonthlyPay(rule?.basicPay ?? 0);
    setDaPercent(rule?.daPercent ?? 0);
    setHraType(rule?.hraType ?? 'percent');
    setHraValue(rule?.hraValue ?? 0);
    setMedicalAllowance(rule?.medicalAllowance ?? 0);
    setNpsPercent(rule?.npsPercent ?? 0);
    setGisDeduction(rule?.gisDeduction ?? 0);
    setServiceTaxDeduction(isSep ? (rule?.serviceTaxSeptember ?? 0) : 0);
  };

  const handleLwpChange = (val: number) => {
    const clampedLwp = Math.max(0, Math.min(totalDaysInMonth, Math.round(val || 0)));
    setLwpDays(clampedLwp);
    setWorkingDays(Math.max(0, totalDaysInMonth - clampedLwp));
  };

  const handleWorkingChange = (val: number) => {
    const clampedWork = Math.max(0, Math.min(totalDaysInMonth, Math.round(val || 0)));
    setWorkingDays(clampedWork);
    setLwpDays(Math.max(0, totalDaysInMonth - clampedWork));
  };

  const calculatedDues = useMemo(
    () =>
      calculateComponentDues({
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
      }),
    [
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
    ]
  );

  const knownBasicPresets = useMemo(() => {
    const vals = new Set<number>();
    if (baseMonthlyPay > 0) vals.add(baseMonthlyPay);
    for (const r of rateRules) {
      if (r.basicPay > 0) vals.add(r.basicPay);
    }
    return [...vals].sort((a, b) => a - b);
  }, [baseMonthlyPay, rateRules]);

  const knownDaPresets = useMemo(() => {
    const vals = new Set<number>();
    if (daPercent > 0) vals.add(daPercent);
    for (const r of rateRules) {
      if ((r.ruleScope ?? 'full') === 'full' && r.daPercent >= 0) vals.add(r.daPercent);
    }
    for (const d of daChartEntries) {
      if (d.daPercent >= 0) vals.add(d.daPercent);
    }
    return [...vals].sort((a, b) => a - b);
  }, [daPercent, rateRules, daChartEntries]);

  // Auto-calculate Received Earnings & NPS/GIS Deductions when Full Expected or Changed Basic/DA/HRA is active
  useEffect(() => {
    if (!isOpen || mode !== 'month') return;
    if (paymentPreset === 'manual') return;

    if (paymentPreset === 'unpaid') {
      setBasicReceived(0);
      setDaReceived(0);
      setHraReceived(0);
      setMedicalReceived(0);
      setDeductionReceived(0);
      return;
    }

    const effectivePaidDays = isTransferMonth
      ? Math.min(
          totalDaysInMonth,
          (prevSchoolPaid ? prevSchoolDays : 0) + (newSchoolPaid ? newSchoolDays : 0)
        )
      : workingDays;

    if (effectivePaidDays <= 0) {
      setBasicReceived(0);
      setDaReceived(0);
      setHraReceived(0);
      setMedicalReceived(0);
      setDeductionReceived(0);
      return;
    }

    const effBasic = paymentPreset === 'customRate' && changeBasic ? paidBasicRate : baseMonthlyPay;
    const effDa = paymentPreset === 'customRate' && changeDa ? paidDaPercent : daPercent;
    const effHraType = paymentPreset === 'customRate' && changeHra ? paidHraType : hraType;
    const effHraVal = paymentPreset === 'customRate' && changeHra ? paidHraValue : hraValue;
    const effMed =
      paymentPreset === 'customRate' && changeMedical ? paidMedicalRate : medicalAllowance;
    const effServiceTax =
      paymentPreset === 'customRate' && changeServiceTax
        ? paidServiceTax
        : serviceTaxDeduction;

    const paidCalc = calculateComponentDues({
      totalDaysInMonth,
      workingDays: effectivePaidDays,
      baseMonthlyPay: effBasic,
      daPercent: effDa,
      hraType: effHraType,
      hraValue: effHraVal,
      medicalAllowance: effMed,
      npsPercent: autoCalcDeduction ? npsPercent : 0,
      gisDeduction: autoCalcDeduction ? gisDeduction : 0,
      serviceTaxDeduction: autoCalcDeduction ? effServiceTax : 0,
    });

    setBasicReceived(paidCalc.basicDue);
    setDaReceived(paidCalc.daDue);
    setHraReceived(paidCalc.hraDue);
    setMedicalReceived(paidCalc.medicalDue);
    if (autoCalcDeduction) {
      setDeductionReceived(paidCalc.totalDeductionDue);
    }
  }, [
    isOpen,
    mode,
    paymentPreset,
    isTransferMonth,
    prevSchoolDays,
    prevSchoolPaid,
    newSchoolDays,
    newSchoolPaid,
    changeBasic,
    changeDa,
    changeHra,
    changeMedical,
    changeServiceTax,
    paidBasicRate,
    paidDaPercent,
    paidHraType,
    paidHraValue,
    paidMedicalRate,
    paidServiceTax,
    autoCalcDeduction,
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
  ]);

  const handleSelectPaymentPreset = (preset: 'unpaid' | 'full' | 'customRate') => {
    if (preset === 'customRate' && paymentPreset !== 'customRate') {
      if (!changeBasic) setPaidBasicRate(baseMonthlyPay);
      if (!changeDa) setPaidDaPercent(daPercent);
      if (!changeHra) {
        setPaidHraType(hraType);
        setPaidHraValue(hraValue);
      }
      if (!changeMedical) setPaidMedicalRate(medicalAllowance);
      if (!changeServiceTax) setPaidServiceTax(serviceTaxDeduction);
    }
    setPaymentPreset(preset);
  };

  const grossReceivedPreview =
    (basicReceived || 0) + (daReceived || 0) + (hraReceived || 0) + (medicalReceived || 0);
  const netReceivedPreview = Math.max(0, grossReceivedPreview - (deductionReceived || 0));
  const netArrearPreview = calculatedDues.netPayableDue - netReceivedPreview;

  const sessionMonthSlots = useMemo(
    () => getMonthsForSession(receiptSession),
    [receiptSession]
  );

  const toggleReceiptMonth = (key: string) => {
    setSelectedMonths((prev) => {
      if (prev.includes(key)) {
        return prev.filter((k) => k !== key);
      }
      const r = allRowsMap[key];
      setAllocMap((curr) => ({
        ...curr,
        [key]: curr[key] ?? buildDefaultAlloc(r, receiptType),
      }));
      return [...prev, key].sort();
    });
  };

  const handleSelectPendingMonths = () => {
    const pendingKeys = sessionMonthSlots
      .map((s) => allRowsMap[s.monthKey])
      .filter((r): r is ComputedMonthRow => {
        if (!r) return false;
        if (receiptType === 'Basic Arrear') return r.basicPending > 0;
        if (receiptType === 'DA Remaining') return r.daPending > 0;
        if (receiptType === 'HRA Remaining') return r.hraPending > 0;
        return r.netArrear > 0;
      })
      .map((r) => r.monthKey);

    setSelectedMonths(pendingKeys);
    const nextAlloc: Record<string, AllocItem> = {};
    for (const key of pendingKeys) {
      nextAlloc[key] = buildDefaultAlloc(allRowsMap[key], receiptType);
    }
    setAllocMap(nextAlloc);
  };

  const handleAutoFillPending = () => {
    const nextAlloc: Record<string, AllocItem> = { ...allocMap };
    for (const key of selectedMonths) {
      nextAlloc[key] = buildDefaultAlloc(allRowsMap[key], receiptType);
    }
    setAllocMap(nextAlloc);
  };

  const updateAllocValue = (key: string, field: keyof AllocItem, val: number) => {
    setAllocMap((prev) => ({
      ...prev,
      [key]: {
        basic: prev[key]?.basic ?? 0,
        da: prev[key]?.da ?? 0,
        hra: prev[key]?.hra ?? 0,
        medical: prev[key]?.medical ?? 0,
        deduction: prev[key]?.deduction ?? 0,
        [field]: Math.max(0, Math.round(val || 0)),
      },
    }));
  };

  const receiptTotal = useMemo(() => {
    return selectedMonths.reduce((sum, key) => {
      const item = allocMap[key] ?? { basic: 0, da: 0, hra: 0, medical: 0, deduction: 0 };
      const b = receiptType === 'Regular Salary' || receiptType === 'Basic Arrear' ? item.basic : 0;
      const d = receiptType === 'Regular Salary' || receiptType === 'DA Remaining' ? item.da : 0;
      const h = receiptType === 'Regular Salary' || receiptType === 'HRA Remaining' ? item.hra : 0;
      const m = receiptType === 'Regular Salary' ? item.medical : 0;
      const ded =
        receiptType === 'Regular Salary' ||
        receiptType === 'Basic Arrear' ||
        receiptType === 'DA Remaining'
          ? item.deduction
          : 0;
      return sum + Math.max(0, b + d + h + m - ded);
    }, 0);
  }, [selectedMonths, allocMap, receiptType]);

  if (!isOpen) return null;

  const handleSubmitMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const row = allRowsMap[monthKey];
      await onSaveMonth(
        {
          monthKey,
          session: row?.session ?? '2023-24',
          totalDaysInMonth,
          workingDays,
          lwpDays,
          baseMonthlyPay,
          daPercent,
          hraType,
          hraValue,
          medicalAllowance,
          npsPercent,
          gisDeduction,
          serviceTaxDeduction,
          basicDue: calculatedDues.basicDue,
          daDue: calculatedDues.daDue,
          hraDue: calculatedDues.hraDue,
          medicalDue: calculatedDues.medicalDue,
          npsDeductionDue: calculatedDues.npsDeductionDue,
          gisDeductionDue: calculatedDues.gisDeductionDue,
          serviceTaxDeductionDue: calculatedDues.serviceTaxDeductionDue,
          basicReceived,
          daReceived,
          hraReceived,
          medicalReceived,
          deductionReceived,
          billNo,
          paidDate,
          remarks,
          isLocked,
          transferSplit: isTransferMonth
            ? {
                isTransferMonth: true,
                prevSchoolName,
                prevSchoolDays,
                prevSchoolPaid,
                newSchoolName,
                newSchoolDays,
                newSchoolPaid,
              }
            : undefined,
        },
        Boolean(savedMonthsMap[monthKey])
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save month entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedMonths.length === 0) {
      setError('Select at least one month for this receipt.');
      return;
    }
    if (receiptTotal <= 0) {
      setError('Enter a net receipt amount greater than ₹0.');
      return;
    }

    setSaving(true);
    try {
      const allocations: ReceiptAllocationInput[] = selectedMonths.map((key) => {
        const r = allRowsMap[key];
        const entry = allocMap[key] ?? { basic: 0, da: 0, hra: 0, medical: 0, deduction: 0 };
        const rule = !r.isPersisted
          ? getEffectiveRateRule(key, rateRules, daChartEntries)
          : null;
        const basePay = rule ? rule.basicPay : r.baseMonthlyPay;
        const daPct = rule ? rule.daPercent : r.daPercent;
        const hraTp = rule ? rule.hraType : r.hraType;
        const hraVal = rule ? rule.hraValue : r.hraValue;
        const medVal = rule ? rule.medicalAllowance : r.medicalAllowance;
        const npsVal = rule ? rule.npsPercent : r.npsPercent;
        const gisVal = rule ? rule.gisDeduction : r.gisDeduction;
        const taxVal = rule
          ? key.endsWith('-09')
            ? rule.serviceTaxSeptember
            : 0
          : r.serviceTaxDeduction;

        const computed = rule
          ? calculateComponentDues({
              totalDaysInMonth: r.totalDaysInMonth,
              workingDays: r.workingDays,
              baseMonthlyPay: basePay,
              daPercent: daPct,
              hraType: hraTp,
              hraValue: hraVal,
              medicalAllowance: medVal,
              npsPercent: npsVal,
              gisDeduction: gisVal,
              serviceTaxDeduction: taxVal,
            })
          : {
              basicDue: r.basicDue,
              daDue: r.daDue,
              hraDue: r.hraDue,
              medicalDue: r.medicalDue,
              npsDeductionDue: r.npsDeductionDue,
              gisDeductionDue: r.gisDeductionDue,
              serviceTaxDeductionDue: r.serviceTaxDeductionDue,
            };

        const addBasic =
          receiptType === 'Regular Salary' || receiptType === 'Basic Arrear' ? entry.basic : 0;
        const addDa =
          receiptType === 'Regular Salary' || receiptType === 'DA Remaining' ? entry.da : 0;
        const addHra =
          receiptType === 'Regular Salary' || receiptType === 'HRA Remaining' ? entry.hra : 0;
        const addMedical = receiptType === 'Regular Salary' ? entry.medical : 0;
        const addDeduction =
          receiptType === 'Regular Salary' ||
          receiptType === 'Basic Arrear' ||
          receiptType === 'DA Remaining'
            ? entry.deduction
            : 0;

        return {
          monthKey: key,
          totalDaysInMonth: r.totalDaysInMonth,
          workingDays: r.workingDays,
          lwpDays: r.lwpDays,
          baseMonthlyPay: basePay,
          daPercent: daPct,
          hraType: hraTp,
          hraValue: hraVal,
          medicalAllowance: medVal,
          npsPercent: npsVal,
          gisDeduction: gisVal,
          serviceTaxDeduction: taxVal,
          basicDue: computed.basicDue,
          daDue: computed.daDue,
          hraDue: computed.hraDue,
          medicalDue: computed.medicalDue,
          npsDeductionDue: computed.npsDeductionDue,
          gisDeductionDue: computed.gisDeductionDue,
          serviceTaxDeductionDue: computed.serviceTaxDeductionDue,
          currentBasicReceived: r.basicReceived,
          currentDaReceived: r.daReceived,
          currentHraReceived: r.hraReceived,
          currentMedicalReceived: r.medicalReceived,
          currentDeductionReceived: r.deductionReceived,
          addBasic,
          addDa,
          addHra,
          addMedical,
          addDeduction,
          existingBillNo: r.billNo,
          existingPaidDate: r.paidDate,
          existingRemarks: r.remarks,
          existsInDb: Boolean(savedMonthsMap[key]),
        };
      });

      await onSaveReceipt({
        receiptType,
        receiptDate,
        billNo: receiptBillNo,
        remarks: receiptRemarks,
        allocations,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record receipt.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Grab handle on mobile */}
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-2.5" />

        {/* Header & Mode Switch */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('month')}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'month'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Absentee / Salary
            </button>
            <button
              type="button"
              onClick={() => setMode('receipt')}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'receipt'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Record Receipt / Arrear
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
            {error}
          </div>
        )}

        {mode === 'month' ? (
          <form onSubmit={handleSubmitMonth} className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Month Picker & Rate Sync */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Select Month &amp; Session
                </label>
                <select
                  value={monthKey}
                  onChange={(e) => handleSelectMonthChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                >
                  {allSlots.map((slot) => (
                    <option key={slot.monthKey} value={slot.monthKey}>
                      {slot.monthLabel} ({slot.session})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleApplyEffectiveRate}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset to Date-Effective Rate</span>
                </button>
              </div>
            </div>

            {/* Absentee / Working / LWP Days */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Total Days
                </label>
                <input
                  type="number"
                  min={28}
                  max={31}
                  value={totalDaysInMonth}
                  onChange={(e) => {
                    const tot = Math.max(28, Math.min(31, Number(e.target.value) || 30));
                    setTotalDaysInMonth(tot);
                    if (isTransferMonth) {
                      const combined = Math.min(tot, prevSchoolDays + newSchoolDays);
                      setWorkingDays(combined);
                      setLwpDays(Math.max(0, tot - combined));
                    } else {
                      setWorkingDays(Math.max(0, tot - lwpDays));
                    }
                  }}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Working Days
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalDaysInMonth}
                  value={workingDays}
                  disabled={isTransferMonth}
                  onChange={(e) => handleWorkingChange(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  LWP / Gap Days
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalDaysInMonth}
                  value={lwpDays}
                  disabled={isTransferMonth}
                  onChange={(e) => handleLwpChange(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>
            </div>

            {/* Transfer Month (2-School Split) Section */}
            <div className="bg-blue-50/50 border border-blue-200/80 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTransferMonth}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setIsTransferMonth(next);
                      if (next) {
                        const combined = Math.min(totalDaysInMonth, prevSchoolDays + newSchoolDays);
                        setWorkingDays(combined);
                        setLwpDays(Math.max(0, totalDaysInMonth - combined));
                        if (paymentPreset === 'unpaid') setPaymentPreset('full');
                      }
                    }}
                    className="rounded border-slate-300 text-[#1D4ED8]"
                  />
                  <span>Transfer Month (2-School Split: Old School + New School)</span>
                </label>
                {isTransferMonth && (
                  <span className="text-[11px] font-mono-num font-semibold text-[#1D4ED8]">
                    Paid: {(prevSchoolPaid ? prevSchoolDays : 0) + (newSchoolPaid ? newSchoolDays : 0)}d · Unpaid:{' '}
                    {(!prevSchoolPaid ? prevSchoolDays : 0) + (!newSchoolPaid ? newSchoolDays : 0)}d
                  </span>
                )}
              </div>

              {isTransferMonth && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Previous School */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">1. Previous School</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPrevSchoolPaid((v) => !v);
                          if (paymentPreset === 'unpaid' || paymentPreset === 'manual') {
                            setPaymentPreset('full');
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                          prevSchoolPaid
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {prevSchoolPaid ? '✓ Paid' : 'Unpaid'}
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={80}
                      value={prevSchoolName}
                      onChange={(e) => setPrevSchoolName(e.target.value)}
                      placeholder="Old School Name (Optional)"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] text-slate-600">Days Worked:</label>
                      <input
                        type="number"
                        min={0}
                        max={totalDaysInMonth}
                        value={prevSchoolDays}
                        onChange={(e) => {
                          const d = Math.max(0, Math.min(totalDaysInMonth, Math.round(Number(e.target.value) || 0)));
                          setPrevSchoolDays(d);
                          const combined = Math.min(totalDaysInMonth, d + newSchoolDays);
                          setWorkingDays(combined);
                          setLwpDays(Math.max(0, totalDaysInMonth - combined));
                          if (paymentPreset === 'unpaid' || paymentPreset === 'manual') {
                            setPaymentPreset('full');
                          }
                        }}
                        className="w-24 px-2.5 py-1.5 text-xs font-mono-num border border-slate-200 rounded-lg text-right"
                      />
                    </div>
                    <div className="text-[11px] text-slate-500 flex justify-between pt-1 border-t border-slate-100">
                      <span>Old School Gross:</span>
                      <strong className="font-mono-num text-slate-800">
                        {formatINR(
                          calculateComponentDues({
                            totalDaysInMonth,
                            workingDays: Math.min(totalDaysInMonth, prevSchoolDays),
                            baseMonthlyPay,
                            daPercent,
                            hraType,
                            hraValue,
                            medicalAllowance,
                          }).grossDue
                        )}
                      </strong>
                    </div>
                  </div>

                  {/* New / Current School */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">2. New / Current School</span>
                      <button
                        type="button"
                        onClick={() => {
                          setNewSchoolPaid((v) => !v);
                          if (paymentPreset === 'unpaid' || paymentPreset === 'manual') {
                            setPaymentPreset('full');
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                          newSchoolPaid
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {newSchoolPaid ? '✓ Paid' : 'Unpaid'}
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={80}
                      value={newSchoolName}
                      onChange={(e) => setNewSchoolName(e.target.value)}
                      placeholder="New School Name (Optional)"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] text-slate-600">Days Worked:</label>
                      <input
                        type="number"
                        min={0}
                        max={totalDaysInMonth}
                        value={newSchoolDays}
                        onChange={(e) => {
                          const d = Math.max(0, Math.min(totalDaysInMonth, Math.round(Number(e.target.value) || 0)));
                          setNewSchoolDays(d);
                          const combined = Math.min(totalDaysInMonth, prevSchoolDays + d);
                          setWorkingDays(combined);
                          setLwpDays(Math.max(0, totalDaysInMonth - combined));
                          if (paymentPreset === 'unpaid' || paymentPreset === 'manual') {
                            setPaymentPreset('full');
                          }
                        }}
                        className="w-24 px-2.5 py-1.5 text-xs font-mono-num border border-slate-200 rounded-lg text-right"
                      />
                    </div>
                    <div className="text-[11px] text-slate-500 flex justify-between pt-1 border-t border-slate-100">
                      <span>New School Gross:</span>
                      <strong className="font-mono-num text-amber-700">
                        {formatINR(
                          calculateComponentDues({
                            totalDaysInMonth,
                            workingDays: Math.min(totalDaysInMonth, newSchoolDays),
                            baseMonthlyPay,
                            daPercent,
                            hraType,
                            hraValue,
                            medicalAllowance,
                          }).grossDue
                        )}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pay / DA % / HRA / Medical / NPS / GIS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Monthly Basic (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={baseMonthlyPay}
                  onChange={(e) => setBaseMonthlyPay(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  DA Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={daPercent}
                  onChange={(e) => setDaPercent(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  HRA Rule
                </label>
                <select
                  value={hraType}
                  onChange={(e) => setHraType(e.target.value as HraType)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  <option value="percent">% of Basic</option>
                  <option value="fixed">Fixed ₹</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  HRA {hraType === 'percent' ? '(%)' : '(₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={hraValue}
                  onChange={(e) => setHraValue(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Medical (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={medicalAllowance}
                  onChange={(e) => setMedicalAllowance(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NPS (% Basic+DA)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={npsPercent}
                  onChange={(e) => setNpsPercent(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  GIS (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={gisDeduction}
                  onChange={(e) => setGisDeduction(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Service Tax (₹){monthKey.endsWith('-09') ? ' · Sep' : ''}
                </label>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={serviceTaxDeduction}
                  onChange={(e) => setServiceTaxDeduction(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            {/* Auto-Calculated Dues vs Received (with Basic/DA/HRA/Tax Change Selector) */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Earnings Received &amp; Deductions Cut
                </span>
                <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto">
                  {(
                    [
                      { id: 'unpaid', label: 'Unpaid (₹0)' },
                      { id: 'full', label: isTransferMonth ? 'Auto by Transfer' : 'Full Expected' },
                      { id: 'customRate', label: 'Change Basic / DA / HRA / Tax' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectPaymentPreset(opt.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        paymentPreset === opt.id
                          ? 'bg-[#1D4ED8] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {paymentPreset === 'customRate' && (
                <div className="bg-white border border-blue-200 rounded-xl p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700">
                      Select which component changed in actual payment (others stay as Expected):
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoCalcDeduction}
                        onChange={(e) => setAutoCalcDeduction(e.target.checked)}
                        className="rounded border-slate-300 text-[#1D4ED8]"
                      />
                      <span>
                        Auto-calc NPS ({npsPercent}%), GIS (₹{gisDeduction}) &amp; S.Tax (₹
                        {changeServiceTax ? paidServiceTax : serviceTaxDeduction})
                      </span>
                    </label>
                  </div>

                  {/* Toggle Pills */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!changeBasic) setPaidBasicRate(baseMonthlyPay);
                        setChangeBasic((v) => !v);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        changeBasic
                          ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {changeBasic ? '✓ Basic Changed' : '+ Basic Pay'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!changeDa) setPaidDaPercent(daPercent);
                        setChangeDa((v) => !v);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        changeDa
                          ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {changeDa ? '✓ DA % Changed' : '+ DA %'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!changeHra) {
                          setPaidHraType(hraType);
                          setPaidHraValue(hraValue);
                        }
                        setChangeHra((v) => !v);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        changeHra
                          ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {changeHra ? '✓ HRA Changed' : '+ HRA'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!changeMedical) setPaidMedicalRate(medicalAllowance);
                        setChangeMedical((v) => !v);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        changeMedical
                          ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {changeMedical ? '✓ Medical Changed' : '+ Medical'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!changeServiceTax) setPaidServiceTax(serviceTaxDeduction);
                        setChangeServiceTax((v) => !v);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        changeServiceTax
                          ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {changeServiceTax ? '✓ Service Tax Changed' : '+ Service Tax'}
                    </button>
                  </div>

                  {/* Inputs for Selected Changed Components */}
                  {(changeBasic || changeDa || changeHra || changeMedical || changeServiceTax) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {changeBasic && (
                        <div className="bg-slate-50 rounded-lg p-2.5 space-y-1.5">
                          <label className="block text-[11px] font-medium text-slate-700">
                            Paid Basic Pay (₹) <span className="text-slate-400">(Exp: {formatINR(baseMonthlyPay)})</span>
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={500000}
                            value={paidBasicRate}
                            onChange={(e) => setPaidBasicRate(Number(e.target.value) || 0)}
                            className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                          />
                          {knownBasicPresets.length > 1 && (
                            <div className="flex flex-wrap gap-1">
                              {knownBasicPresets.map((val) => (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() => setPaidBasicRate(val)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-mono-num cursor-pointer ${
                                    paidBasicRate === val
                                      ? 'bg-[#1D4ED8] text-white'
                                      : 'bg-white border border-slate-200 text-slate-600'
                                  }`}
                                >
                                  {formatINR(val)}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {changeDa && (
                        <div className="bg-slate-50 rounded-lg p-2.5 space-y-1.5">
                          <label className="block text-[11px] font-medium text-slate-700">
                            Paid DA Rate (%) <span className="text-slate-400">(Exp: {daPercent}%)</span>
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={200}
                            value={paidDaPercent}
                            onChange={(e) => setPaidDaPercent(Number(e.target.value) || 0)}
                            className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                          />
                          {knownDaPresets.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {knownDaPresets.map((pct) => (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() => setPaidDaPercent(pct)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-mono-num cursor-pointer ${
                                    paidDaPercent === pct
                                      ? 'bg-[#1D4ED8] text-white'
                                      : 'bg-white border border-slate-200 text-slate-600'
                                  }`}
                                >
                                  {pct}%
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {changeHra && (
                        <div className="bg-slate-50 rounded-lg p-2.5 space-y-1.5">
                          <label className="block text-[11px] font-medium text-slate-700">
                            Paid HRA ({paidHraType === 'percent' ? '%' : '₹'})
                          </label>
                          <div className="flex gap-2">
                            <select
                              value={paidHraType}
                              onChange={(e) => setPaidHraType(e.target.value as HraType)}
                              className="px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                            >
                              <option value="percent">% of Basic</option>
                              <option value="fixed">Fixed ₹</option>
                            </select>
                            <input
                              type="number"
                              min={0}
                              max={100000}
                              value={paidHraValue}
                              onChange={(e) => setPaidHraValue(Number(e.target.value) || 0)}
                              className="flex-1 min-w-0 px-2.5 py-1.5 text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                            />
                          </div>
                        </div>
                      )}

                      {changeMedical && (
                        <div className="bg-slate-50 rounded-lg p-2.5 space-y-1.5">
                          <label className="block text-[11px] font-medium text-slate-700">
                            Paid Medical (₹) <span className="text-slate-400">(Exp: {formatINR(medicalAllowance)})</span>
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            value={paidMedicalRate}
                            onChange={(e) => setPaidMedicalRate(Number(e.target.value) || 0)}
                            className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                          />
                        </div>
                      )}

                      {changeServiceTax && (
                        <div className="bg-slate-50 rounded-lg p-2.5 space-y-1.5">
                          <label className="block text-[11px] font-medium text-slate-700">
                            Paid Service Tax Cut (₹) <span className="text-slate-400">(Exp: {formatINR(serviceTaxDeduction)})</span>
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            value={paidServiceTax}
                            onChange={(e) => setPaidServiceTax(Number(e.target.value) || 0)}
                            className="w-full px-2.5 py-1.5 text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                    <span>Basic Rec</span>
                    <span className="font-mono-num">{formatINR(calculatedDues.basicDue)}</span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    value={basicReceived}
                    onChange={(e) => {
                      setPaymentPreset('manual');
                      setBasicReceived(Number(e.target.value) || 0);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs sm:text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                    <span>DA Rec</span>
                    <span className="font-mono-num">{formatINR(calculatedDues.daDue)}</span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    value={daReceived}
                    onChange={(e) => {
                      setPaymentPreset('manual');
                      setDaReceived(Number(e.target.value) || 0);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs sm:text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                    <span>HRA Rec</span>
                    <span className="font-mono-num">{formatINR(calculatedDues.hraDue)}</span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={200000}
                    value={hraReceived}
                    onChange={(e) => {
                      setPaymentPreset('manual');
                      setHraReceived(Number(e.target.value) || 0);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs sm:text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                    <span>Med Rec</span>
                    <span className="font-mono-num">{formatINR(calculatedDues.medicalDue)}</span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={medicalReceived}
                    onChange={(e) => {
                      setPaymentPreset('manual');
                      setMedicalReceived(Number(e.target.value) || 0);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs sm:text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-red-700 mb-1">
                    <span>Ded Cut</span>
                    <span className="font-mono-num">
                      -{formatINR(calculatedDues.totalDeductionDue)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={300000}
                    value={deductionReceived}
                    onChange={(e) => {
                      setPaymentPreset('manual');
                      setDeductionReceived(Number(e.target.value) || 0);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs sm:text-sm font-mono-num bg-white border border-red-200 rounded-lg text-red-700"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
                <span>
                  Gross: <strong className="font-mono-num">{formatINR(calculatedDues.grossDue)}</strong>
                </span>
                <span className="text-red-700">
                  NPS ({formatINR(calculatedDues.npsDeductionDue)}) + GIS ({formatINR(calculatedDues.gisDeductionDue)})
                  {calculatedDues.serviceTaxDeductionDue > 0
                    ? ` + S.Tax (${formatINR(calculatedDues.serviceTaxDeductionDue)})`
                    : ''}
                  :{' '}
                  <strong className="font-mono-num">−{formatINR(calculatedDues.totalDeductionDue)}</strong>
                </span>
                <span>
                  Net Due: <strong className="font-mono-num">{formatINR(calculatedDues.netPayableDue)}</strong>
                </span>
                <span>
                  Net Rec: <strong className="font-mono-num text-emerald-700">{formatINR(netReceivedPreview)}</strong>
                </span>
                <span>
                  Net Arrear: <strong className="font-mono-num text-amber-700">{formatINR(netArrearPreview)}</strong>
                </span>
              </div>
            </div>

            {/* Bill No, Date, Remarks */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bill / Voucher No.
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={billNo}
                  onChange={(e) => setBillNo(e.target.value)}
                  placeholder="e.g. TR-2024-045"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Remarks / Absentee Notes
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Absentee submitted; 4% DA diff pending"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsLocked((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer self-start ${
                  isLocked
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {isLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Month Locked (Protected from auto-updates)</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Unlocked (Auto-updates on future DA orders)</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-medium min-h-[44px] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving Month...' : 'Save Month Record'}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmitReceipt} className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Receipt Type Selection */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Receipt / Arrear Tag
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {RECEIPT_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setReceiptType(type)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-medium border text-center transition-colors min-h-[44px] cursor-pointer ${
                      receiptType === type
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Session & Quick Select Pending Months */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-700">Session:</label>
                <select
                  value={receiptSession}
                  onChange={(e) => setReceiptSession(e.target.value as SessionId)}
                  className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  {SESSIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectPendingMonths}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 cursor-pointer"
                >
                  Select Pending Months
                </button>
                {selectedMonths.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoFillPending}
                    className="px-3 py-1.5 rounded-lg bg-[#1E3A8A]/10 hover:bg-[#1E3A8A]/15 text-xs font-medium text-[#1E3A8A] cursor-pointer"
                  >
                    Auto-Fill Exact Pending
                  </button>
                )}
              </div>
            </div>

            {/* Multi-Month Selector Grid */}
            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">
                Select Months Covered ({selectedMonths.length} selected)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {sessionMonthSlots.map((slot) => {
                  const row = allRowsMap[slot.monthKey];
                  const isSelected = selectedMonths.includes(slot.monthKey);
                  const relevantPending =
                    receiptType === 'Basic Arrear'
                      ? row?.basicPending ?? 0
                      : receiptType === 'DA Remaining'
                      ? row?.daPending ?? 0
                      : receiptType === 'HRA Remaining'
                      ? row?.hraPending ?? 0
                      : row?.netArrear ?? 0;

                  return (
                    <button
                      key={slot.monthKey}
                      type="button"
                      onClick={() => toggleReceiptMonth(slot.monthKey)}
                      className={`p-2 rounded-xl border text-left transition-colors min-h-[54px] cursor-pointer ${
                        isSelected
                          ? 'border-[#1E3A8A] bg-[#1E3A8A]/5'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">
                          {slot.shortMonthLabel}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#1E3A8A]" />}
                      </div>
                      <div className="text-[11px] font-mono-num text-slate-500 mt-0.5">
                        Pend {formatINR(relevantPending)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Allocation Amounts per Selected Month */}
            {selectedMonths.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5 max-h-56 overflow-y-auto">
                <div className="text-xs font-semibold text-slate-700">
                  Amount Allocated per Month ({receiptType})
                </div>
                {selectedMonths.map((key) => {
                  const row = allRowsMap[key];
                  const entry = allocMap[key] ?? {
                    basic: 0,
                    da: 0,
                    hra: 0,
                    medical: 0,
                    deduction: 0,
                  };
                  return (
                    <div
                      key={key}
                      className="bg-white border border-slate-200 rounded-lg p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="text-xs font-semibold text-slate-900 min-w-[80px]">
                        {row?.monthLabel ?? key}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
                        {(receiptType === 'Regular Salary' || receiptType === 'Basic Arrear') && (
                          <label className="flex items-center gap-1 text-xs text-slate-600">
                            <span>Basic</span>
                            <input
                              type="number"
                              min={0}
                              max={500000}
                              value={entry.basic}
                              onChange={(e) =>
                                updateAllocValue(key, 'basic', Number(e.target.value))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono-num border border-slate-200 rounded-md"
                            />
                          </label>
                        )}
                        {(receiptType === 'Regular Salary' || receiptType === 'DA Remaining') && (
                          <label className="flex items-center gap-1 text-xs text-slate-600">
                            <span>DA</span>
                            <input
                              type="number"
                              min={0}
                              max={500000}
                              value={entry.da}
                              onChange={(e) =>
                                updateAllocValue(key, 'da', Number(e.target.value))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono-num border border-slate-200 rounded-md"
                            />
                          </label>
                        )}
                        {(receiptType === 'Regular Salary' || receiptType === 'HRA Remaining') && (
                          <label className="flex items-center gap-1 text-xs text-slate-600">
                            <span>HRA</span>
                            <input
                              type="number"
                              min={0}
                              max={200000}
                              value={entry.hra}
                              onChange={(e) =>
                                updateAllocValue(key, 'hra', Number(e.target.value))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono-num border border-slate-200 rounded-md"
                            />
                          </label>
                        )}
                        {receiptType === 'Regular Salary' && (
                          <label className="flex items-center gap-1 text-xs text-slate-600">
                            <span>Med</span>
                            <input
                              type="number"
                              min={0}
                              max={50000}
                              value={entry.medical}
                              onChange={(e) =>
                                updateAllocValue(key, 'medical', Number(e.target.value))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono-num border border-slate-200 rounded-md"
                            />
                          </label>
                        )}
                        {(receiptType === 'Regular Salary' ||
                          receiptType === 'Basic Arrear' ||
                          receiptType === 'DA Remaining') && (
                          <label className="flex items-center gap-1 text-xs text-red-700">
                            <span>Ded</span>
                            <input
                              type="number"
                              min={0}
                              max={300000}
                              value={entry.deduction}
                              onChange={(e) =>
                                updateAllocValue(key, 'deduction', Number(e.target.value))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono-num border border-red-200 rounded-md text-red-700"
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Receipt Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Receipt / Release Date
                </label>
                <input
                  type="date"
                  required
                  value={receiptDate}
                  onChange={(e) => setReceiptDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Treasury Bill / Voucher No.
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={receiptBillNo}
                  onChange={(e) => setReceiptBillNo(e.target.value)}
                  placeholder="e.g. AR-2024-118"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Receipt Remarks
              </label>
              <input
                type="text"
                maxLength={400}
                value={receiptRemarks}
                onChange={(e) => setReceiptRemarks(e.target.value)}
                placeholder="e.g. 4% DA remaining arrear Jul-Dec 2023 released"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <div>
                <div className="text-xs text-slate-500">Net Credited to Bank</div>
                <div className="text-lg font-bold font-mono-num text-emerald-700">
                  {formatINR(receiptTotal)}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-medium min-h-[44px] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Recording...' : 'Save Receipt'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
