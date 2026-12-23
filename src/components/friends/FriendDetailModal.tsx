import React, { useState, useEffect } from 'react';
import { X, User, DollarSign, ArrowRight, Bell, Copy, Check, ShieldCheck, Receipt, ExternalLink, Plus, Pencil, CheckCircle2 } from 'lucide-react';
import { Member, Expense, Settlement, Group, User as UserType } from '../../types';
import { formatCurrency } from '../../utils/currency';

interface FriendDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  friend: Member | null;
  currentUser: Member;
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
  netBalance: number; // positive = friend owes user, negative = user owes friend
  currency: string;
  onSettleUp: (friendId: string, amount: number) => void;
  onSendNudge: (friend: Member, amount: number) => void;
  onAddExpenseWithFriend?: (friend: Member) => void;
  onViewExpenseDetail: (expense: Expense) => void;
  onUpdateFriend?: (friendId: string, newName: string, newEmail?: string) => void;
}

export const FriendDetailModal: React.FC<FriendDetailModalProps> = ({
  isOpen,
  onClose,
  friend,
  currentUser,
  groups,
  expenses,
  settlements,
  netBalance,
  currency,
  onSettleUp,
  onSendNudge,
  onAddExpenseWithFriend,
  onViewExpenseDetail,
  onUpdateFriend,
}) => {
  const [copiedHandle, setCopiedHandle] = React.useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(friend?.name || '');
  const [editEmail, setEditEmail] = useState(friend?.email || '');

  useEffect(() => {
    if (friend) {
      setEditName(friend.name);
      setEditEmail(friend.email || '');
      setIsEditing(false);
    }
  }, [friend]);

  if (!isOpen || !friend) return null;

  const handleSaveContact = () => {
    const trimmed = editName.trim();
    if (trimmed && onUpdateFriend) {
      onUpdateFriend(friend.id, trimmed, editEmail.trim());
      setIsEditing(false);
    }
  };

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedHandle(type);
    setTimeout(() => setCopiedHandle(null), 2000);
  };

  // Find all shared expenses involving both currentUser and this friend
  const sharedExpenses = expenses.filter((exp) => {
    const involvesUser = exp.payerId === currentUser.id || exp.splits.some((s) => s.memberId === currentUser.id);
    const involvesFriend = exp.payerId === friend.id || exp.splits.some((s) => s.memberId === friend.id);
    return involvesUser && involvesFriend;
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Find shared groups
  const sharedGroups = groups.filter((g) =>
    g.members.some((m) => m.id === friend.id) && g.members.some((m) => m.id === currentUser.id)
  );

  return (
    <div
      id="friend-detail-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="friend-detail-modal"
        className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-black/[0.08] dark:border-white/[0.08] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-black/[0.05] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-base flex items-center justify-center border border-black/[0.06] dark:border-white/[0.08] shrink-0">
              {(editName || friend.name).charAt(0).toUpperCase()}
            </div>
            {isEditing ? (
              <div className="flex-1 space-y-1.5 min-w-0">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Friend's Name"
                  className="w-full text-sm font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 border border-black/10 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  autoFocus
                />
                <div className="flex items-center gap-2">
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email or phone"
                    className="w-full text-xs rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 border border-black/10 dark:border-white/10 text-slate-600 dark:text-slate-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveContact}
                    aria-label="Save contact changes"
                    title="Save"
                    className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-xs transition"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditName(friend.name);
                      setEditEmail(friend.email || '');
                      setIsEditing(false);
                    }}
                    aria-label="Cancel editing"
                    title="Cancel"
                    className="w-8 h-8 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate">
                    {friend.name}
                  </h2>
                  {onUpdateFriend && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      aria-label="Edit contact details"
                      title="Edit contact details"
                      className="w-8 h-8 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center justify-center transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {friend.email || 'Group Member'} · {sharedGroups.length} shared group{sharedGroups.length === 1 ? '' : 's'}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Balance Card (Splitwise prominent display) */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Relationship Balance
              </span>
              <div className="mt-1">
                {netBalance > 0.01 ? (
                  <div>
                    <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                      {friend.name} owes you {formatCurrency(netBalance, currency)}
                    </span>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      You are in the green with this friend.
                    </p>
                  </div>
                ) : netBalance < -0.01 ? (
                  <div>
                    <span className="text-2xl font-extrabold text-rose-600 dark:text-rose-400">
                      You owe {friend.name} {formatCurrency(Math.abs(netBalance), currency)}
                    </span>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Pay them back to settle up.
                    </p>
                  </div>
                ) : (
                  <div>
                    <span className="text-xl font-bold text-slate-700 dark:text-slate-300">
                      Settled Up
                    </span>
                    <p className="text-xs text-slate-400 mt-0.5">No outstanding debts.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddExpenseWithFriend?.(friend);
                }}
                aria-label={`Add an expense with ${friend.name}`}
                title={`Add an expense with ${friend.name}`}
                className="w-10 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>

              {Math.abs(netBalance) > 0.01 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSettleUp(friend.id, Math.abs(netBalance));
                  }}
                  aria-label={`Settle up with ${friend.name}`}
                  title={`Settle up with ${friend.name}`}
                  className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 shadow-xs transition cursor-pointer flex items-center justify-center"
                >
                  <DollarSign className="w-4 h-4" />
                </button>
              )}

              {netBalance > 0.01 && (
                <button
                  type="button"
                  onClick={() => onSendNudge(friend, netBalance)}
                  aria-label="Send payment reminder nudge"
                  title="Send payment reminder nudge"
                  className="w-10 h-10 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition cursor-pointer flex items-center justify-center"
                >
                  <Bell className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Shared Groups */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Shared Groups
            </h3>
            <div className="flex flex-wrap gap-2">
              {sharedGroups.map((g) => (
                <span
                  key={g.id}
                  className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 border border-black/[0.04] dark:border-white/[0.06]"
                >
                  {g.name}
                </span>
              ))}
            </div>
          </div>

          {/* Shared Expenses Feed */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Shared Activity ({sharedExpenses.length})
              </h3>
            </div>

            {sharedExpenses.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-black/[0.08] dark:border-white/[0.08] text-slate-400 text-xs">
                No shared expenses found between you and {friend.name}.
              </div>
            ) : (
              <div className="space-y-2">
                {sharedExpenses.map((exp) => {
                  const youPaid = exp.payerId === currentUser.id;
                  const friendPaid = exp.payerId === friend.id;
                  const yourSplit = exp.splits.find((s) => s.memberId === currentUser.id)?.amount || 0;
                  const friendSplit = exp.splits.find((s) => s.memberId === friend.id)?.amount || 0;

                  return (
                    <div
                      key={exp.id}
                      onClick={() => {
                        onClose();
                        onViewExpenseDetail(exp);
                      }}
                      className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-black/[0.05] dark:border-white/[0.06] hover:border-emerald-500/30 transition flex items-center justify-between gap-3 cursor-pointer shadow-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                          <Receipt className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {exp.title}
                            </h4>
                            {exp.isAdHoc || !exp.groupId || exp.groupId === 'non_group' ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-500/10 text-sky-600 dark:text-sky-400">
                                Ad-hoc
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-black/[0.04] dark:bg-white/[0.06] text-slate-500">
                                {groups.find((g) => g.id === exp.groupId)?.name || 'Group'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {exp.date} · {youPaid ? 'You paid' : friendPaid ? `${friend.name} paid` : 'Someone paid'}{' '}
                            {formatCurrency(exp.amount, exp.currency)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {youPaid ? (
                          <div>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium block">
                              you lent
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400">
                              +{formatCurrency(friendSplit, exp.currency)}
                            </span>
                          </div>
                        ) : friendPaid ? (
                          <div>
                            <span className="text-[10px] text-rose-600 dark:text-rose-400 font-medium block">
                              you borrowed
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400">
                              -{formatCurrency(yourSplit, exp.currency)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-slate-500">
                            {formatCurrency(yourSplit, exp.currency)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
