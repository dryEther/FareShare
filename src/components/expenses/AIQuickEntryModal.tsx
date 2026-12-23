import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  X,
  Sparkles,
  SlidersHorizontal,
  ArrowRight,
  Camera,
  Check,
  Calendar,
  DollarSign,
  User,
  Users,
  Users2,
  Utensils,
  Car,
  ShoppingCart,
  Zap,
  Film,
  ShoppingBag,
  Plane,
  Home,
  Receipt,
  RotateCcw,
  UserPlus,
  ChevronDown,
  Layers,
  HelpCircle,
  CheckCheck,
} from 'lucide-react';
import { Expense, Group, Member, ExpenseCategory, SplitDetail } from '../../types';
import { formatCurrency } from '../../utils/currency';
import { ParticipantAddressBar } from './ParticipantAddressBar';

interface AIQuickEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  groups: Group[];
  friends?: Member[];
  activeGroupId?: string;
  currentUser: Member;
  initialMode?: 'group' | 'adhoc';
  initialFriendId?: string;
  onAddExpense: (expense: Expense) => void;
  onAddFriend?: (
    friendName: string,
    friendEmail?: string,
    friendPhone?: string,
    isInvited?: boolean
  ) => Member | void;
  onOpenFullForm: (options?: { mode?: 'group' | 'adhoc'; friendId?: string }) => void;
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

const SUGGESTIONS = [
  'Dinner with friends $85.50 paid by me',
  'Coffee and pastries $14.25',
  'Uber ride $24.00 split equally',
  'Groceries at Trader Joe\'s $92 paid by me',
];

export const AIQuickEntryModal: React.FC<AIQuickEntryModalProps> = ({
  isOpen,
  onClose,
  groups,
  friends = [],
  activeGroupId,
  currentUser,
  initialMode = 'group',
  initialFriendId,
  onAddExpense,
  onAddFriend,
  onOpenFullForm,
}) => {
  // Mode selection: 'group' vs 'adhoc' (with friends)
  const [mode, setMode] = useState<'group' | 'adhoc'>(initialMode);

  // Group selection state
  const [selectedGroupId, setSelectedGroupId] = useState<string>(() => {
    if (activeGroupId && groups.some((g) => g.id === activeGroupId)) {
      return activeGroupId;
    }
    return groups[0]?.id || '';
  });

  const selectedGroup = useMemo(() => {
    return groups.find((g) => g.id === selectedGroupId) || groups[0];
  }, [groups, selectedGroupId]);

  // Unified list of all unique friends (combining dedicated friends & members across groups)
  const allFriends: Member[] = useMemo(() => {
    const map = new Map<string, Member>();
    for (const f of friends) {
      if (f.id !== currentUser.id) {
        map.set(f.id, f);
      }
    }
    for (const g of groups) {
      for (const m of g.members) {
        if (m.id !== currentUser.id && !map.has(m.id)) {
          map.set(m.id, m);
        }
      }
    }
    return Array.from(map.values());
  }, [friends, groups, currentUser.id]);

  // Selected friends for ad-hoc expense
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>(() => {
    if (initialFriendId) return [initialFriendId];
    if (allFriends.length > 0) return [allFriends[0].id];
    return [];
  });

  // Selected group members for group expense
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>(() => {
    return selectedGroup ? selectedGroup.members.map((m) => m.id) : [currentUser.id];
  });

  // When initialFriendId or initialMode changes, keep in sync
  useEffect(() => {
    if (initialMode) setMode(initialMode);
    if (initialFriendId) {
      setSelectedFriendIds((prev) =>
        prev.includes(initialFriendId) ? prev : [...prev, initialFriendId]
      );
    }
  }, [initialMode, initialFriendId]);

  // Inline new friend input state
  const [isAddingNewFriend, setIsAddingNewFriend] = useState(false);
  const [newFriendName, setNewFriendName] = useState('');

  // AI Prompt & Receipt parsing states
  const [showAIPrompt, setShowAIPrompt] = useState(false);
  const [promptText, setPromptText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Core quick expense form fields
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food & Drink');
  const [payerId, setPayerId] = useState<string>(currentUser.id);
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [receiptImage, setReceiptImage] = useState<string | null>(null);

  // Active currency
  const activeCurrency = mode === 'group' && selectedGroup ? selectedGroup.currency || '$' : '$';

  // Toggle member selection in Group mode
  const toggleGroupMember = (memberId: string) => {
    if (selectedMemberIds.includes(memberId)) {
      if (selectedMemberIds.length > 1) {
        setSelectedMemberIds(selectedMemberIds.filter((id) => id !== memberId));
      }
    } else {
      setSelectedMemberIds([...selectedMemberIds, memberId]);
    }
  };

  // Toggle friend selection in Friends mode
  const toggleFriend = (friendId: string) => {
    if (selectedFriendIds.includes(friendId)) {
      if (selectedFriendIds.length > 1) {
        setSelectedFriendIds(selectedFriendIds.filter((id) => id !== friendId));
      }
    } else {
      setSelectedFriendIds([...selectedFriendIds, friendId]);
    }
  };

  // Handle on-the-fly friend creation
  const handleCreateNewFriend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = newFriendName.trim();
    if (!cleanName) return;

    if (onAddFriend) {
      const created = onAddFriend(cleanName);
      setSelectedFriendIds((prev) => [...prev, created.id]);
    } else {
      const tempId = `usr_${Date.now()}`;
      setSelectedFriendIds((prev) => [...prev, tempId]);
    }

    setNewFriendName('');
    setIsAddingNewFriend(false);
  };

  // Switch group
  const handleGroupChange = (newGroupId: string) => {
    setSelectedGroupId(newGroupId);
    const grp = groups.find((g) => g.id === newGroupId);
    if (grp) {
      setSelectedMemberIds(grp.members.map((m) => m.id));
      if (!grp.members.some((m) => m.id === payerId)) {
        setPayerId(currentUser.id);
      }
    }
  };

  // Client-side fallback parser in case offline or API is unavailable
  const parseWithFallback = (text: string) => {
    const cleanText = text.trim();
    let detectedAmount = 0;
    const amountMatch = cleanText.match(/(?:\$|€|£|₹)?\s*(\d+(?:\.\d{1,2})?)/);
    if (amountMatch) {
      detectedAmount = parseFloat(amountMatch[1]);
    }

    let detectedCategory: ExpenseCategory = 'Food & Drink';
    const lower = cleanText.toLowerCase();
    if (lower.includes('uber') || lower.includes('lyft') || lower.includes('taxi') || lower.includes('flight') || lower.includes('gas')) {
      detectedCategory = 'Transportation';
    } else if (lower.includes('grocery') || lower.includes('market') || lower.includes('trader joe') || lower.includes('safeway')) {
      detectedCategory = 'Groceries';
    } else if (lower.includes('movie') || lower.includes('cinema') || lower.includes('ticket') || lower.includes('concert') || lower.includes('game')) {
      detectedCategory = 'Entertainment';
    } else if (lower.includes('rent') || lower.includes('airbnb') || lower.includes('hotel')) {
      detectedCategory = 'Housing & Rent';
    } else if (lower.includes('electric') || lower.includes('wifi') || lower.includes('water') || lower.includes('utility')) {
      detectedCategory = 'Utilities';
    }

    // Clean title
    let detectedTitle = cleanText
      .replace(/(?:\$|€|£|₹)?\s*\d+(?:\.\d{1,2})?/g, '')
      .replace(/\b(paid by me|paid by [a-z0-9]+|split equally|split with [a-z0-9]+)\b/gi, '')
      .trim();

    if (!detectedTitle) detectedTitle = 'Quick Expense';

    return {
      title: detectedTitle.charAt(0).toUpperCase() + detectedTitle.slice(1),
      amount: detectedAmount,
      category: detectedCategory,
    };
  };

  // Run AI Parse
  const handleParsePrompt = async (textToParse = promptText) => {
    if (!textToParse.trim()) return;
    setIsParsing(true);
    setParseError(null);

    const targetNames =
      mode === 'group' && selectedGroup
        ? selectedGroup.members.map((m) => m.name)
        : [currentUser.name, ...allFriends.map((f) => f.name)];

    try {
      const res = await fetch('/api/gemini/parse-expense', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToParse, memberNames: targetNames }),
      });

      if (!res.ok) throw new Error('API parse failed');
      const data = await res.json();

      if (data.title) setTitle(data.title);
      if (data.amount) setAmountStr(data.amount.toString());
      if (data.category && CATEGORIES.includes(data.category)) {
        setCategory(data.category as ExpenseCategory);
      }
      if (data.date) setDate(data.date);

      // Resolve payer
      if (data.payerName) {
        const lowerPayer = data.payerName.toLowerCase();
        if (lowerPayer.includes('me') || lowerPayer.includes('i ') || lowerPayer === 'i' || lowerPayer.includes(currentUser.name.toLowerCase())) {
          setPayerId(currentUser.id);
        } else if (mode === 'group' && selectedGroup) {
          const match = selectedGroup.members.find((m) =>
            m.name.toLowerCase().includes(lowerPayer) || lowerPayer.includes(m.name.toLowerCase())
          );
          if (match) setPayerId(match.id);
        } else {
          const match = allFriends.find((f) =>
            f.name.toLowerCase().includes(lowerPayer) || lowerPayer.includes(f.name.toLowerCase())
          );
          if (match) setPayerId(match.id);
        }
      }

      // Resolve involved members / friends
      if (Array.isArray(data.involvedMembers) && data.involvedMembers.length > 0) {
        if (mode === 'group' && selectedGroup) {
          const matchedIds = selectedGroup.members
            .filter((m) =>
              data.involvedMembers.some(
                (inv: string) =>
                  inv.toLowerCase().includes(m.name.toLowerCase()) ||
                  m.name.toLowerCase().includes(inv.toLowerCase())
              )
            )
            .map((m) => m.id);
          if (matchedIds.length > 0) setSelectedMemberIds(matchedIds);
        } else {
          // In Friends mode
          const matchedFriendIds: string[] = [];
          for (const invName of data.involvedMembers) {
            if (invName.toLowerCase().includes('me') || invName.toLowerCase().includes(currentUser.name.toLowerCase())) {
              continue;
            }
            const foundFriend = allFriends.find(
              (f) =>
                f.name.toLowerCase().includes(invName.toLowerCase()) ||
                invName.toLowerCase().includes(f.name.toLowerCase())
            );
            if (foundFriend) {
              matchedFriendIds.push(foundFriend.id);
            } else if (onAddFriend && invName.trim().length > 1) {
              // Automatically register friend if mentioned by name
              const newFriend = onAddFriend(invName.trim());
              matchedFriendIds.push(newFriend.id);
            }
          }
          if (matchedFriendIds.length > 0) {
            setSelectedFriendIds(matchedFriendIds);
          }
        }
      }
    } catch (err) {
      // Fallback
      const fallback = parseWithFallback(textToParse);
      setTitle(fallback.title);
      if (fallback.amount > 0) setAmountStr(fallback.amount.toString());
      setCategory(fallback.category);
    } finally {
      setIsParsing(false);
    }
  };

  // Handle Receipt Upload
  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result as string;
      setReceiptImage(base64Data);
      setIsParsing(true);
      setParseError(null);

      try {
        const res = await fetch('/api/gemini/scan-receipt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64Data, mimeType: file.type }),
        });

        if (!res.ok) throw new Error('Receipt scan failed');
        const data = await res.json();

        if (data.merchant) setTitle(data.merchant);
        if (data.total) setAmountStr(data.total.toString());
        if (data.category && CATEGORIES.includes(data.category)) {
          setCategory(data.category as ExpenseCategory);
        }
        if (data.date) {
          const parsedDate = new Date(data.date);
          if (!isNaN(parsedDate.getTime())) {
            setDate(parsedDate.toISOString().split('T')[0]);
          }
        }
      } catch (err: any) {
        setParseError('Receipt scanner was unable to read the image. Please enter amount manually.');
      } finally {
        setIsParsing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Submit Quick Expense
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount <= 0 || !title.trim()) return;

    if (mode === 'adhoc' && selectedFriendIds.length === 0) {
      alert('Please select at least one friend to share this expense with.');
      return;
    }

    if (mode === 'group' && selectedMemberIds.length === 0) {
      alert('Please select at least one group member.');
      return;
    }

    let splits: SplitDetail[] = [];
    let involvedCount = 0;

    if (mode === 'group') {
      involvedCount = selectedMemberIds.length;
      const splitAmount = Math.round((amount / involvedCount) * 100) / 100;
      const remainder = Math.round((amount - splitAmount * involvedCount) * 100) / 100;
      splits = selectedMemberIds.map((mId, idx) => ({
        memberId: mId,
        amount: idx === 0 ? splitAmount + remainder : splitAmount,
      }));
    } else {
      // Ad-hoc with friends: includes currentUser and all selectedFriendIds
      const participants = [currentUser.id, ...selectedFriendIds];
      involvedCount = participants.length;
      const splitAmount = Math.round((amount / involvedCount) * 100) / 100;
      const remainder = Math.round((amount - splitAmount * involvedCount) * 100) / 100;
      splits = participants.map((pId, idx) => ({
        memberId: pId,
        amount: idx === 0 ? splitAmount + remainder : splitAmount,
      }));
    }

    const isAdHoc = mode === 'adhoc';
    const targetGroupId = isAdHoc ? 'non_group' : (selectedGroup?.id || 'non_group');

    const newExpense: Expense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      groupId: targetGroupId,
      isAdHoc,
      friendIds: isAdHoc ? selectedFriendIds : undefined,
      title: title.trim(),
      amount,
      currency: activeCurrency,
      category,
      date,
      payerId,
      splitType: 'equal',
      splits,
      receiptUrl: receiptImage || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onAddExpense(newExpense);
    onClose();
  };

  // Category Icon helper
  const getCategoryIcon = (cat: ExpenseCategory) => {
    switch (cat) {
      case 'Food & Drink': return Utensils;
      case 'Groceries': return ShoppingCart;
      case 'Transportation': return Car;
      case 'Utilities': return Zap;
      case 'Entertainment': return Film;
      case 'Shopping': return ShoppingBag;
      case 'Travel': return Plane;
      case 'Housing & Rent': return Home;
      default: return Receipt;
    }
  };

  const CategoryIconComponent = getCategoryIcon(category);

  // Available payers list depending on mode
  const availablePayers = useMemo(() => {
    if (mode === 'group' && selectedGroup) {
      return selectedGroup.members;
    }
    // In friends mode: currentUser + selected friends
    const list: Member[] = [currentUser];
    for (const fId of selectedFriendIds) {
      const friendObj = allFriends.find((f) => f.id === fId);
      if (friendObj && !list.some((m) => m.id === friendObj.id)) {
        list.push(friendObj);
      }
    }
    return list;
  }, [mode, selectedGroup, currentUser, selectedFriendIds, allFriends]);

  // Live split summary text
  const splitSummary = useMemo(() => {
    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount <= 0) return null;

    if (mode === 'group') {
      const count = selectedMemberIds.length;
      if (count === 0) return null;
      const perPerson = amount / count;
      return `Split equally between ${count} members (${formatCurrency(perPerson, activeCurrency)} each)`;
    } else {
      const count = 1 + selectedFriendIds.length;
      if (selectedFriendIds.length === 0) return 'Select friends to split with';
      const perPerson = amount / count;
      const friendNames = selectedFriendIds
        .map((fId) => allFriends.find((f) => f.id === fId)?.name.split(' ')[0] || 'Friend')
        .join(', ');
      return `Split equally between You & ${friendNames} (${formatCurrency(perPerson, activeCurrency)} each)`;
    }
  }, [amountStr, mode, selectedMemberIds.length, selectedFriendIds, allFriends, activeCurrency]);

  if (!isOpen) return null;

  return (
    <div
      id="quick-expense-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="quick-expense-modal"
        className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-black/[0.08] dark:border-white/[0.08] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200"
      >
        {/* Header with Mode Switcher Icons */}
        <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between bg-slate-50/80 dark:bg-slate-800/50">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5">
              Quick Add Expense
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Split instantly with a group or directly with friends
            </p>
          </div>

          {/* Quick Action Icons: AI Prompt & Advanced Itemization */}
          <div className="flex items-center gap-1.5">
            {/* AI Prompt Icon Button */}
            <button
              type="button"
              id="quick-toggle-ai-btn"
              onClick={() => setShowAIPrompt(!showAIPrompt)}
              aria-label={showAIPrompt ? 'Hide AI Assistant' : 'Use AI Prompt or Scan Receipt'}
              title={showAIPrompt ? 'Hide AI Assistant' : 'Use AI Prompt or Scan Receipt'}
              className={`w-9 h-9 inline-flex items-center justify-center rounded-full transition cursor-pointer ${
                showAIPrompt
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>

            {/* Advanced Options / Itemization Icon Button */}
            <button
              type="button"
              id="quick-open-advanced-btn"
              onClick={() => {
                onClose();
                onOpenFullForm({
                  mode,
                  friendId: selectedFriendIds[0],
                });
              }}
              aria-label="Open full advanced form"
              title="Open full advanced form with line-by-line itemization & receipt breakdown"
              className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Easy Group or Friends Selection Tabs */}
          <div className="space-y-2">
            <div className="flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-black/[0.04] dark:border-white/[0.06]">
              <button
                type="button"
                id="quick-tab-group"
                onClick={() => setMode('group')}
                aria-label="Split in a Group"
                title="In a Group"
                className={`flex-1 min-h-[38px] flex items-center justify-center py-1.5 rounded-xl transition-all cursor-pointer ${
                  mode === 'group'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
              </button>

              <button
                type="button"
                id="quick-tab-friends"
                onClick={() => setMode('adhoc')}
                aria-label="Split directly with Friends"
                title="With Friends"
                className={`flex-1 min-h-[38px] flex items-center justify-center py-1.5 rounded-xl transition-all cursor-pointer ${
                  mode === 'adhoc'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users2 className="w-4 h-4" />
              </button>
            </div>

            {/* Target Selectors depending on Mode */}
            {mode === 'group' ? (
              <div className="space-y-2 pt-1">
                {groups.length > 1 && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                      Group:
                    </span>
                    <select
                      id="quick-group-select"
                      value={selectedGroupId}
                      onChange={(e) => handleGroupChange(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-black/[0.06] dark:border-white/[0.08] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                    >
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.members.length} members)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Group Member Chips */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Split with group members:</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedGroup) {
                          setSelectedMemberIds(selectedGroup.members.map((m) => m.id));
                        }
                      }}
                      aria-label="Select All Group Members"
                      title="Select All"
                      className="w-7 h-7 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedGroup?.members.map((m) => {
                      const isSelected = selectedMemberIds.includes(m.id);
                      return (
                        <label
                          key={m.id}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer select-none ${
                            isSelected
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs'
                              : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-400 hover:bg-black/[0.08]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleGroupMember(m.id)}
                            className="sr-only"
                          />
                          {isSelected && <Check className="w-3 h-3" />}
                          <span>{m.name} {m.id === currentUser.id ? '(You)' : ''}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* With Friends Mode (Splitwise Single-Input Address Bar) */
              <div className="pt-1">
                <ParticipantAddressBar
                  currentUser={currentUser}
                  selectedFriendIds={selectedFriendIds}
                  friendsList={allFriends}
                  availableGroups={groups}
                  onToggleFriend={toggleFriend}
                  onAddNewFriend={(name, email, phone, isInvited) => {
                    if (onAddFriend) {
                      const res = onAddFriend(name, email, phone, isInvited);
                      if (res && (res as Member).id) {
                        const m = res as Member;
                        if (!selectedFriendIds.includes(m.id)) {
                          setSelectedFriendIds((prev) => [...prev, m.id]);
                        }
                        return m;
                      }
                    }
                    const fallback: Member = {
                      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                      name,
                      email,
                      phone,
                      isInvited: !!isInvited,
                    };
                    setSelectedFriendIds((prev) => [...prev, fallback.id]);
                    return fallback;
                  }}
                  label="With you and:"
                  placeholder="Keep typing names, email, or mobile..."
                />
              </div>
            )}
          </div>

          {/* AI Prompt Drawer (Toggled by the AI Icon in Header) */}
          {showAIPrompt && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-500/20 space-y-2.5 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                  <span>AI Prompt Assistant</span>
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Scan Receipt"
                  title="Scan Receipt"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleReceiptUpload}
                />
              </div>

              <div className="relative">
                <textarea
                  id="ai-quick-prompt-input"
                  rows={2}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleParsePrompt();
                    }
                  }}
                  placeholder={
                    mode === 'group'
                      ? 'e.g. Dinner with roomies $85.50 paid by me, or Uber $24 split equally...'
                      : 'e.g. Coffee with Sarah $14.50 paid by me, or Movie tickets $32...'
                  }
                  className="w-full px-3 py-2 pr-12 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500/20 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition resize-none"
                />
                <button
                  type="button"
                  onClick={() => handleParsePrompt()}
                  disabled={isParsing || !promptText.trim()}
                  aria-label={isParsing ? 'Parsing prompt' : 'Fill Form with AI'}
                  title={isParsing ? 'Parsing...' : 'Fill Form with AI'}
                  className="absolute right-2 bottom-2 w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 flex items-center justify-center transition cursor-pointer shadow-xs"
                >
                  {isParsing ? (
                    <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* Suggestions */}
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTIONS.map((s, idx) => {
                  const SuggIcon = idx === 0 ? Utensils : idx === 1 ? Zap : idx === 2 ? Car : ShoppingCart;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setPromptText(s);
                        handleParsePrompt(s);
                      }}
                      aria-label={s}
                      title={s}
                      className="w-8 h-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition cursor-pointer"
                    >
                      <SuggIcon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              {parseError && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400">{parseError}</p>
              )}
            </div>
          )}

          {/* Quick Expense Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Title and Amount */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  What was this expense for?
                </label>
                <input
                  id="quick-expense-title"
                  type="text"
                  required
                  placeholder="e.g. Lunch at Chipotle, Uber, Groceries"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-black/[0.08] dark:border-white/[0.08] text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Total Amount ({activeCurrency})
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-sm font-bold text-slate-400">
                    {activeCurrency}
                  </span>
                  <input
                    id="quick-expense-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-black/[0.08] dark:border-white/[0.08] text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>
            </div>

            {/* Category, Paid By, and Date */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Category */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <CategoryIconComponent className="w-3 h-3 text-emerald-500" />
                  <span>Category</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-black/[0.08] dark:border-white/[0.08] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Paid By */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <User className="w-3 h-3 text-emerald-500" />
                  <span>Paid By</span>
                </label>
                <select
                  value={payerId}
                  onChange={(e) => setPayerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-black/[0.08] dark:border-white/[0.08] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                >
                  {availablePayers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.id === currentUser.id ? '(You)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  <span>Date</span>
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-black/[0.08] dark:border-white/[0.08] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                />
              </div>
            </div>

            {/* Live Split Calculation Card */}
            {splitSummary && (
              <div className="p-3 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-500/15 flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  {splitSummary}
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  Equal Split
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullForm({
                    mode,
                    friendId: selectedFriendIds[0],
                  });
                }}
                aria-label="Open Advanced Form"
                title="Need line-by-line receipt itemization, custom % split, or E2EE notes? Open Advanced Form"
                className="w-12 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              <button
                type="submit"
                id="quick-save-expense-btn"
                disabled={!title.trim() || !amountStr || parseFloat(amountStr) <= 0}
                aria-label={`Save Expense${amountStr && parseFloat(amountStr) > 0 ? ` (${formatCurrency(parseFloat(amountStr), activeCurrency)})` : ''}`}
                title={`Save Expense${amountStr && parseFloat(amountStr) > 0 ? ` (${formatCurrency(parseFloat(amountStr), activeCurrency)})` : ''}`}
                className="flex-1 min-h-[44px] py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 shadow-md transition-all active:scale-98 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center cursor-pointer"
              >
                <Check className="w-5 h-5" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
