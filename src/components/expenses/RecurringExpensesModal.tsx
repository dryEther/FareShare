import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Repeat,
  Calendar,
  DollarSign,
  Play,
  Trash2,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Expense, Group, Member } from '../../types';
import { formatCurrency } from '../../utils/currency';
import { calculateNextRecurrenceDate } from '../../utils/recurringExpenses';

interface RecurringExpensesModalProps {
  isOpen: boolean;
  onClose: () => void;
  expenses: Expense[];
  group?: Group | null;
  currentUser: Member;
  onUpdateExpense: (expense: Expense) => void;
  onAddGeneratedExpense: (expense: Expense) => void;
}

export const RecurringExpensesModal: React.FC<RecurringExpensesModalProps> = ({
  isOpen,
  onClose,
  expenses,
  group,
  currentUser,
  onUpdateExpense,
  onAddGeneratedExpense,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  // Filter for recurring parent templates
  const recurringParents = expenses.filter(
    (e) =>
      e.recurrence &&
      e.recurrence.interval !== 'none' &&
      !e.recurringParentId &&
      (!group || group.id === 'non_group' || e.groupId === group.id)
  );

  const handleTriggerInstanceNow = (parent: Expense) => {
    const rule = parent.recurrence!;
    const nextDate = rule.nextDate || new Date().toISOString().split('T')[0];
    const nextPeriod = calculateNextRecurrenceDate(nextDate, rule.interval);

    const formattedDateLabel = new Date(nextDate).toLocaleDateString(undefined, {
      month: 'short',
      year: 'numeric',
    });

    const newInstance: Expense = {
      ...parent,
      id: `exp_rec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recurringParentId: parent.id,
      recurrence: undefined,
      date: nextDate,
      title: `${parent.title} (${formattedDateLabel})`,
      notes: parent.notes
        ? `${parent.notes}\n[Triggered recurring bill for ${formattedDateLabel}]`
        : `Triggered recurring bill for ${formattedDateLabel}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onAddGeneratedExpense(newInstance);

    // Bump parent next recurrence
    const updatedParent: Expense = {
      ...parent,
      recurrence: {
        ...rule,
        nextDate: nextPeriod,
        lastGeneratedDate: nextDate,
      },
      updatedAt: new Date().toISOString(),
    };
    onUpdateExpense(updatedParent);

    setFeedback(`Generated new bill instance for "${parent.title}".`);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleStopRecurring = (parent: Expense) => {
    const updated: Expense = {
      ...parent,
      recurrence: undefined,
      updatedAt: new Date().toISOString(),
    };
    onUpdateExpense(updated);
    setFeedback(`Stopped repeating schedule for "${parent.title}".`);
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
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Repeat className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                Recurring Bills & Schedules
              </h2>
              <p className="text-xs text-slate-400">
                {recurringParents.length} recurring subscription{recurringParents.length === 1 ? '' : 's'}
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
          {recurringParents.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Repeat className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 opacity-60" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                No active recurring bills
              </p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Set an expense to repeat monthly, weekly, or yearly when adding rent, Wi-Fi, or streaming bills. FareShare will auto-generate them on schedule!
              </p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {recurringParents.map((parent) => {
                const rule = parent.recurrence!;
                const intervalLabel =
                  rule.interval === 'monthly'
                    ? 'Repeats Monthly'
                    : rule.interval === 'weekly'
                    ? 'Repeats Weekly'
                    : rule.interval === 'biweekly'
                    ? 'Repeats Bi-weekly'
                    : rule.interval === 'yearly'
                    ? 'Repeats Yearly'
                    : 'Repeats Daily';

                return (
                  <motion.div
                    key={parent.id}
                    layout
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/[0.08] flex flex-col gap-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {parent.title}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-bold text-[10px]">
                            {intervalLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Next due date: <strong>{rule.nextDate || rule.startDate}</strong></span>
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(parent.amount, parent.currency)}
                        </span>
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">
                          {parent.splitType} split
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleStopRecurring(parent)}
                        aria-label="Cancel recurring schedule"
                        title="Cancel schedule"
                        className="w-10 h-10 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 hover:text-rose-600 transition flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTriggerInstanceNow(parent)}
                        aria-label="Generate Bill Now"
                        title="Generate Bill Now"
                        className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition flex items-center justify-center shadow-xs cursor-pointer active:scale-95"
                      >
                        <Play className="w-4 h-4 fill-current" />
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
            aria-label="Close"
            title="Close"
            className="w-11 h-11 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 flex items-center justify-center active:scale-95 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
