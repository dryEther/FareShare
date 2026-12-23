import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Calendar,
  User,
  Tag,
  Lock,
  Trash2,
  Receipt,
  Pencil,
  Plus,
  Check,
  Users,
  AlertCircle,
  Sparkles,
  UserMinus,
} from 'lucide-react';
import { Expense, Group, Member, SplitItem } from '../../types';
import { decryptText } from '../../utils/crypto';
import { StorageService } from '../../utils/storage';
import { formatCurrency } from '../../utils/currency';
import {
  isParticipantOfExpense,
  isParticipantOfItem,
  recalculateItemizedSplits,
} from '../../utils/debtSimplification';

interface ExpenseDetailModalProps {
  expense: Expense | null;
  group?: Group | null;
  friends?: Member[];
  currentUser: Member;
  isOpen: boolean;
  onClose: () => void;
  onDeleteExpense: (expenseId: string) => void;
  onUpdateExpense?: (expense: Expense) => void;
  onEditExpense?: (expense: Expense) => void;
}

export const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({
  expense,
  group,
  friends = [],
  currentUser,
  isOpen,
  onClose,
  onDeleteExpense,
  onUpdateExpense,
  onEditExpense,
}) => {
  const allMembers = React.useMemo(() => {
    const map = new Map<string, Member>();
    if (group?.members) {
      group.members.forEach((m) => {
        map.set(m.id, m.id === currentUser.id ? { ...m, name: currentUser.name, email: currentUser.email } : m);
      });
    }
    friends.forEach((f) => {
      map.set(f.id, f.id === currentUser.id ? { ...f, name: currentUser.name, email: currentUser.email } : f);
    });
    // Current user ALWAYS takes priority and has latest spelling
    map.set(currentUser.id, {
      id: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
      isCurrentUser: true,
    });
    return Array.from(map.values());
  }, [group, friends, currentUser]);

  const [decryptedNotes, setDecryptedNotes] = useState(expense?.notes || '');
  const [isDecrypted, setIsDecrypted] = useState(!expense?.isEncrypted);

  // Line-item edit state (all hooks at top level)
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemPrice, setEditItemPrice] = useState('');
  const [editItemMembers, setEditItemMembers] = useState<string[]>([]);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    async function loadNotes() {
      if (expense?.isEncrypted && expense.notes && group?.id && group.id !== 'non_group') {
        const passphrase = StorageService.getGroupPassphrase(group.id);
        const dec = await decryptText(expense.notes, passphrase);
        setDecryptedNotes(dec);
        setIsDecrypted(true);
      } else {
        setDecryptedNotes(expense?.notes || '');
        setIsDecrypted(true);
      }
    }
    if (expense) {
      loadNotes();
    }
  }, [expense, group?.id]);

  if (!isOpen || !expense) return null;

  const isUserPayer = expense.payerId === currentUser.id;
  const payer = (isUserPayer
    ? { id: currentUser.id, name: currentUser.name, isCurrentUser: true }
    : allMembers.find((m) => m.id === expense.payerId)) || {
    id: expense.payerId,
    name: StorageService.resolveMemberName(expense.payerId),
  };

  const isUserExpenseParticipant = isParticipantOfExpense(expense, currentUser.id);

  const showFeedback = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => setActionFeedback(null), 3000);
  };

  const handleDelete = () => {
    if (!isUserExpenseParticipant) return;
    if (window.confirm(`Delete expense "${expense.title}"?`)) {
      onDeleteExpense(expense.id);
      onClose();
    }
  };

  // Start editing a specific line item
  const handleStartEditItem = (item: SplitItem) => {
    setEditingItemId(item.id);
    setEditItemName(item.name);
    setEditItemPrice(item.price.toString());
    setEditItemMembers([...item.assignedMemberIds]);
  };

  // Save changes to line item
  const handleSaveItem = (itemId: string) => {
    if (!editItemName.trim()) return;
    const price = parseFloat(editItemPrice) || 0;
    if (price <= 0) return;
    if (editItemMembers.length === 0) {
      alert('At least one participant must be selected for this item.');
      return;
    }

    const currentItems = expense.items || [];
    const updatedItems = currentItems.map((it) =>
      it.id === itemId
        ? {
            ...it,
            name: editItemName.trim(),
            price,
            assignedMemberIds: editItemMembers,
          }
        : it
    );

    const { amount, splits } = recalculateItemizedSplits(allMembers, updatedItems);
    const updatedExpense: Expense = {
      ...expense,
      items: updatedItems,
      amount,
      splits,
      splitType: 'itemized',
      updatedAt: new Date().toISOString(),
    };

    onUpdateExpense?.(updatedExpense);
    setEditingItemId(null);
    showFeedback('Item updated & splits recalculated');
  };

  // Delete line item
  const handleDeleteItem = (itemId: string) => {
    const currentItems = expense.items || [];
    if (currentItems.length <= 1) {
      alert('An itemized bill must have at least one line item.');
      return;
    }
    const updatedItems = currentItems.filter((it) => it.id !== itemId);
    const { amount, splits } = recalculateItemizedSplits(allMembers, updatedItems);
    const updatedExpense: Expense = {
      ...expense,
      items: updatedItems,
      amount,
      splits,
      splitType: 'itemized',
      updatedAt: new Date().toISOString(),
    };

    onUpdateExpense?.(updatedExpense);
    setEditingItemId(null);
    showFeedback('Item removed & splits recalculated');
  };

  // Join / Claim a line item
  const handleJoinItem = (itemId: string) => {
    const currentItems = expense.items || [];
    const updatedItems = currentItems.map((it) => {
      if (it.id !== itemId) return it;
      const nextMembers = it.assignedMemberIds.includes(currentUser.id)
        ? it.assignedMemberIds
        : [...it.assignedMemberIds, currentUser.id];
      return { ...it, assignedMemberIds: nextMembers };
    });

    const { amount, splits } = recalculateItemizedSplits(allMembers, updatedItems);
    const updatedExpense: Expense = {
      ...expense,
      items: updatedItems,
      amount,
      splits,
      splitType: 'itemized',
      updatedAt: new Date().toISOString(),
    };

    onUpdateExpense?.(updatedExpense);
    showFeedback('You joined this item! You can now edit it.');
  };

  // Add a brand new line item
  const handleAddNewItem = () => {
    const currentItems = expense.items || [];
    const newItem: SplitItem = {
      id: `item_${Date.now()}`,
      name: 'New Item',
      price: 10,
      assignedMemberIds: [currentUser.id],
    };
    const updatedItems = [...currentItems, newItem];
    const { amount, splits } = recalculateItemizedSplits(allMembers, updatedItems);
    const updatedExpense: Expense = {
      ...expense,
      items: updatedItems,
      amount,
      splits,
      splitType: 'itemized',
      updatedAt: new Date().toISOString(),
    };

    onUpdateExpense?.(updatedExpense);
    setEditingItemId(newItem.id);
    setEditItemName(newItem.name);
    setEditItemPrice('10');
    setEditItemMembers([currentUser.id]);
    showFeedback('New item created');
  };

  // Convert non-itemized expense to itemized bill
  const handleConvertToItemized = () => {
    const involved = expense.splits.filter((s) => s.amount > 0).map((s) => s.memberId);
    const defaultItem: SplitItem = {
      id: `item_${Date.now()}`,
      name: expense.title,
      price: expense.amount,
      assignedMemberIds: involved.length > 0 ? involved : allMembers.map((m) => m.id),
    };
    const updatedItems = [defaultItem];
    const { amount, splits } = recalculateItemizedSplits(allMembers, updatedItems);
    const updatedExpense: Expense = {
      ...expense,
      items: updatedItems,
      splitType: 'itemized',
      amount,
      splits,
      updatedAt: new Date().toISOString(),
    };

    onUpdateExpense?.(updatedExpense);
    showFeedback('Expense converted to itemized breakdown');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-t-[32px] sm:rounded-3xl bg-white dark:bg-slate-900 border border-black/[0.06] dark:border-white/[0.08] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] transition-colors duration-200">
        {/* Mobile grab handle */}
        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mt-3 sm:hidden" />

        {/* Header banner */}
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06] flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                <Tag className="w-3 h-3" />
                <span>{expense.category}</span>
              </span>

              {isUserExpenseParticipant ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-700 dark:text-blue-300">
                  <User className="w-3 h-3" />
                  <span>You are a participant</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500">
                  <span>View only (Non-participant)</span>
                </span>
              )}
            </div>

            <h2 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight truncate">
              {expense.title}
            </h2>
            <p className="text-3xl font-semibold text-slate-900 dark:text-white tabular-nums tracking-tight mt-1">
              {formatCurrency(expense.amount, expense.currency)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Participant Edit Button */}
            {isUserExpenseParticipant && onEditExpense && (
              <button
                type="button"
                onClick={() => {
                  onEditExpense(expense);
                  onClose();
                }}
                aria-label="Edit expense details"
                title="Edit expense details"
                className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 transition cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="w-9 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Action toast feedback */}
        {actionFeedback && (
          <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-6 py-2 flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 animate-in fade-in duration-150">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{actionFeedback}</span>
          </div>
        )}

        <div className="p-6 overflow-y-auto space-y-6 text-sm">
          {/* Metadata chips */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05]">
              <span className="text-slate-400 block mb-1">Paid by</span>
              <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                {payer.name} {payer.id === currentUser.id ? '(You)' : ''}
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05]">
              <span className="text-slate-400 block mb-1">Date</span>
              <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                {new Date(expense.date).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>

          {/* Itemized Line Items & Participant Item Editing */}
          {expense.items && expense.items.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Line Items ({expense.items.length})</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Participants of an item can edit its name, price, and participants
                  </p>
                </div>
                {isUserExpenseParticipant && (
                  <button
                    type="button"
                    onClick={handleAddNewItem}
                    aria-label="Add line item"
                    title="Add line item"
                    className="w-8 h-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                <AnimatePresence initial={false}>
                  {expense.items.map((it) => {
                    const isItemParticipant = isParticipantOfItem(it, currentUser.id, expense.payerId);
                    const isEditingThisItem = editingItemId === it.id;

                    if (isEditingThisItem) {
                      return (
                        <motion.div
                          key={it.id}
                          layout
                          initial={{ opacity: 0, y: -10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                          className="p-4 rounded-2xl bg-emerald-500/5 dark:bg-emerald-400/5 border border-emerald-500/20 space-y-3 shadow-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                              <Pencil className="w-3 h-3" />
                              <span>Edit Line Item</span>
                            </span>
                            <div className="flex items-center gap-2">
                              {expense.items && expense.items.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteItem(it.id)}
                                  aria-label="Remove item"
                                  title="Remove item"
                                  className="w-8 h-8 text-rose-500 hover:text-rose-600 rounded-lg hover:bg-rose-500/10 flex items-center justify-center transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Title and price inputs */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div className="sm:col-span-2">
                              <label className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">Item name</label>
                              <input
                                type="text"
                                value={editItemName}
                                onChange={(e) => setEditItemName(e.target.value)}
                                placeholder="Item description"
                                className="w-full rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.1] px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-medium"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
                                Price ({expense.currency})
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={editItemPrice}
                                onChange={(e) => setEditItemPrice(e.target.value)}
                                placeholder="0.00"
                                className="w-full rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.1] px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-semibold"
                              />
                            </div>
                          </div>

                          {/* Participant selection */}
                          <div>
                            <label className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1.5">
                              Participants sharing this item:
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {allMembers.map((m) => {
                                const isChecked = editItemMembers.includes(m.id);
                                return (
                                  <label
                                    key={m.id}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer select-none ${
                                      isChecked
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => {
                                        setEditItemMembers((prev) =>
                                          prev.includes(m.id)
                                            ? prev.filter((id) => id !== m.id)
                                            : [...prev, m.id]
                                        );
                                      }}
                                      className="sr-only"
                                    />
                                    {isChecked && <Check className="w-3 h-3" />}
                                    <span>{m.name.split(' ')[0]}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>

                          {/* Action buttons */}
                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-black/[0.04] dark:border-white/[0.06]">
                            <button
                              type="button"
                              onClick={() => setEditingItemId(null)}
                              aria-label="Cancel editing item"
                              title="Cancel"
                              className="w-8 h-8 rounded-full text-slate-600 dark:text-slate-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center justify-center transition cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveItem(it.id)}
                              aria-label="Save line item"
                              title="Save Item"
                              className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </div>
                        </motion.div>
                      );
                    }

                    return (
                      <motion.div
                        key={it.id}
                        layout
                        initial={{ opacity: 0, y: -10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                        className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.04] dark:border-white/[0.06] text-xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-slate-900 dark:text-white">{it.name}</p>
                              {isItemParticipant && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                  <Check className="w-2.5 h-2.5" />
                                  <span>Participant (You)</span>
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1">
                              Shared by ({it.assignedMemberIds.length}):{' '}
                              <span className="text-slate-700 dark:text-slate-300 font-medium">
                                {it.assignedMemberIds
                                  .map(
                                    (mId) =>
                                      allMembers.find((m) => m.id === mId)?.name.split(' ')[0] || mId
                                  )
                                  .join(', ')}
                              </span>
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 block text-sm">
                              {formatCurrency(it.price, expense.currency)}
                            </span>
                            <span className="text-[10px] text-slate-400 block">
                              {formatCurrency(
                                it.price / (it.assignedMemberIds.length || 1),
                                expense.currency
                              )}
                              /person
                            </span>
                          </div>
                        </div>

                        {/* Participant Actions */}
                        <div className="flex items-center justify-between pt-1 border-t border-black/[0.03] dark:border-white/[0.04]">
                          {isItemParticipant ? (
                            <button
                              type="button"
                              onClick={() => handleStartEditItem(it)}
                              aria-label="Edit line item"
                              title="Edit Item"
                              className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-emerald-600 dark:text-emerald-400 transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleJoinItem(it.id)}
                              aria-label="Claim or Join Item"
                              title="Claim / Join Item"
                              className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 transition cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {isItemParticipant && it.assignedMemberIds.includes(currentUser.id) && it.assignedMemberIds.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const updatedItems = (expense.items || []).map((item) =>
                                  item.id === it.id
                                    ? {
                                        ...item,
                                        assignedMemberIds: item.assignedMemberIds.filter(
                                          (id) => id !== currentUser.id
                                        ),
                                      }
                                    : item
                                );
                                const { amount, splits } = recalculateItemizedSplits(
                                  allMembers,
                                  updatedItems
                                );
                                const updatedExpense: Expense = {
                                  ...expense,
                                  items: updatedItems,
                                  amount,
                                  splits,
                                  splitType: 'itemized',
                                  updatedAt: new Date().toISOString(),
                                };
                                onUpdateExpense?.(updatedExpense);
                                showFeedback('You unassigned yourself from this item');
                              }}
                              aria-label="Leave item"
                              title="Leave item"
                              className="w-8 h-8 inline-flex items-center justify-center rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          ) : (
            /* Option to convert non-itemized expense to line items */
            isUserExpenseParticipant && (
              <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-dashed border-black/[0.08] dark:border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    Enable Itemized Breakdown?
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Break this bill into individual line items so participants can claim and edit items directly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleConvertToItemized}
                  aria-label="Itemize Bill"
                  title="Itemize Bill"
                  className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 transition cursor-pointer shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
              </div>
            )
          )}

          {/* Split breakdown */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Split Breakdown ({expense.splitType})
            </h3>
            <div className="rounded-2xl border border-black/[0.05] dark:border-white/[0.08] bg-black/[0.01] dark:bg-white/[0.02] divide-y divide-black/[0.04] dark:divide-white/[0.06] overflow-hidden">
              {expense.splits.map((split) => {
                const member = allMembers.find((m) => m.id === split.memberId);
                const isCurrentUser = split.memberId === currentUser.id;
                const memberDisplayName = isCurrentUser
                  ? currentUser.name
                  : (member?.name || StorageService.resolveMemberName(split.memberId));
                const isPayer = split.memberId === expense.payerId;
                return (
                  <div key={split.memberId} className="flex items-center justify-between p-3.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center font-medium text-slate-700 dark:text-slate-300">
                        {memberDisplayName.charAt(0).toUpperCase() || '?'}
                      </div>
                      <div>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {memberDisplayName}{' '}
                          {isCurrentUser ? '(You)' : ''}
                        </span>
                        {isPayer && (
                          <span className="ml-2 text-[10px] text-emerald-700 dark:text-emerald-300 font-medium px-2 py-0.5 rounded-full bg-emerald-500/10">
                            Payer
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(split.amount, expense.currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Notes / E2EE status */}
          {decryptedNotes && (
            <div className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05]">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span className="font-medium">Notes</span>
                {expense.isEncrypted && (
                  <span className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                    <Lock className="w-3 h-3" />
                    <span>E2EE Decrypted</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{decryptedNotes}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-black/[0.04] dark:border-white/[0.06] flex items-center justify-between gap-3">
          <div>
            {isUserExpenseParticipant ? (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Delete Expense"
                title="Delete Expense"
                className="w-10 h-10 flex items-center justify-center text-rose-500 hover:text-rose-600 rounded-full hover:bg-rose-500/10 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <span className="text-[11px] text-slate-400 px-2 py-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                <span>Only participants can edit this item</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isUserExpenseParticipant && onEditExpense && (
              <button
                type="button"
                onClick={() => {
                  onEditExpense(expense);
                  onClose();
                }}
                aria-label="Edit Expense"
                title="Edit Expense"
                className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 transition cursor-pointer shadow-xs"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="w-10 h-10 rounded-full bg-black/[0.04] hover:bg-black/[0.07] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
