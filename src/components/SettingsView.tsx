import { useEffect, useRef, useState } from 'react';
import { Check, Download, KeyRound, Trash2, Upload } from 'lucide-react';

interface SettingsViewProps {
  teacherLoginId: string;
  onSwitchLoginId: (nextId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => void;
  onClearLedger: () => void;
}

export function SettingsView({
  teacherLoginId,
  onSwitchLoginId,
  onExportBackup,
  onImportBackup,
  onClearLedger,
}: SettingsViewProps) {
  const [loginIdInput, setLoginIdInput] = useState(teacherLoginId);
  const [savedIdToast, setSavedIdToast] = useState(false);
  const [backupToast, setBackupToast] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedToast, setClearedToast] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLoginIdInput(teacherLoginId);
  }, [teacherLoginId]);

  const handleAttachId = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = loginIdInput.trim();
    if (!trimmed) return;
    onSwitchLoginId(trimmed);
    setSavedIdToast(true);
    setTimeout(() => setSavedIdToast(false), 2500);
  };

  const handleDownloadBackup = () => {
    setBackupError(null);
    onExportBackup();
    setBackupToast('Backup JSON file downloaded.');
    setTimeout(() => setBackupToast(null), 3000);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError(null);
    try {
      const text = await file.text();
      onImportBackup(text);
      setBackupToast('Backup restored successfully.');
      setTimeout(() => setBackupToast(null), 3000);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Failed to restore backup file.');
    }
  };

  const handleConfirmClear = () => {
    onClearLedger();
    setConfirmClear(false);
    setClearedToast(true);
    setTimeout(() => setClearedToast(false), 2500);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Attach your Teacher Login ID, backup or restore saved entries, or reset stored ledger data
        </p>
      </div>

      {/* Teacher Login ID Attachment */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Attached Teacher Login ID
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Records are auto-saved in this browser per Teacher Login ID. You can also pass <code className="font-mono-num text-slate-700">?teacherId=YOUR_ID</code> in the URL when embedding or linking from your portal.
            </p>
          </div>
        </div>

        <form onSubmit={handleAttachId} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            maxLength={60}
            value={loginIdInput}
            onChange={(e) => setLoginIdInput(e.target.value)}
            placeholder="Enter Teacher Login ID"
            className="flex-1 px-3.5 py-2.5 text-sm font-mono-num border border-slate-200 rounded-xl"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium min-h-[44px] cursor-pointer whitespace-nowrap"
          >
            Attach / Switch ID
          </button>
        </form>

        {savedIdToast && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Check className="w-4 h-4" />
            <span>Switched active Teacher Login ID to {teacherLoginId}</span>
          </div>
        )}
      </section>

      {/* Backup & Restore */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Save &amp; Restore Data Backup (JSON)
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Download a complete backup file of all your salary rules, DA chart, monthly entries, transfer splits, and receipts to your device, or restore from a saved file anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium min-h-[42px] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Full Backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium min-h-[42px] cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Restore from Backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {backupToast && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Check className="w-4 h-4" />
            <span>{backupToast}</span>
          </div>
        )}
        {backupError && (
          <div className="text-xs font-medium text-red-700">{backupError}</div>
        )}
      </section>

      {/* Clear / Reset Ledger */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Reset Ledger Data
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Clear all salary structure rules, monthly payment entries, arrear receipts, and DA chart entries for <span className="font-mono-num font-medium text-slate-700">{teacherLoginId}</span> back to zero.
          </p>
        </div>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-sm font-medium min-h-[42px] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear All Data to Zero</span>
          </button>
        ) : (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-medium text-red-900">
              Confirm clearing all entries for {teacherLoginId}?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                className="px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
              >
                Yes, Reset to Zero
              </button>
            </div>
          </div>
        )}

        {clearedToast && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Check className="w-4 h-4" />
            <span>All ledger data reset to zero</span>
          </div>
        )}
      </section>
    </div>
  );
}
