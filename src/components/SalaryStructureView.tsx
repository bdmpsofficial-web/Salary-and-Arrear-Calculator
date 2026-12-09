import { useRef, useState } from 'react';
import { Calculator, CheckCircle2, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import type { DaChartEntry, HraType, RateRule, RuleScope } from '../types';
import {
  calculateComponentDues,
  formatHraRuleLabel,
  formatINR,
  getEffectiveRateRule,
} from '../utils/salaryMath';

interface SyncFeedback {
  message: string;
}

interface SalaryStructureViewProps {
  rateRules: RateRule[];
  daChartEntries: DaChartEntry[];
  hasSavedMonths: boolean;
  onSaveRateRule: (
    ruleId: string | null,
    rule: Omit<RateRule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    autoApplyFromEffective: boolean
  ) => { updatedCount: number; skippedLockedCount: number; additionalArrear: number };
  onDeleteRateRule: (ruleId: string) => void;
  onSyncMonthsWithRules: () => {
    updatedCount: number;
    skippedLockedCount: number;
    additionalArrear: number;
  };
}

export function SalaryStructureView({
  rateRules,
  daChartEntries,
  hasSavedMonths,
  onSaveRateRule,
  onDeleteRateRule,
  onSyncMonthsWithRules,
}: SalaryStructureViewProps) {
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleScope, setRuleScope] = useState<RuleScope>('full');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [basicPay, setBasicPay] = useState<string>('');
  const [daPercent, setDaPercent] = useState<string>('');
  const [hraType, setHraType] = useState<HraType>('percent');
  const [hraValue, setHraValue] = useState<string>('');
  const [medicalAllowance, setMedicalAllowance] = useState<string>('');
  const [npsPercent, setNpsPercent] = useState<string>('');
  const [gisDeduction, setGisDeduction] = useState<string>('');
  const [serviceTaxSeptember, setServiceTaxSeptember] = useState<string>('');
  const [note, setNote] = useState('');
  const [autoApply, setAutoApply] = useState(true);
  const [feedback, setFeedback] = useState<SyncFeedback | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const parsedBasic = Number(basicPay) || 0;
  const parsedDa = Number(daPercent) || 0;
  const parsedHra = Number(hraValue) || 0;
  const parsedMedical = Number(medicalAllowance) || 0;
  const parsedNps = Number(npsPercent) || 0;
  const parsedGis = Number(gisDeduction) || 0;
  const parsedServiceTax = Number(serviceTaxSeptember) || 0;

  // Preview effective combined net using timeline fallback for partial rules
  const currentCombined = effectiveFrom
    ? getEffectiveRateRule(effectiveFrom, rateRules, daChartEntries)
    : null;
  const previewBasic = ruleScope === 'hra' ? currentCombined?.basicPay ?? 0 : parsedBasic;
  const previewDa = ruleScope === 'full' ? parsedDa : currentCombined?.daPercent ?? 0;
  const previewHraType = ruleScope === 'basic' ? currentCombined?.hraType ?? 'percent' : hraType;
  const previewHraVal = ruleScope === 'basic' ? currentCombined?.hraValue ?? 0 : parsedHra;
  const previewMedical =
    ruleScope === 'full' ? parsedMedical : currentCombined?.medicalAllowance ?? 0;
  const previewNps = ruleScope === 'full' ? parsedNps : currentCombined?.npsPercent ?? 0;
  const previewGis = ruleScope === 'full' ? parsedGis : currentCombined?.gisDeduction ?? 0;
  const previewServiceTax =
    ruleScope === 'full' ? parsedServiceTax : currentCombined?.serviceTaxSeptember ?? 0;

  const previewDues = calculateComponentDues({
    totalDaysInMonth: 30,
    workingDays: 30,
    baseMonthlyPay: previewBasic,
    daPercent: previewDa,
    hraType: previewHraType,
    hraValue: previewHraVal,
    medicalAllowance: previewMedical,
    npsPercent: previewNps,
    gisDeduction: previewGis,
    serviceTaxDeduction: effectiveFrom.endsWith('-09') ? previewServiceTax : 0,
  });

  const sortedRules = [...rateRules].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom)
  );

  const resetFormFields = () => {
    setEditingRuleId(null);
    setEffectiveFrom('');
    setBasicPay('');
    setDaPercent('');
    setHraValue('');
    setMedicalAllowance('');
    setNpsPercent('');
    setGisDeduction('');
    setServiceTaxSeptember('');
    setNote('');
  };

  const handleEditRule = (rule: RateRule) => {
    const scope = rule.ruleScope ?? 'full';
    setEditingRuleId(rule.id);
    setRuleScope(scope);
    setEffectiveFrom(rule.effectiveFrom);
    setBasicPay(scope !== 'hra' ? String(rule.basicPay ?? '') : '');
    setDaPercent(scope === 'full' ? String(rule.daPercent ?? '') : '');
    setHraType(rule.hraType ?? 'percent');
    setHraValue(scope !== 'basic' ? String(rule.hraValue ?? '') : '');
    setMedicalAllowance(scope === 'full' ? String(rule.medicalAllowance ?? '') : '');
    setNpsPercent(scope === 'full' ? String(rule.npsPercent ?? '') : '');
    setGisDeduction(scope === 'full' ? String(rule.gisDeduction ?? '') : '');
    setServiceTaxSeptember(scope === 'full' ? String(rule.serviceTaxSeptember ?? '') : '');
    setNote(rule.note ?? '');
    setFeedback(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveFrom) return;
    const isEditing = Boolean(editingRuleId);
    const res = onSaveRateRule(
      editingRuleId,
      {
        effectiveFrom,
        ruleScope,
        basicPay: ruleScope === 'hra' ? 0 : parsedBasic,
        daPercent: ruleScope === 'full' ? parsedDa : 0,
        hraType: ruleScope === 'basic' ? 'percent' : hraType,
        hraValue: ruleScope === 'basic' ? 0 : parsedHra,
        medicalAllowance: ruleScope === 'full' ? parsedMedical : 0,
        npsPercent: ruleScope === 'full' ? parsedNps : 0,
        gisDeduction: ruleScope === 'full' ? parsedGis : 0,
        serviceTaxSeptember: ruleScope === 'full' ? parsedServiceTax : 0,
        note,
      },
      autoApply
    );

    const scopeLabel =
      ruleScope === 'basic'
        ? 'Basic Increment'
        : ruleScope === 'hra'
        ? 'HRA revision'
        : 'Salary Structure rule';

    if (autoApply && res.updatedCount > 0) {
      setFeedback({
        message: `${scopeLabel} ${isEditing ? 'updated' : 'saved'} (w.e.f. ${effectiveFrom}). Updated ${res.updatedCount} unlocked month(s) from ${effectiveFrom} onward without touching earlier months or received payments (Net difference: ${formatINR(res.additionalArrear)}).`,
      });
    } else {
      setFeedback({
        message: `${scopeLabel} ${isEditing ? 'updated' : 'saved'} (w.e.f. ${effectiveFrom}). Past months remain untouched.`,
      });
    }

    resetFormFields();
  };

  const handleSync = () => {
    const res = onSyncMonthsWithRules();
    setFeedback({
      message:
        res.updatedCount > 0
          ? `Recalculated ${res.updatedCount} unlocked month(s) from active timelines (${res.skippedLockedCount} locked skipped). Received payments were not modified.`
          : `All unlocked months are already up to date (${res.skippedLockedCount} locked skipped).`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            My Salary Structure &amp; Increments
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Configure Basic, DA %, HRA, Medical Allowance, and NPS / GIS / Sep Service Tax deductions from your effective month
          </p>
        </div>
        {hasSavedMonths && (sortedRules.length > 0 || daChartEntries.length > 0) && (
          <button
            type="button"
            onClick={handleSync}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 min-h-[40px] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Recalculate Unlocked Months</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Add / Edit Structure Rule / Increment Form */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className={`bg-white border rounded-2xl p-5 sm:p-6 space-y-4 ${
          editingRuleId ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/10' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900">
              {editingRuleId
                ? `Edit Pay Rule (w.e.f. ${effectiveFrom || 'Selected Month'})`
                : 'Add Pay Structure or Increment'}
            </span>
            {editingRuleId && (
              <button
                type="button"
                onClick={resetFormFields}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
                Cancel Edit
              </button>
            )}
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                { id: 'full', label: 'Full Structure' },
                { id: 'basic', label: 'Basic Increment Only' },
                { id: 'hra', label: 'HRA Change Only' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRuleScope(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  ruleScope === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Earnings Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Effective From Month
            </label>
            <input
              type="month"
              required
              min="2023-04"
              max="2027-03"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
            />
          </div>

          {ruleScope !== 'hra' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {ruleScope === 'basic' ? 'New Basic Pay (₹)' : 'Basic Pay (₹)'}
              </label>
              <input
                type="number"
                required
                min={0}
                max={500000}
                value={basicPay}
                onChange={(e) => setBasicPay(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
              />
            </div>
          )}

          {ruleScope === 'full' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                DA Rate (%)
              </label>
              <input
                type="number"
                required
                min={0}
                max={200}
                value={daPercent}
                onChange={(e) => setDaPercent(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
              />
            </div>
          )}

          {ruleScope !== 'basic' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  HRA Rule Type
                </label>
                <select
                  value={hraType}
                  onChange={(e) => setHraType(e.target.value as HraType)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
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
                  required
                  min={0}
                  max={100000}
                  value={hraValue}
                  onChange={(e) => setHraValue(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
                />
              </div>
            </>
          )}
        </div>

        {/* Allowances & Deductions Row (Full Structure) */}
        {ruleScope === 'full' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Medical Allowance (₹ / month)
              </label>
              <input
                type="number"
                required
                min={0}
                max={50000}
                value={medicalAllowance}
                onChange={(e) => setMedicalAllowance(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NPS / CPF (% of Basic + DA)
              </label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={npsPercent}
                onChange={(e) => setNpsPercent(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                GIS Deduction (₹ / month)
              </label>
              <input
                type="number"
                required
                min={0}
                max={10000}
                value={gisDeduction}
                onChange={(e) => setGisDeduction(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Service Tax (₹ in September)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                value={serviceTaxSeptember}
                onChange={(e) => setServiceTaxSeptember(e.target.value)}
                placeholder="0 (Only in Sep)"
                className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
          <div className="lg:col-span-5">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Order / Increment Note (Optional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note or order reference"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Gross: <strong className="font-mono-num text-slate-900">{formatINR(previewDues.grossDue)}</strong>
            </span>
            <span className="text-red-700">
              Ded: <strong className="font-mono-num">−{formatINR(previewDues.totalDeductionDue)}</strong>
              {previewServiceTax > 0 && !effectiveFrom.endsWith('-09') && (
                <span className="text-[10px] text-slate-500 ml-1">
                  (Sep −{formatINR(previewServiceTax)})
                </span>
              )}
            </span>
            <span className="text-[#1D4ED8]">
              Net Payable: <strong className="font-mono-num">{formatINR(previewDues.netPayableDue)}</strong>
            </span>
          </div>
          <div className="lg:col-span-2 flex gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium min-h-[42px] cursor-pointer whitespace-nowrap"
            >
              {editingRuleId ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-4 h-4" />}
              <span>{editingRuleId ? 'Update Rule' : 'Save Rule'}</span>
            </button>
          </div>
        </div>

        <label className="inline-flex items-start sm:items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={autoApply}
            onChange={(e) => setAutoApply(e.target.checked)}
            className="mt-0.5 sm:mt-0 rounded border-slate-300 text-[#1D4ED8]"
          />
          <span>
            Auto-update Expected Dues for unlocked months from{' '}
            <strong>{effectiveFrom || 'selected month'}</strong> onward (older months &amp; actual received amounts remain untouched)
          </span>
        </label>
      </form>

      {/* Saved Rules List */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Configured Pay &amp; Increment Timeline ({sortedRules.length})
          </h2>
        </div>

        {sortedRules.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
              <Calculator className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-slate-900">
              No salary structure rules set yet
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Add your starting Basic Pay, DA %, HRA, Medical Allowance, and NPS / GIS deductions above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedRules.map((rule) => {
              const scope = rule.ruleScope ?? 'full';
              const combinedAtEffective = getEffectiveRateRule(
                rule.effectiveFrom,
                rateRules,
                daChartEntries
              );
              const monthly = calculateComponentDues({
                totalDaysInMonth: 30,
                workingDays: 30,
                baseMonthlyPay: combinedAtEffective?.basicPay ?? rule.basicPay,
                daPercent: combinedAtEffective?.daPercent ?? rule.daPercent,
                hraType: combinedAtEffective?.hraType ?? rule.hraType,
                hraValue: combinedAtEffective?.hraValue ?? rule.hraValue,
                medicalAllowance: combinedAtEffective?.medicalAllowance ?? rule.medicalAllowance ?? 0,
                npsPercent: combinedAtEffective?.npsPercent ?? rule.npsPercent ?? 0,
                gisDeduction: combinedAtEffective?.gisDeduction ?? rule.gisDeduction ?? 0,
                serviceTaxDeduction: rule.effectiveFrom.endsWith('-09')
                  ? combinedAtEffective?.serviceTaxSeptember ?? rule.serviceTaxSeptember ?? 0
                  : 0,
              });

              return (
                <div
                  key={rule.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                      <span className="font-mono-num font-bold text-[#1D4ED8]">
                        w.e.f. {rule.effectiveFrom}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          scope === 'basic'
                            ? 'bg-emerald-50 text-emerald-700'
                            : scope === 'hra'
                            ? 'bg-violet-50 text-violet-700'
                            : 'bg-blue-50 text-[#1D4ED8]'
                        }`}
                      >
                        {scope === 'basic'
                          ? 'Basic Increment'
                          : scope === 'hra'
                          ? 'HRA Change'
                          : 'Full Structure'}
                      </span>

                      {scope !== 'hra' && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num font-semibold text-slate-900">
                            Basic {formatINR(rule.basicPay)}
                          </span>
                        </>
                      )}

                      {scope === 'full' && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num text-slate-700">
                            DA {rule.daPercent}%
                          </span>
                        </>
                      )}

                      {scope !== 'basic' && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num text-slate-700">
                            HRA {formatHraRuleLabel(rule.hraType, rule.hraValue)}
                          </span>
                        </>
                      )}

                      {scope === 'full' && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num text-slate-700">
                            Med {formatINR(rule.medicalAllowance ?? 0)}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num text-red-700">
                            Ded {rule.npsPercent ?? 0}% NPS + {formatINR(rule.gisDeduction ?? 0)} GIS
                            {(rule.serviceTaxSeptember ?? 0) > 0
                              ? ` + ${formatINR(rule.serviceTaxSeptember ?? 0)} Sep Tax`
                              : ''}
                          </span>
                        </>
                      )}
                    </div>
                    {rule.note && (
                      <div className="text-xs text-slate-500 mt-1">{rule.note}</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <div className="text-[11px] text-slate-500">
                        Gross {formatINR(monthly.grossDue)} − Ded {formatINR(monthly.totalDeductionDue)}
                      </div>
                      <div className="text-sm font-bold font-mono-num text-[#1D4ED8]">
                        Net {formatINR(monthly.netPayableDue)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditRule(rule)}
                        title="Edit rule"
                        className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-[#1D4ED8] hover:bg-blue-50 min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingRuleId === rule.id) resetFormFields();
                          onDeleteRateRule(rule.id);
                        }}
                        title="Delete rule"
                        className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-700 hover:bg-red-50 min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
