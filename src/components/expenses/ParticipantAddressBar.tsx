import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Users,
  UserPlus,
  Search,
  X,
  Check,
  Mail,
  Phone,
  Send,
  AlertCircle,
  ChevronDown,
  User,
  Sparkles,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { Member, Group } from '../../types';
import { getAvatarGradient } from '../../utils/colors';

export interface ParticipantAddressBarProps {
  currentUser: Member;
  selectedFriendIds: string[];
  friendsList: Member[];
  availableGroups?: Group[];
  activeGroupId?: string;
  onSelectGroup?: (groupId: string | 'non_group') => void;
  onToggleFriend: (friendId: string) => void;
  onAddNewFriend: (
    name: string,
    email?: string,
    phone?: string,
    isInvited?: boolean
  ) => Member | void;
  label?: string;
  placeholder?: string;
  className?: string;
}

export const ParticipantAddressBar: React.FC<ParticipantAddressBarProps> = ({
  currentUser,
  selectedFriendIds,
  friendsList,
  availableGroups = [],
  activeGroupId,
  onSelectGroup,
  onToggleFriend,
  onAddNewFriend,
  label = 'With you and:',
  placeholder = 'Type a name, email, or phone...',
  className = '',
}) => {
  const [query, setQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  // Inline "New friend not on platform" prompt state
  const [isInlineAdding, setIsInlineAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Temporary feedback badge
  const [recentAddedNotice, setRecentAddedNotice] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inlineEmailRef = useRef<HTMLInputElement>(null);
  const inlinePhoneRef = useRef<HTMLInputElement>(null);

  // 1. Gather all candidate contacts across friends and all groups (excluding currentUser)
  const candidateContacts = useMemo(() => {
    const map = new Map<string, Member & { source?: string }>();

    // Add friends
    friendsList.forEach((f) => {
      if (f.id !== currentUser.id) {
        map.set(f.id, { ...f, source: 'Friend' });
      }
    });

    // Add members from all groups
    availableGroups.forEach((g) => {
      g.members?.forEach((m) => {
        if (m.id !== currentUser.id) {
          if (!map.has(m.id)) {
            map.set(m.id, { ...m, source: g.name });
          }
        }
      });
    });

    return Array.from(map.values());
  }, [friendsList, availableGroups, currentUser.id]);

  // 2. Filter contacts live as user types
  const filteredContacts = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      // Prioritize unselected contacts first
      return [...candidateContacts].sort((a, b) => {
        const aSelected = selectedFriendIds.includes(a.id) ? 1 : 0;
        const bSelected = selectedFriendIds.includes(b.id) ? 1 : 0;
        return aSelected - bSelected;
      });
    }

    return candidateContacts.filter((c) => {
      const nameMatch = c.name.toLowerCase().includes(trimmed);
      const emailMatch = c.email?.toLowerCase().includes(trimmed);
      const phoneMatch = c.phone?.replace(/[^0-9]/g, '').includes(trimmed.replace(/[^0-9]/g, ''));
      return nameMatch || emailMatch || phoneMatch;
    });
  }, [candidateContacts, query, selectedFriendIds]);

  // Check if current query looks like an exact existing contact
  const isExactExistingMatch = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return false;
    return candidateContacts.some(
      (c) =>
        c.name.toLowerCase() === trimmed ||
        c.email?.toLowerCase() === trimmed ||
        c.phone?.replace(/[^0-9]/g, '') === trimmed.replace(/[^0-9]/g, '')
    );
  }, [candidateContacts, query]);

  // Check if query looks like an email or phone
  const queryIsEmail = query.includes('@') && query.includes('.');
  const queryIsPhone = /^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/.test(query.trim());

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
        setIsInlineAdding(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset highlighted index on query change
  useEffect(() => {
    setHighlightedIndex(0);
    setInlineError(null);
  }, [query]);

  // Total navigable items: filtered contacts + (option to add new if query is not empty)
  const canAddNew = query.trim().length > 0 && !isExactExistingMatch;
  const totalNavigable = filteredContacts.length + (canAddNew ? 1 : 0);

  // Select contact from suggestions
  const handleSelectContact = (contact: Member) => {
    if (!selectedFriendIds.includes(contact.id)) {
      onToggleFriend(contact.id);
    }
    setQuery('');
    setIsDropdownOpen(false);
    setIsInlineAdding(false);
    // Keep focus so user can immediately type the next friend
    inputRef.current?.focus();
  };

  // Remove participant chip
  const handleRemoveContact = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleFriend(id);
    inputRef.current?.focus();
  };

  // Start adding a new friend not on the platform
  const handleStartAddNew = (customName?: string) => {
    const raw = customName || query.trim();
    setIsInlineAdding(true);
    setIsDropdownOpen(true);
    setInlineError(null);

    if (raw.includes('@')) {
      setNewEmail(raw);
      const namePart = raw.split('@')[0];
      setNewName(namePart.charAt(0).toUpperCase() + namePart.slice(1));
      setNewPhone('');
      setTimeout(() => inlinePhoneRef.current?.focus(), 50);
    } else if (/^[0-9+() -]{6,}$/.test(raw)) {
      setNewPhone(raw);
      setNewEmail('');
      setNewName('Friend');
      setTimeout(() => inlineEmailRef.current?.focus(), 50);
    } else {
      setNewName(raw);
      setNewEmail('');
      setNewPhone('');
      setTimeout(() => inlineEmailRef.current?.focus(), 50);
    }
  };

  // Submit new friend who is not on the platform (requires email OR phone)
  const handleConfirmAddFriend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = newName.trim() || 'Friend';
    const cleanEmail = newEmail.trim();
    const cleanPhone = newPhone.trim();

    // User requirement: "If the friend is not on the platform, then an email or mobile number also has to be added to add that friend in the transaction."
    if (!cleanEmail && !cleanPhone) {
      setInlineError('Please provide an email or mobile number to invite this friend.');
      inlineEmailRef.current?.focus();
      return;
    }

    // Validate email format if provided
    if (cleanEmail && !cleanEmail.includes('@')) {
      setInlineError('Please provide a valid email address.');
      inlineEmailRef.current?.focus();
      return;
    }

    // Call onAddNewFriend with isInvited: true
    const created = onAddNewFriend(cleanName, cleanEmail || undefined, cleanPhone || undefined, true);

    // If onAddNewFriend returns a member or updates state, toggle them on
    if (created && (created as Member).id) {
      if (!selectedFriendIds.includes((created as Member).id)) {
        onToggleFriend((created as Member).id);
      }
    }

    const contactMethod = cleanEmail && cleanPhone ? `${cleanEmail} & ${cleanPhone}` : cleanEmail || cleanPhone;
    setRecentAddedNotice(
      `Invite queued for ${cleanName}! When they join the platform via ${contactMethod}, they will automatically see this expense and their shared balance.`
    );
    setTimeout(() => setRecentAddedNotice(null), 5000);

    // Reset fields and return focus to main input
    setQuery('');
    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setInlineError(null);
    setIsInlineAdding(false);
    setIsDropdownOpen(false);
    inputRef.current?.focus();
  };

  // Keyboard navigation inside the address bar
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Backspace deletes last chip when query is empty
    if (e.key === 'Backspace' && !query && selectedFriendIds.length > 0) {
      const lastId = selectedFriendIds[selectedFriendIds.length - 1];
      onToggleFriend(lastId);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsDropdownOpen(true);
      setHighlightedIndex((prev) => (prev < totalNavigable - 1 ? prev + 1 : prev));
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0));
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (!query.trim() && filteredContacts.length === 0) return;

      // Check if highlighted index is one of the existing filtered contacts
      if (highlightedIndex < filteredContacts.length) {
        handleSelectContact(filteredContacts[highlightedIndex]);
      } else if (canAddNew) {
        // Highlighted the "Add new person" option
        handleStartAddNew(query.trim());
      }
      return;
    }

    if (e.key === 'Escape') {
      setIsDropdownOpen(false);
      setIsInlineAdding(false);
    }
  };

  // List of currently selected Member objects
  const selectedMembers = useMemo(() => {
    const list: Member[] = [];
    selectedFriendIds.forEach((id) => {
      const found =
        candidateContacts.find((c) => c.id === id) || friendsList.find((f) => f.id === id);
      if (found) {
        list.push(found);
      } else {
        list.push({ id, name: 'Participant' });
      }
    });
    return list;
  }, [selectedFriendIds, candidateContacts, friendsList]);

  return (
    <div ref={containerRef} className={`relative space-y-1.5 text-xs ${className}`}>
      {/* Header Label / Participants count */}
      <div className="flex items-center justify-between px-1">
        <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{label}</span>
        </label>
        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
          {selectedFriendIds.length + 1} participant{selectedFriendIds.length === 0 ? '' : 's'} (including you)
        </span>
      </div>

      {/* Main Single-Input Address Bar (Splitwise Style) */}
      <div
        id="participant-address-bar"
        onClick={() => inputRef.current?.focus()}
        className={`w-full min-h-[46px] p-2 rounded-2xl bg-white dark:bg-slate-900 border transition-all flex flex-wrap items-center gap-1.5 cursor-text shadow-2xs ${
          isDropdownOpen
            ? 'border-emerald-500 ring-2 ring-emerald-500/20 dark:border-emerald-400'
            : 'border-black/[0.08] dark:border-white/[0.08] hover:border-black/[0.15] dark:hover:border-white/[0.15]'
        }`}
      >
        {/* Always included: "You" chip */}
        <div
          id="chip-current-user"
          className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 shrink-0 select-none"
        >
          <div
            className={`w-5 h-5 rounded-full bg-gradient-to-tr ${getAvatarGradient(
              currentUser.name
            )} text-white flex items-center justify-center text-[10px] font-bold`}
          >
            {currentUser.name.charAt(0).toUpperCase()}
          </div>
          <span>You</span>
        </div>

        {/* Selected Participant Chips */}
        <AnimatePresence>
          {selectedMembers.map((member) => (
            <motion.div
              key={member.id}
              layout
              initial={{ opacity: 0, scale: 0.85, y: -2 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 2 }}
              transition={{ duration: 0.12 }}
              className="inline-flex items-center gap-1.5 pl-1.5 pr-1.5 py-1 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-black/[0.06] dark:border-white/[0.08] shrink-0 group"
            >
              <div
                className={`w-5 h-5 rounded-full bg-gradient-to-tr ${getAvatarGradient(
                  member.name
                )} text-white flex items-center justify-center text-[10px] font-bold shadow-2xs`}
              >
                {member.name.charAt(0).toUpperCase()}
              </div>
              <span className="max-w-[130px] truncate">{member.name}</span>
              {member.isInvited && (
                <span
                  title={`Invite sent. When ${member.name} joins FareShare with their email or phone, this expense and their balance will sync automatically.`}
                  className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 flex items-center gap-1 cursor-help"
                >
                  <Send className="w-2.5 h-2.5" />
                  <span>Invited</span>
                </span>
              )}
              <button
                type="button"
                onClick={(e) => handleRemoveContact(member.id, e)}
                aria-label={`Remove ${member.name}`}
                title={`Remove ${member.name}`}
                className="w-5 h-5 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Continuous Typing Input Field */}
        <input
          id="participant-search-input"
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsDropdownOpen(true);
            setIsInlineAdding(false);
          }}
          onFocus={() => setIsDropdownOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={selectedFriendIds.length === 0 ? placeholder : 'Keep typing names...'}
          className="flex-1 min-w-[150px] bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none py-1 px-1"
          autoComplete="off"
        />

        {/* Clear query button or dropdown toggle */}
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setIsInlineAdding(false);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            title="Clear search"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            aria-label="Toggle contacts list"
            title="Toggle contacts list"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Floating Success Notice */}
      {recentAddedNotice && (
        <div className="text-[11px] p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-2 px-3 animate-in fade-in duration-150">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{recentAddedNotice}</span>
        </div>
      )}

      {/* Splitwise Autocomplete Dropdown */}
      {isDropdownOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl bg-white dark:bg-slate-900 border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden animate-in fade-in duration-150">
          {/* Top helper header */}
          <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold flex items-center gap-1.5">
              <Search className="w-3 h-3 text-emerald-500" />
              {query.trim() ? `Search matching "${query.trim()}"` : 'Select or type friends to split with'}
            </span>
            <span className="text-[10px]">Press Enter to add</span>
          </div>

          {/* INLINE "NEW FRIEND NOT ON PLATFORM" FORM */}
          {isInlineAdding ? (
            <div className="p-4 space-y-3 bg-emerald-500/[0.03] dark:bg-emerald-500/[0.06] border-b border-emerald-500/20">
              <div className="flex items-center justify-between pb-1 border-b border-black/[0.05] dark:border-white/[0.06]">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <UserPlus className="w-4 h-4 text-emerald-500" />
                  <span>Add "{newName || 'Friend'}" to this transaction</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsInlineAdding(false)}
                  aria-label="Close invite form"
                  title="Close"
                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Inform User That an Invite Will Be Sent and Expenses/Groups Will Auto-Sync */}
              <div className="p-3 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/25 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Platform Invite & Automatic Sync</span>
                </div>
                <p className="text-[11px] text-emerald-950/80 dark:text-emerald-200/90 leading-relaxed">
                  An invite will be sent to this contact to join FareShare. When they join the platform, they will automatically see all the expenses and groups they have been made part of, with their balances already calculated.
                </p>
              </div>

              {inlineError && (
                <div className="text-[11px] p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{inlineError}</span>
                </div>
              )}

              <form onSubmit={handleConfirmAddFriend} className="space-y-2.5">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1 block">
                    Friend Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1 flex items-center gap-1">
                      <Mail className="w-3 h-3 text-emerald-500" />
                      <span>Email Address</span>
                    </label>
                    <input
                      ref={inlineEmailRef}
                      type="email"
                      value={newEmail}
                      onChange={(e) => {
                        setNewEmail(e.target.value);
                        setInlineError(null);
                      }}
                      placeholder="e.g. friend@gmail.com"
                      className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1 flex items-center gap-1">
                      <Phone className="w-3 h-3 text-emerald-500" />
                      <span>Mobile Number</span>
                    </label>
                    <input
                      ref={inlinePhoneRef}
                      type="tel"
                      value={newPhone}
                      onChange={(e) => {
                        setNewPhone(e.target.value);
                        setInlineError(null);
                      }}
                      placeholder="e.g. +1 555-0199"
                      className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </div>
                </div>

                {/* Dynamic Invite Destination Hint */}
                <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-black/[0.03] dark:bg-white/[0.04] p-2.5 rounded-xl border border-black/[0.06] dark:border-white/[0.08] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    {newEmail && newPhone
                      ? `Invite will be sent to ${newEmail} and SMS ${newPhone}. When they sign up, this expense and their balance will sync to their account automatically.`
                      : newEmail
                      ? `Invite will be emailed to ${newEmail}. When they sign up, this expense and their balance will sync to their account automatically.`
                      : newPhone
                      ? `Invite will be sent via SMS to ${newPhone}. When they sign up, this expense and their balance will sync to their account automatically.`
                      : 'Provide an email or mobile number to send their invite. When they join, this transaction will appear immediately on their dashboard.'}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-400">
                    * Either email or mobile is required
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsInlineAdding(false)}
                      aria-label="Cancel"
                      title="Cancel"
                      className="w-9 h-9 rounded-xl bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <button
                      type="submit"
                      aria-label="Add & Split"
                      title="Add & Split"
                      className="w-9 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition flex items-center justify-center cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </form>
            </div>
          ) : null}

          {/* SUGGESTED CONTACTS LIST */}
          <div className="max-h-60 overflow-y-auto divide-y divide-black/[0.04] dark:divide-white/[0.05] overscroll-contain">
            {/* OPTION: Add new friend not on platform (shown whenever user types a query) */}
            {canAddNew && !isInlineAdding && (
              <div
                id="add-new-participant-option"
                onClick={() => handleStartAddNew(query.trim())}
                onMouseEnter={() => setHighlightedIndex(filteredContacts.length)}
                className={`px-3.5 py-3 flex items-center justify-between gap-3 cursor-pointer transition border-b border-emerald-500/20 ${
                  highlightedIndex === filteredContacts.length
                    ? 'bg-emerald-500/15 dark:bg-emerald-500/20'
                    : 'bg-emerald-500/[0.06] hover:bg-emerald-500/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-emerald-800 dark:text-emerald-300">
                        + Add &ldquo;{query.trim()}&rdquo; to transaction
                      </span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold uppercase">
                        New
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {queryIsEmail
                        ? `Invite via email (${query.trim()}) — auto-syncs when they join`
                        : queryIsPhone
                        ? `Invite via SMS (${query.trim()}) — auto-syncs when they join`
                        : 'Friend not on FareShare yet — enter email/phone to send invite & sync bills'}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-800 px-2.5 py-1 rounded-xl border border-emerald-500/30">
                  Add ↵
                </span>
              </div>
            )}

            {/* List of matching contacts */}
            {filteredContacts.map((contact, idx) => {
              const isSelected = selectedFriendIds.includes(contact.id);
              const isHighlighted = idx === highlightedIndex;

              return (
                <div
                  key={contact.id}
                  onClick={() => handleSelectContact(contact)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition ${
                    isHighlighted
                      ? 'bg-emerald-500/10 dark:bg-emerald-500/15'
                      : isSelected
                      ? 'bg-black/[0.02] dark:bg-white/[0.02]'
                      : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full bg-gradient-to-tr ${getAvatarGradient(
                        contact.name
                      )} text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs`}
                    >
                      {contact.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                          {contact.name}
                        </span>
                        {contact.isInvited && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 font-medium">
                            Invited
                          </span>
                        )}
                        {(contact as any).source && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-slate-500 dark:text-slate-400 font-medium">
                            {(contact as any).source}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate flex items-center gap-2 mt-0.5">
                        {contact.email && <span>{contact.email}</span>}
                        {contact.phone && <span>{contact.phone}</span>}
                        {!contact.email && !contact.phone && <span>On platform</span>}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        <Check className="w-3 h-3" />
                        <span>Added</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectContact(contact);
                        }}
                        aria-label={`Add ${contact.name}`}
                        title={`Add ${contact.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-black/[0.05] hover:bg-emerald-600 hover:text-white dark:bg-white/[0.08] dark:hover:bg-emerald-500 text-slate-700 dark:text-slate-200 transition cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Empty state if nothing matches and query is empty */}
            {filteredContacts.length === 0 && !query.trim() && (
              <div className="p-4 text-center text-xs text-slate-400 space-y-1">
                <p>No contacts found.</p>
                <p className="text-[11px]">Type any name, email, or mobile to add someone to this transaction.</p>
              </div>
            )}
          </div>

          {/* Quick Group Shortcuts in Dropdown Footer */}
          {availableGroups.length > 0 && onSelectGroup && (
            <div className="p-2.5 bg-slate-50/80 dark:bg-slate-800/50 border-t border-black/[0.04] dark:border-white/[0.05] flex items-center justify-between gap-2 text-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">
                Split in Group:
              </span>
              <select
                value={activeGroupId || 'non_group'}
                onChange={(e) => {
                  onSelectGroup(e.target.value);
                  setIsDropdownOpen(false);
                }}
                aria-label="Choose destination group"
                className="flex-1 max-w-[220px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.1] text-[11px] font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="non_group">Direct Friends</option>
                {availableGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.members?.length || 0})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
