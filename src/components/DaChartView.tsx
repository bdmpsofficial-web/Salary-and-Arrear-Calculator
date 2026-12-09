import { useState } from 'react';
import { CheckCircle2, Plus, RefreshCw, TableProperties, Trash2 } from 'lucide-react';
import type { DaChartEntry } from '../types';
import { formatINR } from '../utils/salaryMath';

interface DaFeedback {
  message: string;
}

interface DaChartViewProps {
  entries: DaChartEntry[];
  hasSavedMonths: boolean;
  onAddEntry: (
    entry: Omit<DaChartEntry, 'id' | 'ownerId' | 'createdAt'>,
    autoApplyFromEffective: boolean
  ) => { updatedCount: number; skippedLockedCount: number; additionalArrear: number };
  onApplyEntry: (effectiveFrom: string) => {
    updatedCount: number;
    skippedLockedCount: number;
    additionalArrear: number;
  };
  onDeleteEntry: (entryId: string) => void;
}

export function DaChartView({
  entries,
  hasSavedMonths,
  onAddEntry,
  onApplyEntry,
  onDeleteEntry,
}: DaChartViewProps) {
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [daPercent, setDaPercent] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [remarks, setRemarks] = useState('');
  const [autoApply, setAutoApply] = useState(true);
  const [feedback, setFeedback] = useState<DaFeedback | null>(null);

  const sorted = [...entries].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveFrom) return;
    const pct = Number(daPercent) || 0;
    const res = onAddEntry(
      {
        effectiveFrom,
        daPercent: pct,
        orderRef,
        remarks,
      },
      autoApply
    );

    if (autoApply && res.updatedCount > 0) {
      setFeedback({
        message: `DA ${pct}% saved (w.e.f. ${effectiveFrom}). Recalculated ${res.updatedCount} unlocked month(s) from ${effectiveFrom} onward without touching earlier months or already-received DA. Additional DA Arrear generated: ${formatINR(res.additionalArrear)}.`,
      });
    } else {
      setFeedback({
        message: `DA ${pct}% (w.e.f. ${effectiveFrom}) added to timeline. Earlier months remain untouched.`,
      });
    }

    setDaPercent('');
    setOrderRef('');
    setRemarks('');
  };

  const handleReapply = (entry: DaChartEntry) => {
    const res = onApplyEntry(entry.effectiveFrom);
    setFeedback({
      message:
        res.updatedCount > 0
          ? `Applied DA ${entry.daPercent}% from ${entry.effectiveFrom} onward: updated ${res.updatedCount} unlocked month(s), DA difference changed by ${formatINR(res.additionalArrear)} (${res.skippedLockedCount} locked skipped).`
          : `All unlocked months from ${entry.effectiveFrom} onward already reflect ${entry.daPercent}% DA (${res.skippedLockedCount} locked skipped).`,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          Government DA Chart (Twice-Yearly &amp; Retrospective Arrears)
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Record official DA % revisions with their effective month. When announced late (e.g., 3 months retrospectively), DA Due recalculates from Effective From onward while old months &amp; received amounts stay untouched.
        </p>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{feedback.message}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
      >
        <div className="text-sm font-bold text-slate-900">Add DA Revision Order</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Effective From Month
            </label>
            <input
              type="month"
              required
              min="2023-01"
              max="2027-12"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-xl"
            />
          </div>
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
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Memo / Order No.
            </label>
            <input
              type="text"
              maxLength={80}
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="Order reference"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Remarks
            </label>
            <input
              type="text"
              maxLength={200}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Announced Oct, effective from Jul"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-start sm:items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => setAutoApply(e.target.checked)}
              className="mt-0.5 sm:mt-0 rounded border-slate-300 text-[#1D4ED8]"
            />
            <span>
              Auto-recalculate DA Due &amp; generate arrear for unlocked months from{' '}
              <strong>{effectiveFrom || 'selected month'}</strong> onward (keeps earlier months &amp; received DA untouched)
            </span>
          </label>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium min-h-[42px] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add DA Entry</span>
          </button>
        </div>
      </form>

      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            DA Revision Timeline ({sorted.length})
          </h2>
        </div>

        {sorted.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
              <TableProperties className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-slate-900">
              No DA chart entries recorded
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Add twice-yearly official DA % orders above. Even if announced months late, the tracker automatically calculates arrears only from the effective month onward.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Effective From</th>
                  <th className="py-3 px-4 text-right">DA %</th>
                  <th className="py-3 px-4">Order / Memo Ref</th>
                  <th className="py-3 px-4">Remarks</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {sorted.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-num font-semibold text-slate-900">
                      {item.effectiveFrom}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-[#1D4ED8]">
                      {item.daPercent}%
                    </td>
                    <td className="py-3 px-4 text-slate-700">{item.orderRef || '—'}</td>
                    <td className="py-3 px-4 text-slate-600">{item.remarks || '—'}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {hasSavedMonths && (
                          <button
                            type="button"
                            onClick={() => handleReapply(item)}
                            title={`Apply DA from ${item.effectiveFrom} onward`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Apply</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(item.id)}
                          title="Remove DA entry"
                          className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
