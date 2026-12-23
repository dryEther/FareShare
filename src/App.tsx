import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Plus,
  CreditCard,
  Scale,
  Search,
  Bell,
  Settings,
  ChevronDown,
  Receipt,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  X,
  Undo2,
  Archive,
  Repeat,
  MoreHorizontal,
  FileDown,
  Users,
  Users2,
  Activity,
  LayoutGrid,
  BarChart3,
} from 'lucide-react';
import { Group, Expense, Settlement, User, SimplifiedDebt, PaymentReminder, Member, ExpenseCategory } from './types';
import { StorageService, DEFAULT_USER } from './utils/storage';
import { CloudSyncService, SyncedWorkspace } from './utils/cloudSync';
import { FareShareBackupPayload } from './utils/vaultBackup';
import { formatCurrency } from './utils/currency';
import { calculateNetBalances } from './utils/debtSimplification';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { getCategoryTheme, getAvatarGradient } from './utils/colors';
import { checkAndGenerateRecurringExpenses } from './utils/recurringExpenses';
import { exportGroupLedgerPdf } from './utils/pdfExport';

// Modals and Components
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { AuthGate } from './components/auth/AuthGate';
import { AuthModal } from './components/auth/AuthModal';
import { AddExpenseModal } from './components/expenses/AddExpenseModal';
import { ExpenseDetailModal } from './components/expenses/ExpenseDetailModal';
import { SettleUpModal } from './components/settlement/SettleUpModal';
import { DebtSimplifierView } from './components/settlement/DebtSimplifierView';
import { PaymentReminderModal } from './components/reminders/PaymentReminderModal';
import { AnalyticsDashboard } from './components/dashboard/AnalyticsDashboard';
import { DisputeMediatorModal } from './components/disputes/DisputeMediatorModal';
import { GroupSettingsModal } from './components/groups/GroupSettingsModal';
import { CreateGroupModal } from './components/groups/CreateGroupModal';
import { NotificationsDrawer } from './components/notifications/NotificationsDrawer';
import { ThemeToggle } from './components/common/ThemeToggle';
import { FareShareLogo } from './components/common/FareShareLogo';
import { UserAvatar } from './components/common/UserAvatar';
import { TrashHistoryModal } from './components/expenses/TrashHistoryModal';
import { RecurringExpensesModal } from './components/expenses/RecurringExpensesModal';

// Navigation & Views
import { BottomTabBar, MainTabType } from './components/navigation/BottomTabBar';
import { AIQuickEntryModal } from './components/expenses/AIQuickEntryModal';
import { FriendsView } from './components/friends/FriendsView';
import { ActivityView } from './components/activity/ActivityView';
import { ProfileView } from './components/profile/ProfileView';
import { GroupsListView } from './components/groups/GroupsListView';
import { SmartImageExtractorModal } from './components/common/SmartImageExtractorModal';

const ALL_CATEGORIES = [
  'All',
  'Food & Drink',
  'Groceries',
  'Housing & Rent',
  'Transportation',
  'Utilities',
  'Entertainment',
  'Shopping',
  'Travel',
];

export default function App() {
  const prefersReducedMotion = useReducedMotion();

  // Active User State
  const [currentUser, setCurrentUser] = useState<User>(() => StorageService.getCurrentUser());

  // Groups State
  const [groups, setGroups] = useState<Group[]>(() => StorageService.getGroups());
  const [activeGroupId, setActiveGroupId] = useState<string>(() => StorageService.getActiveGroupId());

  // Main Tab Navigation: 'groups' | 'friends' | 'activity' | 'profile'
  const [mainTab, setMainTab] = useState<MainTabType>('groups');
  const [selectedGroupView, setSelectedGroupView] = useState<'all' | 'group'>('group');
  const [isAIQuickEntryOpen, setIsAIQuickEntryOpen] = useState(false);
  const [isImageExtractorOpen, setIsImageExtractorOpen] = useState(false);

  // Slide-Up Group Tools (•••) Drawer State
  const [isGroupDrawerOpen, setIsGroupDrawerOpen] = useState(false);

  // Expenses & Settlements State
  const [expenses, setExpenses] = useState<Expense[]>(() => StorageService.getExpenses());
  const [settlements, setSettlements] = useState<Settlement[]>(() => StorageService.getSettlements());

  // Notifications State
  const [notifications, setNotifications] = useState<PaymentReminder[]>(() =>
    StorageService.getNotifications()
  );

  // Active Group View Tab ('expenses' | 'balances' | 'analytics')
  const [activeTab, setActiveTab] = useState<'expenses' | 'balances' | 'analytics'>('expenses');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Modals Visibility State
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [addExpenseMode, setAddExpenseMode] = useState<'group' | 'adhoc'>('group');
  const [addExpenseFriendId, setAddExpenseFriendId] = useState<string | undefined>(undefined);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [settlePayerId, setSettlePayerId] = useState<string | undefined>(undefined);
  const [settleRecipientId, setSettleRecipientId] = useState<string | undefined>(undefined);
  const [settleAmount, setSettleAmount] = useState<number | undefined>(undefined);
  const [reminderDebt, setReminderDebt] = useState<SimplifiedDebt | null>(null);
  const [isDisputeModalOpen, setIsDisputeModalOpen] = useState(false);
  const [isGroupSettingsOpen, setIsGroupSettingsOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'create' | 'signin' | 'profile' | 'handles'>('create');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  // Recurring Bills & Trash/History Audit
  const [isRecurringOpen, setIsRecurringOpen] = useState(false);
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [undoToast, setUndoToast] = useState<{ id: string; title: string } | null>(null);
  const [pdfExportToast, setPdfExportToast] = useState<string | null>(null);

  // Automated check and generation of recurring expenses on mount
  useEffect(() => {
    const { updatedExpenses, generatedCount } = checkAndGenerateRecurringExpenses(expenses);
    if (generatedCount > 0) {
      setExpenses(updatedExpenses);
      StorageService.saveExpenses(updatedExpenses);
      const newNotif: PaymentReminder = {
        id: `notif_rec_${Date.now()}`,
        senderName: 'FareShare Recurring',
        recipientId: currentUser.id,
        recipientName: currentUser.name,
        amount: 0,
        currency: '',
        groupTitle: 'Automated Recurrence',
        customMessage: `Scheduled billing generated ${generatedCount} new recurring expense instance(s).`,
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [newNotif, ...prev]);
    }
  }, []);

  // Dedicated Friends State
  const [friends, setFriends] = useState<Member[]>(() => StorageService.getFriends());

  // Quick Add vs Manual Add Expense State
  const [quickAddMode, setQuickAddMode] = useState<'group' | 'adhoc'>('group');
  const [quickAddFriendId, setQuickAddFriendId] = useState<string | undefined>(undefined);

  const handleOpenAddExpense = (mode: 'group' | 'adhoc' = 'group', friendId?: string) => {
    setAddExpenseMode(mode);
    setAddExpenseFriendId(friendId);
    setEditingExpense(null);
    setIsAddExpenseOpen(true);
  };

  // Active Group object
  const activeGroup = useMemo(() => {
    return groups.find((g) => g.id === activeGroupId) || groups[0];
  }, [groups, activeGroupId]);

  // Current member in active group
  const currentMember: Member = useMemo(() => {
    const found = activeGroup?.members.find((m) => m.id === currentUser.id);
    return {
      ...(found || {}),
      id: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
      avatar: currentUser.avatar,
      isCurrentUser: true,
    };
  }, [activeGroup, currentUser]);

  // Robust member name resolution
  const resolveMemberName = (memberId: string): string => {
    if (memberId === currentUser.id) return currentUser.name;
    const mActive = activeGroup?.members.find((m) => m.id === memberId);
    if (mActive) return mActive.name;
    for (const g of groups) {
      const found = g.members.find((m) => m.id === memberId);
      if (found) return found.name;
    }
    const foundFriend = friends.find((f) => f.id === memberId);
    if (foundFriend) return foundFriend.name;
    return StorageService.resolveMemberName(memberId);
  };

  // Filtered expenses for active group
  const groupExpenses = useMemo(() => {
    return expenses
      .filter((e) => e.groupId === activeGroup?.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [expenses, activeGroup]);

  // Filtered settlements for active group
  const groupSettlements = useMemo(() => {
    return settlements
      .filter((s) => s.groupId === activeGroup?.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [settlements, activeGroup]);

  const isSyncPullingRef = useRef(false);

  const applyServerWorkspace = useCallback((workspace: SyncedWorkspace) => {
    // Adopt server state and mirror it into local device storage for instant offline reload
    if (workspace.user && workspace.user.id) {
      setCurrentUser((prev) => {
        const merged: User = {
          ...prev,
          ...workspace.user,
          avatar: workspace.user.hasCustomAvatar
            ? workspace.user.avatar
            : workspace.user.avatar || prev.avatar,
        };
        StorageService.setCurrentUser(merged);
        StorageService.saveAccount(merged);
        return merged;
      });
    }

    setGroups(workspace.groups);
    StorageService.saveGroups(workspace.groups);

    setFriends(workspace.friends);
    StorageService.saveFriends(workspace.friends);

    setExpenses(workspace.expenses);
    StorageService.saveExpenses(workspace.expenses);

    if (Array.isArray(workspace.deletedExpenses)) {
      StorageService.saveDeletedExpenses(workspace.deletedExpenses);
    }

    setSettlements(workspace.settlements);
    StorageService.saveSettlements(workspace.settlements);

    setNotifications(workspace.notifications);
    StorageService.saveNotifications(workspace.notifications);

    setActiveGroupId((prevId) => {
      if (prevId && workspace.groups.some((g) => g.id === prevId)) return prevId;
      const nextId = workspace.groups[0]?.id || '';
      if (nextId) StorageService.setActiveGroupId(nextId);
      return nextId;
    });
  }, []);

  const syncWithServer = useCallback(async (): Promise<boolean> => {
    if (isSyncPullingRef.current) return true;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
    isSyncPullingRef.current = true;
    try {
      // Flush any locally queued offline mutations first so local work reaches the server before pulling
      await CloudSyncService.flushPendingMutations();
      const workspace = await CloudSyncService.pullWorkspace();
      if (!workspace) return false;
      applyServerWorkspace(workspace);
      return true;
    } catch {
      return false;
    } finally {
      isSyncPullingRef.current = false;
    }
  }, [applyServerWorkspace]);

  const isUserAuthenticated = StorageService.isAuthenticated(currentUser);

  // Restore server session & pull live shared workspace on mount / sign-in / reconnect
  useEffect(() => {
    let cancelled = false;

    const bootstrapSessionAndSync = async () => {
      const me = await CloudSyncService.getMe();
      if (cancelled) return;
      if (me.authenticated && me.user) {
        setCurrentUser((prev) => {
          const merged = { ...prev, ...me.user };
          StorageService.setCurrentUser(merged);
          StorageService.saveAccount(merged);
          return merged;
        });
        await syncWithServer();
      } else if (isUserAuthenticated) {
        // Attempt sync if an in-memory session token is already active
        await syncWithServer();
      }
    };

    bootstrapSessionAndSync();

    const handleSyncComplete = () => {
      syncWithServer();
    };
    window.addEventListener('fareshare:sync-complete', handleSyncComplete);

    return () => {
      cancelled = true;
      window.removeEventListener('fareshare:sync-complete', handleSyncComplete);
    };
  }, [currentUser.id, isUserAuthenticated, syncWithServer]);

  // Real-Time SSE Sync Hook: pull fresh workspace immediately whenever any member writes a change
  const { sendPaymentNudge } = useRealtimeSync({
    userId: currentUser.id,
    enabled: isUserAuthenticated,
    onRemoteSyncNeeded: () => {
      syncWithServer();
    },
    onPaymentNudge: (nudge) => {
      setNotifications((prev) => (prev.some((n) => n.id === nudge.id) ? prev : [nudge, ...prev]));
    },
  });

  // Calculate Net Balances for active group
  const netBalances = useMemo(() => {
    if (!activeGroup) return {};
    return calculateNetBalances(activeGroup.members, groupExpenses, groupSettlements);
  }, [activeGroup, groupExpenses, groupSettlements]);

  const myBalance = netBalances[currentUser.id] || 0;
  const totalGroupSpending = groupExpenses.reduce((acc, e) => acc + e.amount, 0);

  // Filtered expenses for display
  const displayedExpenses = useMemo(() => {
    return groupExpenses.filter((e) => {
      const matchSearch =
        e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.notes?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCategory = categoryFilter === 'All' || e.category === categoryFilter;
      return matchSearch && matchCategory;
    });
  }, [groupExpenses, searchQuery, categoryFilter]);

  // Handle Add Expense (Local-first + real-time server sync / offline queue)
  const handleAddExpense = (newExpense: Expense) => {
    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    StorageService.saveExpenses(updated);
    void CloudSyncService.syncOrQueue('add_expense', newExpense);
  };

  // Handle Update Expense
  const handleUpdateExpense = (updatedExpense: Expense) => {
    const updated = expenses.map((e) => (e.id === updatedExpense.id ? updatedExpense : e));
    setExpenses(updated);
    StorageService.saveExpenses(updated);
    setSelectedExpense((prev) => (prev && prev.id === updatedExpense.id ? updatedExpense : prev));
    void CloudSyncService.syncOrQueue('update_expense', updatedExpense);
  };

  // Handle Delete Expense (Soft-delete with instant Undo Toast & Audit Trail)
  const handleDeleteExpense = (expenseId: string) => {
    const target = expenses.find((e) => e.id === expenseId);
    if (!target) return;

    StorageService.softDeleteExpense(target, currentUser.name);
    const updated = expenses.filter((e) => e.id !== expenseId);
    setExpenses(updated);
    StorageService.saveExpenses(updated);
    setSelectedExpense(null);
    void CloudSyncService.syncOrQueue('delete_expense', { id: expenseId });

    setUndoToast({ id: expenseId, title: target.title });
    setTimeout(() => {
      setUndoToast((prev) => (prev?.id === expenseId ? null : prev));
    }, 6000);
  };

  // Handle Undo Delete
  const handleUndoDelete = (expenseId: string) => {
    const restored = StorageService.restoreExpense(expenseId);
    if (restored) {
      setExpenses(StorageService.getExpenses());
      setUndoToast(null);
      void CloudSyncService.syncOrQueue('restore_expense', { id: expenseId });
    }
  };

  // Handle Add Settlement
  const handleAddSettlement = (newSettlement: Settlement) => {
    const updated = [newSettlement, ...settlements];
    setSettlements(updated);
    StorageService.saveSettlements(updated);
    void CloudSyncService.syncOrQueue('add_settlement', newSettlement);
  };

  // Handle Create Group
  const handleCreateGroup = (newGroup: Group) => {
    const updated = [...groups, newGroup];
    setGroups(updated);
    StorageService.saveGroups(updated);
    setActiveGroupId(newGroup.id);
    StorageService.setActiveGroupId(newGroup.id);
    setSelectedGroupView('group');
    void CloudSyncService.syncOrQueue('save_group', newGroup).then((ok) => {
      if (ok) syncWithServer();
    });
  };

  // Handle Update Group
  const handleUpdateGroup = (updatedGroup: Group) => {
    const updated = groups.map((g) => (g.id === updatedGroup.id ? updatedGroup : g));
    setGroups(updated);
    StorageService.saveGroups(updated);
    void CloudSyncService.syncOrQueue('update_group', updatedGroup).then((ok) => {
      if (ok) syncWithServer();
    });
  };

  // Deep update for currentUser
  const handleUpdateUser = (updated: User) => {
    setCurrentUser(updated);
    StorageService.setCurrentUser(updated);
    StorageService.saveAccount(updated);

    setGroups((prevGroups) => {
      const updatedGroups = prevGroups.map((g) => ({
        ...g,
        members: g.members.map((m) =>
          m.id === updated.id || m.id === 'usr_me'
            ? {
                ...m,
                name: updated.name,
                email: updated.email,
                phone: updated.phone,
                phoneCountryCode: updated.phoneCountryCode,
                avatar: updated.avatar,
                emailVerified: updated.emailVerified,
                phoneVerified: updated.phoneVerified,
              }
            : m
        ),
      }));
      StorageService.saveGroups(updatedGroups);
      return updatedGroups;
    });

    setFriends((prevFriends) => {
      const updatedFriends = prevFriends.map((f) =>
        f.id === updated.id
          ? {
              ...f,
              name: updated.name,
              email: updated.email,
              phone: updated.phone,
              phoneCountryCode: updated.phoneCountryCode,
              avatar: updated.avatar,
              emailVerified: updated.emailVerified,
              phoneVerified: updated.phoneVerified,
            }
          : f
      );
      StorageService.saveFriends(updatedFriends);
      return updatedFriends;
    });

    void CloudSyncService.syncOrQueue('update_profile', updated);
  };

  // Called when a new account is registered
  const handleAccountCreated = (
    newUser: User,
    syncInfo: { matchesFound: number; syncedGroupNames: string[] }
  ) => {
    setCurrentUser(newUser);

    const reloadedGroups = StorageService.getGroups();
    const reloadedFriends = StorageService.getFriends();
    const reloadedExpenses = StorageService.getExpenses();
    setGroups(reloadedGroups);
    setFriends(reloadedFriends);
    setExpenses(reloadedExpenses);

    if (reloadedGroups.length > 0 && !reloadedGroups.some((g) => g.id === activeGroupId)) {
      setActiveGroupId(reloadedGroups[0].id);
    }

    const welcomeNotif: PaymentReminder = {
      id: `rem_welcome_${Date.now()}`,
      senderName: 'FareShare Verification',
      recipientId: newUser.id,
      recipientName: newUser.name,
      amount: 0,
      currency: newUser.preferredCurrency,
      groupTitle: 'Account Verified & Linked',
      customMessage:
        syncInfo.matchesFound > 0
          ? `Welcome ${newUser.name}! Synced ${syncInfo.matchesFound} invited item(s) from ${syncInfo.syncedGroupNames.join(', ') || 'groups'}.`
          : `Welcome ${newUser.name}! Your account has been verified.`,
      timestamp: new Date().toISOString(),
      read: false,
    };

    setNotifications((prev) => {
      const updated = [welcomeNotif, ...prev];
      StorageService.saveNotifications(updated);
      return updated;
    });
  };

  // Deep update for any member or friend
  const handleUpdateMember = (memberId: string, newName: string, newEmail?: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;

    if (memberId === currentUser.id || memberId === 'usr_me') {
      handleUpdateUser({
        ...currentUser,
        name: trimmed,
        email: newEmail !== undefined ? newEmail.trim() : currentUser.email,
      });
      return;
    }

    const { groups: updatedGroups, friends: updatedFriends } = StorageService.updateMemberName(
      memberId,
      trimmed,
      newEmail
    );
    setGroups(updatedGroups);
    setFriends(updatedFriends);
  };

  // Keep groups synchronized with currentUser profile changes
  useEffect(() => {
    setGroups((prevGroups) => {
      let changed = false;
      const synced = prevGroups.map((g) => ({
        ...g,
        members: g.members.map((m) => {
          if (
            (m.id === currentUser.id || m.id === 'usr_me') &&
            (m.name !== currentUser.name ||
              (currentUser.email && m.email !== currentUser.email) ||
              m.phone !== currentUser.phone ||
              m.phoneCountryCode !== currentUser.phoneCountryCode ||
              m.avatar !== currentUser.avatar)
          ) {
            changed = true;
            return {
              ...m,
              name: currentUser.name,
              email: currentUser.email || m.email,
              phone: currentUser.phone,
              phoneCountryCode: currentUser.phoneCountryCode,
              avatar: currentUser.avatar,
            };
          }
          return m;
        }),
      }));
      if (changed) {
        StorageService.saveGroups(synced);
        return synced;
      }
      return prevGroups;
    });
  }, [
    currentUser.name,
    currentUser.email,
    currentUser.phone,
    currentUser.phoneCountryCode,
    currentUser.avatar,
    currentUser.id,
  ]);

  // Pull SSO user profile image, mobile phone, and country code when signed in via Google SSO
  useEffect(() => {
    if (!StorageService.isAuthenticated(currentUser)) return;
    if (currentUser.authProvider !== 'google') return;

    let cancelled = false;
    fetch('/api/auth/google/session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.authenticated || !data?.user?.email) return;
        if (data.user.email.toLowerCase() !== currentUser.email?.toLowerCase()) return;

        const nextUser: User = { ...currentUser };
        let changed = false;

        const ssoPhoto = data.user.avatar as string | undefined;
        if (
          !currentUser.hasCustomAvatar &&
          ssoPhoto &&
          (currentUser.avatar !== ssoPhoto || currentUser.ssoAvatar !== ssoPhoto)
        ) {
          nextUser.avatar = ssoPhoto;
          nextUser.ssoAvatar = ssoPhoto;
          changed = true;
        }

        const ssoPhone = data.user.phone as string | undefined;
        const ssoCountryCode = data.user.phoneCountryCode as string | undefined;
        const ssoPhoneVerified = Boolean(data.user.phoneVerified);

        if (!currentUser.phone && ssoPhone) {
          nextUser.phone = ssoPhone;
          changed = true;
          if (ssoPhoneVerified && !currentUser.phoneVerified) {
            nextUser.phoneVerified = true;
          }
        }
        if (!currentUser.phoneCountryCode && ssoCountryCode) {
          nextUser.phoneCountryCode = ssoCountryCode;
          changed = true;
        }

        if (changed) {
          handleUpdateUser(nextUser);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [
    currentUser.id,
    currentUser.authProvider,
    currentUser.hasCustomAvatar,
    currentUser.avatar,
    currentUser.ssoAvatar,
    currentUser.phone,
    currentUser.phoneCountryCode,
    currentUser.phoneVerified,
  ]);

  // Switch Group Handler
  const handleSelectGroup = (id: string) => {
    setActiveGroupId(id);
    StorageService.setActiveGroupId(id);
  };

  // Open Settle Modal prefilled
  const handleOpenSettleModal = (payerId: string, recipientId: string, amount: number) => {
    setSettlePayerId(payerId);
    setSettleRecipientId(recipientId);
    setSettleAmount(amount);
    setIsSettleModalOpen(true);
  };

  const handleOpenReminderModal = (debt: SimplifiedDebt) => {
    setReminderDebt(debt);
  };

  const handleSettleFromNotification = (nudge: PaymentReminder) => {
    handleOpenSettleModal(currentUser.id, nudge.recipientId, nudge.amount);
  };

  const handleMarkAllRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(updated);
    StorageService.saveNotifications(updated);
    void CloudSyncService.syncOrQueue('mark_notifications_read', {});
  };

  // Add Friend Handler
  const handleAddFriend = (
    friendName: string,
    friendEmail?: string,
    groupId?: string,
    friendPhone?: string,
    isInvited?: boolean
  ): Member => {
    const newMember: Member = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: friendName,
      email: friendEmail || undefined,
      phone: friendPhone || undefined,
      isInvited: !!isInvited,
      inviteSentAt: isInvited ? new Date().toISOString() : undefined,
    };

    setFriends((prev) => {
      const updated = [...prev.filter((f) => f.id !== newMember.id), newMember];
      StorageService.saveFriends(updated);
      return updated;
    });

    void CloudSyncService.syncOrQueue('save_friend', newMember).then((ok) => {
      if (ok) syncWithServer();
    });

    if (groupId && groupId !== 'none') {
      const targetGroup = groups.find((g) => g.id === groupId);
      if (targetGroup) {
        const updatedGroup: Group = {
          ...targetGroup,
          members: [...targetGroup.members, newMember],
        };
        handleUpdateGroup(updatedGroup);
      }
    }

    if (isInvited || friendEmail || friendPhone) {
      const channel =
        friendEmail && friendPhone
          ? `${friendEmail} & ${friendPhone}`
          : friendEmail || friendPhone || 'invite link';
      const inviteNotif: PaymentReminder = {
        id: `notif_inv_${Date.now()}`,
        senderName: 'FareShare Platform',
        recipientId: newMember.id,
        recipientName: newMember.name,
        amount: 0,
        currency: '',
        groupTitle:
          groupId && groupId !== 'none'
            ? groups.find((g) => g.id === groupId)?.name || 'Shared Group'
            : 'Platform Sync',
        customMessage: `Invitation queued for ${newMember.name} via ${channel}. They will automatically inherit shared bills when they join.`,
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => {
        const updated = [inviteNotif, ...prev];
        StorageService.saveNotifications(updated);
        return updated;
      });
    }

    return newMember;
  };

  // Send Payment Reminder Nudge
  const handleSendNudge = (recipientName: string, recipientId: string, amount: number) => {
    const group = activeGroup || groups[0];
    const groupTitle = group?.name || 'Shared Expenses';
    const groupCurrency = group?.currency || '$';

    sendPaymentNudge({
      senderName: currentUser.name,
      recipientId,
      recipientName,
      amount,
      currency: groupCurrency,
      groupTitle,
      customMessage: `Friendly reminder to settle up ${formatCurrency(amount, groupCurrency)}`,
    });

    const reminder: PaymentReminder = {
      id: `notif_${Date.now()}`,
      groupTitle,
      senderName: currentUser.name,
      recipientId,
      recipientName,
      amount,
      currency: groupCurrency,
      customMessage: `Friendly reminder to settle up ${formatCurrency(amount, groupCurrency)}`,
      timestamp: new Date().toISOString(),
      read: false,
    };

    setNotifications((prev) => {
      const updated = [reminder, ...prev];
      StorageService.saveNotifications(updated);
      return updated;
    });
  };

  // Clear All Local Data
  const handleClearAllData = () => {
    StorageService.clearAllData();
    setCurrentUser(DEFAULT_USER);
    setGroups([]);
    setFriends([]);
    setActiveGroupId('');
    setExpenses([]);
    setSettlements([]);
    setNotifications([]);
    setIsAuthModalOpen(false);
  };

  // Restore Encrypted/JSON Backup into local cache and push to server
  const handleRestoreBackup = async (payload: FareShareBackupPayload) => {
    const mergedGroupsMap = new Map<string, Group>();
    for (const g of groups) mergedGroupsMap.set(g.id, g);
    for (const g of payload.groups) mergedGroupsMap.set(g.id, g);
    const mergedGroups = Array.from(mergedGroupsMap.values());

    const mergedFriendsMap = new Map<string, Member>();
    for (const f of friends) mergedFriendsMap.set(f.id, f);
    for (const f of payload.friends) mergedFriendsMap.set(f.id, f);
    const mergedFriends = Array.from(mergedFriendsMap.values());

    const mergedExpensesMap = new Map<string, Expense>();
    for (const e of expenses) mergedExpensesMap.set(e.id, e);
    for (const e of payload.expenses) mergedExpensesMap.set(e.id, e);
    const mergedExpenses = Array.from(mergedExpensesMap.values());

    const mergedSettlementsMap = new Map<string, Settlement>();
    for (const s of settlements) mergedSettlementsMap.set(s.id, s);
    for (const s of payload.settlements) mergedSettlementsMap.set(s.id, s);
    const mergedSettlements = Array.from(mergedSettlementsMap.values());

    setGroups(mergedGroups);
    StorageService.saveGroups(mergedGroups);
    setFriends(mergedFriends);
    StorageService.saveFriends(mergedFriends);
    setExpenses(mergedExpenses);
    StorageService.saveExpenses(mergedExpenses);
    setSettlements(mergedSettlements);
    StorageService.saveSettlements(mergedSettlements);

    if (mergedGroups.length > 0 && !mergedGroups.some((g) => g.id === activeGroupId)) {
      setActiveGroupId(mergedGroups[0].id);
      StorageService.setActiveGroupId(mergedGroups[0].id);
    }

    await CloudSyncService.pushRestoredWorkspace({
      groups: payload.groups,
      friends: payload.friends,
      expenses: payload.expenses,
      settlements: payload.settlements,
    });
    await syncWithServer();
  };

  // Sign out / Log out
  const handleLogout = () => {
    void CloudSyncService.logout();
    fetch('/api/auth/google/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    StorageService.logout();
    setCurrentUser(DEFAULT_USER);
    setSelectedGroupView('all');
    setMainTab('groups');
    setIsAuthModalOpen(false);
  };

  const handleExportGroupPdf = () => {
    if (!activeGroup) return;
    const syncedGroup: Group = {
      ...activeGroup,
      members: activeGroup.members.map((m) =>
        m.id === currentUser.id
          ? { ...m, name: currentUser.name, email: currentUser.email, phone: currentUser.phone }
          : m
      ),
    };
    const fileName = exportGroupLedgerPdf({
      group: syncedGroup,
      expenses: groupExpenses,
      settlements: groupSettlements,
      resolveMemberName,
    });
    setPdfExportToast(fileName);
    setTimeout(() => {
      setPdfExportToast((prev) => (prev === fileName ? null : prev));
    }, 4000);
  };

  const getCategoryVisuals = (category: string) => {
    const theme = getCategoryTheme(category as ExpenseCategory);
    return {
      icon: theme.icon,
      bg: theme.iconBg,
      color: theme.color,
    };
  };

  const isAuthenticated = isUserAuthenticated;

  if (!isAuthenticated) {
    return (
      <AuthGate
        onAuthenticated={(user) => {
          setCurrentUser(user);
          const loadedGroups = StorageService.getGroups();
          setGroups(loadedGroups);
          setFriends(StorageService.getFriends());
          setExpenses(StorageService.getExpenses());
          setSettlements(StorageService.getSettlements());
          setNotifications(StorageService.getNotifications());
          const activeId = StorageService.getActiveGroupId();
          if (activeId) {
            setActiveGroupId(activeId);
            setSelectedGroupView('group');
          } else if (loadedGroups.length > 0) {
            setActiveGroupId(loadedGroups[0].id);
            setSelectedGroupView('group');
          }
          void syncWithServer();
        }}
      />
    );
  }

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;
  const recurringCount = expenses.filter(
    (e) => e.recurrence && e.recurrence.interval !== 'none' && e.recurrence.autoApply !== false
  ).length;
  const deletedTrashCount = StorageService.getDeletedExpenses().length;

  return (
    <div className="min-h-screen bg-[#f5f6f8] dark:bg-[#090b10] text-slate-900 dark:text-slate-100 flex flex-col font-sans pb-24 md:pb-14 transition-colors duration-200 antialiased">
      {/* 1. REFINED FROSTED 3-ZONE TOP BAR */}
      <header className="sticky top-0 z-30 h-16 bg-white/82 dark:bg-[#090b10]/82 border-b border-slate-900/[0.06] dark:border-white/[0.06] backdrop-blur-2xl px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center">
        <div className="w-full flex items-center justify-between gap-8">
          {/* Zone 1: Brand Icon Button + Static Brand Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMainTab('groups');
                setSelectedGroupView('all');
              }}
              aria-label="FareShare — All Groups"
              title="FareShare — All Groups"
              className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center cursor-pointer tactile-press"
            >
              <FareShareLogo />
            </button>
            <span className="text-[16px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white whitespace-nowrap select-none">
              FareShare
            </span>
          </div>

          {/* Zone 2: 4 Calm Icon-Only Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-3 h-16" aria-label="Primary Navigation">
            {(
              [
                { id: 'groups', label: 'Groups', icon: Users },
                { id: 'friends', label: 'Friends', icon: Users2 },
                { id: 'activity', label: 'Activity', icon: Activity },
                { id: 'profile', label: 'Account', icon: null },
              ] as const
            ).map((tab) => {
              const isActive = mainTab === tab.id;
              const NavIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMainTab(tab.id);
                    if (tab.id === 'groups' && groups.length > 0) {
                      setSelectedGroupView('group');
                    }
                  }}
                  aria-label={tab.label}
                  title={tab.label}
                  className={`relative h-full min-w-[48px] px-3 transition-colors cursor-pointer inline-flex items-center justify-center ${
                    isActive
                      ? 'text-[#0d7a72] dark:text-[#5eead4]'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tab.id === 'profile' ? (
                    <UserAvatar
                      name={currentUser.name}
                      avatar={currentUser.avatar}
                      sizeClass="w-6 h-6"
                      textClass="text-[10px] font-bold"
                      className={
                        isActive
                          ? 'ring-2 ring-[#0d7a72] dark:ring-[#2dd4bf]'
                          : 'ring-1 ring-slate-900/15 dark:ring-white/20'
                      }
                    />
                  ) : (
                    NavIcon && <NavIcon className="w-[19px] h-[19px]" strokeWidth={isActive ? 2.25 : 1.85} />
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-[#0d7a72] dark:bg-[#2dd4bf]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme Toggle, Notifications & Sculpted Add Expense Icon Button */}
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />

            <button
              id="notifications-bell"
              type="button"
              onClick={() => setIsNotificationsOpen(true)}
              aria-label="Notifications"
              title="Notifications"
              className="relative min-h-[40px] min-w-[40px] rounded-full inline-flex items-center justify-center btn-secondary text-slate-600 dark:text-slate-300 transition tactile-press cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifsCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#be123c] ring-2 ring-white dark:ring-[#090b10]" />
              )}
            </button>

            <button
              id="header-add-expense-btn"
              type="button"
              onClick={() => handleOpenAddExpense(mainTab === 'friends' ? 'adhoc' : 'group')}
              aria-label="Add Expense"
              title="Add Expense"
              className="hidden sm:inline-flex min-h-[40px] min-w-[40px] rounded-full accent-bg items-center justify-center transition tactile-press cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN WORKSPACE CONTAINER (Mobile-first, full-width responsive canvas) */}
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 pt-5 sm:pt-7 flex-1">
        {/* VIEW 1: GROUPS TAB */}
        {mainTab === 'groups' && (
          <>
            {selectedGroupView === 'all' || groups.length === 0 ? (
              <GroupsListView
                currentUser={currentMember}
                groups={groups}
                expenses={expenses}
                settlements={settlements}
                onSelectGroup={(id) => {
                  handleSelectGroup(id);
                  setSelectedGroupView('group');
                }}
                onCreateGroup={() => setIsCreateGroupOpen(true)}
                onOpenImageExtractor={() => setIsImageExtractorOpen(true)}
              />
            ) : (
              <div className="space-y-5">
                {/* Contextual Group Breadcrumb & Switcher Bar */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedGroupView('all')}
                      aria-label="All Groups"
                      title="All Groups"
                      className="min-h-[40px] min-w-[40px] rounded-xl btn-secondary inline-flex items-center justify-center tactile-press cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    </button>

                    {groups.length > 0 && (
                      <div className="relative inline-flex items-center min-w-0">
                        <select
                          id="group-selector"
                          value={activeGroup?.id || ''}
                          onChange={(e) => {
                            if (e.target.value === '__new__') {
                              setIsCreateGroupOpen(true);
                            } else if (e.target.value === '__all__') {
                              setSelectedGroupView('all');
                            } else {
                              handleSelectGroup(e.target.value);
                              setSelectedGroupView('group');
                            }
                          }}
                          className="min-h-[40px] appearance-none rounded-xl btn-secondary text-xs sm:text-sm font-semibold pl-3.5 pr-8 py-1.5 focus:outline-none cursor-pointer max-w-[180px] sm:max-w-[260px] truncate"
                        >
                          {groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                          <option value="__new__">+ New Group...</option>
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
                      </div>
                    )}
                  </div>

                  {/* Quick PDF Export + Group More Tools (•••) Drawer Trigger */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      id="group-export-pdf-header-btn"
                      type="button"
                      onClick={handleExportGroupPdf}
                      aria-label="Export PDF Ledger & Balance Report"
                      title="Export PDF Ledger & Balance Report"
                      className="min-h-[40px] min-w-[40px] rounded-xl btn-secondary inline-flex items-center justify-center tactile-press cursor-pointer shrink-0 text-[#0d7a72] dark:text-[#5eead4]"
                    >
                      <FileDown className="w-4 h-4" />
                    </button>

                    <button
                      id="group-more-drawer-btn"
                      type="button"
                      onClick={() => setIsGroupDrawerOpen(true)}
                      aria-label="Group Tools"
                      title="Group Tools"
                      className="min-h-[40px] min-w-[40px] rounded-xl btn-secondary inline-flex items-center justify-center tactile-press cursor-pointer shrink-0"
                    >
                      <MoreHorizontal className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    </button>
                  </div>
                </div>

                {/* RESPONSIVE 2-COLUMN WORKSPACE SPLIT */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* LEFT COLUMN (5 cols on Desktop): Sculpted Balance Hero + Member Summary */}
                  <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
                    {/* Refined Fintech Balance Hero Card with tactile spring & fade on group switch */}
                    <motion.section
                      key={activeGroup?.id || 'empty-group-hero'}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0.92 }
                          : { opacity: 0, y: 10, scale: 0.985 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.14 }
                          : {
                              type: 'spring',
                              stiffness: 420,
                              damping: 32,
                              mass: 0.85,
                              opacity: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
                            }
                      }
                      className="surface-hero rounded-[26px] p-6 sm:p-7 space-y-6"
                    >
                      {/* Whisper-soft semantic corner sheen */}
                      <motion.div
                        aria-hidden="true"
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                        className={`pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full blur-3xl opacity-55 dark:opacity-35 transition-colors duration-500 ${
                          myBalance > 0.01
                            ? 'bg-emerald-400/20'
                            : myBalance < -0.01
                            ? 'bg-rose-400/20'
                            : 'bg-teal-400/15'
                        }`}
                      />

                      <div className="relative z-10">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {activeGroup?.name}
                            </span>
                            {activeGroup?.category && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{activeGroup.category}</span>
                              </>
                            )}
                          </div>
                          {activeGroup?.e2eeEnabled && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0"
                              title="End-to-End Encrypted Group"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#047857] dark:text-[#34d399]" />
                              <span className="hidden sm:inline">Encrypted</span>
                            </span>
                          )}
                        </div>

                        <motion.div
                          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.1 }
                              : {
                                  type: 'spring',
                                  stiffness: 460,
                                  damping: 34,
                                  delay: 0.04,
                                  opacity: { duration: 0.22, delay: 0.03, ease: [0.16, 1, 0.3, 1] },
                                }
                          }
                        >
                          <div className="mt-4 flex items-baseline gap-3 flex-wrap">
                            <span
                              className={`text-4xl sm:text-[46px] leading-none font-semibold font-mono tabular-nums tracking-[-0.03em] ${
                                myBalance > 0.01
                                  ? 'text-[#047857] dark:text-[#34d399]'
                                  : myBalance < -0.01
                                  ? 'text-[#be123c] dark:text-[#fb7185]'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {myBalance > 0.01
                                ? `+${formatCurrency(myBalance, activeGroup?.currency)}`
                                : myBalance < -0.01
                                ? `-${formatCurrency(Math.abs(myBalance), activeGroup?.currency)}`
                                : `${activeGroup?.currency || '$'}0.00`}
                            </span>
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              {myBalance > 0.01
                                ? 'owed to you'
                                : myBalance < -0.01
                                ? 'you owe'
                                : 'settled up'}
                            </span>
                          </div>

                          {/* Unboxed Metadata Summary */}
                          <div className="flex items-center gap-1.5 mt-3.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                            <span>
                              Total spend{' '}
                              <strong className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                                {formatCurrency(totalGroupSpending, activeGroup?.currency)}
                              </strong>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{activeGroup?.members.length} members</span>
                            {activeGroup?.budgetGoal && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {Math.round((totalGroupSpending / activeGroup.budgetGoal) * 100)}% of{' '}
                                  {formatCurrency(activeGroup.budgetGoal, activeGroup.currency)} budget
                                </span>
                              </>
                            )}
                          </div>
                        </motion.div>
                      </div>

                      {/* 3-Action Icon Hero Bar: [Add Expense], [Settle Up], [Export PDF] */}
                      <div className="relative z-10 grid grid-cols-3 gap-2.5 pt-5 border-t border-slate-900/[0.06] dark:border-white/[0.07]">
                        <button
                          id="add-expense-main-btn"
                          type="button"
                          onClick={() => handleOpenAddExpense('group')}
                          aria-label="Add Expense"
                          title="Add Expense"
                          className="min-h-[46px] rounded-xl accent-bg flex items-center justify-center tactile-press cursor-pointer"
                        >
                          <Plus className="w-5 h-5 stroke-[2.4]" />
                        </button>

                        <button
                          id="settle-up-main-btn"
                          type="button"
                          onClick={() => {
                            setSettlePayerId(currentUser.id);
                            setSettleRecipientId(undefined);
                            setSettleAmount(undefined);
                            setIsSettleModalOpen(true);
                          }}
                          aria-label="Settle Up"
                          title="Settle Up"
                          className="min-h-[46px] rounded-xl btn-secondary flex items-center justify-center tactile-press cursor-pointer"
                        >
                          <CreditCard className="w-5 h-5 text-[#047857] dark:text-[#34d399]" />
                        </button>

                        <button
                          id="export-pdf-main-btn"
                          type="button"
                          onClick={handleExportGroupPdf}
                          aria-label="Export PDF Ledger & Balance Report"
                          title="Export PDF Ledger & Balance Report"
                          className="min-h-[46px] rounded-xl btn-secondary flex items-center justify-center tactile-press cursor-pointer"
                        >
                          <FileDown className="w-5 h-5 text-[#0d7a72] dark:text-[#5eead4]" />
                        </button>
                      </div>
                    </motion.section>

                    {/* Desktop Member Balances Snapshot Card */}
                    {activeGroup && (
                      <section className="hidden lg:block p-6 rounded-[24px] surface-card space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Members · {activeGroup.members.length}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setIsGroupSettingsOpen(true)}
                            aria-label="Manage Members & Group Settings"
                            title="Manage Members & Group Settings"
                            className="w-9 h-9 rounded-xl btn-secondary flex items-center justify-center accent-text tactile-press cursor-pointer"
                          >
                            <Settings className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.06]">
                          {activeGroup.members.map((m) => {
                            const bal = netBalances[m.id] || 0;
                            const memberAvatar =
                              m.id === currentUser.id ? currentUser.avatar : m.avatar;
                            return (
                              <div
                                key={m.id}
                                className="py-3 flex items-center justify-between text-[13px] gap-2"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <UserAvatar
                                    name={m.name}
                                    avatar={memberAvatar}
                                    sizeClass="w-8 h-8"
                                    textClass="text-[11px] font-semibold"
                                  />
                                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                                    {m.id === currentUser.id ? `${m.name} (You)` : m.name}
                                  </span>
                                </div>
                                <span
                                  className={`font-mono tabular-nums font-semibold text-xs ${
                                    bal > 0.01
                                      ? 'text-[#047857] dark:text-[#34d399]'
                                      : bal < -0.01
                                      ? 'text-[#be123c] dark:text-[#fb7185]'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }`}
                                >
                                  {bal > 0.01
                                    ? `+${formatCurrency(bal, activeGroup.currency)}`
                                    : bal < -0.01
                                    ? `-${formatCurrency(Math.abs(bal), activeGroup.currency)}`
                                    : 'Settled'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </div>

                  {/* RIGHT COLUMN (7 cols on Desktop): Recessed Segmented Tabs & Active Feed */}
                  <div className="lg:col-span-7 space-y-4">
                    {/* Apple-Style Recessed Icon Segmented View Switcher */}
                    <div className="p-1 surface-recessed rounded-2xl grid grid-cols-3 gap-1">
                      <button
                        id="tab-expenses"
                        type="button"
                        onClick={() => setActiveTab('expenses')}
                        aria-label={`Expenses (${groupExpenses.length})`}
                        title={`Expenses (${groupExpenses.length})`}
                        className={`min-h-[42px] rounded-xl flex items-center justify-center transition cursor-pointer ${
                          activeTab === 'expenses'
                            ? 'segment-active'
                            : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        <Receipt className="w-4 h-4" />
                      </button>
                      <button
                        id="tab-balances"
                        type="button"
                        onClick={() => setActiveTab('balances')}
                        aria-label="Balances & Settlements"
                        title="Balances & Settlements"
                        className={`min-h-[42px] rounded-xl flex items-center justify-center transition cursor-pointer ${
                          activeTab === 'balances'
                            ? 'segment-active'
                            : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        <Scale className="w-4 h-4" />
                      </button>
                      <button
                        id="tab-analytics"
                        type="button"
                        onClick={() => setActiveTab('analytics')}
                        aria-label="Insights & Analytics"
                        title="Insights & Analytics"
                        className={`min-h-[42px] rounded-xl flex items-center justify-center transition cursor-pointer ${
                          activeTab === 'analytics'
                            ? 'segment-active'
                            : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        <BarChart3 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* TAB A: EXPENSES FEED */}
                    {activeTab === 'expenses' && (
                      <div className="space-y-3.5">
                        {/* Search & Interactive Icon Category Filter Tabs */}
                        <div className="space-y-2.5">
                          <div className="relative">
                            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Search expenses by title or note..."
                              className="w-full min-h-[44px] rounded-xl surface-card pl-10 pr-9 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                            />
                            {searchQuery && (
                              <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label="Clear search"
                                title="Clear search"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {/* Clean Interactive Icon-Only Category Filter Buttons */}
                          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                            {ALL_CATEGORIES.map((cat) => {
                              const isActive = categoryFilter === cat;
                              const CatIcon =
                                cat === 'All'
                                  ? LayoutGrid
                                  : getCategoryTheme(cat as ExpenseCategory).icon;
                              return (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => setCategoryFilter(cat)}
                                  aria-label={`Filter: ${cat}`}
                                  title={cat}
                                  className={`min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center transition cursor-pointer shrink-0 tactile-press ${
                                    isActive
                                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs'
                                      : 'btn-secondary text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                  }`}
                                >
                                  <CatIcon className="w-4 h-4" />
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Expense List Container */}
                        {displayedExpenses.length === 0 ? (
                          <div className="rounded-[24px] surface-card p-12 text-center space-y-3">
                            <div className="w-12 h-12 rounded-2xl surface-recessed text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                              <Receipt className="w-5 h-5" />
                            </div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                              No expenses yet
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                              {searchQuery || categoryFilter !== 'All'
                                ? 'No expenses match your current filter.'
                                : 'Log your first shared expense to begin tracking group balances.'}
                            </p>
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => handleOpenAddExpense('group')}
                                aria-label="Add Expense"
                                title="Add Expense"
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full accent-bg tactile-press cursor-pointer"
                              >
                                <Plus className="w-5 h-5 stroke-[2.4]" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            id="expenses-list-container"
                            className="rounded-[24px] surface-card divide-y divide-slate-900/[0.05] dark:divide-white/[0.06] overflow-hidden"
                          >
                            <AnimatePresence initial={false}>
                              {displayedExpenses.map((expense) => {
                                const isUserPayer = expense.payerId === currentUser.id;
                                const payerDisplayName = isUserPayer
                                  ? 'You'
                                  : resolveMemberName(expense.payerId).split(' ')[0] || 'Someone';
                                const userSplit = expense.splits.find(
                                  (s) => s.memberId === currentUser.id
                                );
                                const visual = getCategoryVisuals(expense.category);
                                const CategoryIcon = visual.icon;

                                return (
                                  <motion.div
                                    key={expense.id}
                                    id={`expense-item-${expense.id}`}
                                    layout
                                    initial={{ opacity: 0, y: -8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                                    transition={{ duration: 0.16 }}
                                    onClick={() => setSelectedExpense(expense)}
                                    className="min-h-[74px] p-4 sm:px-5 hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer flex items-center justify-between gap-4 tactile-press"
                                  >
                                    {/* Left: Category Icon + Title + Clean Unboxed Middot Metadata */}
                                    <div className="flex items-center gap-3.5 min-w-0">
                                      <div
                                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${visual.bg}`}
                                      >
                                        <CategoryIcon className="w-5 h-5" />
                                      </div>

                                      <div className="min-w-0">
                                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                          {expense.title}
                                        </h4>
                                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                          <span>
                                            {new Date(expense.date).toLocaleDateString(undefined, {
                                              month: 'short',
                                              day: 'numeric',
                                            })}
                                          </span>
                                          <span aria-hidden="true">·</span>
                                          <span>{expense.category}</span>
                                          <span aria-hidden="true">·</span>
                                          <span>
                                            {isUserPayer ? 'You paid' : `${payerDisplayName} paid`}{' '}
                                            <strong className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                                              {formatCurrency(expense.amount, expense.currency)}
                                            </strong>
                                          </span>
                                          {expense.recurrence?.interval &&
                                            expense.recurrence.interval !== 'none' && (
                                              <>
                                                <span aria-hidden="true">·</span>
                                                <span className="capitalize">
                                                  {expense.recurrence.interval}
                                                </span>
                                              </>
                                            )}
                                          {expense.originalCurrency &&
                                            expense.originalCurrency !== expense.currency && (
                                              <>
                                                <span aria-hidden="true">·</span>
                                                <span className="font-mono tabular-nums">
                                                  {expense.originalCurrency}{' '}
                                                  {expense.originalAmount?.toFixed(0)}
                                                </span>
                                              </>
                                            )}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Right: Unboxed Tabular Net Impact + Disclosure Chevron */}
                                    <div className="flex items-center gap-2.5 shrink-0 text-right">
                                      <div>
                                        {isUserPayer ? (
                                          <>
                                            <span className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 block">
                                              +
                                              {formatCurrency(
                                                expense.amount - (userSplit?.amount || 0),
                                                expense.currency
                                              )}
                                            </span>
                                            <span className="text-[11px] text-slate-400 block">
                                              you lent
                                            </span>
                                          </>
                                        ) : userSplit ? (
                                          <>
                                            <span className="text-sm font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 block">
                                              -{formatCurrency(userSplit.amount, expense.currency)}
                                            </span>
                                            <span className="text-[11px] text-slate-400 block">
                                              you borrowed
                                            </span>
                                          </>
                                        ) : (
                                          <span className="text-xs text-slate-400">
                                            not involved
                                          </span>
                                        )}
                                      </div>
                                      <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                                    </div>
                                  </motion.div>
                                );
                              })}
                            </AnimatePresence>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB B: BALANCES & SIMPLIFIED DEBTS */}
                    {activeTab === 'balances' && activeGroup && (
                      <div className="space-y-5">
                        <DebtSimplifierView
                          group={activeGroup}
                          currentUser={currentMember}
                          expenses={groupExpenses}
                          settlements={groupSettlements}
                          onOpenSettleModal={handleOpenSettleModal}
                          onOpenReminderModal={handleOpenReminderModal}
                        />

                        {/* Settlement History */}
                        <div className="rounded-[24px] surface-card p-6 space-y-3">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Recorded Payments
                          </h3>
                          {groupSettlements.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">No payments recorded yet.</p>
                          ) : (
                            <div className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.06]">
                              {groupSettlements.map((s) => {
                                const fromMember = activeGroup.members.find(
                                  (m) => m.id === s.fromMemberId
                                );
                                const toMember = activeGroup.members.find(
                                  (m) => m.id === s.toMemberId
                                );
                                return (
                                  <div
                                    key={s.id}
                                    className="py-3 flex items-center justify-between text-xs gap-3"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <CheckCircle2 className="w-4 h-4 text-[#047857] dark:text-[#34d399] shrink-0" />
                                      <div>
                                        <p className="font-medium text-slate-900 dark:text-white">
                                          {fromMember?.name}{' '}
                                          <span className="text-slate-400 font-normal">paid</span>{' '}
                                          {toMember?.name}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                          {new Date(s.date).toLocaleDateString()} · {s.paymentMethod}{' '}
                                          {s.notes ? `· ${s.notes}` : ''}
                                        </p>
                                      </div>
                                    </div>
                                    <span className="font-semibold font-mono tabular-nums text-[#047857] dark:text-[#34d399] text-sm">
                                      {formatCurrency(s.amount, s.currency)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* TAB C: INSIGHTS & ANALYTICS */}
                    {activeTab === 'analytics' && activeGroup && (
                      <AnalyticsDashboard
                        group={activeGroup}
                        expenses={groupExpenses}
                        settlements={groupSettlements}
                        currentUser={currentMember}
                      />
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* VIEW 2: FRIENDS TAB */}
        {mainTab === 'friends' && (
          <FriendsView
            currentUser={currentMember}
            friends={friends}
            groups={groups}
            expenses={expenses}
            settlements={settlements}
            onSettleUp={(payerId, recipientId, amount) =>
              handleOpenSettleModal(payerId, recipientId, amount)
            }
            onSendNudge={handleSendNudge}
            onAddFriend={handleAddFriend}
            onAddAdhocExpense={(friendId) => handleOpenAddExpense('adhoc', friendId)}
            onViewExpenseDetail={(expense) => setSelectedExpense(expense)}
            onUpdateFriend={handleUpdateMember}
          />
        )}

        {/* VIEW 3: ACTIVITY TAB */}
        {mainTab === 'activity' && (
          <ActivityView
            currentUser={currentMember}
            groups={groups}
            expenses={expenses}
            settlements={settlements}
            notifications={notifications}
            onViewExpenseDetail={(expense) => setSelectedExpense(expense)}
            onOpenAddExpense={() => handleOpenAddExpense(mainTab === 'friends' ? 'adhoc' : 'group')}
          />
        )}

        {/* VIEW 4: ACCOUNT / PROFILE TAB */}
        {mainTab === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            onUpdateUser={handleUpdateUser}
            groups={groups}
            friends={friends}
            expenses={expenses}
            settlements={settlements}
            onCreateGroup={() => setIsCreateGroupOpen(true)}
            onClearAllData={handleClearAllData}
            onOpenAuthModal={(tab) => {
              setAuthModalTab(tab || 'create');
              setIsAuthModalOpen(true);
            }}
            onLogout={handleLogout}
            onOpenRecurringModal={() => setIsRecurringOpen(true)}
            onOpenTrashModal={() => setIsTrashOpen(true)}
            onRestoreBackup={handleRestoreBackup}
            onManualSync={syncWithServer}
          />
        )}
      </main>

      {/* 3. FIXED MOBILE BOTTOM NAVIGATION BAR */}
      <BottomTabBar
        activeTab={mainTab}
        onSelectTab={(tab) => {
          setMainTab(tab);
          if (tab === 'groups' && mainTab === 'groups') {
            setSelectedGroupView((prev) => (prev === 'all' ? 'group' : 'all'));
          }
        }}
        onOpenAddExpense={() => handleOpenAddExpense(mainTab === 'friends' ? 'adhoc' : 'group')}
        unreadNotificationsCount={unreadNotifsCount}
        userAvatar={currentUser.avatar}
        userName={currentUser.name}
      />

      {/* 4. SLIDE-UP GROUP TOOLS (•••) ICON-ONLY CONTROL SHEET */}
      {isGroupDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setIsGroupDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] surface-card p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {activeGroup?.name || 'Group'} Tools
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Hover or focus any icon to inspect its action
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsGroupDrawerOpen(false)}
                aria-label="Close group tools"
                title="Close"
                className="w-9 h-9 rounded-full surface-recessed flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {/* Tool 1: Export PDF Ledger & Balance Report */}
              <button
                type="button"
                onClick={() => {
                  setIsGroupDrawerOpen(false);
                  handleExportGroupPdf();
                }}
                aria-label="Export PDF Ledger & Balance Report"
                title="Export PDF Ledger & Balance Report"
                className="min-h-[64px] rounded-2xl bg-teal-500/10 hover:bg-teal-500/15 text-[#0d7a72] dark:text-[#5eead4] ring-1 ring-inset ring-teal-500/20 flex items-center justify-center tactile-press transition cursor-pointer"
              >
                <FileDown className="w-6 h-6" />
              </button>

              {/* Tool 2: Group Settings & Members */}
              <button
                type="button"
                onClick={() => {
                  setIsGroupDrawerOpen(false);
                  setIsGroupSettingsOpen(true);
                }}
                aria-label="Group Settings & Members"
                title="Group Settings & Members"
                className="min-h-[64px] rounded-2xl btn-secondary text-[#0d7a72] dark:text-[#5eead4] flex items-center justify-center tactile-press transition cursor-pointer"
              >
                <Settings className="w-6 h-6" />
              </button>

              {/* Tool 3: Recurring Bills & Subscriptions */}
              <button
                type="button"
                onClick={() => {
                  setIsGroupDrawerOpen(false);
                  setIsRecurringOpen(true);
                }}
                aria-label={`Recurring Bills (${recurringCount})`}
                title={`Recurring Bills (${recurringCount})`}
                className="relative min-h-[64px] rounded-2xl btn-secondary text-slate-700 dark:text-slate-300 flex items-center justify-center tactile-press transition cursor-pointer"
              >
                <Repeat className="w-6 h-6" />
                {recurringCount > 0 && (
                  <span className="absolute top-2 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {recurringCount}
                  </span>
                )}
              </button>

              {/* Tool 4: Expense Trash & Audit Trail */}
              <button
                type="button"
                onClick={() => {
                  setIsGroupDrawerOpen(false);
                  setIsTrashOpen(true);
                }}
                aria-label={`Trash & Audit History (${deletedTrashCount})`}
                title={`Trash & Audit History (${deletedTrashCount})`}
                className="relative min-h-[64px] rounded-2xl bg-rose-500/10 hover:bg-rose-500/15 text-[#be123c] dark:text-[#fb7185] ring-1 ring-inset ring-rose-500/20 flex items-center justify-center tactile-press transition cursor-pointer"
              >
                <Archive className="w-6 h-6" />
                {deletedTrashCount > 0 && (
                  <span className="absolute top-2 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#be123c] text-white text-[10px] font-bold flex items-center justify-center">
                    {deletedTrashCount}
                  </span>
                )}
              </button>

              {/* Tool 5: Split Fairness & Dispute Helper */}
              <button
                type="button"
                onClick={() => {
                  setIsGroupDrawerOpen(false);
                  setIsDisputeModalOpen(true);
                }}
                aria-label="Fairness & Split Calculator"
                title="Fairness & Split Calculator"
                className="min-h-[64px] rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/15 text-[#047857] dark:text-[#34d399] ring-1 ring-inset ring-emerald-500/20 flex items-center justify-center tactile-press transition cursor-pointer"
              >
                <Scale className="w-6 h-6" />
              </button>

              {/* Tool 6: Batch Receipt / Ledger Import */}
              <button
                type="button"
                onClick={() => {
                  setIsGroupDrawerOpen(false);
                  setIsImageExtractorOpen(true);
                }}
                aria-label="Import from Receipt Image"
                title="Import from Receipt Image"
                className="min-h-[64px] rounded-2xl btn-secondary text-slate-700 dark:text-slate-300 flex items-center justify-center tactile-press transition cursor-pointer"
              >
                <Receipt className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODALS */}
      {isAIQuickEntryOpen && (
        <AIQuickEntryModal
          isOpen={isAIQuickEntryOpen}
          onClose={() => {
            setIsAIQuickEntryOpen(false);
            setQuickAddFriendId(undefined);
          }}
          groups={groups}
          friends={friends}
          activeGroupId={activeGroup?.id}
          currentUser={currentMember}
          initialMode={quickAddMode}
          initialFriendId={quickAddFriendId}
          onAddExpense={handleAddExpense}
          onAddFriend={(name, email, phone, isInvited) =>
            handleAddFriend(name, email, undefined, phone, isInvited)
          }
          onOpenFullForm={(options) => {
            setIsAIQuickEntryOpen(false);
            handleOpenAddExpense(options?.mode || quickAddMode, options?.friendId || quickAddFriendId);
          }}
        />
      )}

      {/* Manual-First Add / Edit Expense Bottom Sheet */}
      {isAddExpenseOpen && (
        <AddExpenseModal
          isOpen={isAddExpenseOpen}
          onClose={() => {
            setIsAddExpenseOpen(false);
            setEditingExpense(null);
            setAddExpenseFriendId(undefined);
          }}
          group={activeGroup || groups[0] || null}
          groups={groups}
          friends={friends}
          currentUser={currentMember}
          onAddExpense={handleAddExpense}
          editExpense={editingExpense}
          onUpdateExpense={handleUpdateExpense}
          initialMode={addExpenseMode}
          initialFriendId={addExpenseFriendId}
          onAddFriend={(name, email, phone, isInvited) =>
            handleAddFriend(name, email, undefined, phone, isInvited)
          }
        />
      )}

      {/* Expense Detail Modal */}
      {selectedExpense && (
        <ExpenseDetailModal
          expense={selectedExpense}
          group={groups.find((g) => g.id === selectedExpense.groupId) || activeGroup || null}
          friends={friends}
          currentUser={currentMember}
          isOpen={!!selectedExpense}
          onClose={() => setSelectedExpense(null)}
          onDeleteExpense={handleDeleteExpense}
          onUpdateExpense={handleUpdateExpense}
          onEditExpense={(expense) => {
            setEditingExpense(expense);
            setAddExpenseMode(expense.isAdHoc ? 'adhoc' : 'group');
            setIsAddExpenseOpen(true);
          }}
        />
      )}

      {/* Settle Up Modal */}
      {isSettleModalOpen && (
        <SettleUpModal
          isOpen={isSettleModalOpen}
          onClose={() => setIsSettleModalOpen(false)}
          group={activeGroup || groups[0] || null}
          friends={friends}
          currentUser={currentMember}
          initialPayerId={settlePayerId}
          initialRecipientId={settleRecipientId}
          initialAmount={settleAmount}
          onAddSettlement={handleAddSettlement}
          onUpdateMember={handleUpdateMember}
        />
      )}

      {/* Payment Reminder Modal */}
      {reminderDebt && activeGroup && (
        <PaymentReminderModal
          debt={reminderDebt}
          group={activeGroup}
          currentUser={currentMember}
          isOpen={!!reminderDebt}
          onClose={() => setReminderDebt(null)}
          onSendRealtimeNudge={sendPaymentNudge}
        />
      )}

      {/* Split Fairness Helper Modal */}
      {isDisputeModalOpen && activeGroup && (
        <DisputeMediatorModal
          group={activeGroup}
          isOpen={isDisputeModalOpen}
          onClose={() => setIsDisputeModalOpen(false)}
        />
      )}

      {/* Group Settings / Invite Modal */}
      {isGroupSettingsOpen && activeGroup && (
        <GroupSettingsModal
          group={activeGroup}
          currentUser={currentMember}
          isOpen={isGroupSettingsOpen}
          onClose={() => setIsGroupSettingsOpen(false)}
          onUpdateGroup={handleUpdateGroup}
          onUpdateMember={handleUpdateMember}
        />
      )}

      {/* Create Group Modal */}
      {isCreateGroupOpen && (
        <CreateGroupModal
          currentUser={currentUser}
          isOpen={isCreateGroupOpen}
          onClose={() => setIsCreateGroupOpen(false)}
          onCreateGroup={handleCreateGroup}
          onOpenImageExtractor={() => setIsImageExtractorOpen(true)}
        />
      )}

      {/* Receipt Image Extractor Modal */}
      {isImageExtractorOpen && (
        <SmartImageExtractorModal
          isOpen={isImageExtractorOpen}
          onClose={() => setIsImageExtractorOpen(false)}
          groups={groups}
          activeGroupId={activeGroupId}
          currentUser={currentMember}
          onExpensesAdded={(newExpenses, targetGroupId) => {
            const updatedExpenses = StorageService.getExpenses();
            setExpenses(updatedExpenses);
            const updatedGroups = StorageService.getGroups();
            setGroups(updatedGroups);
            if (targetGroupId) {
              setActiveGroupId(targetGroupId);
              setSelectedGroupView('group');
            }
            for (const exp of newExpenses) {
              void CloudSyncService.syncOrQueue('add_expense', exp);
            }
          }}
          onGroupCreated={(newGroup) => {
            const updatedGroups = StorageService.getGroups();
            setGroups(updatedGroups);
            setActiveGroupId(newGroup.id);
            setSelectedGroupView('group');
            const updatedExpenses = StorageService.getExpenses();
            setExpenses(updatedExpenses);
            void CloudSyncService.syncOrQueue('save_group', newGroup);
          }}
        />
      )}

      {/* Auth & Persona Switcher Modal */}
      {isAuthModalOpen && (
        <AuthModal
          currentUser={currentUser}
          onUserChange={handleUpdateUser}
          onAccountCreated={handleAccountCreated}
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          initialTab={authModalTab}
        />
      )}

      {/* Notifications Drawer */}
      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllRead={handleMarkAllRead}
        onSettleFromNotification={handleSettleFromNotification}
      />

      {/* Recurring Bills Modal */}
      {isRecurringOpen && (
        <RecurringExpensesModal
          isOpen={isRecurringOpen}
          onClose={() => setIsRecurringOpen(false)}
          expenses={expenses}
          currentUser={currentMember}
          onUpdateExpense={handleUpdateExpense}
          onDeleteExpense={handleDeleteExpense}
          onRunAutomation={() => {
            const { updatedExpenses, generatedCount } = checkAndGenerateRecurringExpenses(expenses);
            setExpenses(updatedExpenses);
            StorageService.saveExpenses(updatedExpenses);
            if (generatedCount > 0) {
              const newNotif: PaymentReminder = {
                id: `notif_rec_${Date.now()}`,
                senderName: 'FareShare Recurring',
                recipientId: currentUser.id,
                recipientName: currentUser.name,
                amount: 0,
                currency: '',
                groupTitle: 'Automated Recurrence',
                customMessage: `Generated ${generatedCount} new recurring expense instance(s).`,
                timestamp: new Date().toISOString(),
                read: false,
              };
              setNotifications((prev) => [newNotif, ...prev]);
            }
          }}
        />
      )}

      {/* Expense Trash & History Audit Trail Modal */}
      {isTrashOpen && (
        <TrashHistoryModal
          isOpen={isTrashOpen}
          onClose={() => setIsTrashOpen(false)}
          currentUser={currentMember}
          group={activeGroup || null}
          onRestoreExpense={(restored) => {
            setExpenses(StorageService.getExpenses());
            void CloudSyncService.syncOrQueue('restore_expense', { id: restored.id });
          }}
        />
      )}

      {/* Interactive Undo Toast */}
      {undoToast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xl border border-black/10 dark:border-white/10">
          <span className="text-xs font-medium truncate max-w-[200px]">
            Deleted &ldquo;{undoToast.title}&rdquo;
          </span>
          <button
            type="button"
            onClick={() => handleUndoDelete(undoToast.id)}
            aria-label="Undo delete"
            title="Undo delete"
            className="w-9 h-9 rounded-xl accent-bg transition flex items-center justify-center cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setUndoToast(null)}
            aria-label="Dismiss"
            title="Dismiss"
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-white dark:hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* PDF Export Confirmation Toast */}
      {pdfExportToast && (
        <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xl border border-black/10 dark:border-white/10">
          <FileDown className="w-4 h-4 text-[#2dd4bf] dark:text-[#0d7a72] shrink-0" />
          <span className="text-xs font-medium truncate max-w-[240px]">
            Exported {pdfExportToast}
          </span>
          <button
            type="button"
            onClick={() => setPdfExportToast(null)}
            aria-label="Dismiss"
            title="Dismiss"
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-white dark:hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Floating Offline Queue Indicator */}
      <OfflineIndicator />
    </div>
  );
}
