import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface ServerUserRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  phoneCountryCode?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  avatar?: string;
  ssoAvatar?: string;
  hasCustomAvatar?: boolean;
  preferredCurrency: string;
  authProvider: 'password' | 'google';
  paymentHandles?: {
    venmo?: string;
    paypal?: string;
    zelle?: string;
    cashapp?: string;
    upi?: string;
  };
  passwordHash?: string;
  passwordSalt?: string;
  googleId?: string;
  createdAt: string;
  updatedAt: string;
}

export type PublicUserRecord = Omit<ServerUserRecord, 'passwordHash' | 'passwordSalt'>;

export interface ServerMember {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  phoneCountryCode?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  createdAt?: string;
  avatar?: string;
  isCurrentUser?: boolean;
  isInvited?: boolean;
  inviteSentAt?: string;
  paymentHandles?: ServerUserRecord['paymentHandles'];
}

export interface ServerGroup {
  id: string;
  name: string;
  description?: string;
  currency: string;
  members: ServerMember[];
  category?: string;
  e2eeEnabled?: boolean;
  budgetGoal?: number;
  createdAt: string;
  updatedAt?: string;
  inviteCode: string;
}

export interface ServerExpense {
  id: string;
  groupId: string;
  friendIds?: string[];
  isAdHoc?: boolean;
  title: string;
  amount: number;
  currency: string;
  category: string;
  date: string;
  payerId: string;
  multiplePayers?: { memberId: string; amount: number }[];
  splitType: string;
  splits: { memberId: string; amount: number; percentage?: number; shares?: number }[];
  items?: { id: string; name: string; price: number; assignedMemberIds: string[] }[];
  notes?: string;
  isEncrypted?: boolean;
  receiptUrl?: string;
  recurrence?: Record<string, unknown>;
  recurringParentId?: string;
  originalCurrency?: string;
  originalAmount?: number;
  exchangeRate?: number;
  deletedAt?: string;
  deletedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerSettlement {
  id: string;
  groupId: string;
  isAdHoc?: boolean;
  friendIds?: string[];
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  date: string;
  notes?: string;
  createdAt: string;
}

export interface ServerNotification {
  id: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  amount: number;
  currency: string;
  groupTitle: string;
  customMessage: string;
  timestamp: string;
  read?: boolean;
}

export interface ServerDeletedExpenseRecord {
  expense: ServerExpense;
  deletedAt: string;
  deletedBy: string;
  participantIds: string[];
}

export interface PendingInviteRecord {
  id: string;
  targetEmail?: string;
  targetPhoneDigits?: string;
  placeholderMemberId: string;
  groupId?: string;
  groupName?: string;
  invitedByUserId: string;
  invitedByName: string;
  status: 'pending' | 'claimed';
  createdAt: string;
  claimedAt?: string;
  claimedByUserId?: string;
}

interface PersistedDatabase {
  version: number;
  users: Record<string, ServerUserRecord>;
  groups: Record<string, ServerGroup>;
  expenses: Record<string, ServerExpense>;
  deletedExpenses: Record<string, ServerDeletedExpenseRecord>;
  settlements: Record<string, ServerSettlement>;
  notifications: Record<string, ServerNotification>;
  pendingInvites: Record<string, PendingInviteRecord>;
  userFriends: Record<string, ServerMember[]>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'fareshare-db.json');

const EMPTY_DB: PersistedDatabase = {
  version: 1,
  users: {},
  groups: {},
  expenses: {},
  deletedExpenses: {},
  settlements: {},
  notifications: {},
  pendingInvites: {},
  userFriends: {},
};

const globalDb = globalThis as typeof globalThis & {
  __fareshareDb?: PersistedDatabase;
};

function loadDbFromDisk(): PersistedDatabase {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
      return {
        version: 1,
        users: parsed.users || {},
        groups: parsed.groups || {},
        expenses: parsed.expenses || {},
        deletedExpenses: parsed.deletedExpenses || {},
        settlements: parsed.settlements || {},
        notifications: parsed.notifications || {},
        pendingInvites: parsed.pendingInvites || {},
        userFriends: parsed.userFriends || {},
      };
    }
  } catch (err) {
    console.error('Failed to read server store, starting fresh:', err);
  }
  return structuredClone(EMPTY_DB);
}

const db: PersistedDatabase = (globalDb.__fareshareDb ??= loadDbFromDisk());

let flushTimer: NodeJS.Timeout | null = null;

function persistDbNow(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_FILE);
  } catch (err) {
    console.error('Failed to persist server store:', err);
  }
}

function schedulePersist(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    persistDbNow();
  }, 120);
}

export function normalizeEmail(email?: string): string {
  return (email || '').trim().toLowerCase();
}

export function normalizePhoneDigits(phone?: string): string {
  return (phone || '').replace(/\D/g, '');
}

export function toPublicUser(user: ServerUserRecord): PublicUserRecord {
  const { passwordHash: _ph, passwordSalt: _ps, ...pub } = user;
  return pub;
}

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPasswordHash(password: string, hash?: string, salt?: string): boolean {
  if (!password || !hash || !salt) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return computed.length === expected.length && crypto.timingSafeEqual(computed, expected);
}

export function findUserById(userId: string): ServerUserRecord | null {
  return db.users[userId] || null;
}

export function findUserByEmail(email?: string): ServerUserRecord | null {
  const clean = normalizeEmail(email);
  if (!clean) return null;
  return Object.values(db.users).find((u) => normalizeEmail(u.email) === clean) || null;
}

export function findUserByPhone(phone?: string): ServerUserRecord | null {
  const digits = normalizePhoneDigits(phone);
  if (digits.length < 7) return null;
  return (
    Object.values(db.users).find((u) => {
      const uDigits = normalizePhoneDigits(u.phone);
      return uDigits.length >= 7 && (uDigits === digits || uDigits.endsWith(digits) || digits.endsWith(uDigits));
    }) || null
  );
}

export function upsertGoogleUser(profile: {
  email: string;
  name: string;
  avatar?: string;
  emailVerified: boolean;
  googleId: string;
  phone?: string;
  phoneCountryCode?: string;
  phoneVerified?: boolean;
}): { user: PublicUserRecord; claimedCount: number; affectedUserIds: string[] } {
  const cleanEmail = normalizeEmail(profile.email);
  const now = new Date().toISOString();
  let existing = findUserByEmail(cleanEmail);

  if (existing) {
    const nextSsoAvatar = profile.avatar || existing.ssoAvatar;
    const resolvedAvatar = existing.hasCustomAvatar
      ? existing.avatar
      : nextSsoAvatar || existing.avatar;
    existing = {
      ...existing,
      name: existing.name || profile.name || cleanEmail.split('@')[0],
      avatar: resolvedAvatar,
      ssoAvatar: nextSsoAvatar,
      emailVerified: true,
      googleId: profile.googleId || existing.googleId,
      authProvider: 'google',
      phone: existing.phone || profile.phone,
      phoneCountryCode: existing.phoneCountryCode || profile.phoneCountryCode,
      phoneVerified: existing.phoneVerified || Boolean(!existing.phone && profile.phone && profile.phoneVerified),
      updatedAt: now,
    };
    db.users[existing.id] = existing;
  } else {
    const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
    existing = {
      id,
      name: profile.name || cleanEmail.split('@')[0],
      email: cleanEmail,
      phone: profile.phone,
      phoneCountryCode: profile.phoneCountryCode,
      emailVerified: Boolean(profile.emailVerified),
      phoneVerified: Boolean(profile.phone && profile.phoneVerified),
      avatar: profile.avatar,
      ssoAvatar: profile.avatar,
      hasCustomAvatar: false,
      preferredCurrency: '$',
      authProvider: 'google',
      googleId: profile.googleId,
      paymentHandles: {},
      createdAt: now,
      updatedAt: now,
    };
    db.users[id] = existing;
  }

  const claimResult = claimPendingInvitesForUser(existing);
  propagateUserProfileToGroups(existing);
  persistDbNow();
  return {
    user: toPublicUser(existing),
    claimedCount: claimResult.claimedCount,
    affectedUserIds: claimResult.affectedUserIds,
  };
}

export function registerPasswordUser(params: {
  name: string;
  email: string;
  password: string;
  preferredCurrency?: string;
}): { user?: PublicUserRecord; error?: string; claimedCount?: number; affectedUserIds?: string[] } {
  const cleanEmail = normalizeEmail(params.email);
  if (!params.name.trim()) return { error: 'Full name is required.' };
  if (!cleanEmail || !cleanEmail.includes('@')) return { error: 'Valid email address is required.' };
  if (!params.password || params.password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  if (findUserByEmail(cleanEmail)) {
    return { error: 'An account with this email already exists. Please sign in instead.' };
  }

  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(params.password);
  const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
  const record: ServerUserRecord = {
    id,
    name: params.name.trim(),
    email: cleanEmail,
    emailVerified: false,
    phoneVerified: false,
    preferredCurrency: params.preferredCurrency || '$',
    authProvider: 'password',
    paymentHandles: {},
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: now,
    updatedAt: now,
  };

  db.users[id] = record;
  const claimResult = claimPendingInvitesForUser(record);
  propagateUserProfileToGroups(record);
  persistDbNow();
  return {
    user: toPublicUser(record),
    claimedCount: claimResult.claimedCount,
    affectedUserIds: claimResult.affectedUserIds,
  };
}

export function authenticatePasswordUser(params: {
  email: string;
  password: string;
}): { user?: PublicUserRecord; error?: string; claimedCount?: number; affectedUserIds?: string[] } {
  const cleanEmail = normalizeEmail(params.email);
  const existing = findUserByEmail(cleanEmail);
  if (!existing) {
    return { error: 'No account found with this email address. Please register first.' };
  }
  if (existing.authProvider === 'google' && !existing.passwordHash) {
    return { error: 'This account uses Google Sign-In. Please continue with Google.' };
  }
  if (!verifyPasswordHash(params.password, existing.passwordHash, existing.passwordSalt)) {
    return { error: 'Incorrect password. Please try again.' };
  }
  const claimResult = claimPendingInvitesForUser(existing);
  schedulePersist();
  return {
    user: toPublicUser(existing),
    claimedCount: claimResult.claimedCount,
    affectedUserIds: claimResult.affectedUserIds,
  };
}

export function updateUserProfile(
  userId: string,
  patch: Partial<PublicUserRecord>
): { user: PublicUserRecord; affectedUserIds: string[]; claimedCount: number } | null {
  const existing = db.users[userId];
  if (!existing) return null;

  const updated: ServerUserRecord = {
    ...existing,
    name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : existing.name,
    phone: patch.phone !== undefined ? patch.phone : existing.phone,
    phoneCountryCode:
      patch.phoneCountryCode !== undefined ? patch.phoneCountryCode : existing.phoneCountryCode,
    preferredCurrency: patch.preferredCurrency || existing.preferredCurrency,
    avatar: patch.avatar !== undefined ? patch.avatar : existing.avatar,
    hasCustomAvatar:
      patch.hasCustomAvatar !== undefined ? patch.hasCustomAvatar : existing.hasCustomAvatar,
    emailVerified:
      patch.emailVerified !== undefined ? patch.emailVerified : existing.emailVerified,
    phoneVerified:
      patch.phoneVerified !== undefined ? patch.phoneVerified : existing.phoneVerified,
    paymentHandles: patch.paymentHandles
      ? { ...existing.paymentHandles, ...patch.paymentHandles }
      : existing.paymentHandles,
    updatedAt: new Date().toISOString(),
  };

  db.users[userId] = updated;
  const claimResult = claimPendingInvitesForUser(updated);
  const groupPeers = propagateUserProfileToGroups(updated);
  schedulePersist();

  return {
    user: toPublicUser(updated),
    affectedUserIds: Array.from(new Set([...claimResult.affectedUserIds, ...groupPeers])),
    claimedCount: claimResult.claimedCount,
  };
}

function propagateUserProfileToGroups(user: ServerUserRecord): string[] {
  const peers = new Set<string>();
  for (const group of Object.values(db.groups)) {
    let changed = false;
    const nextMembers = group.members.map((m) => {
      if (m.id === user.id) {
        if (
          m.name !== user.name ||
          m.email !== user.email ||
          m.phone !== user.phone ||
          m.phoneCountryCode !== user.phoneCountryCode ||
          m.avatar !== user.avatar
        ) {
          changed = true;
        }
        return {
          ...m,
          name: user.name,
          email: user.email,
          phone: user.phone,
          phoneCountryCode: user.phoneCountryCode,
          avatar: user.avatar,
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          isInvited: false,
          paymentHandles: user.paymentHandles,
        };
      }
      return m;
    });

    if (changed) {
      group.members = nextMembers;
      group.updatedAt = new Date().toISOString();
      for (const m of nextMembers) {
        if (m.id !== user.id && db.users[m.id]) peers.add(m.id);
      }
    }
  }
  return Array.from(peers);
}

/**
 * Automatically links a newly joined (or updated) user to all historical groups,
 * expenses, settlements, and pending invites that referenced their email or phone
 * while they were not yet on FareShare.
 */
export function claimPendingInvitesForUser(user: ServerUserRecord): {
  claimedCount: number;
  affectedUserIds: string[];
} {
  const cleanEmail = normalizeEmail(user.email);
  const cleanPhone = normalizePhoneDigits(user.phone);
  const oldToNewId = new Map<string, string>();
  const affectedUsers = new Set<string>();
  let claimedCount = 0;

  const matchesContact = (email?: string, phone?: string): boolean => {
    const e = normalizeEmail(email);
    const p = normalizePhoneDigits(phone);
    if (cleanEmail && e && cleanEmail === e) return true;
    if (cleanPhone.length >= 7 && p.length >= 7 && (cleanPhone === p || cleanPhone.endsWith(p) || p.endsWith(cleanPhone))) {
      return true;
    }
    return false;
  };

  // 1. Scan all groups for placeholder members matching this user's email/phone
  for (const group of Object.values(db.groups)) {
    let groupChanged = false;
    const seenIds = new Set<string>();
    const nextMembers: ServerMember[] = [];

    for (const m of group.members) {
      if (m.id !== user.id && matchesContact(m.email, m.phone)) {
        oldToNewId.set(m.id, user.id);
        groupChanged = true;
        claimedCount++;
        if (!seenIds.has(user.id)) {
          seenIds.add(user.id);
          nextMembers.push({
            ...m,
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            phoneCountryCode: user.phoneCountryCode,
            avatar: user.avatar,
            emailVerified: user.emailVerified,
            phoneVerified: user.phoneVerified,
            isInvited: false,
            paymentHandles: user.paymentHandles,
          });
        }
      } else if (!seenIds.has(m.id)) {
        seenIds.add(m.id);
        nextMembers.push(m);
      }
    }

    if (groupChanged) {
      group.members = nextMembers;
      group.updatedAt = new Date().toISOString();
      for (const m of nextMembers) {
        if (m.id !== user.id && db.users[m.id]) {
          affectedUsers.add(m.id);
        }
      }
    }
  }

  // 2. Scan userFriends lists across all users to resolve invited friend placeholders
  for (const [ownerId, friendList] of Object.entries(db.userFriends)) {
    let listChanged = false;
    const nextList = friendList.map((f) => {
      if (f.id !== user.id && matchesContact(f.email, f.phone)) {
        oldToNewId.set(f.id, user.id);
        listChanged = true;
        affectedUsers.add(ownerId);
        return {
          ...f,
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          phoneCountryCode: user.phoneCountryCode,
          avatar: user.avatar,
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          isInvited: false,
          paymentHandles: user.paymentHandles,
        };
      }
      return f;
    });
    if (listChanged) {
      db.userFriends[ownerId] = nextList;
    }
  }

  // 3. Mark matching pending invites as claimed
  for (const invite of Object.values(db.pendingInvites)) {
    if (
      invite.status === 'pending' &&
      matchesContact(invite.targetEmail, invite.targetPhoneDigits)
    ) {
      oldToNewId.set(invite.placeholderMemberId, user.id);
      invite.status = 'claimed';
      invite.claimedAt = new Date().toISOString();
      invite.claimedByUserId = user.id;
      claimedCount++;
      if (invite.invitedByUserId && invite.invitedByUserId !== user.id) {
        affectedUsers.add(invite.invitedByUserId);
      }
    }
  }

  // 4. Rewrite placeholder IDs across all expenses, settlements, and notifications
  if (oldToNewId.size > 0) {
    for (const exp of Object.values(db.expenses)) {
      let expChanged = false;
      if (oldToNewId.has(exp.payerId)) {
        exp.payerId = oldToNewId.get(exp.payerId)!;
        expChanged = true;
      }
      exp.splits = exp.splits.map((s) => {
        if (oldToNewId.has(s.memberId)) {
          expChanged = true;
          return { ...s, memberId: oldToNewId.get(s.memberId)! };
        }
        return s;
      });
      if (exp.friendIds) {
        exp.friendIds = exp.friendIds.map((fid) => {
          if (oldToNewId.has(fid)) {
            expChanged = true;
            return oldToNewId.get(fid)!;
          }
          return fid;
        });
      }
      if (exp.multiplePayers) {
        exp.multiplePayers = exp.multiplePayers.map((mp) => {
          if (oldToNewId.has(mp.memberId)) {
            expChanged = true;
            return { ...mp, memberId: oldToNewId.get(mp.memberId)! };
          }
          return mp;
        });
      }
      if (expChanged) {
        exp.updatedAt = new Date().toISOString();
        collectExpenseParticipantUserIds(exp).forEach((uid) => {
          if (uid !== user.id) affectedUsers.add(uid);
        });
      }
    }

    for (const stl of Object.values(db.settlements)) {
      let stlChanged = false;
      if (oldToNewId.has(stl.fromMemberId)) {
        stl.fromMemberId = oldToNewId.get(stl.fromMemberId)!;
        stlChanged = true;
      }
      if (oldToNewId.has(stl.toMemberId)) {
        stl.toMemberId = oldToNewId.get(stl.toMemberId)!;
        stlChanged = true;
      }
      if (stl.friendIds) {
        stl.friendIds = stl.friendIds.map((fid) => {
          if (oldToNewId.has(fid)) {
            stlChanged = true;
            return oldToNewId.get(fid)!;
          }
          return fid;
        });
      }
      if (stlChanged) {
        if (db.users[stl.fromMemberId] && stl.fromMemberId !== user.id) affectedUsers.add(stl.fromMemberId);
        if (db.users[stl.toMemberId] && stl.toMemberId !== user.id) affectedUsers.add(stl.toMemberId);
      }
    }

    for (const notif of Object.values(db.notifications)) {
      if (oldToNewId.has(notif.recipientId)) {
        notif.recipientId = oldToNewId.get(notif.recipientId)!;
      }
    }
  }

  return { claimedCount, affectedUserIds: Array.from(affectedUsers) };
}

/**
 * Resolves any member in a list against registered users (by email or phone) so
 * existing FareShare users are linked immediately, and non-users get a pendingInvite
 * record so they automatically claim their history when they sign up later.
 */
function resolveMembersAndTrackInvites(
  members: ServerMember[],
  inviter: ServerUserRecord,
  groupContext?: { id: string; name: string }
): { resolvedMembers: ServerMember[]; idRewrites: Map<string, string> } {
  const idRewrites = new Map<string, string>();
  const resolvedMembers: ServerMember[] = [];
  const seenIds = new Set<string>();

  for (const m of members) {
    let resolved = { ...m };
    if (m.id !== inviter.id && !db.users[m.id]) {
      const matchedUser = findUserByEmail(m.email) || findUserByPhone(m.phone);
      if (matchedUser) {
        idRewrites.set(m.id, matchedUser.id);
        resolved = {
          ...m,
          id: matchedUser.id,
          name: matchedUser.name,
          email: matchedUser.email,
          phone: matchedUser.phone || m.phone,
          phoneCountryCode: matchedUser.phoneCountryCode || m.phoneCountryCode,
          avatar: matchedUser.avatar,
          emailVerified: matchedUser.emailVerified,
          phoneVerified: matchedUser.phoneVerified,
          isInvited: false,
          paymentHandles: matchedUser.paymentHandles,
        };
      } else if (normalizeEmail(m.email) || normalizePhoneDigits(m.phone).length >= 7) {
        resolved.isInvited = true;
        resolved.inviteSentAt = resolved.inviteSentAt || new Date().toISOString();
        const inviteId = `inv_${groupContext?.id || 'direct'}_${m.id}`;
        if (!db.pendingInvites[inviteId]) {
          db.pendingInvites[inviteId] = {
            id: inviteId,
            targetEmail: normalizeEmail(m.email) || undefined,
            targetPhoneDigits: normalizePhoneDigits(m.phone) || undefined,
            placeholderMemberId: m.id,
            groupId: groupContext?.id,
            groupName: groupContext?.name,
            invitedByUserId: inviter.id,
            invitedByName: inviter.name,
            status: 'pending',
            createdAt: new Date().toISOString(),
          };
        }
      }
    } else if (m.id === inviter.id) {
      resolved = {
        ...m,
        name: inviter.name,
        email: inviter.email,
        phone: inviter.phone,
        phoneCountryCode: inviter.phoneCountryCode,
        avatar: inviter.avatar,
        emailVerified: inviter.emailVerified,
        phoneVerified: inviter.phoneVerified,
        isInvited: false,
      };
    }

    if (!seenIds.has(resolved.id)) {
      seenIds.add(resolved.id);
      resolvedMembers.push(resolved);
    }
  }

  return { resolvedMembers, idRewrites };
}

export function isUserInGroup(group: ServerGroup, userId: string): boolean {
  return group.members.some((m) => m.id === userId);
}

export function collectGroupUserIds(group: ServerGroup): string[] {
  return group.members.map((m) => m.id).filter((id) => Boolean(db.users[id]));
}

export function collectExpenseParticipantUserIds(expense: ServerExpense): string[] {
  const ids = new Set<string>();
  if (expense.groupId && expense.groupId !== 'non_group' && db.groups[expense.groupId]) {
    for (const uid of collectGroupUserIds(db.groups[expense.groupId])) {
      ids.add(uid);
    }
  }
  if (db.users[expense.payerId]) ids.add(expense.payerId);
  for (const s of expense.splits || []) {
    if (db.users[s.memberId]) ids.add(s.memberId);
  }
  for (const fid of expense.friendIds || []) {
    if (db.users[fid]) ids.add(fid);
  }
  return Array.from(ids);
}

export function saveGroupForUser(
  user: ServerUserRecord,
  incoming: ServerGroup
): { group: ServerGroup; targetUserIds: string[] } | { error: string; status: number } {
  const existing = db.groups[incoming.id];
  if (existing && !isUserInGroup(existing, user.id)) {
    return { error: 'Forbidden: you are not a member of this group.', status: 403 };
  }

  const { resolvedMembers } = resolveMembersAndTrackInvites(incoming.members || [], user, {
    id: incoming.id,
    name: incoming.name,
  });

  // Ensure creator/editor stays a member
  if (!resolvedMembers.some((m) => m.id === user.id)) {
    resolvedMembers.unshift({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      phoneCountryCode: user.phoneCountryCode,
      avatar: user.avatar,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
    });
  }

  const saved: ServerGroup = {
    ...incoming,
    members: resolvedMembers,
    createdAt: existing?.createdAt || incoming.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.groups[saved.id] = saved;
  schedulePersist();
  return { group: saved, targetUserIds: collectGroupUserIds(saved) };
}

export function deleteGroupForUser(
  user: ServerUserRecord,
  groupId: string
): { targetUserIds: string[] } | { error: string; status: number } {
  const existing = db.groups[groupId];
  if (!existing) return { targetUserIds: [] };
  if (!isUserInGroup(existing, user.id)) {
    return { error: 'Forbidden: you are not a member of this group.', status: 403 };
  }

  const targetUserIds = collectGroupUserIds(existing);
  delete db.groups[groupId];
  for (const [expId, exp] of Object.entries(db.expenses)) {
    if (exp.groupId === groupId) delete db.expenses[expId];
  }
  for (const [stlId, stl] of Object.entries(db.settlements)) {
    if (stl.groupId === groupId) delete db.settlements[stlId];
  }
  schedulePersist();
  return { targetUserIds };
}

export function saveFriendForUser(
  user: ServerUserRecord,
  friend: ServerMember
): { friend: ServerMember; targetUserIds: string[] } {
  const { resolvedMembers } = resolveMembersAndTrackInvites([friend], user);
  const resolved = resolvedMembers[0] || friend;
  const list = db.userFriends[user.id] || [];
  const nextList = [resolved, ...list.filter((f) => f.id !== resolved.id && f.id !== friend.id)];
  db.userFriends[user.id] = nextList;

  // If the friend is already a registered FareShare user, reciprocally add `user` to their friend list too
  const targetUserIds = [user.id];
  if (db.users[resolved.id] && resolved.id !== user.id) {
    const peerList = db.userFriends[resolved.id] || [];
    if (!peerList.some((f) => f.id === user.id)) {
      db.userFriends[resolved.id] = [
        {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          phoneCountryCode: user.phoneCountryCode,
          avatar: user.avatar,
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
        },
        ...peerList,
      ];
    }
    targetUserIds.push(resolved.id);
  }

  schedulePersist();
  return { friend: resolved, targetUserIds };
}

export function saveExpenseForUser(
  user: ServerUserRecord,
  incoming: ServerExpense
): {
  expense: ServerExpense;
  targetUserIds: string[];
  notifications: ServerNotification[];
} | { error: string; status: number } {
  const isGroupExpense = Boolean(incoming.groupId && incoming.groupId !== 'non_group');
  const group = isGroupExpense ? db.groups[incoming.groupId] : undefined;

  if (isGroupExpense && group && !isUserInGroup(group, user.id)) {
    return { error: 'Forbidden: you are not a member of this group.', status: 403 };
  }

  const isNew = !db.expenses[incoming.id];
  const saved: ServerExpense = {
    ...incoming,
    createdAt: db.expenses[incoming.id]?.createdAt || incoming.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.expenses[saved.id] = saved;

  const targetUserIds = collectExpenseParticipantUserIds(saved);
  if (!targetUserIds.includes(user.id)) targetUserIds.push(user.id);

  // Create real-time bill-split notifications for other registered participants on new expenses
  const createdNotifications: ServerNotification[] = [];
  if (isNew) {
    for (const split of saved.splits || []) {
      if (split.memberId === user.id || split.amount <= 0) continue;
      const recipientUser = db.users[split.memberId];
      if (!recipientUser) continue;

      const notif: ServerNotification = {
        id: `notif_exp_${saved.id}_${recipientUser.id}`,
        senderName: user.name,
        recipientId: recipientUser.id,
        recipientName: recipientUser.name,
        amount: split.amount,
        currency: saved.currency || '$',
        groupTitle: group?.name || 'Direct Split',
        customMessage: `${user.name} split "${saved.title}" with you (your share: ${saved.currency || '$'}${split.amount.toFixed(2)})`,
        timestamp: new Date().toISOString(),
        read: false,
      };
      db.notifications[notif.id] = notif;
      createdNotifications.push(notif);
    }
  }

  schedulePersist();
  return { expense: saved, targetUserIds, notifications: createdNotifications };
}

export function softDeleteExpenseForUser(
  user: ServerUserRecord,
  expenseId: string
): { targetUserIds: string[] } | { error: string; status: number } {
  const existing = db.expenses[expenseId];
  if (!existing) return { targetUserIds: [] };

  const participants = collectExpenseParticipantUserIds(existing);
  const group = existing.groupId && db.groups[existing.groupId];
  if (!participants.includes(user.id) && !(group && isUserInGroup(group, user.id))) {
    return { error: 'Forbidden: cannot delete an expense you are not part of.', status: 403 };
  }

  const deletedAt = new Date().toISOString();
  db.deletedExpenses[expenseId] = {
    expense: { ...existing, deletedAt, deletedBy: user.name },
    deletedAt,
    deletedBy: user.name,
    participantIds: participants,
  };
  delete db.expenses[expenseId];
  schedulePersist();
  return { targetUserIds: participants };
}

export function restoreExpenseForUser(
  user: ServerUserRecord,
  expenseId: string
): { expense?: ServerExpense; targetUserIds: string[] } | { error: string; status: number } {
  const rec = db.deletedExpenses[expenseId];
  if (!rec) return { targetUserIds: [] };

  const group = rec.expense.groupId && db.groups[rec.expense.groupId];
  if (!rec.participantIds.includes(user.id) && !(group && isUserInGroup(group, user.id))) {
    return { error: 'Forbidden: cannot restore an expense you are not part of.', status: 403 };
  }

  const restored: ServerExpense = {
    ...rec.expense,
    deletedAt: undefined,
    deletedBy: undefined,
    updatedAt: new Date().toISOString(),
  };
  db.expenses[expenseId] = restored;
  delete db.deletedExpenses[expenseId];
  schedulePersist();
  return { expense: restored, targetUserIds: collectExpenseParticipantUserIds(restored) };
}

export function saveSettlementForUser(
  user: ServerUserRecord,
  incoming: ServerSettlement
): {
  settlement: ServerSettlement;
  targetUserIds: string[];
  notification?: ServerNotification;
} | { error: string; status: number } {
  const group =
    incoming.groupId && incoming.groupId !== 'non_group' ? db.groups[incoming.groupId] : undefined;
  if (group && !isUserInGroup(group, user.id)) {
    return { error: 'Forbidden: you are not a member of this group.', status: 403 };
  }

  const saved: ServerSettlement = {
    ...incoming,
    createdAt: incoming.createdAt || new Date().toISOString(),
  };
  db.settlements[saved.id] = saved;

  const targetIds = new Set<string>([user.id]);
  if (group) collectGroupUserIds(group).forEach((id) => targetIds.add(id));
  if (db.users[saved.fromMemberId]) targetIds.add(saved.fromMemberId);
  if (db.users[saved.toMemberId]) targetIds.add(saved.toMemberId);

  let notification: ServerNotification | undefined;
  const counterpartyId = saved.fromMemberId === user.id ? saved.toMemberId : saved.fromMemberId;
  const counterparty = db.users[counterpartyId];
  if (counterparty) {
    notification = {
      id: `notif_stl_${saved.id}`,
      senderName: user.name,
      recipientId: counterparty.id,
      recipientName: counterparty.name,
      amount: saved.amount,
      currency: saved.currency || '$',
      groupTitle: group?.name || 'Direct Settlement',
      customMessage: `${user.name} recorded a payment of ${saved.currency || '$'}${saved.amount.toFixed(2)} via ${saved.paymentMethod}`,
      timestamp: new Date().toISOString(),
      read: false,
    };
    db.notifications[notification.id] = notification;
  }

  schedulePersist();
  return { settlement: saved, targetUserIds: Array.from(targetIds), notification };
}

export function markNotificationsReadForUser(userId: string): void {
  for (const n of Object.values(db.notifications)) {
    if (n.recipientId === userId) {
      n.read = true;
    }
  }
  schedulePersist();
}

export function saveNotification(notif: ServerNotification): void {
  db.notifications[notif.id] = notif;
  schedulePersist();
}

/**
 * Returns the complete workspace slice visible to the authenticated user.
 */
export function getWorkspaceForUser(userId: string): {
  user: PublicUserRecord;
  groups: ServerGroup[];
  friends: ServerMember[];
  expenses: ServerExpense[];
  deletedExpenses: { expense: ServerExpense; deletedAt: string; deletedBy: string }[];
  settlements: ServerSettlement[];
  notifications: ServerNotification[];
  serverTime: string;
} | null {
  const user = db.users[userId];
  if (!user) return null;

  const groups = Object.values(db.groups)
    .filter((g) => isUserInGroup(g, userId))
    .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));

  const groupIds = new Set(groups.map((g) => g.id));

  const expenses = Object.values(db.expenses)
    .filter((e) => {
      if (e.groupId && e.groupId !== 'non_group' && groupIds.has(e.groupId)) return true;
      if (e.payerId === userId) return true;
      if (e.splits?.some((s) => s.memberId === userId)) return true;
      if (e.friendIds?.includes(userId)) return true;
      return false;
    })
    .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));

  const settlements = Object.values(db.settlements)
    .filter((s) => {
      if (s.groupId && s.groupId !== 'non_group' && groupIds.has(s.groupId)) return true;
      if (s.fromMemberId === userId || s.toMemberId === userId) return true;
      if (s.friendIds?.includes(userId)) return true;
      return false;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const deletedExpenses = Object.values(db.deletedExpenses)
    .filter(
      (r) =>
        r.participantIds.includes(userId) ||
        (r.expense.groupId && groupIds.has(r.expense.groupId))
    )
    .map(({ expense, deletedAt, deletedBy }) => ({ expense, deletedAt, deletedBy }))
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));

  // Merge explicit userFriends with peers discovered in shared groups & direct splits
  const friendMap = new Map<string, ServerMember>();
  for (const f of db.userFriends[userId] || []) {
    if (f.id !== userId) friendMap.set(f.id, f);
  }
  for (const g of groups) {
    for (const m of g.members) {
      if (m.id !== userId && !friendMap.has(m.id)) {
        friendMap.set(m.id, m);
      }
    }
  }
  // Enrich any friend who is a registered user with their latest live profile
  const friends = Array.from(friendMap.values()).map((f) => {
    const live = db.users[f.id];
    if (!live) return f;
    return {
      ...f,
      name: live.name,
      email: live.email,
      phone: live.phone || f.phone,
      phoneCountryCode: live.phoneCountryCode || f.phoneCountryCode,
      avatar: live.avatar,
      emailVerified: live.emailVerified,
      phoneVerified: live.phoneVerified,
      isInvited: false,
      paymentHandles: live.paymentHandles,
    };
  });

  const notifications = Object.values(db.notifications)
    .filter((n) => n.recipientId === userId)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 100);

  return {
    user: toPublicUser(user),
    groups,
    friends,
    expenses,
    deletedExpenses,
    settlements,
    notifications,
    serverTime: new Date().toISOString(),
  };
}
