import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Trash2, RotateCcw, Calendar, AlertCircle, ShieldAlert, CheckCircle2, Check } from 'lucide-react';
import { DeletedExpenseRecord, Expense, Group, Member } from '../../types';
import { formatCurrency } from '../../utils/currency';
import { StorageService } from '../../utils/storage';

interface TrashHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestoreExpense: (restoredExpense: Expense) => void;
  group?: Group | null;
  currentUser: Member;
}

export const TrashHistoryModal: React.FC<TrashHistoryModalProps> = ({
  isOpen,
  onClose,
  onRestoreExpense,
  group,
  currentUser,
}) => {
  const [deletedRecords, setDeletedRecords] = useState<DeletedExpenseRecord[]>(() =>
    StorageService.getDeletedExpenses()
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setDeletedRecords(StorageService.getDeletedExpenses());
      setFeedback(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Filter for this group or show all if in personal/all view
  const visibleRecords = group && group.id !== 'non_group'
    ? deletedRecords.filter((r) => r.expense.groupId === group.id)
    : deletedRecords;

  const handleRestore = (expenseId: string, title: string) => {
    const restored = StorageService.restoreExpense(expenseId);
    if (restored) {
      setDeletedRecords(StorageService.getDeletedExpenses());
      onRestoreExpense(restored);
      setFeedback(`Restored "${title}" to expenses.`);
      setTimeout(() => setFeedback(null), 3500);
    }
  };

  const handlePermanentDelete = (expenseId: string, title: string) => {
    StorageService.permanentlyDeleteExpense(expenseId);
    setDeletedRecords(StorageService.getDeletedExpenses());
    setFeedback(`Permanently removed "${title}".`);
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-t-[32px] sm:rounded-3xl bg-white dark:bg-slate-900 border border-black/[0.06] dark:border-white/[0.08] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] transition-colors duration-200">
        {/* Mobile grab handle */}
        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                Deleted Expenses & Audit
              </h2>
              <p className="text-xs text-slate-400">
                {visibleRecords.length} item{visibleRecords.length === 1 ? '' : 's'} in trash
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-9 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div className="mx-5 mt-4 p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-3">
          {visibleRecords.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Trash2 className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 opacity-60" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Trash is empty</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Deleted expenses stay in trash so any accidental deletions can be restored with a single click.
              </p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {visibleRecords.map((record) => {
                const exp = record.expense;
                const deleteDate = new Date(record.deletedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <motion.div
                    key={exp.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-3 shadow-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {exp.title}
                        </h4>
                        <span className="text-xs font-black text-slate-700 dark:text-slate-300 tabular-nums">
                          {formatCurrency(exp.amount, exp.currency)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        Deleted by {record.deletedBy || 'Member'} • {deleteDate}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestore(exp.id, exp.title)}
                        aria-label={`Restore ${exp.title}`}
                        title="Restore this expense"
                        className="w-10 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center justify-center shadow-xs cursor-pointer active:scale-95"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handlePermanentDelete(exp.id, exp.title)}
                        aria-label={`Permanently delete ${exp.title}`}
                        title="Delete permanently"
                        className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/40 text-slate-500 dark:text-slate-400 transition flex items-center justify-center cursor-pointer active:scale-95"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-black/[0.05] dark:border-white/[0.06] bg-slate-50/50 dark:bg-slate-900/50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Done"
            title="Done"
            className="w-11 h-11 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 flex items-center justify-center active:scale-95 transition cursor-pointer"
          >
            <Check className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
