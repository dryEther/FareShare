import React, { useState } from 'react';
import { X, UserPlus, Users, Mail, Phone, User, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { Group } from '../../types';

interface AddFriendModalProps {
  isOpen: boolean;
  onClose: () => void;
  groups: Group[];
  defaultGroupId?: string;
  onAddFriend: (
    friendName: string,
    friendEmail?: string,
    groupId?: string,
    friendPhone?: string,
    isInvited?: boolean
  ) => void;
}

export const AddFriendModal: React.FC<AddFriendModalProps> = ({
  isOpen,
  onClose,
  groups,
  defaultGroupId,
  onAddFriend,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(defaultGroupId || '');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a name for this friend.');
      return;
    }

    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    if (cleanEmail && !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    const isInvited = Boolean(cleanEmail || cleanPhone);
    onAddFriend(
      name.trim(),
      cleanEmail || undefined,
      selectedGroupId || undefined,
      cleanPhone || undefined,
      isInvited
    );
    setName('');
    setEmail('');
    setPhone('');
    setError(null);
    onClose();
  };

  return (
    <div
      id="add-friend-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="add-friend-modal"
        className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-black/[0.08] dark:border-white/[0.08] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-black/[0.05] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-400 flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Add a Friend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Split expenses and sync balances automatically
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Inform User of Invite & Automatic Sync Process */}
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/25 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Platform Invitation & Sync Notice</span>
            </div>
            <p className="text-[11px] text-emerald-950/80 dark:text-emerald-200/90 leading-relaxed">
              When you add a contact not on the platform, an invite will be sent to them to join FareShare. As soon as they join using their email or mobile number, they will automatically see all the expenses and groups they have been made part of.
            </p>
          </div>

          {error && (
            <div className="text-xs p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>Full Name</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Jordan Miller"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-black/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>Email Address</span>
              </label>
              <input
                type="email"
                placeholder="e.g. jordan@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-black/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>Mobile Number</span>
              </label>
              <input
                type="tel"
                placeholder="e.g. +1 555-0199"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-black/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          {/* Dynamic Invitation Destination Status */}
          <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-black/[0.02] dark:bg-white/[0.03] p-2.5 rounded-xl border border-black/[0.05] dark:border-white/[0.06] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              {email.trim() && phone.trim()
                ? `Invite will be sent to ${email.trim()} & SMS ${phone.trim()}. When they join, they'll immediately see all shared expenses.`
                : email.trim()
                ? `Invite will be emailed to ${email.trim()}. When they join, they'll immediately see all shared expenses.`
                : phone.trim()
                ? `Invite will be sent via SMS to ${phone.trim()}. When they join, they'll immediately see all shared expenses.`
                : 'Enter an email or mobile phone to send their invitation link.'}
            </span>
          </div>

          {groups.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span>Assign to Group (Optional)</span>
              </label>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-black/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
              >
                <option value="">No Group (Direct Friend)</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400">
                Direct friends can split ad-hoc expenses with you anytime without a group.
              </p>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={!name.trim()}
              aria-label="Add Friend & Send Invite"
              title="Add Friend & Send Invite"
              className="w-full min-h-[44px] py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition active:scale-98 disabled:opacity-40 disabled:pointer-events-none cursor-pointer flex items-center justify-center"
            >
              <UserPlus className="w-5 h-5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
