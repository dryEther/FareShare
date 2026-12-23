import React, { useState, useMemo } from 'react';
import {
  Receipt,
  Bell,
  CheckCircle2,
  ChevronRight,
  Utensils,
  Car,
  ShoppingCart,
  Zap,
  Film,
  ShoppingBag,
  Plane,
  Home,
  Clock,
  Plus,
  LayoutGrid,
} from 'lucide-react';
import { Expense, Settlement, PaymentReminder, Group, Member, ExpenseCategory } from '../../types';
import { formatCurrency } from '../../utils/currency';
import { getCategoryTheme } from '../../utils/colors';
import { StorageService } from '../../utils/storage';

interface ActivityViewProps {
  currentUser: Member;
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
  notifications: PaymentReminder[];
  onViewExpenseDetail: (expense: Expense) => void;
  onOpenAddExpense: () => void;
}

interface ActivityItem {
  id: string;
  type: 'expense' | 'settlement' | 'reminder';
  date: string;
  rawTimestamp: number;
  title: string;
  subtitle: string;
  groupName?: string;
  amount: number;
  currency: string;
  category?: ExpenseCategory;
  yourShare?: {
    type: 'lent' | 'borrowed' | 'none';
    amount: number;
  };
  originalExpense?: Expense;
  originalSettlement?: Settlement;
  originalNotification?: PaymentReminder;
}

export const ActivityView: React.FC<ActivityViewProps> = ({
  currentUser,
  groups,
  expenses,
  settlements,
  notifications,
  onViewExpenseDetail,
  onOpenAddExpense,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'settlement' | 'reminder'>('all');

  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  const resolveMemberName = (memberId: string): string => {
    if (memberId === currentUser.id) return currentUser.name;
    for (const g of groups) {
      const found = g.members.find((m) => m.id === memberId);
      if (found) return found.name;
    }
    return StorageService.resolveMemberName(memberId);
  };

  const activityItems: ActivityItem[] = useMemo(() => {
    const items: ActivityItem[] = [];

    for (const exp of expenses) {
      const grp = groupMap.get(exp.groupId);
      const isYouPayer = exp.payerId === currentUser.id;
      const payerName = isYouPayer ? 'You' : resolveMemberName(exp.payerId);
      const yourSplit = exp.splits.find((s) => s.memberId === currentUser.id)?.amount || 0;

      let shareInfo: { type: 'lent' | 'borrowed' | 'none'; amount: number } = {
        type: 'none',
        amount: 0,
      };

      if (isYouPayer) {
        const lent = exp.amount - yourSplit;
        if (lent > 0) {
          shareInfo = { type: 'lent', amount: lent };
        }
      } else if (yourSplit > 0) {
        shareInfo = { type: 'borrowed', amount: yourSplit };
      }

      const timestamp = new Date(exp.createdAt || exp.date).getTime();

      items.push({
        id: `act_exp_${exp.id}`,
        type: 'expense',
        date: exp.date,
        rawTimestamp: isNaN(timestamp) ? Date.now() : timestamp,
        title: exp.title,
        subtitle: `${payerName} paid ${formatCurrency(exp.amount, exp.currency)}`,
        groupName: grp?.name || 'Direct Split',
        amount: exp.amount,
        currency: exp.currency,
        category: exp.category,
        yourShare: shareInfo,
        originalExpense: exp,
      });
    }

    for (const s of settlements) {
      const grp = groupMap.get(s.groupId);
      const isFromYou = s.fromMemberId === currentUser.id;
      const isToYou = s.toMemberId === currentUser.id;

      const fromName = isFromYou ? 'You' : resolveMemberName(s.fromMemberId);
      const toName = isToYou ? 'You' : resolveMemberName(s.toMemberId);

      const timestamp = new Date(s.createdAt || s.date).getTime();

      items.push({
        id: `act_stl_${s.id}`,
        type: 'settlement',
        date: s.date,
        rawTimestamp: isNaN(timestamp) ? Date.now() : timestamp,
        title: `${fromName} paid ${toName}`,
        subtitle: `Via ${s.paymentMethod}`,
        groupName: grp?.name,
        amount: s.amount,
        currency: s.currency,
        yourShare: isToYou
          ? { type: 'lent', amount: s.amount }
          : isFromYou
          ? { type: 'borrowed', amount: s.amount }
          : { type: 'none', amount: 0 },
        originalSettlement: s,
      });
    }

    for (const n of notifications) {
      const timestamp = new Date(n.timestamp).getTime();
      items.push({
        id: `act_notif_${n.id}`,
        type: 'reminder',
        date: n.timestamp.split('T')[0] || new Date().toISOString().split('T')[0],
        rawTimestamp: isNaN(timestamp) ? Date.now() : timestamp,
        title: `Reminder (${formatCurrency(n.amount, n.currency)})`,
        subtitle: `${n.senderName} to ${n.recipientName}: "${n.customMessage}"`,
        groupName: n.groupTitle,
        amount: n.amount,
        currency: n.currency,
        originalNotification: n,
      });
    }

    return items.sort((a, b) => b.rawTimestamp - a.rawTimestamp);
  }, [expenses, settlements, notifications, groupMap, currentUser]);

  const filteredItems = useMemo(() => {
    if (filterType === 'all') return activityItems;
    return activityItems.filter((i) => i.type === filterType);
  }, [activityItems, filterType]);

  const getCategoryIcon = (cat?: ExpenseCategory) => {
    switch (cat) {
      case 'Food & Drink':
        return Utensils;
      case 'Groceries':
        return ShoppingCart;
      case 'Transportation':
        return Car;
      case 'Utilities':
        return Zap;
      case 'Entertainment':
        return Film;
      case 'Shopping':
        return ShoppingBag;
      case 'Travel':
        return Plane;
      case 'Housing & Rent':
        return Home;
      default:
        return Receipt;
    }
  };

  const formatRelativeDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffDays === 0) return 'Today';
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7 && diffDays > 1) return `${diffDays}d ago`;
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div id="activity-view" className="space-y-6">
      {/* Calm Editorial Header & Recessed Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Activity
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chronological log of expenses, settlements, and reminders
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl surface-recessed overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: `All Activity (${activityItems.length})`, icon: LayoutGrid },
              { id: 'expense', label: 'Expenses', icon: Receipt },
              { id: 'settlement', label: 'Payments', icon: CheckCircle2 },
              { id: 'reminder', label: 'Reminders', icon: Bell },
            ] as const
          ).map((f) => {
            const isSelected = filterType === f.id;
            const FilterIcon = f.icon;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                aria-label={f.label}
                title={f.label}
                className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center transition cursor-pointer ${
                  isSelected
                    ? 'segment-active'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <FilterIcon className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Activity Feed */}
      {filteredItems.length === 0 ? (
        <div className="p-14 text-center rounded-[24px] surface-card space-y-3.5">
          <div className="w-12 h-12 rounded-2xl surface-recessed text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
            <Clock className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            No activity yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            Logged expenses, recorded settlements, and group reminders will appear here.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenAddExpense}
              aria-label="Add Expense"
              title="Add Expense"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full accent-bg cursor-pointer tactile-press"
            >
              <Plus className="w-5 h-5 stroke-[2.4]" />
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[24px] surface-card divide-y divide-slate-900/[0.05] dark:divide-white/[0.06] overflow-hidden">
          {filteredItems.map((item) => {
            const isExpense = item.type === 'expense';
            const isSettlement = item.type === 'settlement';
            const CategoryIcon = getCategoryIcon(item.category);
            const categoryTheme = item.category ? getCategoryTheme(item.category) : null;

            return (
              <div
                key={item.id}
                onClick={() => {
                  if (item.originalExpense) {
                    onViewExpenseDetail(item.originalExpense);
                  }
                }}
                className={`min-h-[76px] p-4 sm:px-6 flex items-center justify-between gap-4 transition-colors ${
                  item.originalExpense
                    ? 'hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.025] cursor-pointer tactile-press'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isExpense && categoryTheme
                        ? categoryTheme.iconBg
                        : isSettlement
                        ? 'bg-emerald-500/10 text-[#047857] dark:text-[#34d399] ring-1 ring-inset ring-emerald-500/15'
                        : 'bg-amber-500/10 text-[#b45309] dark:text-[#fbbf24] ring-1 ring-inset ring-amber-500/15'
                    }`}
                  >
                    {isExpense ? (
                      <CategoryIcon className="w-4 h-4" />
                    ) : isSettlement ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h4 className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </h4>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      <span>{formatRelativeDate(item.date)}</span>
                      <span aria-hidden="true">·</span>
                      {item.groupName && (
                        <>
                          <span>{item.groupName}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="truncate">{item.subtitle}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-right">
                  <div>
                    {item.yourShare && item.yourShare.type === 'lent' ? (
                      <>
                        <span className="text-sm font-semibold font-mono tabular-nums text-[#047857] dark:text-[#34d399] block">
                          +{formatCurrency(item.yourShare.amount, item.currency)}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                          lent
                        </span>
                      </>
                    ) : item.yourShare && item.yourShare.type === 'borrowed' ? (
                      <>
                        <span className="text-sm font-semibold font-mono tabular-nums text-[#be123c] dark:text-[#fb7185] block">
                          -{formatCurrency(item.yourShare.amount, item.currency)}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                          borrowed
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
                        {formatCurrency(item.amount, item.currency)}
                      </span>
                    )}
                  </div>

                  {item.originalExpense && (
                    <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
