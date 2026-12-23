import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Sparkles,
  Camera,
  Receipt,
  DollarSign,
  Calendar,
  Lock,
  Plus,
  Pencil,
  Trash2,
  Check,
  AlertCircle,
  Users,
  UserPlus,
  Percent,
  Layers,
  PieChart,
  HelpCircle,
  FileText,
  User,
  Zap,
  ChevronDown,
  Send,
  Repeat,
  Globe,
  ArrowRightLeft,
  Equal,
  ListChecks,
  Minus,
  Unlock,
} from 'lucide-react';
import { Expense, Group, Member, SplitType, ExpenseCategory, SplitItem, SplitDetail, RecurrenceInterval } from '../../types';
import { encryptText } from '../../utils/crypto';
import { StorageService } from '../../utils/storage';
import { isParticipantOfExpense } from '../../utils/debtSimplification';
import { getAvatarGradient } from '../../utils/colors';
import { SUPPORTED_CURRENCIES, convertCurrency, normalizeCurrencyCode } from '../../utils/currencyFx';
import { calculateNextRecurrenceDate } from '../../utils/recurringExpenses';
import { ParticipantAddressBar } from './ParticipantAddressBar';

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  group?: Group | null;
  groups?: Group[];
  friends?: Member[];
  currentUser: Member;
  onAddExpense: (expense: Expense) => void;
  editExpense?: Expense | null;
  onUpdateExpense?: (expense: Expense) => void;
  initialMode?: 'group' | 'adhoc';
  initialFriendId?: string;
  onAddFriend?: (
    friendName: string,
    friendEmail?: string,
    friendPhone?: string,
    isInvited?: boolean
  ) => Member | void;
}

const CATEGORIES: ExpenseCategory[] = [
  'Food & Drink',
  'Groceries',
  'Housing & Rent',
  'Transportation',
  'Utilities',
  'Entertainment',
  'Shopping',
  'Travel',
  'Healthcare',
  'Other',
];

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  isOpen,
  onClose,
  group,
  groups = [],
  friends = [],
  currentUser,
  onAddExpense,
  editExpense,
  onUpdateExpense,
  initialMode,
  initialFriendId,
  onAddFriend,
}) => {
  // Available groups
  const availableGroups = useMemo(() => {
    if (groups && groups.length > 0) return groups;
    if (group) return [group];
    return [];
  }, [groups, group]);

  // Destination mode: 'group' or 'adhoc' (direct with friends)
  const [destinationMode, setDestinationMode] = useState<'group' | 'adhoc'>('group');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(() => group?.id || availableGroups[0]?.id || '');
  
  // Friends list & selection
  const [friendsList, setFriendsList] = useState<Member[]>(friends);
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [newFriendInput, setNewFriendInput] = useState('');

  // Synchronize friends list when prop changes
  useEffect(() => {
    setFriendsList((prev) => {
      const merged = new Map<string, Member>();
      friends.forEach((f) => merged.set(f.id, f));
      prev.forEach((f) => merged.set(f.id, f));
      return Array.from(merged.values());
    });
  }, [friends]);

  // Determine the active group object if in group mode
  const selectedGroup = useMemo(() => {
    return availableGroups.find((g) => g.id === selectedGroupId) || group || availableGroups[0] || null;
  }, [availableGroups, selectedGroupId, group]);

  // Active participants for this expense (either group members or [currentUser, ...selectedFriends])
  const activeMembers: Member[] = useMemo(() => {
    if (destinationMode === 'group') {
      return selectedGroup?.members && selectedGroup.members.length > 0
        ? selectedGroup.members
        : [currentUser];
    } else {
      // Ad-hoc mode: currentUser + selected friends
      const chosenFriends = friendsList.filter((f) => selectedFriendIds.includes(f.id));
      return [currentUser, ...chosenFriends];
    }
  }, [destinationMode, selectedGroup, currentUser, friendsList, selectedFriendIds]);

  // Active currency
  const activeCurrency = useMemo(() => {
    if (destinationMode === 'group' && selectedGroup?.currency) {
      return selectedGroup.currency;
    }
    return currentUser.preferredCurrency || '$';
  }, [destinationMode, selectedGroup, currentUser]);

  // Basic Form State
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food & Drink');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [payerId, setPayerId] = useState(currentUser.id);
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [notes, setNotes] = useState('');
  const [isEncrypted, setIsEncrypted] = useState(false);

  // Currency & FX Conversion
  const [expenseCurrency, setExpenseCurrency] = useState<string>(activeCurrency);
  const [fxRate, setFxRate] = useState<number>(1.0);
  const [isFetchingFx, setIsFetchingFx] = useState(false);

  // Recurrence Schedule
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval>('none');

  // Synchronize expenseCurrency with activeCurrency default
  useEffect(() => {
    if (!editExpense) {
      setExpenseCurrency(activeCurrency);
    }
  }, [activeCurrency, editExpense]);

  // Update live FX rate when currencies change
  useEffect(() => {
    async function updateRate() {
      const normExp = normalizeCurrencyCode(expenseCurrency);
      const normGrp = normalizeCurrencyCode(activeCurrency);
      if (normExp === normGrp) {
        setFxRate(1.0);
        return;
      }
      setIsFetchingFx(true);
      try {
        const res = await convertCurrency(1, expenseCurrency, activeCurrency);
        setFxRate(res.rate);
      } catch {
        setFxRate(1.0);
      } finally {
        setIsFetchingFx(false);
      }
    }
    updateRate();
  }, [expenseCurrency, activeCurrency]);

  // Split configurations
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [percentages, setPercentages] = useState<Record<string, string>>({});
  const [shares, setShares] = useState<Record<string, number>>({});
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  // Itemized split items (e.g. from receipt or manual entry)
  const [items, setItems] = useState<SplitItem[]>([]);
  const [receiptTax, setReceiptTax] = useState<number>(0);
  const [receiptTip, setReceiptTip] = useState<number>(0);

  // AI states
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiParsing, setIsAiParsing] = useState(false);
  const [isScanningReceipt, setIsScanningReceipt] = useState(false);
  const [aiMessage, setAiMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const amountInputRef = useRef<HTMLInputElement>(null);

  // Autofocus title or amount on modal open for fastest expense creation
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        if (!title.trim()) {
          titleInputRef.current?.focus();
        } else {
          amountInputRef.current?.focus();
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Reset or initialize state when opening modal or editing expense
  useEffect(() => {
    if (!isOpen) return;

    if (editExpense) {
      const isAdHocExpense = !!editExpense.isAdHoc || !editExpense.groupId || editExpense.groupId === 'non_group';
      setDestinationMode(isAdHocExpense ? 'adhoc' : 'group');
      if (editExpense.groupId && editExpense.groupId !== 'non_group') {
        setSelectedGroupId(editExpense.groupId);
      }
      if (isAdHocExpense) {
        const friendIds = editExpense.friendIds || editExpense.splits
          .filter((s) => s.memberId !== currentUser.id)
          .map((s) => s.memberId);
        setSelectedFriendIds(friendIds);
      }

      setTitle(editExpense.title || '');
      setAmountStr(editExpense.amount?.toString() || '');
      setCategory(editExpense.category || 'Food & Drink');
      setDate(editExpense.date || new Date().toISOString().split('T')[0]);
      setPayerId(editExpense.payerId || currentUser.id);
      setSplitType(editExpense.splitType || 'equal');
      setNotes(editExpense.notes || '');
      setIsEncrypted(editExpense.isEncrypted || false);
      setItems(editExpense.items && editExpense.items.length > 0 ? editExpense.items : []);

      if (editExpense.splitType === 'exact') {
        const exacts: Record<string, string> = {};
        editExpense.splits?.forEach((s) => {
          exacts[s.memberId] = s.amount.toString();
        });
        setExactAmounts(exacts);
      } else if (editExpense.splitType === 'percentage') {
        const pcts: Record<string, string> = {};
        editExpense.splits?.forEach((s) => {
          pcts[s.memberId] = (s.percentage || 0).toString();
        });
        setPercentages(pcts);
      } else if (editExpense.splitType === 'shares') {
        const shs: Record<string, number> = {};
        editExpense.splits?.forEach((s) => {
          shs[s.memberId] = s.shares || 1;
        });
        setShares(shs);
      } else if (editExpense.splitType === 'equal') {
        setSelectedMembers(editExpense.splits?.map((s) => s.memberId) || []);
      }
    } else {
      // New expense setup
      const preferredMode = initialMode || (availableGroups.length > 0 && !initialFriendId ? 'group' : 'adhoc');
      setDestinationMode(preferredMode);

      if (initialFriendId) {
        setSelectedFriendIds([initialFriendId]);
      } else {
        setSelectedFriendIds(friends.length > 0 ? [friends[0].id] : []);
      }

      if (group?.id) {
        setSelectedGroupId(group.id);
      } else if (availableGroups.length > 0) {
        setSelectedGroupId(availableGroups[0].id);
      }

      setTitle('');
      setAmountStr('');
      setCategory('Food & Drink');
      setDate(new Date().toISOString().split('T')[0]);
      setPayerId(currentUser.id);
      setSplitType('equal');
      setNotes('');
      setIsEncrypted(selectedGroup?.e2eeEnabled || false);
      setItems([]);
      setAiPrompt('');
      setAiMessage(null);
    }
  }, [isOpen, editExpense, initialMode, initialFriendId, group?.id, availableGroups, currentUser.id]);

  // Update selected members and shares when activeMembers changes
  useEffect(() => {
    if (!editExpense && isOpen) {
      setSelectedMembers(activeMembers.map((m) => m.id));
      const initShares: Record<string, number> = {};
      activeMembers.forEach((m) => {
        initShares[m.id] = 1;
      });
      setShares(initShares);
    }
  }, [activeMembers, editExpense, isOpen]);

  if (!isOpen) return null;

  const isUserParticipant = !editExpense || isParticipantOfExpense(editExpense, currentUser.id);
  const enteredAmount = parseFloat(amountStr) || 0;
  const isForeignCurrency = normalizeCurrencyCode(expenseCurrency) !== normalizeCurrencyCode(activeCurrency);
  const totalAmount = isForeignCurrency ? parseFloat((enteredAmount * fxRate).toFixed(2)) : enteredAmount;

  // Mode switcher handler
  const handleSwitchMode = (mode: 'group' | 'adhoc') => {
    setDestinationMode(mode);
    if (mode === 'adhoc' && selectedFriendIds.length === 0 && friendsList.length > 0) {
      setSelectedFriendIds([friendsList[0].id]);
    }
  };

  // Toggle friend selection for adhoc mode
  const toggleFriendSelection = (friendId: string) => {
    setSelectedFriendIds((prev) => {
      if (prev.includes(friendId)) {
        return prev.filter((id) => id !== friendId);
      } else {
        return [...prev, friendId];
      }
    });
  };

  // Add or Invite new friend / contact
  const handleAddNewFriend = (
    name: string,
    email?: string,
    phone?: string,
    isInvited?: boolean
  ): Member => {
    let created: Member;
    if (onAddFriend) {
      const res = onAddFriend(name, email, phone, isInvited);
      if (res && (res as Member).id) {
        created = res as Member;
      } else {
        created = {
          id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name,
          email: email || undefined,
          phone: phone || undefined,
          isInvited: !!isInvited,
          inviteSentAt: isInvited ? new Date().toISOString() : undefined,
        };
      }
    } else {
      created = {
        id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name,
        email: email || undefined,
        phone: phone || undefined,
        isInvited: !!isInvited,
        inviteSentAt: isInvited ? new Date().toISOString() : undefined,
      };
      StorageService.addFriend(created);
    }

    setFriendsList((prev) => {
      if (prev.some((f) => f.id === created.id)) return prev;
      return [...prev, created];
    });
    setSelectedFriendIds((prev) => {
      if (prev.includes(created.id)) return prev;
      return [...prev, created.id];
    });

    return created;
  };

  // Quick-add new friend directly within modal
  const handleQuickAddFriend = () => {
    const trimmed = newFriendInput.trim();
    if (!trimmed) return;
    handleAddNewFriend(trimmed);
    setNewFriendInput('');
  };

  // AI Natural Language Parser Handler
  const handleAiParse = async () => {
    if (!aiPrompt.trim()) return;
    setIsAiParsing(true);
    setAiMessage(null);
    try {
      const res = await fetch('/api/gemini/parse-expense', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: aiPrompt,
          memberNames: activeMembers.map((m) => m.name),
        }),
      });

      if (!res.ok) throw new Error('AI parse failed');
      const data = await res.json();

      if (data.title) setTitle(data.title);
      if (data.amount) setAmountStr(data.amount.toString());
      if (data.category && CATEGORIES.includes(data.category)) {
        setCategory(data.category);
      }
      if (data.date) setDate(data.date);
      if (data.notes) setNotes(data.notes);

      // Match payer if mentioned
      if (data.payerName) {
        const matched = activeMembers.find((m) =>
          m.name.toLowerCase().includes(data.payerName.toLowerCase())
        );
        if (matched) setPayerId(matched.id);
      }

      // Match involved members
      if (Array.isArray(data.involvedMembers) && data.involvedMembers.length > 0) {
        const matchedIds = activeMembers
          .filter((m) =>
            data.involvedMembers.some((inv: string) =>
              m.name.toLowerCase().includes(inv.toLowerCase())
            )
          )
          .map((m) => m.id);
        if (matchedIds.length > 0) setSelectedMembers(matchedIds);
      }

      setAiMessage({
        text: `Parsed: "${data.title}" for ${activeCurrency}${data.amount}`,
        type: 'success',
      });
    } catch (err: any) {
      setAiMessage({ text: err.message || 'Could not parse text with AI', type: 'error' });
    } finally {
      setIsAiParsing(false);
    }
  };

  // Receipt Scanner Handler
  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanningReceipt(true);
    setAiMessage(null);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = reader.result as string;
        const res = await fetch('/api/gemini/scan-receipt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64Data,
            mimeType: file.type || 'image/jpeg',
          }),
        });

        if (!res.ok) throw new Error('Receipt scanning failed');
        const data = await res.json();

        if (data.merchant) setTitle(data.merchant);
        if (data.total) setAmountStr(data.total.toString());
        if (data.date) setDate(data.date);
        if (data.tax) setReceiptTax(data.tax);
        if (data.tip) setReceiptTip(data.tip);

        if (Array.isArray(data.items) && data.items.length > 0) {
          const mappedItems: SplitItem[] = data.items.map((it: any, idx: number) => ({
            id: `item_${Date.now()}_${idx}`,
            name: it.name || `Item #${idx + 1}`,
            price: it.price || 0,
            assignedMemberIds: activeMembers.map((m) => m.id),
          }));
          setItems(mappedItems);
          setSplitType('itemized');
        }

        setAiMessage({
          text: `Scanned receipt from ${data.merchant || 'Store'} ($${data.total}) with ${
            data.items?.length || 0
          } items!`,
          type: 'success',
        });
      } catch (err: any) {
        setAiMessage({ text: err.message || 'Failed to scan receipt image', type: 'error' });
      } finally {
        setIsScanningReceipt(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Toggle member involvement for split
  const toggleMember = (id: string) => {
    setSelectedMembers((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev; // Keep at least one
        return prev.filter((mId) => mId !== id);
      }
      return [...prev, id];
    });
  };

  // Item assignment toggle
  const toggleItemMember = (itemId: string, memberId: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const exists = item.assignedMemberIds.includes(memberId);
        const nextIds = exists
          ? item.assignedMemberIds.filter((id) => id !== memberId)
          : [...item.assignedMemberIds, memberId];
        return { ...item, assignedMemberIds: nextIds };
      })
    );
  };

  // Add a manual item to itemized list
  const handleAddManualItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `item_${Date.now()}`,
        name: 'New Item',
        price: 10,
        assignedMemberIds: activeMembers.map((m) => m.id),
      },
    ]);
  };

  // Compute final splits
  const calculateFinalSplits = (): SplitDetail[] => {
    if (splitType === 'equal') {
      const count = selectedMembers.length || 1;
      const baseShare = Math.floor((totalAmount / count) * 100) / 100;
      let remainder = Math.round((totalAmount - baseShare * count) * 100) / 100;

      return selectedMembers.map((memberId, idx) => {
        const extra = idx === 0 ? remainder : 0;
        return {
          memberId,
          amount: Math.round((baseShare + extra) * 100) / 100,
        };
      });
    }

    if (splitType === 'exact') {
      return activeMembers.map((m) => ({
        memberId: m.id,
        amount: parseFloat(exactAmounts[m.id] || '0') || 0,
      }));
    }

    if (splitType === 'percentage') {
      return activeMembers.map((m) => {
        const pct = parseFloat(percentages[m.id] || '0') || 0;
        return {
          memberId: m.id,
          amount: Math.round(((totalAmount * pct) / 100) * 100) / 100,
          percentage: pct,
        };
      });
    }

    if (splitType === 'shares') {
      const totalShares = activeMembers.reduce((acc, m) => acc + (shares[m.id] || 0), 0) || 1;
      return activeMembers.map((m) => {
        const userShares = shares[m.id] || 0;
        return {
          memberId: m.id,
          amount: Math.round(((totalAmount * userShares) / totalShares) * 100) / 100,
          shares: userShares,
        };
      });
    }

    if (splitType === 'itemized') {
      const memberSubtotals: Record<string, number> = {};
      activeMembers.forEach((m) => (memberSubtotals[m.id] = 0));

      let itemsTotal = 0;
      for (const it of items) {
        itemsTotal += it.price;
        const assignees = it.assignedMemberIds.length || 1;
        const itemShare = it.price / assignees;
        for (const mId of it.assignedMemberIds) {
          memberSubtotals[mId] = (memberSubtotals[mId] || 0) + itemShare;
        }
      }

      const extraFees = (receiptTax || 0) + (receiptTip || 0);
      const ratio = itemsTotal > 0 ? (totalAmount || itemsTotal + extraFees) / itemsTotal : 1;

      return activeMembers.map((m) => ({
        memberId: m.id,
        amount: Math.round((memberSubtotals[m.id] * ratio) * 100) / 100,
      }));
    }

    return [];
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || totalAmount <= 0) return;

    if (destinationMode === 'adhoc' && selectedFriendIds.length === 0) {
      alert('Please select at least one friend to split this ad-hoc expense with.');
      return;
    }

    const splits = calculateFinalSplits();
    const isAdHoc = destinationMode === 'adhoc';
    const targetGroupId = isAdHoc ? 'non_group' : (selectedGroup?.id || 'non_group');

    // E2EE encryption if enabled and group available
    let finalNotes = notes.trim();
    if (isEncrypted && finalNotes && !isAdHoc && selectedGroup) {
      const passphrase = StorageService.getGroupPassphrase(selectedGroup.id);
      finalNotes = await encryptText(finalNotes, passphrase);
    }

    const recurrenceRule = recurrenceInterval !== 'none' ? {
      interval: recurrenceInterval,
      startDate: date,
      nextDate: calculateNextRecurrenceDate(date, recurrenceInterval),
      autoApply: true,
    } : undefined;

    if (editExpense) {
      const updatedExpense: Expense = {
        ...editExpense,
        groupId: targetGroupId,
        isAdHoc,
        friendIds: isAdHoc ? selectedFriendIds : undefined,
        title: title.trim(),
        amount: totalAmount,
        currency: activeCurrency,
        originalCurrency: isForeignCurrency ? expenseCurrency : undefined,
        originalAmount: isForeignCurrency ? enteredAmount : undefined,
        exchangeRate: isForeignCurrency ? fxRate : undefined,
        recurrence: recurrenceRule || (recurrenceInterval === 'none' ? undefined : editExpense.recurrence),
        category,
        date,
        payerId,
        splitType,
        splits,
        items: splitType === 'itemized' ? items : editExpense.items,
        notes: finalNotes,
        isEncrypted: isEncrypted && !isAdHoc && !!finalNotes,
        updatedAt: new Date().toISOString(),
      };
      onUpdateExpense?.(updatedExpense);
      onClose();
      return;
    }

    const newExpense: Expense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      groupId: targetGroupId,
      isAdHoc,
      friendIds: isAdHoc ? selectedFriendIds : undefined,
      title: title.trim(),
      amount: totalAmount,
      currency: activeCurrency,
      originalCurrency: isForeignCurrency ? expenseCurrency : undefined,
      originalAmount: isForeignCurrency ? enteredAmount : undefined,
      exchangeRate: isForeignCurrency ? fxRate : undefined,
      recurrence: recurrenceRule,
      category,
      date,
      payerId,
      splitType,
      splits,
      items: splitType === 'itemized' ? items : undefined,
      notes: finalNotes,
      isEncrypted: isEncrypted && !isAdHoc,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onAddExpense(newExpense);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-md p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="w-full max-w-xl max-h-[92vh] rounded-t-[28px] sm:rounded-3xl bg-white dark:bg-[#12151c] border border-slate-200/90 dark:border-white/[0.08] text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col overflow-hidden my-auto transition-colors duration-200">
        {/* Mobile grab handle */}
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 sm:px-6 border-b border-slate-100 dark:border-white/[0.06] shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
              {editExpense ? 'Edit Expense' : 'New Expense'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {destinationMode === 'group'
                ? `In ${selectedGroup?.name || 'Group'}`
                : `Direct split with ${selectedFriendIds.length} friend${selectedFriendIds.length === 1 ? '' : 's'}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanningReceipt}
              aria-label={isScanningReceipt ? 'Reading receipt' : 'Scan Receipt'}
              title="Scan a paper receipt to pre-fill amount and items"
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-300 transition cursor-pointer"
            >
              <Camera className={`w-4 h-4 ${isScanningReceipt ? 'animate-pulse text-emerald-500' : ''}`} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleReceiptUpload}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {editExpense && !isUserParticipant && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-5 py-3 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>You are not a participant in this item. Only participants or payer can edit this expense.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1">
          {/* DESTINATION SELECTOR: GROUP VS DIRECT FRIENDS */}
          <div className="space-y-3">
            <div className="flex p-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => handleSwitchMode('group')}
                aria-label="Split in a Group"
                title="In a Group"
                className={`flex-1 min-h-[38px] py-2 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  destinationMode === 'group'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('adhoc')}
                aria-label="Direct split with Friends"
                title="Direct with Friends"
                className={`flex-1 min-h-[38px] py-2 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  destinationMode === 'adhoc'
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>

            {/* If Group Mode: Quick group dropdown & member preview */}
            {destinationMode === 'group' && (
              availableGroups.length > 0 ? (
                <div className="p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Select or Change Group</span>
                    </label>
                    <span className="text-[11px] font-medium text-slate-400">
                      {selectedGroup?.members.length || 0} members · Currency: {selectedGroup?.currency || '$'}
                    </span>
                  </div>

                  {/* Dropdown to change the group */}
                  <div className="relative">
                    <select
                      value={selectedGroupId}
                      onChange={(e) => setSelectedGroupId(e.target.value)}
                      className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.1] text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer appearance-none shadow-xs"
                    >
                      {availableGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.currency}) — {g.members.length} members
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {/* Active group members preview */}
                  {selectedGroup && (
                    <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto pb-0.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400 shrink-0">Included:</span>
                      {selectedGroup.members.map((m) => (
                        <div
                          key={m.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 text-[11px] font-medium shrink-0 border border-black/[0.04] dark:border-white/[0.06]"
                        >
                          <div className={`w-3.5 h-3.5 rounded-full bg-gradient-to-tr ${getAvatarGradient(m.name)} text-white flex items-center justify-center text-[9px] font-bold`}>
                            {m.name.charAt(0).toUpperCase()}
                          </div>
                          <span>{m.id === currentUser.id ? 'You' : m.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
                  <span>No groups available yet.</span>
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('adhoc')}
                    aria-label="Switch to Direct Friends"
                    title="Switch to Direct Friends"
                    className="w-8 h-8 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center cursor-pointer ml-2 transition"
                  >
                    <UserPlus className="w-4 h-4" />
                  </button>
                </div>
              )
            )}

            {/* If Ad-hoc Friends Mode: Participant Address Bar with live filter and invite */}
            {destinationMode === 'adhoc' && (
              <ParticipantAddressBar
                currentUser={currentUser}
                selectedFriendIds={selectedFriendIds}
                friendsList={friendsList}
                availableGroups={availableGroups}
                activeGroupId="non_group"
                onSelectGroup={(gid) => {
                  if (gid !== 'non_group') {
                    setSelectedGroupId(gid);
                    handleSwitchMode('group');
                  }
                }}
                onToggleFriend={toggleFriendSelection}
                onAddNewFriend={handleAddNewFriend}
                label="With you and:"
                placeholder="Type a name, email, or mobile..."
              />
            )}
          </div>

          {aiMessage && (
            <div
              className={`text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-2 ${
                aiMessage.type === 'success'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              {aiMessage.type === 'success' ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{aiMessage.text}</span>
            </div>
          )}

          {/* BASIC FIELDS: Title & Amount */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Description / Title</label>
                <input
                  ref={titleInputRef}
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (totalAmount > 0) {
                        // All good, don't prevent submit
                      } else {
                        e.preventDefault();
                        amountInputRef.current?.focus();
                      }
                    }
                  }}
                  placeholder="e.g. Sushi Dinner, Uber, Coffee"
                  className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-medium"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Amount
                  </label>
                  <select
                    value={normalizeCurrencyCode(expenseCurrency)}
                    onChange={(e) => setExpenseCurrency(e.target.value)}
                    className="text-[11px] font-bold text-slate-700 dark:text-slate-300 bg-black/[0.05] dark:bg-white/[0.08] px-2 py-0.5 rounded-lg border-0 cursor-pointer focus:ring-1 focus:ring-emerald-500"
                    title="Change currency for this expense"
                  >
                    {SUPPORTED_CURRENCIES.map((curr) => (
                      <option key={curr.code} value={curr.code}>
                        {curr.flag} {curr.code} ({curr.symbol})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-slate-400 font-bold text-sm">
                    {expenseCurrency}
                  </span>
                  <input
                    ref={amountInputRef}
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] pl-8 pr-3.5 py-2.5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>
            </div>

            {/* Live FX Conversion Banner if foreign currency */}
            {isForeignCurrency && enteredAmount > 0 && (
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-300 text-xs flex items-center justify-between animate-in fade-in">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>{expenseCurrency} {enteredAmount.toFixed(2)}</strong> ≈ <strong>{activeCurrency} {totalAmount.toFixed(2)}</strong>
                    <span className="text-[11px] opacity-80 ml-1.5">(1 {expenseCurrency} = {fxRate.toFixed(4)} {activeCurrency})</span>
                  </span>
                </div>
                {isFetchingFx && (
                  <span className="text-[10px] text-amber-600 animate-pulse font-bold">Live FX...</span>
                )}
              </div>
            )}

            {/* Quick Amount Steppers & Instant Equal Split Preview */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <button
                type="button"
                onClick={() => {
                  const curr = parseFloat(amountStr) || 0;
                  setAmountStr(Math.max(0, curr - 5).toString());
                }}
                aria-label={`Subtract ${expenseCurrency}5`}
                title={`-${expenseCurrency}5`}
                className="w-8 h-8 rounded-lg bg-black/[0.04] hover:bg-slate-900 hover:text-white dark:bg-white/[0.06] dark:hover:bg-white dark:hover:text-slate-950 text-slate-700 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const curr = parseFloat(amountStr) || 0;
                  setAmountStr((curr + 5).toString());
                }}
                aria-label={`Add ${expenseCurrency}5`}
                title={`+${expenseCurrency}5`}
                className="w-8 h-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500 hover:text-white text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const curr = parseFloat(amountStr) || 0;
                  setAmountStr((curr + 20).toString());
                }}
                aria-label={`Add ${expenseCurrency}20`}
                title={`+${expenseCurrency}20`}
                className="w-8 h-8 rounded-lg bg-amber-500/10 hover:bg-amber-500 hover:text-white text-amber-600 dark:text-amber-400 flex items-center justify-center transition cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
              </button>
              {totalAmount > 0 && splitType === 'equal' && activeMembers.length > 0 && (
                <span className="ml-auto text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 dark:bg-emerald-500/15 px-2.5 py-1 rounded-full border border-emerald-500/20">
                  {activeCurrency}{(totalAmount / activeMembers.length).toFixed(2)} / person ({activeMembers.length} participants)
                </span>
              )}
            </div>
          </div>

          {/* Category, Date, Repeat & Payer */}
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block font-medium text-slate-500 dark:text-slate-400 mb-1.5">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-500 dark:text-slate-400 mb-1.5">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1">
                  <Repeat className="w-3.5 h-3.5 text-indigo-500" />
                  Repeat
                </label>
                <select
                  value={recurrenceInterval}
                  onChange={(e) => setRecurrenceInterval(e.target.value as RecurrenceInterval)}
                  className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer font-medium"
                >
                  <option value="none">Never (One-time)</option>
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Every 2 Weeks</option>
                  <option value="monthly">Monthly (Rent / Subscriptions)</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-500 dark:text-slate-400 mb-1.5">Paid By</label>
                <select
                  value={payerId}
                  onChange={(e) => setPayerId(e.target.value)}
                  className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer font-medium"
                >
                  {activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.id === currentUser.id ? '(You)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Recurrence Explanation Banner */}
            {recurrenceInterval !== 'none' && (
              <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-900 dark:text-indigo-300 text-xs flex items-center gap-2 animate-in fade-in">
                <Repeat className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>
                  This bill repeats <strong>{recurrenceInterval}</strong>. FareShare will automatically schedule and create the next split on <strong>{calculateNextRecurrenceDate(date, recurrenceInterval)}</strong>.
                </span>
              </div>
            )}

            {/* 1-Tap Payer Selection Pills */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[10px] uppercase font-bold text-slate-400">1-Tap Payer:</span>
              {activeMembers.map((m) => {
                const isPayer = payerId === m.id;
                return (
                  <label
                    key={`quick-payer-${m.id}`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer border select-none ${
                      isPayer
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-black/[0.08] dark:border-white/[0.08] hover:border-emerald-500/40'
                    }`}
                  >
                    <input
                      type="radio"
                      name="quick-payer"
                      checked={isPayer}
                      onChange={() => setPayerId(m.id)}
                      className="sr-only"
                    />
                    <div
                      className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                        isPayer ? 'bg-white/25 text-white' : `bg-gradient-to-tr ${getAvatarGradient(m.name)} text-white`
                      }`}
                    >
                      {m.name.charAt(0).toUpperCase()}
                    </div>
                    <span>{m.id === currentUser.id ? 'You' : m.name}</span>
                    {isPayer && <Check className="w-3 h-3 ml-0.5" />}
                  </label>
                );
              })}
            </div>
          </div>

          {/* SPLIT TYPE SELECTOR (Apple Segmented Control) */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Split Method ·{' '}
              <span className="text-slate-900 dark:text-white font-semibold capitalize">
                {splitType === 'equal'
                  ? 'Equally'
                  : splitType === 'exact'
                  ? 'Exact Amount'
                  : splitType === 'percentage'
                  ? 'Percentage'
                  : splitType === 'shares'
                  ? 'Shares'
                  : 'Itemized'}
              </span>
            </label>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setSplitType('equal')}
                aria-label="Split Equally"
                title="Split Equally"
                className={`min-h-[38px] py-1.5 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  splitType === 'equal'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Equal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSplitType('exact')}
                aria-label="Split by Exact Amounts"
                title="Exact Amounts"
                className={`min-h-[38px] py-1.5 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  splitType === 'exact'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <DollarSign className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSplitType('percentage')}
                aria-label="Split by Percentage"
                title="Percentages"
                className={`min-h-[38px] py-1.5 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  splitType === 'percentage'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Percent className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSplitType('shares')}
                aria-label="Split by Shares"
                title="Shares / Weights"
                className={`min-h-[38px] py-1.5 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  splitType === 'shares'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <PieChart className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSplitType('itemized')}
                aria-label="Itemized Split"
                title="Itemized Line Items"
                className={`min-h-[38px] py-1.5 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  splitType === 'itemized'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ListChecks className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* DYNAMIC SPLIT CONFIGURATION PANELS */}

          {/* 1. Equal Split Member Chips */}
          {splitType === 'equal' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Split among ({selectedMembers.length} selected)</span>
                <span>
                  {selectedMembers.length > 0
                    ? `${activeCurrency}${(totalAmount / selectedMembers.length).toFixed(2)} / person`
                    : ''}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeMembers.map((m) => {
                  const isSelected = selectedMembers.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer select-none ${
                        isSelected
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleMember(m.id)}
                        className="sr-only"
                      />
                      <div
                        className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                          isSelected ? 'bg-white text-emerald-600' : 'bg-black/10 dark:bg-white/20'
                        }`}
                      >
                        {isSelected ? <Check className="w-2.5 h-2.5" /> : null}
                      </div>
                      <span>{m.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Exact Amounts Input */}
          {splitType === 'exact' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Specify exact dollar amounts</span>
                {(() => {
                  const sum = activeMembers.reduce(
                    (acc, m) => acc + (parseFloat(exactAmounts[m.id] || '0') || 0),
                    0
                  );
                  const diff = Math.round((totalAmount - sum) * 100) / 100;
                  return (
                    <span className={diff === 0 ? 'text-emerald-500 font-semibold' : 'text-amber-500 font-semibold'}>
                      {diff === 0 ? 'Balanced' : `${activeCurrency}${Math.abs(diff).toFixed(2)} ${diff > 0 ? 'left' : 'over'}`}
                    </span>
                  );
                })()}
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {activeMembers.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 text-xs p-2 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04]">
                    <span className="text-slate-800 dark:text-slate-200 font-medium">{m.name}</span>
                    <div className="flex items-center gap-1.5 w-32">
                      <span className="text-slate-400">{activeCurrency}</span>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={exactAmounts[m.id] || ''}
                        onChange={(e) =>
                          setExactAmounts({ ...exactAmounts, [m.id]: e.target.value })
                        }
                        className="w-full rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.08] px-2.5 py-1 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Percentage Split */}
          {splitType === 'percentage' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Specify percentages</span>
                {(() => {
                  const sum = activeMembers.reduce(
                    (acc, m) => acc + (parseFloat(percentages[m.id] || '0') || 0),
                    0
                  );
                  const diff = Math.round((100 - sum) * 10) / 10;
                  return (
                    <span className={diff === 0 ? 'text-emerald-500 font-semibold' : 'text-amber-500 font-semibold'}>
                      {diff === 0 ? '100% matched' : `${Math.abs(diff)}% ${diff > 0 ? 'remaining' : 'over'}`}
                    </span>
                  );
                })()}
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {activeMembers.map((m) => {
                  const pct = parseFloat(percentages[m.id] || '0') || 0;
                  const amt = (totalAmount * pct) / 100;
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-3 text-xs p-2 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04]">
                      <div>
                        <span className="text-slate-800 dark:text-slate-200 font-medium">{m.name}</span>
                        <span className="text-slate-400 text-[11px] ml-2">
                          ({activeCurrency}{amt.toFixed(2)})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 w-24">
                        <input
                          type="number"
                          step="1"
                          placeholder="0"
                          value={percentages[m.id] || ''}
                          onChange={(e) =>
                            setPercentages({ ...percentages, [m.id]: e.target.value })
                          }
                          className="w-full rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.08] px-2 py-1 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-right"
                        />
                        <span className="text-slate-400 font-semibold">%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Shares / Weights */}
          {splitType === 'shares' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Assign weights / shares (e.g. 2 for couples, 1 for singles)</span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {activeMembers.map((m) => {
                  const totalShares =
                    activeMembers.reduce((acc, mem) => acc + (shares[mem.id] || 0), 0) || 1;
                  const userShares = shares[m.id] || 0;
                  const shareAmt = (totalAmount * userShares) / totalShares;
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-3 text-xs p-2 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04]">
                      <div>
                        <span className="text-slate-800 dark:text-slate-200 font-medium">{m.name}</span>
                        <span className="text-slate-400 text-[11px] ml-2">
                          ({activeCurrency}{shareAmt.toFixed(2)})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setShares({ ...shares, [m.id]: Math.max(0, (shares[m.id] || 1) - 1) })
                          }
                          aria-label={`Decrease shares for ${m.name}`}
                          title="Decrease share"
                          className="w-8 h-8 rounded-full bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.15] text-slate-800 dark:text-white flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-semibold text-slate-900 dark:text-white text-sm">
                          {shares[m.id] || 0}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setShares({ ...shares, [m.id]: (shares[m.id] || 0) + 1 })
                          }
                          aria-label={`Increase shares for ${m.name}`}
                          title="Increase share"
                          className="w-8 h-8 rounded-full bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.15] text-slate-800 dark:text-white flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. Itemized Breakdown */}
          {splitType === 'itemized' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Itemized Line Items ({items.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddManualItem}
                  aria-label="Add Line Item"
                  title="Add Line Item"
                  className="w-8 h-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {items.length === 0 ? (
                <div className="p-4 text-center rounded-2xl border border-dashed border-black/[0.08] dark:border-white/[0.08] text-xs text-slate-400">
                  No line items yet. Scan a receipt image or click "Add Line Item" to start itemizing.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  <AnimatePresence initial={false}>
                    {items.map((it, idx) => (
                      <motion.div
                        key={it.id || idx}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        className="p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/[0.04] dark:border-white/[0.06] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={it.name}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((item) =>
                                  item.id === it.id ? { ...item, name: e.target.value } : item
                                )
                              )
                            }
                            className="flex-1 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.08] px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                          <div className="flex items-center gap-1 w-24">
                            <span className="text-xs text-slate-400">{activeCurrency}</span>
                            <input
                              type="number"
                              step="0.01"
                              value={it.price}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((item) =>
                                    item.id === it.id
                                      ? { ...item, price: parseFloat(e.target.value) || 0 }
                                      : item
                                  )
                                )
                              }
                              className="w-full rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.08] px-2 py-1 text-xs text-right font-medium text-slate-900 dark:text-white focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((item) => item.id !== it.id))}
                            aria-label="Remove line item"
                            title="Remove line item"
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Who ate/shared this item */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[10px] text-slate-400 mr-1">Split:</span>
                          {activeMembers.map((m) => {
                            const claimed = it.assignedMemberIds.includes(m.id);
                            return (
                              <label
                                key={m.id}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer select-none ${
                                  claimed
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-500 hover:text-slate-900 dark:hover:text-white'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={claimed}
                                  onChange={() => toggleItemMember(it.id, m.id)}
                                  className="sr-only"
                                />
                                {m.name.split(' ')[0]}
                              </label>
                            );
                          })}
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

          {/* Optional Notes & E2EE Toggle */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <label className="font-medium text-slate-500 dark:text-slate-400">
                Notes & Details {destinationMode === 'group' ? (isEncrypted ? '· E2EE' : '') : ''}
              </label>
              {destinationMode === 'group' && (
                <button
                  type="button"
                  onClick={() => setIsEncrypted(!isEncrypted)}
                  aria-label={isEncrypted ? 'Disable E2EE Encryption' : 'Enable E2EE Encryption'}
                  title={isEncrypted ? 'E2EE Encrypted (Click to disable)' : 'Standard (Click to encrypt)'}
                  className={`w-8 h-8 flex items-center justify-center rounded-full transition cursor-pointer ${
                    isEncrypted
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-500'
                  }`}
                >
                  {isEncrypted ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add memo or extra notes..."
              className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 resize-none"
            />
          </div>

          {/* Footer Action */}
          <div className="pt-3 flex items-center justify-between gap-2.5 border-t border-black/[0.04] dark:border-white/[0.06]">
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400">
              <kbd className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08] font-mono font-medium text-[10px]">Enter</kbd>
              <span>or</span>
              <kbd className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08] font-mono font-medium text-[10px]">⌘ + Enter</kbd>
              <span>to quick save · {activeCurrency}{totalAmount.toFixed(2)}</span>
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                aria-label="Cancel"
                title="Cancel"
                className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-300 flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                type="submit"
                disabled={
                  totalAmount <= 0 ||
                  !title.trim() ||
                  (editExpense ? !isUserParticipant : false) ||
                  (destinationMode === 'adhoc' && selectedFriendIds.length === 0)
                }
                aria-label={`${editExpense ? 'Save Changes' : 'Save Expense'} (${activeCurrency}${totalAmount.toFixed(2)})`}
                title={`${editExpense ? 'Save Changes' : 'Save Expense'} (${activeCurrency}${totalAmount.toFixed(2)})`}
                className="w-14 h-11 rounded-xl accent-bg shadow-xs transition disabled:opacity-40 cursor-pointer flex items-center justify-center tactile-press"
              >
                <Check className="w-5 h-5" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
