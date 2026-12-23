import React, { useState, useMemo } from 'react';
import {
  Users2,
  Search,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  UserPlus,
  CheckCircle2,
  CreditCard,
} from 'lucide-react';
import { Member, Group, Expense, Settlement } from '../../types';
import { formatCurrency } from '../../utils/currency';
import { getAvatarGradient } from '../../utils/colors';
import { FriendDetailModal } from './FriendDetailModal';
import { AddFriendModal } from './AddFriendModal';

interface FriendsViewProps {
  currentUser: Member;
  friends?: Member[];
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
  onSettleUp: (payerId: string, recipientId: string, amount: number) => void;
  onSendNudge: (recipientName: string, recipientId: string, amount: number) => void;
  onAddFriend: (
    friendName: string,
    friendEmail?: string,
    groupId?: string,
    friendPhone?: string,
    isInvited?: boolean
  ) => void;
  onAddAdhocExpense?: (friendId?: string) => void;
  onViewExpenseDetail: (expense: Expense) => void;
  onUpdateFriend?: (friendId: string, newName: string, newEmail?: string) => void;
}

export const FriendsView: React.FC<FriendsViewProps> = ({
  currentUser,
  friends,
  groups,
  expenses,
  settlements,
  onSettleUp,
  onSendNudge,
  onAddFriend,
  onAddAdhocExpense,
  onViewExpenseDetail,
  onUpdateFriend,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'owes_you' | 'you_owe' | 'settled'>('all');
  const [selectedFriend, setSelectedFriend] = useState<Member | null>(null);
  const [isAddFriendOpen, setIsAddFriendOpen] = useState(false);

  // Extract all unique friends
  const allFriends: Member[] = useMemo(() => {
    const friendMap = new Map<string, Member>();
    if (friends) {
      for (const f of friends) {
        if (f.id !== currentUser.id) {
          friendMap.set(f.id, f);
        }
      }
    }
    for (const group of groups) {
      for (const m of group.members) {
        if (m.id !== currentUser.id && !friendMap.has(m.id)) {
          friendMap.set(m.id, m);
        }
      }
    }
    return Array.from(friendMap.values());
  }, [friends, groups, currentUser]);

  // Pairwise net balances
  const friendBalances = useMemo(() => {
    const balances: Record<string, number> = {};
    for (const f of allFriends) {
      balances[f.id] = 0;
    }

    for (const exp of expenses) {
      const youPaid = exp.payerId === currentUser.id;
      const yourSplit = exp.splits.find((s) => s.memberId === currentUser.id)?.amount || 0;

      for (const f of allFriends) {
        const friendPaid = exp.payerId === f.id;
        const friendSplit = exp.splits.find((s) => s.memberId === f.id)?.amount || 0;

        if (youPaid && friendSplit > 0) {
          balances[f.id] = (balances[f.id] || 0) + friendSplit;
        } else if (friendPaid && yourSplit > 0) {
          balances[f.id] = (balances[f.id] || 0) - yourSplit;
        }
      }
    }

    for (const s of settlements) {
      if (s.fromMemberId === currentUser.id && balances[s.toMemberId] !== undefined) {
        balances[s.toMemberId] = (balances[s.toMemberId] || 0) + s.amount;
      } else if (s.toMemberId === currentUser.id && balances[s.fromMemberId] !== undefined) {
        balances[s.fromMemberId] = (balances[s.fromMemberId] || 0) - s.amount;
      }
    }

    for (const id of Object.keys(balances)) {
      balances[id] = Math.round(balances[id] * 100) / 100;
    }

    return balances;
  }, [allFriends, currentUser, expenses, settlements]);

  const { totalOwedToYou, totalYouOwe, netTotal } = useMemo(() => {
    let owed = 0;
    let owe = 0;
    for (const id of Object.keys(friendBalances)) {
      const val = friendBalances[id];
      if (val > 0.01) owed += val;
      else if (val < -0.01) owe += Math.abs(val);
    }
    return {
      totalOwedToYou: Math.round(owed * 100) / 100,
      totalYouOwe: Math.round(owe * 100) / 100,
      netTotal: Math.round((owed - owe) * 100) / 100,
    };
  }, [friendBalances]);

  const filteredFriends = useMemo(() => {
    return allFriends.filter((friend) => {
      const balance = friendBalances[friend.id] || 0;
      const matchesSearch =
        friend.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (friend.email && friend.email.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;

      if (filterType === 'owes_you') return balance > 0.01;
      if (filterType === 'you_owe') return balance < -0.01;
      if (filterType === 'settled') return Math.abs(balance) <= 0.01;
      return true;
    });
  }, [allFriends, friendBalances, searchQuery, filterType]);

  const preferredCurrency = groups[0]?.currency || '$';

  return (
    <div id="friends-view" className="space-y-6">
      {/* 1. Unified Friends Standing Overview Card */}
      <section className="surface-hero rounded-[26px]">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-28 -right-24 w-72 h-72 rounded-full blur-3xl opacity-50 dark:opacity-35 ${
            netTotal > 0.01
              ? 'bg-emerald-400/20'
              : netTotal < -0.01
              ? 'bg-rose-400/20'
              : 'bg-teal-400/18'
          }`}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12">
          {/* Primary Standing Zone */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Friends Standing</span>
                <span aria-hidden="true">·</span>
                <span>
                  {allFriends.length} {allFriends.length === 1 ? 'person' : 'people'}
                </span>
              </div>

              <div className="flex items-baseline gap-3.5 mt-3 flex-wrap">
                <span
                  className={`text-4xl sm:text-[46px] leading-none font-semibold font-mono tabular-nums tracking-[-0.03em] ${
                    netTotal > 0.01
                      ? 'text-[#047857] dark:text-[#34d399]'
                      : netTotal < -0.01
                      ? 'text-[#be123c] dark:text-[#fb7185]'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {netTotal > 0.01
                    ? `+${formatCurrency(netTotal, preferredCurrency)}`
                    : netTotal < -0.01
                    ? `-${formatCurrency(Math.abs(netTotal), preferredCurrency)}`
                    : `${preferredCurrency}0.00`}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {netTotal > 0.01
                    ? 'owed to you'
                    : netTotal < -0.01
                    ? 'you owe'
                    : 'all settled'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1 flex-wrap">
              <button
                id="add-friend-button"
                type="button"
                onClick={() => setIsAddFriendOpen(true)}
                aria-label="Add Friend"
                title="Add Friend"
                className="min-h-[44px] min-w-[44px] rounded-full accent-bg flex items-center justify-center tactile-press cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
              </button>
              <button
                id="add-adhoc-expense-button"
                type="button"
                onClick={() => onAddAdhocExpense?.()}
                aria-label="Add Direct Expense"
                title="Add Direct Expense"
                className="min-h-[44px] min-w-[44px] rounded-full btn-secondary flex items-center justify-center tactile-press cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#0d7a72] dark:text-[#5eead4]" />
              </button>
            </div>
          </div>

          {/* Integrated Hairline-Divided Owes You / You Owe Breakdown */}
          <div className="lg:col-span-5 grid grid-cols-2 lg:grid-cols-1 border-t lg:border-t-0 lg:border-l border-slate-900/[0.06] dark:border-white/[0.07] divide-x lg:divide-x-0 lg:divide-y divide-slate-900/[0.06] dark:divide-white/[0.07]">
            <div className="p-5 sm:p-6 lg:px-7 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Owes you
                </span>
                <span className="w-7 h-7 rounded-full bg-emerald-500/10 text-[#047857] dark:text-[#34d399] flex items-center justify-center">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2 flex-wrap">
                <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#047857] dark:text-[#34d399]">
                  {formatCurrency(totalOwedToYou, preferredCurrency)}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">To receive</span>
              </div>
            </div>

            <div className="p-5 sm:p-6 lg:px-7 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  You owe
                </span>
                <span className="w-7 h-7 rounded-full bg-rose-500/10 text-[#be123c] dark:text-[#fb7185] flex items-center justify-center">
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2 flex-wrap">
                <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#be123c] dark:text-[#fb7185]">
                  {formatCurrency(totalYouOwe, preferredCurrency)}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">To pay</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Search & Recessed Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="friend-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search friends by name or email..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl surface-card text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl surface-recessed overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: `All Friends (${allFriends.length})`, icon: Users2 },
              { id: 'owes_you', label: 'Owes You', icon: ArrowUpRight },
              { id: 'you_owe', label: 'You Owe', icon: ArrowDownLeft },
              { id: 'settled', label: 'Settled', icon: CheckCircle2 },
            ] as const
          ).map((t) => {
            const isSelected = filterType === t.id;
            const FilterIcon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterType(t.id)}
                aria-label={t.label}
                title={t.label}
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

      {/* 3. Friends Elevated Ledger */}
      {allFriends.length === 0 ? (
        <div className="p-14 text-center rounded-[24px] surface-card space-y-3.5">
          <div className="w-12 h-12 rounded-2xl surface-recessed text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
            <Users2 className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            No friends added yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            Add friends to split restaurant bills, trips, or direct IOUs outside of a group.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setIsAddFriendOpen(true)}
              aria-label="Add First Friend"
              title="Add First Friend"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full accent-bg tactile-press cursor-pointer"
            >
              <UserPlus className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : filteredFriends.length === 0 ? (
        <div className="p-10 text-center rounded-[24px] surface-card text-slate-500 text-xs">
          No friends match your current filter.
        </div>
      ) : (
        <div className="rounded-[24px] surface-card divide-y divide-slate-900/[0.05] dark:divide-white/[0.06] overflow-hidden">
          {filteredFriends.map((friend) => {
            const balance = friendBalances[friend.id] || 0;
            const sharedGroups = groups.filter((g) =>
              g.members.some((m) => m.id === friend.id)
            );

            return (
              <div
                key={friend.id}
                onClick={() => setSelectedFriend(friend)}
                className="min-h-[78px] p-4 sm:px-6 flex items-center justify-between gap-4 hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.025] transition-colors cursor-pointer tactile-press"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-tr ${getAvatarGradient(
                      friend.name
                    )} font-semibold text-base flex items-center justify-center text-white shrink-0 shadow-xs`}
                  >
                    {friend.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                      {friend.name}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {sharedGroups.length > 0
                        ? sharedGroups.map((g) => g.name).join(' · ')
                        : 'Direct connection'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    {balance > 0.01 ? (
                      <>
                        <span className="text-sm font-semibold font-mono tabular-nums text-[#047857] dark:text-[#34d399] block">
                          +{formatCurrency(balance, preferredCurrency)}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                          owes you
                        </span>
                      </>
                    ) : balance < -0.01 ? (
                      <>
                        <span className="text-sm font-semibold font-mono tabular-nums text-[#be123c] dark:text-[#fb7185] block">
                          -{formatCurrency(Math.abs(balance), preferredCurrency)}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                          you owe
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        Settled
                      </span>
                    )}
                  </div>

                  <div className="hidden sm:flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddAdhocExpense?.(friend.id);
                      }}
                      aria-label={`Split expense with ${friend.name}`}
                      title={`Split expense with ${friend.name}`}
                      className="min-h-[38px] min-w-[38px] rounded-xl btn-secondary flex items-center justify-center transition cursor-pointer tactile-press"
                    >
                      <Plus className="w-4 h-4 text-[#0d7a72] dark:text-[#5eead4]" />
                    </button>
                    {Math.abs(balance) > 0.01 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (balance > 0.01) {
                            onSettleUp(friend.id, currentUser.id, balance);
                          } else {
                            onSettleUp(currentUser.id, friend.id, Math.abs(balance));
                          }
                        }}
                        aria-label={`Settle up with ${friend.name}`}
                        title={`Settle up with ${friend.name}`}
                        className="min-h-[38px] min-w-[38px] rounded-xl accent-soft-bg border flex items-center justify-center transition cursor-pointer tactile-press"
                      >
                        <CreditCard className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedFriend && (
        <FriendDetailModal
          isOpen={!!selectedFriend}
          onClose={() => setSelectedFriend(null)}
          friend={selectedFriend}
          currentUser={currentUser}
          groups={groups}
          expenses={expenses}
          settlements={settlements}
          netBalance={friendBalances[selectedFriend.id] || 0}
          currency={preferredCurrency}
          onSettleUp={(friendId, amount) => {
            const balance = friendBalances[friendId] || 0;
            if (balance > 0.01) {
              onSettleUp(friendId, currentUser.id, amount);
            } else {
              onSettleUp(currentUser.id, friendId, amount);
            }
          }}
          onSendNudge={(friend, amount) => {
            onSendNudge(friend.name, friend.id, amount);
          }}
          onAddExpenseWithFriend={(friend) => {
            onAddAdhocExpense?.(friend.id);
          }}
          onViewExpenseDetail={onViewExpenseDetail}
          onUpdateFriend={(friendId, newName, newEmail) => {
            onUpdateFriend?.(friendId, newName, newEmail);
            setSelectedFriend((prev) =>
              prev && prev.id === friendId
                ? { ...prev, name: newName, email: newEmail !== undefined ? newEmail : prev.email }
                : prev
            );
          }}
        />
      )}

      <AddFriendModal
        isOpen={isAddFriendOpen}
        onClose={() => setIsAddFriendOpen(false)}
        groups={groups}
        onAddFriend={onAddFriend}
      />
    </div>
  );
};
