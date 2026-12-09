import { useMemo, useState } from 'react';
import type {
  AppView,
  ComputedMonthRow,
  DaChartEntry,
  MonthRecord,
  RateRule,
  ReceiptAllocationInput,
  ReceiptType,
  SalaryReceipt,
  SessionFilter,
  SessionId,
} from './types';
import { computeMonthRow, getAllMonthSlots } from './utils/salaryMath';
import {
  applyTargetedDaRevision,
  applyTargetedStructureSync,
  clearLocalLedger,
  deleteLocalDaChartEntry,
  deleteLocalRateRule,
  deleteLocalReceipt,
  exportLocalLedgerJson,
  importLocalLedgerJson,
  loadTeacherLedger,
  recordLocalSalaryReceipt,
  resolveInitialTeacherLoginId,
  saveLocalDaChartEntry,
  saveLocalMonthRecord,
  saveLocalRateRule,
  setActiveTeacherLoginId,
  toggleLocalMonthLock,
  type TeacherLedgerData,
} from './services/ledgerStore';
import { SidebarNav } from './components/SidebarNav';
import { DashboardSummary } from './components/DashboardSummary';
import { SalaryStructureView } from './components/SalaryStructureView';
import { MonthlyEntryView } from './components/MonthlyEntryView';
import { SalaryDifferenceView } from './components/SalaryDifferenceView';
import { SessionStatement } from './components/SessionStatement';
import { ReceiptsView } from './components/ReceiptsView';
import { DaChartView } from './components/DaChartView';
import { ExportReportsView } from './components/ExportReportsView';
import { SettingsView } from './components/SettingsView';
import { EntryModal, type EntryMode } from './components/EntryModal';

export default function App() {
  const [ledger, setLedger] = useState<TeacherLedgerData>(() => {
    const initialId = resolveInitialTeacherLoginId();
    return loadTeacherLedger(initialId);
  });

  // Navigation & Filters
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [selectedSession, setSelectedSession] = useState<SessionFilter>('2023-24');

  // Entry Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<EntryMode>('month');
  const [modalReceiptType, setModalReceiptType] = useState<ReceiptType>('Regular Salary');
  const [modalMonthKey, setModalMonthKey] = useState<string | null>(null);

  const { teacherLoginId, rateRules, daChartEntries, savedMonthsMap, receipts } = ledger;
  const startSession: SessionId = '2023-24';

  const allRows: ComputedMonthRow[] = useMemo(() => {
    const slots = getAllMonthSlots(startSession);
    return slots.map((slot) =>
      computeMonthRow(slot, savedMonthsMap[slot.monthKey], rateRules, daChartEntries)
    );
  }, [savedMonthsMap, rateRules, daChartEntries]);

  const allRowsMap = useMemo(() => {
    const map: Record<string, ComputedMonthRow> = {};
    for (const r of allRows) {
      map[r.monthKey] = r;
    }
    return map;
  }, [allRows]);

  const filteredRows = useMemo(() => {
    if (selectedSession === 'All Sessions') return allRows;
    return allRows.filter((r) => r.session === selectedSession);
  }, [allRows, selectedSession]);

  const handleSwitchLoginId = (nextId: string) => {
    const activeId = setActiveTeacherLoginId(nextId);
    setLedger(loadTeacherLedger(activeId));
  };

  const handleClearLedger = () => {
    setLedger((curr) => clearLocalLedger(curr.teacherLoginId));
  };

  const handleSaveRateRule = (
    ruleId: string | null,
    rule: Omit<RateRule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    autoApplyFromEffective: boolean
  ) => {
    const withRule = saveLocalRateRule(ledger, ruleId, rule);
    if (autoApplyFromEffective) {
      const result = applyTargetedStructureSync(withRule, rule.effectiveFrom);
      setLedger(result.nextLedger);
      return {
        updatedCount: result.updatedCount,
        skippedLockedCount: result.skippedLockedCount,
        additionalArrear: result.additionalArrear,
      };
    }
    setLedger(withRule);
    return { updatedCount: 0, skippedLockedCount: 0, additionalArrear: 0 };
  };

  const handleDeleteRateRule = (ruleId: string) => {
    setLedger((curr) => deleteLocalRateRule(curr, ruleId));
  };

  const handleSyncMonthsWithRules = () => {
    const result = applyTargetedStructureSync(ledger);
    setLedger(result.nextLedger);
    return {
      updatedCount: result.updatedCount,
      skippedLockedCount: result.skippedLockedCount,
      additionalArrear: result.additionalArrear,
    };
  };

  const handleAddDaEntry = (
    entry: Omit<DaChartEntry, 'id' | 'ownerId' | 'createdAt'>,
    autoApplyFromEffective: boolean
  ) => {
    const withEntry = saveLocalDaChartEntry(ledger, entry);
    if (autoApplyFromEffective) {
      const result = applyTargetedDaRevision(withEntry, entry.effectiveFrom);
      setLedger(result.nextLedger);
      return {
        updatedCount: result.updatedCount,
        skippedLockedCount: result.skippedLockedCount,
        additionalArrear: result.additionalArrear,
      };
    }
    setLedger(withEntry);
    return { updatedCount: 0, skippedLockedCount: 0, additionalArrear: 0 };
  };

  const handleApplyDaEntry = (effectiveFrom: string) => {
    const result = applyTargetedDaRevision(ledger, effectiveFrom);
    setLedger(result.nextLedger);
    return {
      updatedCount: result.updatedCount,
      skippedLockedCount: result.skippedLockedCount,
      additionalArrear: result.additionalArrear,
    };
  };

  const handleDeleteDaEntry = (entryId: string) => {
    setLedger((curr) => deleteLocalDaChartEntry(curr, entryId));
  };

  const handleToggleMonthLock = (monthKey: string) => {
    setLedger((curr) => toggleLocalMonthLock(curr, monthKey));
  };

  const handleSaveMonth = async (
    record: Omit<MonthRecord, 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    setLedger((curr) => saveLocalMonthRecord(curr, record));
  };

  const handleSaveReceipt = async (params: {
    receiptType: ReceiptType;
    receiptDate: string;
    billNo: string;
    remarks: string;
    allocations: ReceiptAllocationInput[];
  }) => {
    setLedger((curr) => recordLocalSalaryReceipt(curr, params));
  };

  const handleDeleteReceipt = async (receipt: SalaryReceipt) => {
    setLedger((curr) => deleteLocalReceipt(curr, receipt.id));
  };

  const activeSessionForModal: SessionId =
    selectedSession === 'All Sessions' ? startSession : selectedSession;

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-900 flex flex-col lg:flex-row">
      <SidebarNav
        activeView={activeView}
        onSelectView={setActiveView}
        teacherLoginId={teacherLoginId}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-20 lg:pb-8">
        <div className="max-w-6xl mx-auto">
          {activeView === 'dashboard' && (
            <DashboardSummary
              allRows={allRows}
              rateRules={rateRules}
              daChartEntries={daChartEntries}
              receipts={receipts}
              onNavigate={setActiveView}
              onOpenSessionReport={(session) => {
                setSelectedSession(session);
                setActiveView('reports');
              }}
              onOpenQuickEntry={() => {
                setModalMode('month');
                setModalMonthKey(filteredRows[0]?.monthKey ?? '2023-04');
                setModalOpen(true);
              }}
            />
          )}

          {activeView === 'structure' && (
            <SalaryStructureView
              rateRules={rateRules}
              daChartEntries={daChartEntries}
              hasSavedMonths={Object.keys(savedMonthsMap).length > 0}
              onSaveRateRule={handleSaveRateRule}
              onDeleteRateRule={handleDeleteRateRule}
              onSyncMonthsWithRules={handleSyncMonthsWithRules}
            />
          )}

          {activeView === 'entry' && (
            <MonthlyEntryView
              selectedSession={selectedSession}
              onSelectSession={setSelectedSession}
              rows={filteredRows}
              rateRules={rateRules}
              daChartEntries={daChartEntries}
              onEditMonth={(row) => {
                setModalMode('month');
                setModalMonthKey(row.monthKey);
                setModalOpen(true);
              }}
              onRecordReceiptForMonth={(row) => {
                setModalMode('receipt');
                setModalReceiptType('Regular Salary');
                setModalMonthKey(row.monthKey);
                setSelectedSession(row.session);
                setModalOpen(true);
              }}
              onToggleMonthLock={handleToggleMonthLock}
            />
          )}

          {activeView === 'difference' && (
            <SalaryDifferenceView
              selectedSession={selectedSession}
              onSelectSession={setSelectedSession}
              rows={filteredRows}
              onSettleComponent={(receiptType, monthKey = null) => {
                setModalMode('receipt');
                setModalReceiptType(receiptType);
                setModalMonthKey(monthKey);
                setModalOpen(true);
              }}
            />
          )}

          {activeView === 'reports' && (
            <SessionStatement
              selectedSession={selectedSession}
              onSelectSession={setSelectedSession}
              rows={filteredRows}
              allRows={allRows}
              teacherLoginId={teacherLoginId}
              onEditMonth={(row) => {
                setModalMode('month');
                setModalMonthKey(row.monthKey);
                setModalOpen(true);
              }}
              onRecordReceiptForMonth={(row) => {
                setModalMode('receipt');
                setModalReceiptType('Regular Salary');
                setModalMonthKey(row.monthKey);
                setSelectedSession(row.session);
                setModalOpen(true);
              }}
            />
          )}

          {activeView === 'arrears' && (
            <ReceiptsView
              receipts={receipts}
              onOpenNewReceipt={() => {
                setModalMode('receipt');
                setModalReceiptType('DA Remaining');
                setModalMonthKey(null);
                setModalOpen(true);
              }}
              onDeleteReceipt={handleDeleteReceipt}
            />
          )}

          {activeView === 'dachart' && (
            <DaChartView
              entries={daChartEntries}
              hasSavedMonths={Object.keys(savedMonthsMap).length > 0}
              onAddEntry={handleAddDaEntry}
              onApplyEntry={handleApplyDaEntry}
              onDeleteEntry={handleDeleteDaEntry}
            />
          )}

          {activeView === 'export' && (
            <ExportReportsView
              allRows={allRows}
              teacherLoginId={teacherLoginId}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              teacherLoginId={teacherLoginId}
              onSwitchLoginId={handleSwitchLoginId}
              onExportBackup={() => exportLocalLedgerJson(ledger)}
              onImportBackup={(rawJson) =>
                setLedger((curr) => importLocalLedgerJson(curr, rawJson))
              }
              onClearLedger={handleClearLedger}
            />
          )}
        </div>
      </main>

      <EntryModal
        isOpen={modalOpen}
        initialMode={modalMode}
        initialReceiptType={modalReceiptType}
        initialMonthKey={modalMonthKey}
        initialSession={activeSessionForModal}
        joiningSession={startSession}
        allRowsMap={allRowsMap}
        savedMonthsMap={savedMonthsMap}
        rateRules={rateRules}
        daChartEntries={daChartEntries}
        onClose={() => setModalOpen(false)}
        onSaveMonth={handleSaveMonth}
        onSaveReceipt={handleSaveReceipt}
      />
    </div>
  );
}
