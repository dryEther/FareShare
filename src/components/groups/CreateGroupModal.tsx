import React, { useState } from 'react';
import { X, Users, Plus, Trash2, Shield, ShieldOff, Target, DollarSign, Sparkles, Check } from 'lucide-react';
import { Group, Member, User } from '../../types';
import { SUPPORTED_CURRENCIES } from '../../utils/currency';
import { generateGroupKey } from '../../utils/crypto';
import { StorageService } from '../../utils/storage';

interface CreateGroupModalProps {
  currentUser: User;
  isOpen: boolean;
  onClose: () => void;
  onCreateGroup: (newGroup: Group) => void;
  onOpenImageExtractor?: () => void;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  currentUser,
  isOpen,
  onClose,
  onCreateGroup,
  onOpenImageExtractor,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'Trip' | 'Apartment' | 'Dinner' | 'Project' | 'Other'>('Trip');
  const [currency, setCurrency] = useState(currentUser.preferredCurrency || '$');
  const [budgetGoalStr, setBudgetGoalStr] = useState('');
  const [e2eeEnabled, setE2eeEnabled] = useState(true);

  const [members, setMembers] = useState<Member[]>([
    { id: currentUser.id, name: currentUser.name || 'You', email: currentUser.email, isCurrentUser: true },
  ]);
  const [newMemberName, setNewMemberName] = useState('');

  if (!isOpen) return null;

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;

    setMembers([
      ...members,
      {
        id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: newMemberName.trim(),
      },
    ]);
    setNewMemberName('');
  };

  const handleRemoveMember = (id: string) => {
    if (id === currentUser.id) return;
    setMembers(members.filter((m) => m.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const groupId = `grp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const inviteCode = (name.replace(/[^A-Za-z0-9]/g, '').substring(0, 6) + '2026').toUpperCase();

    // Auto-generate group encryption key
    if (e2eeEnabled) {
      StorageService.setGroupPassphrase(groupId, generateGroupKey());
    }

    const newGroup: Group = {
      id: groupId,
      name: name.trim(),
      description: description.trim() || undefined,
      category,
      currency,
      budgetGoal: parseFloat(budgetGoalStr) || 1200,
      e2eeEnabled,
      inviteCode,
      createdAt: new Date().toISOString(),
      members,
    };

    onCreateGroup(newGroup);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-t-[32px] sm:rounded-3xl bg-white dark:bg-slate-900 border border-black/[0.06] dark:border-white/[0.08] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] transition-colors duration-200">
        {/* Mobile grab handle */}
        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mt-3 sm:hidden" />

        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-tight">Create Group</h2>
              <p className="text-xs text-slate-400">Share expenses with friends or roommates</p>
            </div>
          </div>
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

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs">
          {onOpenImageExtractor && (
            <div
              onClick={() => {
                onClose();
                onOpenImageExtractor();
              }}
              className="p-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/20 flex items-center justify-between gap-3 cursor-pointer transition"
            >
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900 dark:text-white block">
                    Have a chat screenshot or member roster?
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-extract group name, members, and expenses with AI
                  </span>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                Extract &rarr;
              </span>
            </div>
          )}

          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Group Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Summer Vacation, Apartment, Road Trip"
              className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Description (Optional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this group for?"
              className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
              >
                <option value="Trip">Trip / Vacation</option>
                <option value="Apartment">Apartment / House</option>
                <option value="Dinner">Dinner / Event</option>
                <option value="Project">Project / Club</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Currency</label>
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">
                Budget Goal ({currency})
              </label>
              <input
                type="number"
                value={budgetGoalStr}
                onChange={(e) => setBudgetGoalStr(e.target.value)}
                placeholder="Optional, e.g. 1000"
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">
                E2EE Privacy ({e2eeEnabled ? 'AES-256 On' : 'Off'})
              </label>
              <button
                type="button"
                onClick={() => setE2eeEnabled(!e2eeEnabled)}
                aria-label={e2eeEnabled ? 'Disable End-to-End Encryption' : 'Enable End-to-End Encryption'}
                title={e2eeEnabled ? 'End-to-End Encryption Enabled (AES-256)' : 'End-to-End Encryption Disabled'}
                className={`w-full min-h-[44px] rounded-2xl border transition cursor-pointer flex items-center justify-center ${
                  e2eeEnabled
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                    : 'bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-slate-400'
                }`}
              >
                {e2eeEnabled ? <Shield className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-2">
              Initial Members ({members.length})
            </label>
            <div className="space-y-1.5 max-h-36 overflow-y-auto mb-2.5">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-2.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-full bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center font-medium text-slate-700 dark:text-slate-300 text-[10px]">
                      {m.name.charAt(0)}
                    </div>
                    <span className="text-slate-900 dark:text-white font-medium">
                      {m.name} {m.id === currentUser.id ? '(You)' : ''}
                    </span>
                  </div>
                  {m.id !== currentUser.id && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id)}
                      aria-label={`Remove ${m.name}`}
                      title={`Remove ${m.name}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add friend's name..."
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                className="flex-1 rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              <button
                type="button"
                onClick={handleAddMember}
                disabled={!newMemberName.trim()}
                aria-label="Add member"
                title="Add member"
                className="min-h-[40px] min-w-[40px] rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 text-white transition disabled:opacity-40 cursor-pointer flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-black/[0.04] dark:border-white/[0.06] flex items-center justify-end gap-2.5">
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
              type="submit"
              disabled={!name.trim()}
              aria-label="Create Group"
              title="Create Group"
              className="min-h-[42px] min-w-[42px] rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 text-white shadow-xs flex items-center justify-center transition disabled:opacity-40 cursor-pointer"
            >
              <Check className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
