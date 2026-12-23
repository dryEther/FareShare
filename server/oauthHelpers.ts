import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const HANDOFF_TTL_MS = 2 * 60 * 1000; // 2 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

export interface GoogleSessionUser {
  email: string;
  name: string;
  avatar?: string;
  emailVerified: boolean;
  googleId: string;
  phone?: string;
  phoneCountryCode?: string;
  phoneVerified?: boolean;
}

export interface GooglePeoplePhoneNumber {
  value?: string;
  canonicalForm?: string;
  type?: string;
  formattedType?: string;
  metadata?: {
    primary?: boolean;
    verified?: boolean;
  };
}

// Common ITU-T E.164 country calling codes sorted longest-first for unambiguous prefix matching
const E164_COUNTRY_CODES = [
  '+1242', '+1246', '+1264', '+1268', '+1284', '+1345', '+1441', '+1473', '+1649', '+1664',
  '+1758', '+1767', '+1784', '+1787', '+1809', '+1829', '+1849', '+1868', '+1869', '+1876',
  '+212', '+213', '+216', '+218', '+220', '+221', '+222', '+223', '+224', '+225', '+226',
  '+227', '+228', '+229', '+230', '+231', '+232', '+233', '+234', '+235', '+236', '+237',
  '+238', '+239', '+240', '+241', '+242', '+243', '+244', '+245', '+248', '+249', '+250',
  '+251', '+252', '+253', '+254', '+255', '+256', '+257', '+258', '+260', '+261', '+262',
  '+263', '+264', '+265', '+266', '+267', '+268', '+269', '+297', '+298', '+299',
  '+350', '+351', '+352', '+353', '+354', '+355', '+356', '+357', '+358', '+359',
  '+370', '+371', '+372', '+373', '+374', '+375', '+376', '+377', '+378', '+380',
  '+381', '+382', '+385', '+386', '+387', '+389', '+420', '+421', '+423',
  '+500', '+501', '+502', '+503', '+504', '+505', '+506', '+507', '+509',
  '+590', '+591', '+592', '+593', '+594', '+595', '+596', '+597', '+598', '+599',
  '+670', '+672', '+673', '+674', '+675', '+676', '+677', '+678', '+679', '+680', '+685', '+689',
  '+850', '+852', '+853', '+855', '+856', '+880', '+886',
  '+960', '+961', '+962', '+963', '+964', '+965', '+966', '+967', '+968', '+970', '+971',
  '+972', '+973', '+974', '+975', '+976', '+977', '+992', '+993', '+994', '+995', '+996', '+998',
  '+20', '+27', '+30', '+31', '+32', '+33', '+34', '+36', '+39', '+40', '+41', '+43', '+44',
  '+45', '+46', '+47', '+48', '+49', '+51', '+52', '+53', '+54', '+55', '+56', '+57', '+58',
  '+60', '+61', '+62', '+63', '+64', '+65', '+66', '+81', '+82', '+84', '+86', '+90', '+91',
  '+92', '+93', '+94', '+95', '+98',
  '+1', '+7',
];

export function extractGooglePhoneInfo(phoneNumbers?: GooglePeoplePhoneNumber[]): {
  phone?: string;
  phoneCountryCode?: string;
  phoneVerified?: boolean;
} {
  if (!Array.isArray(phoneNumbers) || phoneNumbers.length === 0) return {};

  const valid = phoneNumbers.filter(
    (entry) => Boolean((entry.canonicalForm || entry.value || '').trim())
  );
  if (valid.length === 0) return {};

  const scoreEntry = (entry: GooglePeoplePhoneNumber): number => {
    let score = 0;
    const typeLower = (entry.type || entry.formattedType || '').toLowerCase();
    if (typeLower.includes('mobile') || typeLower.includes('cell')) score += 4;
    if (entry.metadata?.primary) score += 2;
    if (entry.metadata?.verified) score += 1;
    if (entry.canonicalForm?.startsWith('+')) score += 1;
    return score;
  };

  const best = [...valid].sort((a, b) => scoreEntry(b) - scoreEntry(a))[0];
  const canonical = (best.canonicalForm || '').replace(/[^\d+]/g, '');
  const rawValue = (best.value || '').trim();
  const normalized = canonical.startsWith('+')
    ? canonical
    : rawValue.startsWith('+')
    ? `+${rawValue.replace(/\D/g, '')}`
    : '';

  let phoneCountryCode: string | undefined;
  let localPart = rawValue;

  if (normalized.startsWith('+')) {
    const matchedCode = E164_COUNTRY_CODES.find(
      (code) => normalized.startsWith(code) && normalized.length > code.length + 4
    );
    if (matchedCode) {
      phoneCountryCode = matchedCode;
      localPart = normalized.slice(matchedCode.length);
    }
  }

  const formattedPhone =
    phoneCountryCode && localPart
      ? `${phoneCountryCode} ${localPart}`
      : rawValue || normalized || undefined;

  return {
    phone: formattedPhone,
    phoneCountryCode,
    phoneVerified: Boolean(best.metadata?.verified),
  };
}

interface PendingHandoffEntry {
  handoffCode: string;
  nonceHash: string;
  user: GoogleSessionUser;
  expiresAt: number;
}

interface SessionEntry {
  user: GoogleSessionUser;
  expiresAt: number;
}

interface AuthSessionEntry {
  userId: string;
  expiresAt: number;
}

interface SseTicketEntry {
  userId: string;
  expiresAt: number;
}

const SSE_TICKET_TTL_MS = 60 * 1000; // 60 seconds, single-use

const globalStore = globalThis as typeof globalThis & {
  __fareshareOAuthStates?: Map<string, PendingStateEntry>;
  __fareshareOAuthHandoffs?: Map<string, PendingHandoffEntry>;
  __fareshareOAuthHandoffsByNonce?: Map<string, PendingHandoffEntry>;
  __fareshareOAuthSessions?: Map<string, SessionEntry>;
  __fareshareAuthSessions?: Map<string, AuthSessionEntry>;
  __fareshareSseTickets?: Map<string, SseTicketEntry>;
};

const pendingStates = (globalStore.__fareshareOAuthStates ??= new Map());
const pendingHandoffs = (globalStore.__fareshareOAuthHandoffs ??= new Map());
const pendingHandoffsByNonce = (globalStore.__fareshareOAuthHandoffsByNonce ??= new Map());
const sessions = (globalStore.__fareshareOAuthSessions ??= new Map());
const authSessions = (globalStore.__fareshareAuthSessions ??= new Map());
const sseTickets = (globalStore.__fareshareSseTickets ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  return Boolean(originHeader && originHeader === getExpectedOrigin());
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function isValidGoogleClientId(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.endsWith('.apps.googleusercontent.com') && trimmed.length > 35;
}

export function isValidGoogleClientSecret(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || /^(http|https|null|undefined|my_.*)$/i.test(trimmed)) return false;
  return trimmed.length >= 12;
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function createOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthStateForCallback(
  incomingState: string | undefined
): { nonceHash: string } | null {
  if (!incomingState) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return null;
  return { nonceHash: entry.nonceHash };
}

export function matchesStateNonceCookie(
  expectedNonceHash: string,
  cookieNonce: string | undefined
): boolean {
  if (!cookieNonce) return false;
  return timingSafeHexEqual(expectedNonceHash, sha256Hex(cookieNonce));
}

export function storeCompletedOAuthHandoff(
  nonceHash: string,
  user: GoogleSessionUser
): string {
  const now = Date.now();
  for (const [code, entry] of pendingHandoffs.entries()) {
    if (entry.expiresAt <= now) {
      pendingHandoffs.delete(code);
      pendingHandoffsByNonce.delete(entry.nonceHash);
    }
  }
  while (pendingHandoffs.size >= MAX_PENDING_STATES) {
    const oldestCode = pendingHandoffs.keys().next().value;
    if (!oldestCode) break;
    const old = pendingHandoffs.get(oldestCode);
    pendingHandoffs.delete(oldestCode);
    if (old) pendingHandoffsByNonce.delete(old.nonceHash);
  }

  const handoffCode = crypto.randomBytes(32).toString('hex');
  const entry: PendingHandoffEntry = {
    handoffCode,
    nonceHash,
    user,
    expiresAt: now + HANDOFF_TTL_MS,
  };
  pendingHandoffs.set(handoffCode, entry);
  pendingHandoffsByNonce.set(nonceHash, entry);
  return handoffCode;
}

export function consumeOAuthHandoff(
  clientNonce: string | undefined,
  handoffCode?: string
): GoogleSessionUser | null {
  if (!clientNonce) return null;
  const actualHash = sha256Hex(clientNonce);
  const now = Date.now();

  if (handoffCode) {
    const entry = pendingHandoffs.get(handoffCode);
    if (!entry) return null;
    pendingHandoffs.delete(handoffCode);
    pendingHandoffsByNonce.delete(entry.nonceHash);
    if (entry.expiresAt <= now) return null;
    if (!timingSafeHexEqual(entry.nonceHash, actualHash)) return null;
    return entry.user;
  }

  // Fallback when COOP severs window.opener and popup closes without postMessage
  const entry = pendingHandoffsByNonce.get(actualHash);
  if (!entry) return null;
  pendingHandoffs.delete(entry.handoffCode);
  pendingHandoffsByNonce.delete(actualHash);
  if (entry.expiresAt <= now) return null;
  return entry.user;
}

export function saveSessionUser(sessionId: string, user: GoogleSessionUser): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, { user, expiresAt: now + SESSION_TTL_MS });
}

export function getSessionUser(sessionId: string | undefined): GoogleSessionUser | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry.user;
}

export function deleteSessionUser(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function createAuthSession(userId: string): string {
  const now = Date.now();
  for (const [key, entry] of authSessions.entries()) {
    if (entry.expiresAt <= now) authSessions.delete(key);
  }
  while (authSessions.size >= MAX_SESSIONS) {
    const oldestKey = authSessions.keys().next().value;
    if (!oldestKey) break;
    authSessions.delete(oldestKey);
  }
  const token = crypto.randomBytes(32).toString('hex');
  authSessions.set(token, { userId, expiresAt: now + SESSION_TTL_MS });
  return token;
}

export function getAuthSessionUserId(token: string | undefined): string | null {
  if (!token) return null;
  const entry = authSessions.get(token);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    authSessions.delete(token);
    return null;
  }
  return entry.userId;
}

export function deleteAuthSession(token: string | undefined): void {
  if (token) authSessions.delete(token);
}

export function createSseTicket(userId: string): string {
  const now = Date.now();
  for (const [key, entry] of sseTickets.entries()) {
    if (entry.expiresAt <= now) sseTickets.delete(key);
  }
  const ticket = crypto.randomBytes(24).toString('hex');
  sseTickets.set(ticket, { userId, expiresAt: now + SSE_TICKET_TTL_MS });
  return ticket;
}

export function consumeSseTicket(ticket: string | undefined): string | null {
  if (!ticket) return null;
  const entry = sseTickets.get(ticket);
  if (!entry) return null;
  sseTickets.delete(ticket); // Single-use
  if (entry.expiresAt <= Date.now()) return null;
  return entry.userId;
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
  handoffCode?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', handoffCode }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Authentication successful. This window will close automatically.'
    : 'Authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Google Sign-In</title></head>
  <body style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0a0c10;color:#f8fafc;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p style="font-size:14px;color:#94a3b8;">${statusText}</p>
  </body>
</html>`;
}
