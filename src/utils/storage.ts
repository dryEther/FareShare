import { Group, Expense, Settlement, User, Member, PendingOfflineMutation, PaymentReminder, DeletedExpenseRecord } from '../types';

const STORAGE_KEYS = {
  CURRENT_USER: 'fareshare_current_user',
  ACCOUNTS: 'fareshare_saved_accounts',
  ACCOUNT_PASSWORDS: 'fareshare_account_passwords',
  GROUPS: 'fareshare_groups',
  FRIENDS: 'fareshare_friends',
  EXPENSES: 'fareshare_expenses',
  DELETED_EXPENSES: 'fareshare_deleted_expenses',
  SETTLEMENTS: 'fareshare_settlements',
  OFFLINE_MUTATIONS: 'fareshare_offline_mutations',
  NOTIFICATIONS: 'fareshare_notifications',
  GROUP_KEYS: 'fareshare_group_passphrases',
  ACTIVE_GROUP_ID: 'fareshare_active_group_id',
};

export const DEFAULT_USER: User = {
  id: 'usr_me',
  name: 'New User',
  email: '',
  phone: '',
  emailVerified: false,
  phoneVerified: false,
  preferredCurrency: '$',
  paymentHandles: {},
};

// Global clean-slate version flag to delete all legacy accounts & data on load
const CLEAN_SLATE_RESET_FLAG = 'fareshare_wipe_all_data_and_accounts_v7';

function purgeAllAccountsAndDataOnRequest(): void {
  try {
    if (localStorage.getItem(CLEAN_SLATE_RESET_FLAG) !== 'clean') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('fareshare_') || k.startsWith('splitwise_'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(CLEAN_SLATE_RESET_FLAG, 'clean');
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(DEFAULT_USER));
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.FRIENDS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.SETTLEMENTS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([]));
    }
  } catch {}
}

function purgeLegacySampleData(): void {
  try {
    const sampleGroupIds = new Set(['grp_apt_4b', 'grp_kyoto_trip']);
    const sampleMemberIds = new Set(['mem_maya', 'mem_liam', 'mem_elena']);

    const rawCurrent = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (rawCurrent) {
      const current: User = JSON.parse(rawCurrent);
      if (current?.email?.endsWith('@workspace.local')) {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      }
    }

    const rawAccounts = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
    if (rawAccounts) {
      const accounts: User[] = JSON.parse(rawAccounts);
      const filtered = accounts.filter((a) => !a.email?.endsWith('@workspace.local'));
      if (filtered.length !== accounts.length) {
        localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(filtered));
      }
    }

    const rawGroups = localStorage.getItem(STORAGE_KEYS.GROUPS);
    if (rawGroups) {
      const groups: Group[] = JSON.parse(rawGroups);
      const filtered = groups.filter((g) => !sampleGroupIds.has(g.id));
      if (filtered.length !== groups.length) {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(filtered));
      }
    }

    const rawFriends = localStorage.getItem(STORAGE_KEYS.FRIENDS);
    if (rawFriends) {
      const friends: Member[] = JSON.parse(rawFriends);
      const filtered = friends.filter((f) => !sampleMemberIds.has(f.id));
      if (filtered.length !== friends.length) {
        localStorage.setItem(STORAGE_KEYS.FRIENDS, JSON.stringify(filtered));
      }
    }

    const rawExpenses = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    if (rawExpenses) {
      const expenses: Expense[] = JSON.parse(rawExpenses);
      const filtered = expenses.filter((e) => !e.id.startsWith('exp_sample_'));
      if (filtered.length !== expenses.length) {
        localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(filtered));
      }
    }
  } catch {}
}

purgeAllAccountsAndDataOnRequest();
purgeLegacySampleData();

export const StorageService = {
  getCurrentUser(): User {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_USER;
  },

  isAuthenticated(user?: User | null): boolean {
    if (!user) return false;
    const hasValidEmail = Boolean(
      user.email && user.email.trim() !== '' && !user.email.endsWith('@workspace.local')
    );
    const hasValidPhone = Boolean(user.phone && user.phone.trim() !== '');
    return Boolean(
      user.id &&
      user.id !== 'usr_me' &&
      user.name &&
      user.name.trim() !== '' &&
      user.name !== 'New User' &&
      (hasValidEmail || hasValidPhone)
    );
  },

  logout(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    } catch {}
  },

  saveAccountPassword(emailOrPhone: string, pass: string): void {
    try {
      const key = emailOrPhone.trim().toLowerCase();
      const raw = localStorage.getItem(STORAGE_KEYS.ACCOUNT_PASSWORDS);
      const map: Record<string, string> = raw ? JSON.parse(raw) : {};
      map[key] = pass;
      localStorage.setItem(STORAGE_KEYS.ACCOUNT_PASSWORDS, JSON.stringify(map));
    } catch {}
  },

  verifyPassword(emailOrPhone: string, pass: string): boolean {
    try {
      if (!pass) return false;
      const key = emailOrPhone.trim().toLowerCase();
      const raw = localStorage.getItem(STORAGE_KEYS.ACCOUNT_PASSWORDS);
      if (!raw) return false;
      const map: Record<string, string> = JSON.parse(raw);
      if (!map[key]) return false;
      return map[key] === pass;
    } catch {
      return false;
    }
  },

  setCurrentUser(user: User): void {
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    // Immediately propagate user name, email & avatar update across all groups and friends
    try {
      const rawGroups = localStorage.getItem(STORAGE_KEYS.GROUPS);
      if (rawGroups) {
        const groups: Group[] = JSON.parse(rawGroups);
        let groupsModified = false;
        const updatedGroups = groups.map((g) => ({
          ...g,
          members: g.members.map((m) => {
            if (
              m.id === user.id &&
              (m.name !== user.name || m.email !== user.email || m.avatar !== user.avatar)
            ) {
              groupsModified = true;
              return { ...m, name: user.name, email: user.email, avatar: user.avatar };
            }
            return m;
          }),
        }));
        if (groupsModified) {
          localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(updatedGroups));
        }
      }

      const rawFriends = localStorage.getItem(STORAGE_KEYS.FRIENDS);
      if (rawFriends) {
        const friends: Member[] = JSON.parse(rawFriends);
        let friendsModified = false;
        const updatedFriends = friends.map((f) => {
          if (
            f.id === user.id &&
            (f.name !== user.name || f.email !== user.email || f.avatar !== user.avatar)
          ) {
            friendsModified = true;
            return { ...f, name: user.name, email: user.email, avatar: user.avatar };
          }
          return f;
        });
        if (friendsModified) {
          localStorage.setItem(STORAGE_KEYS.FRIENDS, JSON.stringify(updatedFriends));
        }
      }
    } catch {}
  },

  getGroups(): Group[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.GROUPS);
      if (saved) {
        const groups: Group[] = JSON.parse(saved);
        const currentUser = this.getCurrentUser();
        let changed = false;
        const synced = groups.map((g) => ({
          ...g,
          members: g.members.map((m) => {
            if (
              m.id === currentUser.id &&
              (m.name !== currentUser.name ||
                m.email !== currentUser.email ||
                m.avatar !== currentUser.avatar)
            ) {
              changed = true;
              return {
                ...m,
                name: currentUser.name,
                email: currentUser.email,
                avatar: currentUser.avatar,
              };
            }
            return m;
          }),
        }));
        if (changed) {
          localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(synced));
        }
        return synced;
      }
    } catch {}
    return [];
  },

  saveGroups(groups: Group[]): void {
    localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(groups));
  },

  getActiveGroupId(): string {
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_GROUP_ID);
    const groups = this.getGroups();
    if (saved && groups.some((g) => g.id === saved)) return saved;
    return groups[0]?.id || '';
  },

  setActiveGroupId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_GROUP_ID, id);
  },

  getExpenses(): Expense[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EXPENSES);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  },

  saveExpenses(expenses: Expense[]): void {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  },

  getDeletedExpenses(): DeletedExpenseRecord[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DELETED_EXPENSES);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  },

  saveDeletedExpenses(records: DeletedExpenseRecord[]): void {
    localStorage.setItem(STORAGE_KEYS.DELETED_EXPENSES, JSON.stringify(records));
  },

  softDeleteExpense(expenseOrId: Expense | string, deletedBy: string): void {
    const records = this.getDeletedExpenses();
    let expense: Expense | undefined;
    if (typeof expenseOrId === 'string') {
      expense = this.getExpenses().find((e) => e.id === expenseOrId);
    } else {
      expense = expenseOrId;
    }
    if (!expense) return;

    const newRecord: DeletedExpenseRecord = {
      expense: {
        ...expense,
        deletedAt: new Date().toISOString(),
        deletedBy,
      },
      deletedAt: new Date().toISOString(),
      deletedBy,
    };
    // Keep up to 100 recent deleted expenses
    const updated = [newRecord, ...records.filter((r) => r.expense.id !== expense!.id)].slice(0, 100);
    this.saveDeletedExpenses(updated);
  },

  restoreExpense(expenseId: string): Expense | null {
    const records = this.getDeletedExpenses();
    const match = records.find((r) => r.expense.id === expenseId);
    if (!match) return null;

    // Remove from deleted records
    const updatedRecords = records.filter((r) => r.expense.id !== expenseId);
    this.saveDeletedExpenses(updatedRecords);

    // Restore into active expenses
    const active = this.getExpenses();
    const restoredExpense: Expense = {
      ...match.expense,
      deletedAt: undefined,
      deletedBy: undefined,
      updatedAt: new Date().toISOString(),
    };
    this.saveExpenses([restoredExpense, ...active.filter((e) => e.id !== expenseId)]);
    return restoredExpense;
  },

  permanentlyDeleteExpense(expenseId: string): void {
    const records = this.getDeletedExpenses();
    const updatedRecords = records.filter((r) => r.expense.id !== expenseId);
    this.saveDeletedExpenses(updatedRecords);
  },

  getSettlements(): Settlement[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTLEMENTS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  },

  saveSettlements(settlements: Settlement[]): void {
    localStorage.setItem(STORAGE_KEYS.SETTLEMENTS, JSON.stringify(settlements));
  },

  getPendingMutations(): PendingOfflineMutation[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.OFFLINE_MUTATIONS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  },

  addPendingMutation(mutation: PendingOfflineMutation): void {
    const list = this.getPendingMutations();
    list.push(mutation);
    localStorage.setItem(STORAGE_KEYS.OFFLINE_MUTATIONS, JSON.stringify(list));
  },

  clearPendingMutations(): void {
    localStorage.removeItem(STORAGE_KEYS.OFFLINE_MUTATIONS);
  },

  getGroupPassphrase(groupId: string): string {
    try {
      const map = JSON.parse(localStorage.getItem(STORAGE_KEYS.GROUP_KEYS) || '{}');
      return map[groupId] || 'FareShare-Passphrase';
    } catch {
      return 'FareShare-Passphrase';
    }
  },

  setGroupPassphrase(groupId: string, passphrase: string): void {
    const map = JSON.parse(localStorage.getItem(STORAGE_KEYS.GROUP_KEYS) || '{}');
    map[groupId] = passphrase;
    localStorage.setItem(STORAGE_KEYS.GROUP_KEYS, JSON.stringify(map));
  },

  getNotifications(): PaymentReminder[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  },

  saveNotifications(list: PaymentReminder[]): void {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
  },

  getFriends(): Member[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FRIENDS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {}

    // Seed friends from existing groups if not yet saved
    const groups = this.getGroups();
    const currentUser = this.getCurrentUser();
    const friendMap = new Map<string, Member>();
    for (const g of groups) {
      for (const m of g.members) {
        if (m.id !== currentUser.id && !friendMap.has(m.id)) {
          friendMap.set(m.id, m);
        }
      }
    }
    const initialFriends = Array.from(friendMap.values());
    if (initialFriends.length > 0) {
      this.saveFriends(initialFriends);
    }
    return initialFriends;
  },

  saveFriends(friends: Member[]): void {
    localStorage.setItem(STORAGE_KEYS.FRIENDS, JSON.stringify(friends));
  },

  addFriend(friend: Member): void {
    const list = this.getFriends();
    if (!list.some((f) => f.id === friend.id)) {
      list.push(friend);
      this.saveFriends(list);
    }
  },

  updateMemberName(
    memberId: string,
    newName: string,
    newEmail?: string
  ): { groups: Group[]; friends: Member[]; currentUser: User } {
    const trimmed = newName.trim();
    const currentUser = this.getCurrentUser();

    if (memberId === currentUser.id && trimmed) {
      currentUser.name = trimmed;
      if (newEmail !== undefined) currentUser.email = newEmail.trim();
      this.setCurrentUser(currentUser);
    }

    const groups = this.getGroups();
    const updatedGroups = groups.map((g) => ({
      ...g,
      members: g.members.map((m) => {
        if (m.id === memberId) {
          return {
            ...m,
            name: trimmed || m.name,
            email: newEmail !== undefined ? newEmail.trim() : m.email,
          };
        }
        return m;
      }),
    }));
    this.saveGroups(updatedGroups);

    const friends = this.getFriends();
    const updatedFriends = friends.map((f) => {
      if (f.id === memberId) {
        return {
          ...f,
          name: trimmed || f.name,
          email: newEmail !== undefined ? newEmail.trim() : f.email,
        };
      }
      return f;
    });
    this.saveFriends(updatedFriends);

    return { groups: updatedGroups, friends: updatedFriends, currentUser };
  },

  resolveMemberName(memberId: string): string {
    const currentUser = this.getCurrentUser();
    if (memberId === currentUser.id) return currentUser.name;
    const friends = this.getFriends();
    const friend = friends.find((f) => f.id === memberId);
    if (friend) return friend.name;
    const groups = this.getGroups();
    for (const g of groups) {
      const m = g.members.find((mem) => mem.id === memberId);
      if (m) return m.name;
    }
    return 'Someone';
  },

  getSavedAccounts(): User[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  },

  saveAccount(user: User): void {
    try {
      const accounts = this.getSavedAccounts();
      const existingIdx = accounts.findIndex(
        (a) => a.id === user.id || (user.email && a.email?.toLowerCase() === user.email.toLowerCase())
      );
      let updated: User[];
      if (existingIdx >= 0) {
        updated = [...accounts];
        updated[existingIdx] = { ...updated[existingIdx], ...user };
      } else {
        updated = [user, ...accounts];
      }
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(updated));
    } catch {}
  },

  syncNewAccountWithInvites(newUser: User): {
    updatedGroups: Group[];
    updatedFriends: Member[];
    updatedExpenses: Expense[];
    matchesFound: number;
    syncedGroupNames: string[];
  } {
    const groups = this.getGroups();
    const friends = this.getFriends();
    const expenses = this.getExpenses();

    const cleanEmail = (newUser.email || '').trim().toLowerCase();
    const cleanPhone = (newUser.phone || '').replace(/\D/g, '');

    const oldIdMap = new Map<string, string>();
    let matchesFound = 0;
    const syncedGroupNames: string[] = [];

    // 1. Scan and update groups
    const updatedGroups = groups.map((g) => {
      let groupMatched = false;
      const updatedMembers = g.members.map((m) => {
        const mEmail = (m.email || '').trim().toLowerCase();
        const mPhone = (m.phone || '').replace(/\D/g, '');

        const emailMatch = cleanEmail && mEmail && cleanEmail === mEmail;
        const phoneMatch = cleanPhone && mPhone && cleanPhone === mPhone;

        if (emailMatch || phoneMatch) {
          matchesFound++;
          groupMatched = true;
          oldIdMap.set(m.id, newUser.id);
          return {
            ...m,
            id: newUser.id,
            name: newUser.name,
            email: newUser.email,
            phone: newUser.phone,
            emailVerified: Boolean(newUser.emailVerified),
            phoneVerified: Boolean(newUser.phoneVerified),
            isInvited: false,
          };
        }
        return m;
      });

      if (groupMatched && !syncedGroupNames.includes(g.name)) {
        syncedGroupNames.push(g.name);
      }

      return {
        ...g,
        members: updatedMembers,
      };
    });

    // 2. Scan and update friends list
    const updatedFriends = friends.map((f) => {
      const fEmail = (f.email || '').trim().toLowerCase();
      const fPhone = (f.phone || '').replace(/\D/g, '');

      const emailMatch = cleanEmail && fEmail && cleanEmail === fEmail;
      const phoneMatch = cleanPhone && fPhone && cleanPhone === fPhone;

      if (emailMatch || phoneMatch) {
        oldIdMap.set(f.id, newUser.id);
        return {
          ...f,
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          phone: newUser.phone,
          emailVerified: Boolean(newUser.emailVerified),
          phoneVerified: Boolean(newUser.phoneVerified),
          isInvited: false,
        };
      }
      return f;
    });

    // 3. Scan and update expenses referencing old IDs
    const updatedExpenses = expenses.map((exp) => {
      let changed = false;
      let newPayerId = exp.payerId;
      if (oldIdMap.has(exp.payerId)) {
        newPayerId = newUser.id;
        changed = true;
      }

      const newSplits = exp.splits.map((s) => {
        if (oldIdMap.has(s.memberId)) {
          changed = true;
          return { ...s, memberId: newUser.id };
        }
        return s;
      });

      const newFriendIds = exp.friendIds?.map((fid) => {
        if (oldIdMap.has(fid)) {
          changed = true;
          return newUser.id;
        }
        return fid;
      });

      if (changed) {
        return {
          ...exp,
          payerId: newPayerId,
          splits: newSplits,
          friendIds: newFriendIds,
        };
      }
      return exp;
    });

    if (matchesFound > 0 || oldIdMap.size > 0) {
      this.saveGroups(updatedGroups);
      this.saveFriends(updatedFriends);
      this.saveExpenses(updatedExpenses);
    }

    return {
      updatedGroups,
      updatedFriends,
      updatedExpenses,
      matchesFound,
      syncedGroupNames,
    };
  },

  clearAllData(): void {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('fareshare_') || k.startsWith('splitwise_'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(CLEAN_SLATE_RESET_FLAG, 'clean');
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(DEFAULT_USER));
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.FRIENDS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.SETTLEMENTS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([]));
    } catch {}
  },
};

