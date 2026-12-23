import React, { useState, useEffect } from 'react';
import {
  X,
  Users,
  Plus,
  Trash2,
  Copy,
  Check,
  Share2,
  Shield,
  Target,
  DollarSign,
  QrCode,
  Pencil,
  Send,
  Mail,
  Phone,
  CheckCircle2,
} from 'lucide-react';
import { Group, Member } from '../../types';
import { SUPPORTED_CURRENCIES } from '../../utils/currency';

interface GroupSettingsModalProps {
  group: Group;
  currentUser: Member;
  isOpen: boolean;
  onClose: () => void;
  onUpdateGroup: (updated: Group) => void;
  onUpdateMember?: (memberId: string, newName: string, newEmail?: string) => void;
}

export const GroupSettingsModal: React.FC<GroupSettingsModalProps> = ({
  group,
  currentUser,
  isOpen,
  onClose,
  onUpdateGroup,
  onUpdateMember,
}) => {
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description || '');
  const [currency, setCurrency] = useState(group.currency);
  const [budgetGoalStr, setBudgetGoalStr] = useState(
    group.budgetGoal ? group.budgetGoal.toString() : ''
  );
  const [e2eeEnabled, setE2eeEnabled] = useState(group.e2eeEnabled);

  // Members list management - ensure currentUser has latest name
  const [members, setMembers] = useState<Member[]>(() =>
    group.members.map((m) =>
      m.id === currentUser.id ? { ...m, name: currentUser.name, email: currentUser.email } : m
    )
  );
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingMemberName, setEditingMemberName] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');

  useEffect(() => {
    setMembers(
      group.members.map((m) =>
        m.id === currentUser.id ? { ...m, name: currentUser.name, email: currentUser.email } : m
      )
    );
  }, [group.members, currentUser.name, currentUser.email, currentUser.id]);

  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const inviteLink = `${window.location.origin}?invite=${group.inviteCode}`;

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShareInvite = () => {
    if (navigator.share) {
      navigator.share({
        title: `Join ${group.name} on FareShare`,
        text: `Join our expense splitting group "${group.name}" on FareShare! Use code ${group.inviteCode}`,
        url: inviteLink,
      });
    } else {
      handleCopyInvite();
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;

    const cleanEmail = newMemberEmail.trim();
    const cleanPhone = newMemberPhone.trim();
    const isInvited = Boolean(cleanEmail || cleanPhone);

    const newMember: Member = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: newMemberName.trim(),
      email: cleanEmail || undefined,
      phone: cleanPhone || undefined,
      isInvited,
      inviteSentAt: isInvited ? new Date().toISOString() : undefined,
    };

    setMembers([...members, newMember]);
    setNewMemberName('');
    setNewMemberEmail('');
    setNewMemberPhone('');
  };

  const handleRemoveMember = (id: string) => {
    if (id === currentUser.id) return;
    if (members.length <= 2) {
      alert('A group needs at least 2 members to split expenses.');
      return;
    }
    setMembers(members.filter((m) => m.id !== id));
  };

  const handleSave = () => {
    const updated: Group = {
      ...group,
      name: name.trim() || group.name,
      description: description.trim(),
      currency,
      budgetGoal: parseFloat(budgetGoalStr) || 1500,
      e2eeEnabled,
      members,
    };
    onUpdateGroup(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-t-[32px] sm:rounded-3xl bg-white dark:bg-slate-900 border border-black/[0.06] dark:border-white/[0.08] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] transition-colors duration-200">
        {/* Mobile grab handle */}
        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-tight">Group Settings</h2>
              <p className="text-xs text-slate-400">{group.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group settings"
            title="Close"
            className="w-8 h-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs">
          {/* Invite Code & Social Sharing Banner */}
          <div className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.04] dark:border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Invite Friends</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono font-semibold text-xs">
                {group.inviteCode}
              </span>
            </div>
            <p className="text-slate-400 text-[11px]">
              Share this invite code or link so members can join and split expenses.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                readOnly
                value={inviteLink}
                className="flex-1 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.08] px-3 py-1.5 text-slate-700 dark:text-slate-300 font-mono text-[11px] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyInvite}
                aria-label={copiedLink ? 'Copied invite link' : 'Copy invite link'}
                title={copiedLink ? 'Copied' : 'Copy Link'}
                className="w-9 h-9 rounded-xl bg-white hover:bg-black/[0.03] dark:bg-slate-800 dark:hover:bg-slate-700 border border-black/[0.06] dark:border-white/[0.08] text-slate-700 dark:text-slate-300 flex items-center justify-center cursor-pointer transition shrink-0"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleShareInvite}
                aria-label="Share invite link"
                title="Share Invite"
                className="w-9 h-9 rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 text-white transition cursor-pointer flex items-center justify-center shrink-0"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Group Details form */}
          <div className="space-y-3.5">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Group Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Default Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.symbol}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">
                  Budget Target ({currency})
                </label>
                <input
                  type="number"
                  value={budgetGoalStr}
                  onChange={(e) => setBudgetGoalStr(e.target.value)}
                  className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Members List */}
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-2">
              Group Members ({members.length})
            </label>
            <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
              {members.map((m) => {
                const isEditing = editingMemberId === m.id;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-2.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04] gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="w-7 h-7 rounded-full bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center font-medium text-slate-700 dark:text-slate-300 text-xs shrink-0">
                        {(isEditing ? editingMemberName : m.name).charAt(0).toUpperCase()}
                      </div>
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <input
                            type="text"
                            value={editingMemberName}
                            onChange={(e) => setEditingMemberName(e.target.value)}
                            placeholder="Name"
                            className="w-full text-xs font-semibold rounded-lg bg-white dark:bg-slate-800 px-2 py-1 border border-black/10 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const trimmed = editingMemberName.trim();
                              if (trimmed) {
                                setMembers((prev) =>
                                  prev.map((mem) => (mem.id === m.id ? { ...mem, name: trimmed } : mem))
                                );
                                onUpdateMember?.(m.id, trimmed);
                              }
                              setEditingMemberId(null);
                            }}
                            aria-label="Save member name"
                            title="Save"
                            className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMemberId(null)}
                            aria-label="Cancel editing member name"
                            title="Cancel"
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="font-medium text-slate-900 dark:text-white text-xs truncate">
                              {m.name} {m.id === currentUser.id ? '(You)' : ''}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemberId(m.id);
                                setEditingMemberName(m.name);
                              }}
                              aria-label={`Edit ${m.name}'s name`}
                              title="Edit name spelling"
                              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded hover:bg-black/[0.04] transition cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </div>
                          {m.email && <p className="text-[10px] text-slate-400 truncate">{m.email}</p>}
                        </div>
                      )}
                    </div>

                    {!isEditing && m.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m.id)}
                        aria-label={`Remove ${m.name}`}
                        title="Remove Member"
                        className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer transition shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Add member subform */}
            <div className="space-y-2.5 p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06]">
              {/* Notice */}
              <div className="p-2.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 text-[11px] text-emerald-950/80 dark:text-emerald-200/90 flex items-start gap-2">
                <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Adding a member with email or mobile sends them an invite to join FareShare. When they join, this group and all its expenses will automatically appear on their account.
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Friend name..."
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  className="flex-1 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                <button
                  type="button"
                  onClick={handleAddMember}
                  disabled={!newMemberName.trim()}
                  aria-label="Add member"
                  title="Add Member"
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-40 cursor-pointer flex items-center justify-center shadow-xs shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="relative">
                  <Mail className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    placeholder="Email (for invite)"
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
                <div className="relative">
                  <Phone className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    placeholder="Mobile (for SMS invite)"
                    value={newMemberPhone}
                    onChange={(e) => setNewMemberPhone(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-black/[0.04] dark:border-white/[0.06] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel"
            title="Cancel"
            className="min-h-[42px] min-w-[42px] rounded-full bg-black/[0.04] hover:bg-black/[0.07] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-300 flex items-center justify-center cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleSave}
            aria-label="Save Group Settings"
            title="Save Changes"
            className="min-h-[42px] min-w-[42px] rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 text-white shadow-xs flex items-center justify-center cursor-pointer transition"
          >
            <Check className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
