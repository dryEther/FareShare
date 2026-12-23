import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  TrendingDown,
  Sparkles,
  CheckCircle2,
  BellRing,
  CreditCard,
  Zap,
  RotateCcw,
  Check,
} from 'lucide-react';
import { Group, Member, Expense, Settlement, SimplifiedDebt } from '../../types';
import { simplifyDebts, calculateNetBalances } from '../../utils/debtSimplification';
import { formatCurrency } from '../../utils/currency';
import { getAvatarGradient } from '../../utils/colors';

interface DebtSimplifierViewProps {
  group: Group;
  currentUser: Member;
  expenses: Expense[];
  settlements: Settlement[];
  onOpenSettleModal: (payerId: string, recipientId: string, amount: number) => void;
  onOpenReminderModal: (debt: SimplifiedDebt) => void;
}

export const DebtSimplifierView: React.FC<DebtSimplifierViewProps> = ({
  group,
  currentUser,
  expenses,
  settlements,
  onOpenSettleModal,
  onOpenReminderModal,
}) => {
  const [isSimplified, setIsSimplified] = useState(true);

  // Guarantee that currentUser has the latest name spelling in members list
  const syncedMembers = useMemo(() => {
    return group.members.map((m) =>
      m.id === currentUser.id ? { ...m, name: currentUser.name, email: currentUser.email } : m
    );
  }, [group.members, currentUser.name, currentUser.email, currentUser.id]);

  const { simplifiedDebts, rawDebts, transactionsSaved } = simplifyDebts(
    syncedMembers,
    expenses,
    settlements
  );

  const netBalances = calculateNetBalances(syncedMembers, expenses, settlements);
  const myBalance = netBalances[currentUser.id] || 0;

  const activeDebts = isSimplified ? simplifiedDebts : rawDebts;

  return (
    <div className="space-y-6">
      {/* Net Balance Status Card with subtle dynamic gradient */}
      <div className={`rounded-3xl border p-6 sm:p-7 shadow-xs transition-all duration-200 ${
        myBalance > 0.01
          ? 'bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-white dark:to-slate-900/80 border-emerald-500/25 shadow-emerald-500/5'
          : myBalance < -0.01
          ? 'bg-gradient-to-br from-amber-500/10 via-rose-500/5 to-white dark:to-slate-900/80 border-amber-500/25 shadow-amber-500/5'
          : 'bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-white dark:to-slate-900/80 border-indigo-500/25 shadow-indigo-500/5'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-block mb-1.5 ${
              myBalance > 0.01
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : myBalance < -0.01
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
            }`}>
              Your Net Standing in {group.name}
            </span>
            <div className="flex items-baseline gap-2.5 mt-1.5">
              <span
                className={`text-3xl sm:text-4xl font-black tracking-tight tabular-nums ${
                  myBalance > 0.01
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : myBalance < -0.01
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {myBalance > 0.01
                  ? `+${formatCurrency(myBalance, group.currency)}`
                  : myBalance < -0.01
                  ? `-${formatCurrency(Math.abs(myBalance), group.currency)}`
                  : `${group.currency}0.00`}
              </span>
              <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                {myBalance > 0.01
                  ? 'you are owed overall'
                  : myBalance < -0.01
                  ? 'you owe overall'
                  : 'you are all settled up!'}
              </span>
            </div>
          </div>

          {/* Debt Simplification Algorithm Toggle (Apple iOS Switch) */}
          <div className="flex items-center justify-between sm:justify-end gap-3.5 bg-white/70 dark:bg-slate-800/80 backdrop-blur-md p-3 rounded-2xl border border-black/[0.04] dark:border-white/[0.08] shadow-xs">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-white flex items-center justify-center shadow-xs">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Simplify Debts</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {isSimplified ? 'Minimizes transfers' : 'Direct pairwise'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsSimplified(!isSimplified)}
              aria-label={isSimplified ? 'Disable debt simplification' : 'Enable debt simplification'}
              title={isSimplified ? 'Simplify Debts: On' : 'Simplify Debts: Off'}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none ${
                isSimplified ? 'bg-gradient-to-r from-emerald-500 to-teal-500 shadow-xs' : 'bg-black/10 dark:bg-white/20'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                  isSimplified ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Savings callout banner */}
        {isSimplified && transactionsSaved > 0 && (
          <div className="mt-5 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-500/20">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              Smart optimization active: Reduced {rawDebts.length} circular payments down to {simplifiedDebts.length} (saved {transactionsSaved} payment{transactionsSaved > 1 ? 's' : ''}).
            </span>
          </div>
        )}
      </div>

      {/* Debts List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500 px-1">
          <span className="font-bold uppercase tracking-wider">
            {isSimplified ? 'Suggested Transfers' : 'Direct Debts'} ({activeDebts.length})
          </span>
          <span className="text-[11px]">
            {isSimplified ? 'Minimal settlement graph' : 'Unsimplified direct debts'}
          </span>
        </div>

        {activeDebts.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-12 text-center text-slate-500 dark:text-slate-400 space-y-2 shadow-xs">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 dark:text-emerald-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">All Balances Settled</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              No outstanding debts in this group. All members are squared away!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {activeDebts.map((debt, idx) => {
              const isIReceiving = debt.to.id === currentUser.id;
              const amIPaying = debt.from.id === currentUser.id;

              return (
                <div
                  key={`${debt.from.id}-${debt.to.id}-${idx}`}
                  className={`rounded-3xl bg-white dark:bg-slate-900/80 border p-5 transition-all shadow-xs hover:shadow-md active:scale-[0.99] flex flex-col justify-between gap-4 ${
                    isIReceiving
                      ? 'border-emerald-500/30 bg-emerald-500/[0.03]'
                      : amIPaying
                      ? 'border-rose-500/30 bg-rose-500/[0.03]'
                      : 'border-slate-200/80 dark:border-white/[0.08]'
                  }`}
                >
                  {/* From -> To Row */}
                  <div className="flex items-center justify-between gap-3">
                    {/* Debtor Tile */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl ${getAvatarGradient(
                          debt.from.name
                        )} text-white flex items-center justify-center font-black text-sm shadow-xs shrink-0`}
                      >
                        {debt.from.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {debt.from.name} {amIPaying ? '(You)' : ''}
                        </p>
                        <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 mt-0.5">
                          pays
                        </span>
                      </div>
                    </div>

                    {/* Amount & Arrow Center Badge */}
                    <div className="flex flex-col items-center px-2 shrink-0">
                      <span className="text-base sm:text-lg font-black tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(debt.amount, group.currency)}
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 mt-0.5" />
                    </div>

                    {/* Creditor Tile */}
                    <div className="flex items-center gap-3 text-right justify-end min-w-0">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {debt.to.name} {isIReceiving ? '(You)' : ''}
                        </p>
                        <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mt-0.5">
                          receives
                        </span>
                      </div>
                      <div
                        className={`w-11 h-11 rounded-2xl ${getAvatarGradient(
                          debt.to.name
                        )} text-white flex items-center justify-center font-black text-sm shadow-xs shrink-0`}
                      >
                        {debt.to.name.charAt(0)}
                      </div>
                    </div>
                  </div>

                  {/* Actions on this debt (Icon-only touch-friendly 44px buttons) */}
                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
                    {/* Send Reminder Nudge button */}
                    {isIReceiving && (
                      <button
                        type="button"
                        onClick={() => onOpenReminderModal(debt)}
                        aria-label="Send Payment Reminder"
                        title="Send Payment Reminder"
                        className="min-h-[44px] min-w-[44px] rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 transition cursor-pointer active:scale-95 flex items-center justify-center"
                      >
                        <BellRing className="w-4 h-4" />
                      </button>
                    )}

                    {/* Settle Up Button */}
                    <button
                      type="button"
                      onClick={() =>
                        onOpenSettleModal(debt.from.id, debt.to.id, debt.amount)
                      }
                      aria-label="Settle Up"
                      title="Settle Up"
                      className="min-h-[44px] min-w-[44px] rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 transition cursor-pointer shadow-xs active:scale-95 flex items-center justify-center"
                    >
                      <CreditCard className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
