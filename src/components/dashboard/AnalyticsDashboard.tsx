import React, { useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import {
  TrendingUp,
  Target,
  Sparkles,
  AlertTriangle,
  PieChart as PieIcon,
  BarChart3,
  Calendar,
  CheckCircle,
  Lightbulb,
  Loader2,
} from 'lucide-react';
import { Group, Expense, Settlement, Member } from '../../types';
import { formatCurrency } from '../../utils/currency';
import { useTheme } from '../../context/ThemeContext';

interface AnalyticsDashboardProps {
  group: Group;
  expenses: Expense[];
  settlements: Settlement[];
  currentUser: Member;
}

const CATEGORY_COLORS: Record<string, string> = {
  'Food & Drink': '#10B981', // emerald
  Groceries: '#3B82F6', // blue
  'Housing & Rent': '#8B5CF6', // purple
  Transportation: '#F59E0B', // amber
  Utilities: '#06B6D4', // cyan
  Entertainment: '#EC4899', // pink
  Shopping: '#F97316', // orange
  Travel: '#14B8A6', // teal
  Healthcare: '#EF4444', // red
  Other: '#6366F1', // indigo
};

const MEMBER_COLORS = [
  '#10B981', // emerald
  '#6366F1', // indigo
  '#EC4899', // pink
  '#F59E0B', // amber
  '#06B6D4', // cyan
  '#8B5CF6', // purple
  '#F97316', // orange
  '#14B8A6', // teal
];

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  group,
  expenses,
  settlements,
  currentUser,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const totalSpent = expenses.reduce((acc, e) => acc + e.amount, 0);
  const budgetGoal = group.budgetGoal || 1500;
  const budgetPercent = Math.min(100, Math.round((totalSpent / budgetGoal) * 100));
  const isOverBudget = totalSpent > budgetGoal;

  // Category distribution data for Pie Chart
  const categoryMap: Record<string, number> = {};
  expenses.forEach((e) => {
    categoryMap[e.category] = (categoryMap[e.category] || 0) + e.amount;
  });

  const categoryData = Object.entries(categoryMap).map(([name, value]) => ({
    name,
    value: Math.round(value * 100) / 100,
    color: CATEGORY_COLORS[name] || '#94A3B8',
  }));

  // Spending over time (by Date)
  const dateMap: Record<string, number> = {};
  expenses
    .slice()
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .forEach((e) => {
      const d = e.date.substring(5); // MM-DD
      dateMap[d] = (dateMap[d] || 0) + e.amount;
    });

  const timelineData = Object.entries(dateMap).map(([date, amount]) => ({
    date,
    amount: Math.round(amount * 100) / 100,
  }));

  // Spending by Member (Who paid what total)
  const memberSpendingMap: Record<string, number> = {};
  group.members.forEach((m) => (memberSpendingMap[m.id] = 0));
  expenses.forEach((e) => {
    memberSpendingMap[e.payerId] = (memberSpendingMap[e.payerId] || 0) + e.amount;
  });

  const memberData = group.members.map((m) => {
    const isUser = m.id === currentUser.id;
    const resolvedName = isUser ? currentUser.name : m.name;
    return {
      name: (resolvedName.split(' ')[0] || 'Member') + (isUser ? ' (You)' : ''),
      amount: Math.round((memberSpendingMap[m.id] || 0) * 100) / 100,
    };
  });

  // Gemini AI Budget Advisor Handler
  const handleGetAiBudgetAdvice = async () => {
    setLoadingAi(true);
    setAiAdvice(null);
    try {
      const res = await fetch('/api/gemini/budget-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupName: group.name,
          budgetGoal,
          totalSpent,
          categoryBreakdown: categoryMap,
          membersCount: group.members.length,
        }),
      });

      if (!res.ok) throw new Error('Could not get AI advice');
      const data = await res.json();
      setAiAdvice(data.advice || 'Keep tracking costs regularly!');
    } catch (err: any) {
      setAiAdvice('Unable to generate AI analysis at this moment. Review the charts below.');
    } finally {
      setLoadingAi(false);
    }
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '0.75rem',
    fontSize: '0.75rem',
    color: isDark ? '#F8FAFC' : '#0F172A',
    boxShadow: isDark
      ? '0 10px 15px -3px rgba(0, 0, 0, 0.4)'
      : '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
  };

  const gridColor = isDark ? '#1E293B' : '#F1F5F9';
  const axisColor = isDark ? '#64748B' : '#94A3B8';

  return (
    <div className="space-y-6">
      {/* 1. BUDGET GOAL PROGRESS CARD */}
      <div className={`rounded-3xl border p-6 sm:p-7 shadow-xs transition-all duration-200 ${
        isOverBudget
          ? 'bg-gradient-to-br from-rose-500/10 via-amber-500/5 to-white dark:to-slate-900/80 border-rose-500/25'
          : 'bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-white dark:to-slate-900/80 border-emerald-500/25'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 mb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Budget & Spending Goal
            </span>
            <div className="flex items-baseline gap-2.5 mt-1">
              <span
                className={`text-3xl sm:text-4xl font-black tracking-tight tabular-nums ${
                  isOverBudget ? 'text-rose-500 dark:text-rose-400' : 'text-slate-900 dark:text-white'
                }`}
              >
                {formatCurrency(totalSpent, group.currency)}
              </span>
              <span className="text-xs sm:text-sm text-slate-400 dark:text-slate-500 font-medium">
                of {formatCurrency(budgetGoal, group.currency)} target
              </span>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {budgetPercent}% used
            </span>
            <span className="text-xs text-slate-400 dark:text-slate-500 block">
              {isOverBudget
                ? `Exceeded by ${formatCurrency(totalSpent - budgetGoal, group.currency)}`
                : `${formatCurrency(budgetGoal - totalSpent, group.currency)} remaining`}
            </span>
          </div>
        </div>

        {/* Apple Style Sleek Progress Bar with radiant gradient */}
        <div className="w-full bg-black/[0.04] dark:bg-white/[0.08] rounded-full h-3 overflow-hidden p-0.5 border border-black/[0.04] dark:border-white/[0.06]">
          <div
            className={`h-full rounded-full transition-all duration-500 shadow-xs ${
              isOverBudget
                ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                : budgetPercent > 85
                ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                : 'bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500'
            }`}
            style={{ width: `${Math.min(100, budgetPercent)}%` }}
          />
        </div>
      </div>

      {/* 2. GEMINI SMART ADVISOR (Apple Intelligence Card) */}
      <div className="rounded-3xl bg-gradient-to-br from-purple-500/10 via-pink-500/5 to-white dark:to-slate-900/80 border border-purple-500/25 p-6 shadow-xs space-y-3 transition-colors duration-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-purple-600 to-pink-500 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Smart Spending Insights</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Gemini velocity analysis and recommendations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGetAiBudgetAdvice}
            disabled={loadingAi}
            aria-label={loadingAi ? 'Analyzing spending insights' : 'Generate Smart Spending Insights'}
            title={loadingAi ? 'Analyzing...' : 'Generate Smart Spending Insights'}
            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white shadow-md shadow-purple-500/20 transition disabled:opacity-50 cursor-pointer"
          >
            {loadingAi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Lightbulb className="w-4 h-4" />
            )}
          </button>
        </div>

        {aiAdvice && (
          <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-800/80 text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line border border-purple-500/20 shadow-xs">
            {aiAdvice}
          </div>
        )}
      </div>

      {/* 3. CHARTS: CATEGORY BREAKDOWN & EXPENSE TIMELINE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        <div className="rounded-3xl bg-white dark:bg-slate-900/60 border border-black/[0.05] dark:border-white/[0.08] p-6 shadow-xs flex flex-col justify-between transition-colors duration-200">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Expenses by Category</h4>
            </div>
            <span className="text-xs text-slate-400">{categoryData.length} categories</span>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            {categoryData.length === 0 ? (
              <p className="text-xs text-slate-400">No expenses to display</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: any) => [`${group.currency}${Number(value).toFixed(2)}`, 'Spent']}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Category Legend */}
          <div className="flex flex-wrap gap-2.5 pt-4 border-t border-black/[0.04] dark:border-white/[0.06]">
            {categoryData.map((item) => (
              <div key={item.name} className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                <span>{item.name}</span>
                <span className="text-slate-400">
                  ({Math.round((item.value / (totalSpent || 1)) * 100)}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Expense Timeline */}
        <div className="rounded-3xl bg-white dark:bg-slate-900/60 border border-black/[0.05] dark:border-white/[0.08] p-6 shadow-xs flex flex-col justify-between transition-colors duration-200">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Spending Trends</h4>
            </div>
            <span className="text-xs text-slate-400">Chronological activity</span>
          </div>

          <div className="h-64 w-full">
            {timelineData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No timeline data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineData}>
                  <defs>
                    <linearGradient id="spendingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.4} />
                      <stop offset="50%" stopColor="#10B981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="date" stroke={axisColor} fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke={axisColor} fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: any) => [`${group.currency}${Number(val).toFixed(2)}`, 'Amount']}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#6366F1"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#spendingGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="pt-4 border-t border-black/[0.04] dark:border-white/[0.06] text-[11px] text-slate-400 flex items-center justify-between">
            <span>Aggregated spikes</span>
            <span>Total: {formatCurrency(totalSpent, group.currency)}</span>
          </div>
        </div>
      </div>

      {/* 4. MEMBER OUTLAYS BAR CHART */}
      <div className="rounded-3xl bg-white dark:bg-slate-900/60 border border-black/[0.05] dark:border-white/[0.08] p-6 shadow-xs transition-colors duration-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Upfront Outlays by Member</h4>
          </div>
          <span className="text-xs text-slate-400">Total payments paid out of pocket</span>
        </div>

        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={memberData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="name" stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={axisColor} fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(val: any) => [`${group.currency}${Number(val).toFixed(2)}`, 'Paid Upfront']}
              />
              <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                {memberData.map((entry, index) => (
                  <Cell
                    key={`member-bar-${index}`}
                    fill={MEMBER_COLORS[index % MEMBER_COLORS.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
