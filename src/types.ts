export type SplitType = 'equal' | 'exact' | 'percentage' | 'shares' | 'itemized';

export type ExpenseCategory =
  | 'Food & Drink'
  | 'Groceries'
  | 'Housing & Rent'
  | 'Transportation'
  | 'Utilities'
  | 'Entertainment'
  | 'Shopping'
  | 'Travel'
  | 'Healthcare'
  | 'Other';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  phoneCountryCode?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  password?: string;
  createdAt?: string;
  avatar?: string;
  ssoAvatar?: string;
  hasCustomAvatar?: boolean;
  preferredCurrency: string;
  authProvider?: 'password' | 'google' | 'whatsapp';
  twoFactorEnabled?: boolean;
  notificationsEnabled?: boolean;
  paymentHandles?: PaymentHandles;
}

export interface PaymentHandles {
  venmo?: string;
  paypal?: string;
  zelle?: string;
  cashapp?: string;
  upi?: string;
}

export type RecurrenceInterval = 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  interval: RecurrenceInterval;
  startDate: string;
  nextDate?: string;
  endDate?: string;
  autoApply?: boolean;
  lastGeneratedDate?: string;
}

export interface Member {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  phoneCountryCode?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  createdAt?: string;
  avatar?: string;
  isCurrentUser?: boolean;
  isInvited?: boolean;
  inviteSentAt?: string;
  paymentHandles?: PaymentHandles;
}

export interface SplitItem {
  id: string;
  name: string;
  price: number;
  assignedMemberIds: string[];
}

export interface SplitDetail {
  memberId: string;
  amount: number;
  percentage?: number;
  shares?: number;
}

export interface Expense {
  id: string;
  groupId: string; // empty string or 'non_group' for ad-hoc friend expenses
  friendIds?: string[]; // IDs of friends involved in an ad-hoc expense without a group
  isAdHoc?: boolean; // true if added directly with friends without a group
  title: string;
  amount: number;
  currency: string;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  payerId: string; // primary payer
  multiplePayers?: { memberId: string; amount: number }[];
  splitType: SplitType;
  splits: SplitDetail[];
  items?: SplitItem[]; // for itemized bills
  notes?: string;
  isEncrypted?: boolean;
  receiptUrl?: string;
  recurrence?: RecurringRule;
  recurringParentId?: string;
  originalCurrency?: string;
  originalAmount?: number;
  exchangeRate?: number;
  deletedAt?: string;
  deletedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeletedExpenseRecord {
  expense: Expense;
  deletedAt: string;
  deletedBy: string;
}

export interface Settlement {
  id: string;
  groupId: string; // empty string or 'non_group' for ad-hoc settlements
  isAdHoc?: boolean;
  friendIds?: string[];
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  currency: string;
  paymentMethod: 'Cash' | 'Venmo' | 'PayPal' | 'Zelle' | 'CashApp' | 'Bank Transfer' | 'Other';
  date: string;
  notes?: string;
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  currency: string;
  members: Member[];
  category?: string;
  e2eeEnabled?: boolean;
  budgetGoal?: number; // monthly limit
  createdAt: string;
  inviteCode: string;
}

export interface DebtRelation {
  from: string; // memberId
  to: string; // memberId
  amount: number;
}

export interface SimplifiedDebt {
  from: Member;
  to: Member;
  amount: number;
}

export interface PaymentReminder {
  id: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  amount: number;
  currency: string;
  groupTitle: string;
  customMessage: string;
  timestamp: string;
  read?: boolean;
}

export interface BudgetGoal {
  groupId: string;
  monthlyLimit: number;
  month: string; // YYYY-MM
}

export interface PendingOfflineMutation {
  id: string;
  type:
    | 'add_expense'
    | 'update_expense'
    | 'delete_expense'
    | 'restore_expense'
    | 'add_settlement'
    | 'save_group'
    | 'update_group'
    | 'delete_group'
    | 'save_friend'
    | 'update_profile'
    | 'mark_notifications_read'
    | 'expense_added'
    | 'expense_updated'
    | 'settlement_added';
  payload: any;
  timestamp: string;
}

export interface ExtractedMember {
  name: string;
  email?: string;
  phone?: string;
  role?: string;
}

export interface ExtractedExpenseItem {
  name: string;
  price: number;
  quantity?: number;
}

export interface ExtractedExpense {
  id: string;
  title: string;
  amount: number;
  currency?: string;
  category: ExpenseCategory;
  date: string;
  payerName: string;
  involvedMembers: string[];
  splitType?: SplitType;
  notes?: string;
  items?: ExtractedExpenseItem[];
  selected?: boolean;
}

export interface ExtractedGroupData {
  name?: string;
  category?: string;
  currency?: string;
  members?: ExtractedMember[];
  description?: string;
}

export interface ImageExtractionResult {
  detectedType: 'single_receipt' | 'multiple_expenses' | 'group_roster' | 'mixed_group_and_expenses';
  confidence?: number;
  summary: string;
  groupData?: ExtractedGroupData;
  expenses: ExtractedExpense[];
}
