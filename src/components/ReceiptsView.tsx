import { useMemo, useState } from 'react';
import { Plus, ReceiptIndianRupee, Trash2 } from 'lucide-react';
import type { ReceiptType, SalaryReceipt } from '../types';
import { formatINR } from '../utils/salaryMath';

interface ReceiptsViewProps {
  receipts: SalaryReceipt[];
  onOpenNewReceipt: () => void;
  onDeleteReceipt: (receipt: SalaryReceipt) => Promise<void>;
}

const FILTER_TYPES: Array<'All' | ReceiptType> = [
  'All',
  'Regular Salary',
  'Basic Arrear',
  'DA Remaining',
  'HRA Remaining',
];

export function ReceiptsView({
  receipts,
  onOpenNewReceipt,
  onDeleteReceipt,
}: ReceiptsViewProps) {
  const [typeFilter, setTypeFilter] = useState<'All' | ReceiptType>('All');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const sorted = [...receipts].sort((a, b) =>
      b.receiptDate.localeCompare(a.receiptDate)
    );
    if (typeFilter === 'All') return sorted;
    return sorted.filter((r) => r.receiptType === typeFilter);
  }, [receipts, typeFilter]);

  const totalFiltered = useMemo(
    () => filtered.reduce((acc, r) => acc + r.totalAmount, 0),
    [filtered]
  );

  const handleDelete = async (r: SalaryReceipt) => {
    setDeletingId(r.id);
    try {
      await onDeleteReceipt(r);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            Salary &amp; Arrear Receipt Log
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {filtered.length} receipts totaling{' '}
            <span className="font-mono-num font-semibold text-slate-800">
              {formatINR(totalFiltered)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewReceipt}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium min-h-[42px] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Record Receipt / Arrear</span>
        </button>
      </div>

      {/* Type Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {FILTER_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                typeFilter === t
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <ReceiptIndianRupee className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900">
            No receipts recorded yet
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Record Regular Salary releases or multi-month Basic, DA Remaining, and HRA Remaining arrear bills to keep a full treasury audit trail.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{r.receiptType}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs font-mono-num text-slate-600">{r.receiptDate}</span>
                  {r.billNo && (
                    <>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-mono-num text-slate-700">
                        Bill {r.billNo}
                      </span>
                    </>
                  )}
                </div>

                <div className="text-xs text-slate-600">
                  Months:{' '}
                  <span className="font-mono-num text-slate-800">
                    {r.monthKeys.join(', ')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>
                    Basic: <span className="font-mono-num text-slate-800">{formatINR(r.basicAmount)}</span>
                  </span>
                  <span>
                    DA: <span className="font-mono-num text-slate-800">{formatINR(r.daAmount)}</span>
                  </span>
                  <span>
                    HRA: <span className="font-mono-num text-slate-800">{formatINR(r.hraAmount)}</span>
                  </span>
                  {(r.medicalAmount ?? 0) > 0 && (
                    <span>
                      Med: <span className="font-mono-num text-slate-800">{formatINR(r.medicalAmount ?? 0)}</span>
                    </span>
                  )}
                  {(r.deductionAmount ?? 0) > 0 && (
                    <span className="text-red-700">
                      Ded: <span className="font-mono-num">−{formatINR(r.deductionAmount ?? 0)}</span>
                    </span>
                  )}
                </div>

                {r.remarks && <p className="text-xs text-slate-600 pt-0.5">{r.remarks}</p>}
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <div className="text-left sm:text-right">
                  <div className="text-[11px] text-slate-500">Total Credited</div>
                  <div className="text-base font-bold font-mono-num text-emerald-700">
                    {formatINR(r.totalAmount)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(r)}
                  disabled={deletingId === r.id}
                  title="Remove receipt log entry"
                  className="p-2.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
