import React, { useState, useMemo } from 'react';
import {
  Users,
  Plus,
  Search,
  ChevronRight,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  LayoutGrid,
  Plane,
  Home,
  Heart,
  Briefcase,
  Calendar,
  Tag,
} from 'lucide-react';
import { Group, Member, Expense, Settlement } from '../../types';
import { calculateNetBalances } from '../../utils/debtSimplification';
import { formatCurrency } from '../../utils/currency';
import { getAvatarGradient } from '../../utils/colors';

interface GroupsListViewProps {
  currentUser: Member;
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
  onSelectGroup: (groupId: string) => void;
  onCreateGroup: () => void;
  onOpenImageExtractor?: () => void;
}

export const GroupsListView: React.FC<GroupsListViewProps> = ({
  currentUser,
  groups,
  expenses,
  settlements,
  onSelectGroup,
  onCreateGroup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Calculate balance for currentUser in each group
  const groupBalances = useMemo(() => {
    const balances: Record<string, number> = {};

    for (const group of groups) {
      const groupExpenses = expenses.filter((e) => e.groupId === group.id);
      const groupSettlements = settlements.filter((s) => s.groupId === group.id);
      const memberBalances = calculateNetBalances(group.members, groupExpenses, groupSettlements);
      balances[group.id] = Math.round((memberBalances[currentUser.id] || 0) * 100) / 100;
    }

    return balances;
  }, [groups, expenses, settlements, currentUser]);

  // Overall total across all groups
  const { totalOwed, totalOwe, netOverall } = useMemo(() => {
    let owed = 0;
    let owe = 0;
    for (const gId of Object.keys(groupBalances)) {
      const val = groupBalances[gId];
      if (val > 0.01) owed += val;
      else if (val < -0.01) owe += Math.abs(val);
    }
    return {
      totalOwed: Math.round(owed * 100) / 100,
      totalOwe: Math.round(owe * 100) / 100,
      netOverall: Math.round((owed - owe) * 100) / 100,
    };
  }, [groupBalances]);

  // Unique categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    groups.forEach((g) => {
      if (g.category) set.add(g.category);
    });
    return ['All', ...Array.from(set)];
  }, [groups]);

  // Filtered groups
  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      const matchesSearch =
        g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.category?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || g.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [groups, searchQuery, selectedCategory]);

  const defaultCurrency = groups[0]?.currency || '$';

  const getGroupCategoryIcon = (cat: string) => {
    const lower = cat.toLowerCase();
    if (cat === 'All') return LayoutGrid;
    if (lower.includes('trip') || lower.includes('travel')) return Plane;
    if (lower.includes('home') || lower.includes('house') || lower.includes('apart') || lower.includes('rent')) return Home;
    if (lower.includes('couple') || lower.includes('partner')) return Heart;
    if (lower.includes('work') || lower.includes('office') || lower.includes('business')) return Briefcase;
    if (lower.includes('event') || lower.includes('party')) return Calendar;
    return Tag;
  };

  return (
    <div id="groups-list-view" className="space-y-6">
      {/* 1. Unified Mercury / Apple Wallet Standing Overview Card */}
      <section className="surface-hero rounded-[26px]">
        {/* Whisper-soft corner ambient illumination */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-28 -right-24 w-72 h-72 rounded-full blur-3xl opacity-50 dark:opacity-35 ${
            netOverall > 0.01
              ? 'bg-emerald-400/20'
              : netOverall < -0.01
              ? 'bg-rose-400/20'
              : 'bg-teal-400/18'
          }`}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12">
          {/* Primary Standing Zone */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Overall Standing</span>
                <span aria-hidden="true">·</span>
                <span>
                  {groups.length} active {groups.length === 1 ? 'group' : 'groups'}
                </span>
              </div>

              <div className="flex items-baseline gap-3.5 mt-3 flex-wrap">
                <span
                  className={`text-4xl sm:text-[46px] leading-none font-semibold font-mono tabular-nums tracking-[-0.03em] ${
                    netOverall > 0.01
                      ? 'text-[#047857] dark:text-[#34d399]'
                      : netOverall < -0.01
                      ? 'text-[#be123c] dark:text-[#fb7185]'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {netOverall > 0.01
                    ? `+${formatCurrency(netOverall, defaultCurrency)}`
                    : netOverall < -0.01
                    ? `-${formatCurrency(Math.abs(netOverall), defaultCurrency)}`
                    : `${defaultCurrency}0.00`}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {netOverall > 0.01
                    ? 'owed to you overall'
                    : netOverall < -0.01
                    ? 'you owe overall'
                    : 'all settled up'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onCreateGroup}
                aria-label="New Group"
                title="New Group"
                className="min-h-[44px] min-w-[44px] rounded-full accent-bg flex items-center justify-center tactile-press cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* Integrated Hairline-Divided Incoming & Outgoing Breakdown */}
          <div className="lg:col-span-5 grid grid-cols-2 lg:grid-cols-1 border-t lg:border-t-0 lg:border-l border-slate-900/[0.06] dark:border-white/[0.07] divide-x lg:divide-x-0 lg:divide-y divide-slate-900/[0.06] dark:divide-white/[0.07]">
            <div className="p-5 sm:p-6 lg:px-7 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Owed to you
                </span>
                <span className="w-7 h-7 rounded-full bg-emerald-500/10 text-[#047857] dark:text-[#34d399] flex items-center justify-center">
                  <TrendingUp className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2 flex-wrap">
                <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#047857] dark:text-[#34d399]">
                  {formatCurrency(totalOwed, defaultCurrency)}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">Incoming</span>
              </div>
            </div>

            <div className="p-5 sm:p-6 lg:px-7 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  You owe
                </span>
                <span className="w-7 h-7 rounded-full bg-rose-500/10 text-[#be123c] dark:text-[#fb7185] flex items-center justify-center">
                  <TrendingDown className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2 flex-wrap">
                <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#be123c] dark:text-[#fb7185]">
                  {formatCurrency(totalOwe, defaultCurrency)}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">Outgoing</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Search & Recessed Segmented Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="groups-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter groups by name or category..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl surface-card text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
          />
        </div>

        {categories.length > 1 && (
          <div className="flex items-center gap-1 p-1 rounded-xl surface-recessed overflow-x-auto no-scrollbar">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              const CatIcon = getGroupCategoryIcon(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  aria-label={`Filter groups: ${cat}`}
                  title={cat}
                  className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center transition cursor-pointer shrink-0 ${
                    isSelected
                      ? 'segment-active'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <CatIcon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Elevated Group Ledger */}
      {filteredGroups.length === 0 ? (
        <div className="p-14 text-center rounded-[24px] surface-card space-y-3.5">
          <div className="w-12 h-12 rounded-2xl surface-recessed text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
            <Users className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            No groups yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            {searchQuery
              ? 'No groups match your search.'
              : 'Create a shared ledger for apartments, trips, or recurring household bills.'}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onCreateGroup}
              aria-label="Create First Group"
              title="Create First Group"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full accent-bg tactile-press cursor-pointer"
            >
              <Plus className="w-5 h-5 stroke-[2.4]" />
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[24px] surface-card divide-y divide-slate-900/[0.05] dark:divide-white/[0.06] overflow-hidden">
          {filteredGroups.map((group) => {
            const balance = groupBalances[group.id] || 0;
            const groupExpenseCount = expenses.filter((e) => e.groupId === group.id).length;

            return (
              <div
                key={group.id}
                onClick={() => onSelectGroup(group.id)}
                className="min-h-[78px] p-4 sm:px-6 flex items-center justify-between gap-4 hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.025] transition-colors cursor-pointer tactile-press"
              >
                {/* Left: Monogram + Name + Quiet Unboxed Metadata */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-tr ${getAvatarGradient(
                      group.name
                    )} font-semibold text-base flex items-center justify-center text-white shrink-0 shadow-xs`}
                  >
                    {group.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                        {group.name}
                      </h4>
                      {group.e2eeEnabled && (
                        <ShieldCheck
                          className="w-3.5 h-3.5 text-[#047857] dark:text-[#34d399] shrink-0"
                          title="Encrypted group ledger"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {group.category && (
                        <>
                          <span>{group.category}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{group.members.length} members</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {groupExpenseCount} {groupExpenseCount === 1 ? 'expense' : 'expenses'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Unboxed Tabular Balance + Disclosure Chevron */}
                <div className="flex items-center gap-3 shrink-0 text-right">
                  <div>
                    {balance > 0.01 ? (
                      <>
                        <span className="text-sm font-semibold font-mono tabular-nums text-[#047857] dark:text-[#34d399] block">
                          +{formatCurrency(balance, group.currency)}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                          owed to you
                        </span>
                      </>
                    ) : balance < -0.01 ? (
                      <>
                        <span className="text-sm font-semibold font-mono tabular-nums text-[#be123c] dark:text-[#fb7185] block">
                          -{formatCurrency(Math.abs(balance), group.currency)}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                          you owe
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        Settled up
                      </span>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
