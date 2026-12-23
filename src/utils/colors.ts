import {
  Utensils,
  ShoppingCart,
  Home,
  Car,
  Zap,
  Film,
  ShoppingBag,
  Plane,
  HeartPulse,
  Receipt,
} from 'lucide-react';
import { ExpenseCategory } from '../types';

export interface CategoryVisualConfig {
  icon: any;
  color: string;
  gradient: string;
  iconBg: string;
  badgeBg: string;
  filterActive: string;
  borderTint: string;
}

/**
 * Refined translucent jewel-tinted icon wells (Apple Wallet / Mercury craft)
 * replacing loud saturated 2-color gradient squares so financial numerals remain
 * the primary visual anchor in every ledger row.
 */
export const CATEGORY_THEMES: Record<ExpenseCategory, CategoryVisualConfig> = {
  'Food & Drink': {
    icon: Utensils,
    color: '#b45309',
    gradient: 'from-amber-600 to-orange-600',
    iconBg: 'bg-amber-500/10 text-amber-700 dark:bg-amber-400/12 dark:text-amber-300 ring-1 ring-inset ring-amber-500/15',
    badgeBg: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-amber-500/20',
  },
  Groceries: {
    icon: ShoppingCart,
    color: '#047857',
    gradient: 'from-emerald-600 to-teal-700',
    iconBg: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300 ring-1 ring-inset ring-emerald-500/15',
    badgeBg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-emerald-500/20',
  },
  'Housing & Rent': {
    icon: Home,
    color: '#4338ca',
    gradient: 'from-indigo-600 to-slate-700',
    iconBg: 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/12 dark:text-indigo-300 ring-1 ring-inset ring-indigo-500/15',
    badgeBg: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-indigo-500/20',
  },
  Transportation: {
    icon: Car,
    color: '#0369a1',
    gradient: 'from-sky-600 to-blue-700',
    iconBg: 'bg-sky-500/10 text-sky-700 dark:bg-sky-400/12 dark:text-sky-300 ring-1 ring-inset ring-sky-500/15',
    badgeBg: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-sky-500/20',
  },
  Utilities: {
    icon: Zap,
    color: '#0e7490',
    gradient: 'from-cyan-600 to-teal-700',
    iconBg: 'bg-cyan-500/10 text-cyan-700 dark:bg-cyan-400/12 dark:text-cyan-300 ring-1 ring-inset ring-cyan-500/15',
    badgeBg: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-cyan-500/20',
  },
  Entertainment: {
    icon: Film,
    color: '#be185d',
    gradient: 'from-pink-600 to-rose-700',
    iconBg: 'bg-pink-500/10 text-pink-700 dark:bg-pink-400/12 dark:text-pink-300 ring-1 ring-inset ring-pink-500/15',
    badgeBg: 'bg-pink-500/10 text-pink-700 dark:text-pink-300 border border-pink-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-pink-500/20',
  },
  Shopping: {
    icon: ShoppingBag,
    color: '#6d28d9',
    gradient: 'from-violet-600 to-indigo-700',
    iconBg: 'bg-violet-500/10 text-violet-700 dark:bg-violet-400/12 dark:text-violet-300 ring-1 ring-inset ring-violet-500/15',
    badgeBg: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-violet-500/20',
  },
  Travel: {
    icon: Plane,
    color: '#0d7a72',
    gradient: 'from-teal-600 to-emerald-700',
    iconBg: 'bg-teal-500/10 text-teal-700 dark:bg-teal-400/12 dark:text-teal-300 ring-1 ring-inset ring-teal-500/15',
    badgeBg: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-teal-500/20',
  },
  Healthcare: {
    icon: HeartPulse,
    color: '#be123c',
    gradient: 'from-rose-600 to-red-700',
    iconBg: 'bg-rose-500/10 text-rose-700 dark:bg-rose-400/12 dark:text-rose-300 ring-1 ring-inset ring-rose-500/15',
    badgeBg: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-rose-500/20',
  },
  Other: {
    icon: Receipt,
    color: '#475569',
    gradient: 'from-slate-600 to-slate-700',
    iconBg: 'bg-slate-500/10 text-slate-600 dark:bg-slate-400/12 dark:text-slate-300 ring-1 ring-inset ring-slate-500/15',
    badgeBg: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/15',
    filterActive: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950',
    borderTint: 'border-slate-500/20',
  },
};

export const getCategoryTheme = (category: string): CategoryVisualConfig => {
  if (category in CATEGORY_THEMES) {
    return CATEGORY_THEMES[category as ExpenseCategory];
  }
  return CATEGORY_THEMES['Other'];
};

// Refined deep jewel-tone monogram surfaces for avatars without a photo
const AVATAR_GRADIENTS = [
  'from-[#0f4c5c] to-[#0d7a72]',
  'from-[#1e3a5f] to-[#2563eb]',
  'from-[#312e81] to-[#4f46e5]',
  'from-[#065f46] to-[#059669]',
  'from-[#6b2149] to-[#be185d]',
  'from-[#7c2d12] to-[#c2410c]',
  'from-[#334155] to-[#0f172a]',
  'from-[#155e75] to-[#0284c7]',
];

export const getAvatarGradient = (name: string = ''): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_GRADIENTS.length;
  return AVATAR_GRADIENTS[index];
};

export const getGroupCategoryTheme = (category?: string) => {
  switch (category?.toLowerCase()) {
    case 'trip':
    case 'travel':
      return {
        badge: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/15',
        gradient: 'from-[#0f4c5c] to-[#0d7a72]',
      };
    case 'apartment':
    case 'home':
    case 'housing':
      return {
        badge: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/15',
        gradient: 'from-[#312e81] to-[#4f46e5]',
      };
    case 'couple':
    case 'romance':
      return {
        badge: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/15',
        gradient: 'from-[#6b2149] to-[#be185d]',
      };
    case 'project':
    case 'work':
      return {
        badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/15',
        gradient: 'from-[#1e3a5f] to-[#0284c7]',
      };
    case 'event':
    case 'party':
      return {
        badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/15',
        gradient: 'from-[#7c2d12] to-[#c2410c]',
      };
    default:
      return {
        badge: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/15',
        gradient: 'from-[#334155] to-[#0f172a]',
      };
  }
};
