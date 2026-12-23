import {
  DeletedExpenseRecord,
  Expense,
  Group,
  Member,
  PaymentReminder,
  PendingOfflineMutation,
  Settlement,
  User,
} from '../types';
import { StorageService } from './storage';

export interface SyncedWorkspace {
  user: User;
  groups: Group[];
  friends: Member[];
  expenses: Expense[];
  deletedExpenses: DeletedExpenseRecord[];
  settlements: Settlement[];
  notifications: PaymentReminder[];
  serverTime: string;
}

// Held strictly in JS memory (never written to localStorage/sessionStorage)
let inMemorySessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  inMemorySessionToken = token && token.trim() ? token.trim() : null;
}

export function getSessionToken(): string | null {
  return inMemorySessionToken;
}

export function clearSessionToken(): void {
  inMemorySessionToken = null;
}

function buildHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (inMemorySessionToken) {
    headers['Authorization'] = `Bearer ${inMemorySessionToken}`;
  }
  return headers;
}

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const hasBody = init.body !== undefined;
  return fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      ...buildHeaders(hasBody),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

function isNetworkFailure(err: unknown): boolean {
  return err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);
}

export const CloudSyncService = {
  async getMe(): Promise<{ authenticated: boolean; user?: User }> {
    try {
      const res = await apiFetch('/api/auth/me');
      if (!res.ok) return { authenticated: false };
      const data = await res.json();
      if (data.authenticated && data.user) {
        if (typeof data.sessionToken === 'string' && data.sessionToken) {
          setSessionToken(data.sessionToken);
        }
        return { authenticated: true, user: data.user as User };
      }
      return { authenticated: false };
    } catch {
      return { authenticated: false };
    }
  },

  async register(params: {
    name: string;
    email: string;
    password: string;
    preferredCurrency?: string;
  }): Promise<{
    ok: boolean;
    user?: User;
    claimedCount?: number;
    error?: string;
    offline?: boolean;
  }> {
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'Registration failed' };
      }
      if (typeof data.sessionToken === 'string') {
        setSessionToken(data.sessionToken);
      }
      return { ok: true, user: data.user as User, claimedCount: data.claimedCount || 0 };
    } catch (err) {
      return { ok: false, offline: isNetworkFailure(err), error: 'Unable to reach server.' };
    }
  },

  async login(params: {
    email: string;
    password: string;
  }): Promise<{
    ok: boolean;
    user?: User;
    claimedCount?: number;
    error?: string;
    offline?: boolean;
  }> {
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'Sign-in failed' };
      }
      if (typeof data.sessionToken === 'string') {
        setSessionToken(data.sessionToken);
      }
      return { ok: true, user: data.user as User, claimedCount: data.claimedCount || 0 };
    } catch (err) {
      return { ok: false, offline: isNetworkFailure(err), error: 'Unable to reach server.' };
    }
  },

  async logout(): Promise<void> {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    } finally {
      clearSessionToken();
    }
  },

  async getSseTicket(): Promise<string | null> {
    try {
      const res = await apiFetch('/api/sync/ticket', { method: 'POST' });
      if (!res.ok) return null;
      const data = await res.json();
      return typeof data.ticket === 'string' ? data.ticket : null;
    } catch {
      return null;
    }
  },

  async pullWorkspace(): Promise<SyncedWorkspace | null> {
    try {
      const res = await apiFetch('/api/db/sync');
      if (!res.ok) return null;
      return (await res.json()) as SyncedWorkspace;
    } catch {
      return null;
    }
  },

  async executeMutation(mutation: Pick<PendingOfflineMutation, 'type' | 'payload'>): Promise<boolean> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return false;
    }

    try {
      let res: Response;
      switch (mutation.type) {
        case 'update_profile':
          res = await apiFetch('/api/db/profile', {
            method: 'PUT',
            body: JSON.stringify(mutation.payload),
          });
          break;
        case 'save_group':
          res = await apiFetch('/api/db/groups', {
            method: 'POST',
            body: JSON.stringify(mutation.payload),
          });
          break;
        case 'update_group':
          res = await apiFetch(`/api/db/groups/${encodeURIComponent(mutation.payload.id)}`, {
            method: 'PUT',
            body: JSON.stringify(mutation.payload),
          });
          break;
        case 'delete_group':
          res = await apiFetch(`/api/db/groups/${encodeURIComponent(mutation.payload.id)}`, {
            method: 'DELETE',
          });
          break;
        case 'save_friend':
          res = await apiFetch('/api/db/friends', {
            method: 'POST',
            body: JSON.stringify(mutation.payload),
          });
          break;
        case 'add_expense':
        case 'expense_added':
          res = await apiFetch('/api/db/expenses', {
            method: 'POST',
            body: JSON.stringify(mutation.payload),
          });
          break;
        case 'update_expense':
        case 'expense_updated':
          res = await apiFetch(`/api/db/expenses/${encodeURIComponent(mutation.payload.id)}`, {
            method: 'PUT',
            body: JSON.stringify(mutation.payload),
          });
          break;
        case 'delete_expense':
          res = await apiFetch(`/api/db/expenses/${encodeURIComponent(mutation.payload.id)}`, {
            method: 'DELETE',
          });
          break;
        case 'restore_expense':
          res = await apiFetch(`/api/db/expenses/${encodeURIComponent(mutation.payload.id)}/restore`, {
            method: 'POST',
          });
          break;
        case 'add_settlement':
        case 'settlement_added':
          res = await apiFetch('/api/db/settlements', {
            method: 'POST',
            body: JSON.stringify(mutation.payload),
          });
          break;
        case 'mark_notifications_read':
          res = await apiFetch('/api/db/notifications/read-all', {
            method: 'POST',
          });
          break;
        default:
          return true;
      }

      // Drop 400/403/404 validation rejections so they don't block the queue forever; retry 401/429/5xx
      if (res.ok) return true;
      if (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  async syncOrQueue(
    type: PendingOfflineMutation['type'],
    payload: unknown
  ): Promise<boolean> {
    const ok = await this.executeMutation({ type, payload });
    if (!ok) {
      StorageService.addPendingMutation({
        id: `mut_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        payload,
        timestamp: new Date().toISOString(),
      });
    }
    return ok;
  },

  async flushPendingMutations(): Promise<{ flushed: number; remaining: number }> {
    const queue = StorageService.getPendingMutations();
    if (queue.length === 0) return { flushed: 0, remaining: 0 };

    const remaining: PendingOfflineMutation[] = [];
    let flushed = 0;

    for (const item of queue) {
      const ok = await this.executeMutation(item);
      if (ok) {
        flushed++;
      } else {
        remaining.push(item);
      }
    }

    if (remaining.length === 0) {
      StorageService.clearPendingMutations();
    } else {
      localStorage.setItem('fareshare_offline_mutations', JSON.stringify(remaining));
    }

    return { flushed, remaining: remaining.length };
  },

  async sendPaymentNudge(params: {
    senderName: string;
    recipientId: string;
    recipientName: string;
    amount: number;
    currency: string;
    groupTitle: string;
    customMessage?: string;
  }): Promise<any> {
    const res = await apiFetch('/api/sync/nudge', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    return res.json().catch(() => ({}));
  },

  async pushRestoredWorkspace(data: {
    groups: Group[];
    friends: Member[];
    expenses: Expense[];
    settlements: Settlement[];
  }): Promise<void> {
    for (const g of data.groups) {
      await this.syncOrQueue('save_group', g);
    }
    for (const f of data.friends) {
      await this.syncOrQueue('save_friend', f);
    }
    for (const e of data.expenses) {
      await this.syncOrQueue('add_expense', e);
    }
    for (const s of data.settlements) {
      await this.syncOrQueue('add_settlement', s);
    }
  },
};
