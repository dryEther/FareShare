import crypto from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthHandoff,
  consumeOAuthStateForCallback,
  consumeSseTicket,
  createAuthSession,
  createOAuthState,
  createSseTicket,
  deleteAuthSession,
  deleteSessionUser,
  extractGooglePhoneInfo,
  getAuthSessionUserId,
  getRedirectUri,
  getSessionUser,
  GooglePeoplePhoneNumber,
  isAllowedRequestOrigin,
  isValidGoogleClientId,
  isValidGoogleClientSecret,
  matchesStateNonceCookie,
  renderOAuthCallbackHtml,
  saveSessionUser,
  storeCompletedOAuthHandoff,
} from './server/oauthHelpers.ts';
import {
  ServerUserRecord,
  authenticatePasswordUser,
  deleteGroupForUser,
  findUserById,
  getWorkspaceForUser,
  markNotificationsReadForUser,
  registerPasswordUser,
  restoreExpenseForUser,
  saveExpenseForUser,
  saveFriendForUser,
  saveGroupForUser,
  saveNotification,
  saveSettlementForUser,
  softDeleteExpenseForUser,
  toPublicUser,
  updateUserProfile,
  upsertGoogleUser,
} from './server/dataStore.ts';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const PORT = 3000;

// JSON & cookie parsers with generous payload size for receipt photos (up to 15MB)
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(cookieParser());

// Lazy Gemini client helper
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not set');
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// -------------------------------------------------------------
// Lightweight Rate Limiter & Unified Session Authentication
// -------------------------------------------------------------
function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 2000) {
      const oldestKey = hits.keys().next().value;
      if (oldestKey) hits.delete(oldestKey);
    }
    next();
  };
}

const authRateLimit = createRateLimiter(30, 60 * 1000);
const syncRateLimit = createRateLimiter(180, 60 * 1000);

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

function extractBearerToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    return token || undefined;
  }
  return undefined;
}

function getAuthenticatedUser(req: express.Request): ServerUserRecord | null {
  const bearer = extractBearerToken(req);
  if (bearer) {
    const uid = getAuthSessionUserId(bearer);
    if (uid) return findUserById(uid);
  }

  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (cookieToken) {
    const uid = getAuthSessionUserId(cookieToken);
    if (uid) return findUserById(uid);

    // Backwards-compatible lookup for legacy OAuth session map
    const legacyGoogleUser = getSessionUser(cookieToken);
    if (legacyGoogleUser?.email) {
      const { user } = upsertGoogleUser(legacyGoogleUser);
      return findUserById(user.id);
    }
  }

  return null;
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const bearer = extractBearerToken(req);
  // If authenticating solely via cookie on a state-changing request, enforce Origin check
  if (
    !bearer &&
    req.method !== 'GET' &&
    req.method !== 'HEAD' &&
    req.headers.origin &&
    !isAllowedRequestOrigin(req.headers.origin)
  ) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }

  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  (req as express.Request & { authUser?: ServerUserRecord }).authUser = user;
  next();
}

function issueSessionForUser(res: express.Response, userId: string): string {
  const sessionToken = createAuthSession(userId);
  res.cookie(SESSION_COOKIE_NAME, sessionToken, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return sessionToken;
}

// -------------------------------------------------------------
// Real-time SSE Sync & Notifications Hub (Authenticated)
// -------------------------------------------------------------
interface SyncClient {
  id: string;
  userId: string;
  res: express.Response;
}

const syncClients: SyncClient[] = [];

function broadcastToUsers(
  userIds: string[],
  event: { type: string; [key: string]: unknown }
) {
  const targetSet = new Set(userIds.filter(Boolean));
  if (targetSet.size === 0) return;
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of syncClients) {
    if (!targetSet.has(client.userId)) continue;
    try {
      client.res.write(payload);
    } catch {
      // client disconnected
    }
  }
}

// Issue a short-lived single-use SSE ticket so EventSource works even in strict iframes
app.post('/api/sync/ticket', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const ticket = createSseTicket(user.id);
  res.json({ ticket, expiresInMs: 60000 });
});

// Authenticated SSE subscription endpoint
app.get('/api/sync/subscribe', (req, res) => {
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : undefined;
  let userId = consumeSseTicket(ticket);

  if (!userId) {
    const cookieUser = getAuthenticatedUser(req);
    userId = cookieUser?.id || null;
  }

  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized SSE subscription' });
  }

  const clientId = `${userId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  res.write(
    `data: ${JSON.stringify({
      type: 'connected',
      clientId,
      userId,
      timestamp: new Date().toISOString(),
    })}\n\n`
  );

  const client: SyncClient = { id: clientId, userId, res };
  syncClients.push(client);

  const heartbeatTimer = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeatTimer);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeatTimer);
    const index = syncClients.findIndex((c) => c.id === clientId);
    if (index !== -1) {
      syncClients.splice(index, 1);
    }
  });
});

// Authenticated payment reminder nudge (persisted + pushed live to recipient)
app.post('/api/sync/nudge', syncRateLimit, requireAuth, (req, res) => {
  const authUser = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const { recipientId, recipientName, amount, currency, groupTitle, customMessage } = req.body || {};

  if (!recipientName || typeof amount !== 'number' || amount <= 0) {
    return res.status(400).json({ error: 'Recipient and valid amount are required' });
  }

  const timestamp = new Date().toISOString();
  const notifId = `nudge_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const cleanCurrency = typeof currency === 'string' && currency.trim() ? currency.trim() : '$';
  const cleanGroup = typeof groupTitle === 'string' && groupTitle.trim() ? groupTitle.trim() : 'General Expenses';
  const cleanMessage =
    typeof customMessage === 'string' && customMessage.trim()
      ? customMessage.trim()
      : `Friendly reminder for your share of ${cleanCurrency}${amount.toFixed(2)}`;

  if (typeof recipientId === 'string' && recipientId) {
    saveNotification({
      id: notifId,
      senderName: authUser.name,
      recipientId,
      recipientName: String(recipientName),
      amount,
      currency: cleanCurrency,
      groupTitle: cleanGroup,
      customMessage: cleanMessage,
      timestamp,
      read: false,
    });

    broadcastToUsers([recipientId], {
      type: 'payment_nudge',
      id: notifId,
      targetUserId: recipientId,
      senderName: authUser.name,
      recipientName: String(recipientName),
      amount,
      currency: cleanCurrency,
      groupTitle: cleanGroup,
      customMessage: cleanMessage,
      timestamp,
    });
  }

  res.json({ success: true, message: 'Nudge dispatched successfully' });
});

// -------------------------------------------------------------
// Unified Account Auth Endpoints (Email/Password + Session)
// -------------------------------------------------------------
app.post('/api/auth/register', authRateLimit, (req, res) => {
  const { name, email, password, preferredCurrency } = req.body || {};
  const result = registerPasswordUser({
    name: typeof name === 'string' ? name : '',
    email: typeof email === 'string' ? email : '',
    password: typeof password === 'string' ? password : '',
    preferredCurrency: typeof preferredCurrency === 'string' ? preferredCurrency : '$',
  });

  if (result.error || !result.user) {
    return res.status(400).json({ error: result.error || 'Registration failed' });
  }

  const sessionToken = issueSessionForUser(res, result.user.id);
  if (result.affectedUserIds && result.affectedUserIds.length > 0) {
    broadcastToUsers(result.affectedUserIds, {
      type: 'db_sync',
      reason: 'member_joined',
      actorId: result.user.id,
      actorName: result.user.name,
      timestamp: new Date().toISOString(),
    });
  }

  return res.json({
    authenticated: true,
    user: result.user,
    sessionToken,
    claimedCount: result.claimedCount || 0,
  });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const { email, password } = req.body || {};
  const result = authenticatePasswordUser({
    email: typeof email === 'string' ? email : '',
    password: typeof password === 'string' ? password : '',
  });

  if (result.error || !result.user) {
    return res.status(401).json({ error: result.error || 'Invalid credentials' });
  }

  const sessionToken = issueSessionForUser(res, result.user.id);
  if (result.affectedUserIds && result.affectedUserIds.length > 0) {
    broadcastToUsers(result.affectedUserIds, {
      type: 'db_sync',
      reason: 'member_joined',
      actorId: result.user.id,
      actorName: result.user.name,
      timestamp: new Date().toISOString(),
    });
  }

  return res.json({
    authenticated: true,
    user: result.user,
    sessionToken,
    claimedCount: result.claimedCount || 0,
  });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.json({ authenticated: false });
  }
  const existingBearer = extractBearerToken(req);
  const existingCookie = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const sessionToken = existingBearer || existingCookie || issueSessionForUser(res, user.id);
  return res.json({ authenticated: true, user: toPublicUser(user), sessionToken });
});

app.post('/api/auth/logout', (req, res) => {
  const bearer = extractBearerToken(req);
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteAuthSession(bearer);
  deleteAuthSession(sid);
  deleteSessionUser(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  return res.json({ ok: true });
});

// -------------------------------------------------------------
// Authenticated Persistent Workspace Sync API (/api/db/*)
// -------------------------------------------------------------
app.get('/api/db/sync', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const workspace = getWorkspaceForUser(user.id);
  if (!workspace) {
    return res.status(404).json({ error: 'Workspace not found' });
  }
  return res.json(workspace);
});

app.put('/api/db/profile', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const result = updateUserProfile(user.id, req.body || {});
  if (!result) {
    return res.status(404).json({ error: 'User not found' });
  }

  const notifyTargets = Array.from(new Set([user.id, ...result.affectedUserIds]));
  broadcastToUsers(notifyTargets, {
    type: 'db_sync',
    reason: 'profile_updated',
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });

  return res.json({
    user: result.user,
    claimedCount: result.claimedCount,
  });
});

app.post('/api/db/groups', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const payload = req.body;
  if (!payload || typeof payload.id !== 'string' || typeof payload.name !== 'string') {
    return res.status(400).json({ error: 'Valid group id and name are required' });
  }
  const result = saveGroupForUser(user, payload);
  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'group_saved',
    groupId: result.group.id,
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });

  return res.json({ group: result.group });
});

app.put('/api/db/groups/:id', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const payload = { ...(req.body || {}), id: req.params.id };
  if (typeof payload.name !== 'string') {
    return res.status(400).json({ error: 'Group name is required' });
  }
  const result = saveGroupForUser(user, payload);
  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'group_updated',
    groupId: result.group.id,
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });

  return res.json({ group: result.group });
});

app.delete('/api/db/groups/:id', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const result = deleteGroupForUser(user, req.params.id);
  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'group_deleted',
    groupId: req.params.id,
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });

  return res.json({ ok: true });
});

app.post('/api/db/friends', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const payload = req.body;
  if (!payload || typeof payload.id !== 'string' || typeof payload.name !== 'string') {
    return res.status(400).json({ error: 'Valid friend id and name are required' });
  }
  const result = saveFriendForUser(user, payload);
  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'friend_added',
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });
  return res.json({ friend: result.friend });
});

app.post('/api/db/expenses', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const payload = req.body;
  if (!payload || typeof payload.id !== 'string' || typeof payload.title !== 'string') {
    return res.status(400).json({ error: 'Valid expense id and title are required' });
  }
  const result = saveExpenseForUser(user, payload);
  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'expense_saved',
    expenseId: result.expense.id,
    groupId: result.expense.groupId,
    actorId: user.id,
    actorName: user.name,
    title: result.expense.title,
    timestamp: new Date().toISOString(),
  });

  for (const notif of result.notifications) {
    broadcastToUsers([notif.recipientId], {
      type: 'payment_nudge',
      id: notif.id,
      targetUserId: notif.recipientId,
      senderName: notif.senderName,
      recipientName: notif.recipientName,
      amount: notif.amount,
      currency: notif.currency,
      groupTitle: notif.groupTitle,
      customMessage: notif.customMessage,
      timestamp: notif.timestamp,
    });
  }

  return res.json({ expense: result.expense });
});

app.put('/api/db/expenses/:id', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const payload = { ...(req.body || {}), id: req.params.id };
  if (typeof payload.title !== 'string') {
    return res.status(400).json({ error: 'Expense title is required' });
  }
  const result = saveExpenseForUser(user, payload);
  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'expense_updated',
    expenseId: result.expense.id,
    groupId: result.expense.groupId,
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });

  return res.json({ expense: result.expense });
});

app.delete('/api/db/expenses/:id', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const result = softDeleteExpenseForUser(user, req.params.id);
  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'expense_deleted',
    expenseId: req.params.id,
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });

  return res.json({ ok: true });
});

app.post('/api/db/expenses/:id/restore', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const result = restoreExpenseForUser(user, req.params.id);
  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'expense_restored',
    expenseId: req.params.id,
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });

  return res.json({ expense: result.expense });
});

app.post('/api/db/settlements', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  const payload = req.body;
  if (!payload || typeof payload.id !== 'string' || typeof payload.amount !== 'number') {
    return res.status(400).json({ error: 'Valid settlement id and amount are required' });
  }
  const result = saveSettlementForUser(user, payload);
  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  broadcastToUsers(result.targetUserIds, {
    type: 'db_sync',
    reason: 'settlement_saved',
    settlementId: result.settlement.id,
    groupId: result.settlement.groupId,
    actorId: user.id,
    timestamp: new Date().toISOString(),
  });

  if (result.notification) {
    broadcastToUsers([result.notification.recipientId], {
      type: 'payment_nudge',
      id: result.notification.id,
      targetUserId: result.notification.recipientId,
      senderName: result.notification.senderName,
      recipientName: result.notification.recipientName,
      amount: result.notification.amount,
      currency: result.notification.currency,
      groupTitle: result.notification.groupTitle,
      customMessage: result.notification.customMessage,
      timestamp: result.notification.timestamp,
    });
  }

  return res.json({ settlement: result.settlement });
});

app.post('/api/db/notifications/read-all', syncRateLimit, requireAuth, (req, res) => {
  const user = (req as express.Request & { authUser: ServerUserRecord }).authUser;
  markNotificationsReadForUser(user.id);
  return res.json({ ok: true });
});

// -------------------------------------------------------------
// Gemini AI API Endpoints
// -------------------------------------------------------------

// 1. Natural language expense parser
app.post('/api/gemini/parse-expense', async (req, res) => {
  try {
    const { text, memberNames } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text query is required' });
    }

    const ai = getGeminiClient();
    const systemPrompt = `You are FareShare AI, an expert expense parsing assistant.
The user will provide a text sentence or note describing an expense, such as:
"Dinner at Luigi's $120.50 paid by Maya yesterday, split equally between Maya, Alex, and Jordan"
or "Alex paid 45 for Uber, Sam owes 20".

Available group member names (if known): ${Array.isArray(memberNames) ? memberNames.join(', ') : 'None specified'}.

Extract all details into the specified JSON format.
Category must be one of: "Food & Drink", "Groceries", "Housing & Rent", "Transportation", "Utilities", "Entertainment", "Shopping", "Travel", "Healthcare", "Other".
Split type must be one of: "equal", "exact", "percentage", "shares".
If a payer is not explicitly mentioned, assume the first named person or current user.
If date is relative (e.g. yesterday, last Friday), resolve to standard YYYY-MM-DD format (assume current year is 2026).`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: text,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Short clean title of the expense' },
            amount: { type: Type.NUMBER, description: 'Total expense amount' },
            currency: { type: Type.STRING, description: 'Currency symbol (default $)' },
            category: { type: Type.STRING, description: 'Category name' },
            payerName: { type: Type.STRING, description: 'Name of the member who paid' },
            date: { type: Type.STRING, description: 'Expense date in YYYY-MM-DD format' },
            splitType: { type: Type.STRING, description: 'Split method' },
            notes: { type: Type.STRING, description: 'Optional extra notes or context' },
            involvedMembers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'List of members involved in the split',
            },
          },
          required: ['title', 'amount', 'category'],
        },
      },
    });

    const parsed = JSON.parse(response.text?.trim() || '{}');
    res.json(parsed);
  } catch (error: any) {
    console.error('Error parsing expense with Gemini:', error);
    res.status(500).json({ error: error?.message || 'Failed to parse expense with AI' });
  }
});

// 2. Receipt Scanner / Itemizer (Vision)
app.post('/api/gemini/scan-receipt', async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Receipt image data is required' });
    }

    const ai = getGeminiClient();
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');

    const imagePart = {
      inlineData: {
        mimeType: mimeType || 'image/jpeg',
        data: cleanBase64,
      },
    };

    const promptPart = {
      text: `Analyze this receipt image thoroughly. Extract:
1. Merchant/Store name
2. Date of receipt (YYYY-MM-DD or readable string)
3. Total amount charged
4. Tax amount (if detected, otherwise 0)
5. Tip amount (if detected, otherwise 0)
6. Subtotal
7. Currency symbol ($, €, £, etc.)
8. Line items with item name, unit price, quantity, and total item price.
9. Appropriate expense category (Food & Drink, Groceries, Shopping, Travel, Entertainment, Utilities, Other).
Be precise with the prices and numbers. Return in JSON format.`,
    };

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: { parts: [imagePart, promptPart] },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            merchant: { type: Type.STRING, description: 'Merchant or Restaurant name' },
            date: { type: Type.STRING, description: 'Date on receipt' },
            subtotal: { type: Type.NUMBER, description: 'Subtotal before tax/tip' },
            tax: { type: Type.NUMBER, description: 'Tax amount' },
            tip: { type: Type.NUMBER, description: 'Tip amount' },
            total: { type: Type.NUMBER, description: 'Grand total on receipt' },
            currency: { type: Type.STRING, description: 'Currency symbol' },
            category: { type: Type.STRING, description: 'Detected category' },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: 'Item name' },
                  price: { type: Type.NUMBER, description: 'Price of this item' },
                  quantity: { type: Type.NUMBER, description: 'Quantity purchased' },
                },
                required: ['name', 'price'],
              },
            },
          },
          required: ['merchant', 'total', 'items'],
        },
      },
    });

    const parsed = JSON.parse(response.text?.trim() || '{}');
    res.json(parsed);
  } catch (error: any) {
    console.error('Error scanning receipt with Gemini:', error);
    res.status(500).json({ error: error?.message || 'Failed to scan receipt with AI' });
  }
});

// 2b. Comprehensive Image Data Extractor (Receipts, Group Chats, Ledgers, Rosters)
app.post('/api/gemini/extract-image-data', async (req, res) => {
  try {
    const { imageBase64, mimeType, hint, knownMembers, currentGroupName } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Image data is required' });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'Image extraction requires GEMINI_API_KEY to be configured on the server.',
      });
    }

    const ai = getGeminiClient();

    const imagePart = {
      inlineData: {
        mimeType: mimeType || 'image/jpeg',
        data: cleanBase64,
      },
    };

    const promptText = `You are FareShare AI, an expert at reading documents, receipts, chat screenshots, handwritten split ledgers, and group rosters.
Analyze the provided image thoroughly.
User Hint (if provided): ${hint || 'Auto detect document type'}.
Known context:
- Current Group Name: ${currentGroupName || 'None'}
- Known Members: ${Array.isArray(knownMembers) && knownMembers.length > 0 ? knownMembers.join(', ') : 'None specified'}

Identify what is in the image:
1. SINGLE RECEIPT / INVOICE: A restaurant receipt, grocery bill, store receipt, Uber receipt, etc.
   - Extract merchant name, grand total, line items with prices, tax, tip, date, category.
2. MULTIPLE EXPENSES / LEDGER: A handwritten list, spreadsheet screenshot, or list of several expenses with who paid what.
   - Extract each individual expense with title, amount, payer name, and who is splitting it.
3. GROUP CHAT / SPLIT MESSAGE: A screenshot of WhatsApp, iMessage, SMS, Slack, etc., where people talk about splitting bills or a trip.
   - Extract the group/trip name, member names involved, and any specific expenses mentioned (amount, payer, description).
4. GROUP ROSTER / MEMBER LIST: A list of people or members (e.g. from an app, spreadsheet, or contact list).
   - Extract group name and all member names, emails, and phone numbers.

Clean and organize all data:
- Standardize dates to YYYY-MM-DD (assume current year is 2026 if not specified).
- Clean up any OCR noise or typos in names and merchant titles.
- Assign appropriate category: Food & Drink, Groceries, Housing & Rent, Transportation, Utilities, Entertainment, Shopping, Travel, Healthcare, Other.
- Return structured JSON according to the schema.`;

    const promptPart = { text: promptText };

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: { parts: [imagePart, promptPart] },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedType: {
              type: Type.STRING,
              description: 'Type: single_receipt, multiple_expenses, group_roster, or mixed_group_and_expenses',
            },
            confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
            summary: { type: Type.STRING, description: 'One-sentence summary of what was extracted' },
            groupData: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: 'Extracted or inferred group or trip name' },
                category: { type: Type.STRING, description: 'Trip, Home, Couple, Project, Event, or Other' },
                currency: { type: Type.STRING, description: 'Detected currency symbol (e.g. $, €, £, ₹)' },
                description: { type: Type.STRING, description: 'Brief description of the group' },
                members: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING, description: 'Member name' },
                      email: { type: Type.STRING, description: 'Member email if visible' },
                      phone: { type: Type.STRING, description: 'Member phone number if visible' },
                      role: { type: Type.STRING, description: 'Optional role' },
                    },
                    required: ['name'],
                  },
                },
              },
            },
            expenses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: 'Expense title or merchant name' },
                  amount: { type: Type.NUMBER, description: 'Total amount' },
                  currency: { type: Type.STRING, description: 'Currency symbol' },
                  category: {
                    type: Type.STRING,
                    description: 'One of: Food & Drink, Groceries, Housing & Rent, Transportation, Utilities, Entertainment, Shopping, Travel, Healthcare, Other',
                  },
                  date: { type: Type.STRING, description: 'Date in YYYY-MM-DD format' },
                  payerName: { type: Type.STRING, description: 'Name of the payer' },
                  involvedMembers: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Names of members who split this item',
                  },
                  splitType: { type: Type.STRING, description: 'equal, exact, or percentage' },
                  notes: { type: Type.STRING, description: 'Additional details, tax/tip notes, or comments' },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING, description: 'Item name' },
                        price: { type: Type.NUMBER, description: 'Item price' },
                        quantity: { type: Type.NUMBER, description: 'Quantity' },
                      },
                      required: ['name', 'price'],
                    },
                  },
                },
                required: ['title', 'amount', 'category'],
              },
            },
          },
          required: ['detectedType', 'summary', 'expenses'],
        },
      },
    });

    const parsed = JSON.parse(response.text?.trim() || '{}');
    res.json(parsed);
  } catch (error: any) {
    console.error('Error extracting image data with Gemini:', error);
    res.status(500).json({ error: error?.message || 'Failed to extract data from image' });
  }
});

// 3. AI Budget & Expense Insights Advisor
app.post('/api/gemini/budget-advice', async (req, res) => {
  try {
    const { expenses, groupName, budgetLimit, currency } = req.body;
    const ai = getGeminiClient();

    const prompt = `Analyze this group's recent expenses for "${groupName || 'Group'}":
Total expenses count: ${expenses?.length || 0}
Monthly Budget Goal: ${currency || '$'}${budgetLimit || 'Not set'}
Expense list summary:
${JSON.stringify(expenses?.slice(0, 30) || [])}

Provide:
1. A concise overview of spending habits and major category drivers.
2. 3 concrete, friendly tips to save money or split more fairly.
3. An assessment of whether they are on track for their budget goal.
4. Any potential duplicate or unusual spending warnings.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: 'High-level financial overview' },
            topCategory: { type: Type.STRING, description: 'Highest expenditure category' },
            budgetStatus: { type: Type.STRING, description: 'On track / Approaching limit / Exceeded' },
            tips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 practical tips',
            },
            anomalies: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Unusual or high-ticket items noted',
            },
          },
          required: ['summary', 'topCategory', 'tips'],
        },
      },
    });

    const parsed = JSON.parse(response.text?.trim() || '{}');
    res.json(parsed);
  } catch (error: any) {
    console.error('Error generating budget advice:', error);
    res.status(500).json({ error: error?.message || 'Failed to generate budget advice' });
  }
});

// 4. AI Dispute Resolver / Fair Split Mediator
app.post('/api/gemini/resolve-dispute', async (req, res) => {
  try {
    const { disputeDescription, members, totalAmount } = req.body;
    const ai = getGeminiClient();

    const prompt = `You are FareShare's impartial dispute mediator.
Total bill amount: ${totalAmount || '$0'}
Members involved: ${JSON.stringify(members || [])}
User's situation description:
"${disputeDescription}"

Suggest the fairest mathematical breakdown with clear justification so everyone feels respected.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reasoning: { type: Type.STRING, description: 'Explanation of why this split is fair' },
            recommendation: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  memberName: { type: Type.STRING },
                  suggestedAmount: { type: Type.NUMBER },
                  basis: { type: Type.STRING },
                },
                required: ['memberName', 'suggestedAmount'],
              },
            },
            friendlyNote: { type: Type.STRING, description: 'A lighthearted closing note' },
          },
          required: ['reasoning', 'recommendation'],
        },
      },
    });

    const parsed = JSON.parse(response.text?.trim() || '{}');
    res.json(parsed);
  } catch (error: any) {
    console.error('Error mediating dispute:', error);
    res.status(500).json({ error: error?.message || 'Failed to mediate dispute' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'FareShare', timestamp: new Date().toISOString() });
});

// -------------------------------------------------------------
// Google OAuth 2.0 Authorization Code Flow (Popup + HttpOnly Session)
// -------------------------------------------------------------
const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const GOOGLE_PEOPLE_URL = 'https://people.googleapis.com/v1/people/me?personFields=phoneNumbers';

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

// Public Google OAuth 2.0 Web Client ID (client secret stays strictly in process.env)
const DEFAULT_GOOGLE_CLIENT_ID =
  '296680399218-739jt8lk5nc2juneg7e74g0kps6vs98k.apps.googleusercontent.com';

function getGoogleCredentials() {
  const envClientId = (process.env['GOOGLE_CLIENT_ID'] || '').trim();
  const clientId = isValidGoogleClientId(envClientId) ? envClientId : DEFAULT_GOOGLE_CLIENT_ID;
  const clientSecret = (process.env['GOOGLE_CLIENT_SECRET'] || '').trim();
  const hasValidClientId = isValidGoogleClientId(clientId);
  const hasValidClientSecret = isValidGoogleClientSecret(clientSecret);
  return {
    clientId,
    clientSecret,
    hasValidClientId,
    hasValidClientSecret,
    configured: hasValidClientId && hasValidClientSecret,
  };
}

app.get('/api/auth/google/config', (_req, res) => {
  const { configured, hasValidClientId, hasValidClientSecret } = getGoogleCredentials();
  res.json({
    configured,
    hasValidClientId,
    hasValidClientSecret,
    callbackUrl: getRedirectUri('/auth/callback'),
  });
});

app.get('/api/auth/google/url', (_req, res) => {
  const { clientId, configured, hasValidClientId, hasValidClientSecret } = getGoogleCredentials();
  const redirectUri = getRedirectUri('/auth/callback');

  if (!configured) {
    const missing: string[] = [];
    if (!hasValidClientId) missing.push('a valid GOOGLE_CLIENT_ID (*.apps.googleusercontent.com)');
    if (!hasValidClientSecret) missing.push('GOOGLE_CLIENT_SECRET');
    return res.status(400).json({
      error: `Google SSO is not configured yet. Please set ${missing.join(' and ')} in Settings > Secrets.`,
      callbackUrl: redirectUri,
    });
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile https://www.googleapis.com/auth/user.phonenumbers.read',
    include_granted_scopes: 'true',
    state,
    prompt: 'select_account',
  });

  return res.json({
    url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}`,
    clientNonce: nonce,
    callbackUrl: redirectUri,
  });
});

// OAuth popup callback handler - register BOTH with and without trailing slash
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonceCookie = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error) {
    res.status(400).type('html').send(renderOAuthCallbackHtml(false, `Google sign-in denied (${error})`));
    return;
  }

  const stateEntry = consumeOAuthStateForCallback(state);
  if (!code || !stateEntry) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'OAuth session expired. Please try signing in again.'));
    return;
  }

  const { clientId, clientSecret, configured } = getGoogleCredentials();
  if (!configured) {
    res.status(400).type('html').send(renderOAuthCallbackHtml(false, 'Google OAuth credentials are not configured.'));
    return;
  }

  try {
    const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json().catch(() => ({}))) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const userInfoResp = await fetch(GOOGLE_USERINFO_URL, {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });
    const profile = (await userInfoResp.json().catch(() => ({}))) as {
      sub?: string;
      email?: string;
      name?: string;
      picture?: string;
      email_verified?: boolean;
    };

    if (!userInfoResp.ok || !profile.email || !profile.sub) {
      throw new Error('Failed to retrieve Google account profile');
    }

    // Best-effort fetch of user's mobile phone number & country code from Google People API
    // Non-blocking so sign-in still succeeds if user has no phone listed or People API is disabled
    let phoneInfo: { phone?: string; phoneCountryCode?: string; phoneVerified?: boolean } = {};
    try {
      const peopleResp = await fetch(GOOGLE_PEOPLE_URL, {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      });
      if (peopleResp.ok) {
        const peopleData = (await peopleResp.json().catch(() => ({}))) as {
          phoneNumbers?: GooglePeoplePhoneNumber[];
        };
        phoneInfo = extractGooglePhoneInfo(peopleData.phoneNumbers);
      }
    } catch {
      // Gracefully ignore optional People API errors
    }

    const sessionUser = {
      email: profile.email,
      name: profile.name || profile.email.split('@')[0],
      avatar: profile.picture,
      emailVerified: Boolean(profile.email_verified),
      googleId: profile.sub,
      ...(phoneInfo.phone ? { phone: phoneInfo.phone } : {}),
      ...(phoneInfo.phoneCountryCode ? { phoneCountryCode: phoneInfo.phoneCountryCode } : {}),
      ...(phoneInfo.phoneVerified ? { phoneVerified: true } : {}),
    };

    // Persist Google user in server store & auto-claim any pending invites
    const upserted = upsertGoogleUser(sessionUser);
    if (upserted.affectedUserIds.length > 0) {
      broadcastToUsers(upserted.affectedUserIds, {
        type: 'db_sync',
        reason: 'member_joined',
        actorId: upserted.user.id,
        actorName: upserted.user.name,
        timestamp: new Date().toISOString(),
      });
    }

    // Bind completed sign-in to the initiating browser tab's clientNonce
    const handoffCode = storeCompletedOAuthHandoff(stateEntry.nonceHash, sessionUser);

    // Also set HttpOnly session cookie when browser allows unpartitioned cookies
    if (matchesStateNonceCookie(stateEntry.nonceHash, stateNonceCookie)) {
      const sessionId = createAuthSession(upserted.user.id);
      saveSessionUser(sessionId, sessionUser);
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    }

    res.type('html').send(renderOAuthCallbackHtml(true, undefined, handoffCode));
  } catch (err: any) {
    console.error('Google OAuth callback error:', err);
    // Return 500 (never 502/503/504 which AI Studio Nginx intercepts with warmup.html)
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, err?.message || 'Google sign-in failed'));
  }
});

// Complete Google sign-in from opener tab using its initiating clientNonce
app.post('/api/auth/google/exchange', authRateLimit, (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }
  const { clientNonce, handoffCode } = req.body || {};
  const googleProfile = consumeOAuthHandoff(
    typeof clientNonce === 'string' ? clientNonce : undefined,
    typeof handoffCode === 'string' ? handoffCode : undefined
  );
  if (!googleProfile) {
    return res.status(401).json({ authenticated: false, error: 'Invalid or expired sign-in handoff' });
  }

  const upserted = upsertGoogleUser(googleProfile);
  if (upserted.affectedUserIds.length > 0) {
    broadcastToUsers(upserted.affectedUserIds, {
      type: 'db_sync',
      reason: 'member_joined',
      actorId: upserted.user.id,
      actorName: upserted.user.name,
      timestamp: new Date().toISOString(),
    });
  }

  const sessionToken = issueSessionForUser(res, upserted.user.id);
  saveSessionUser(sessionToken, googleProfile);
  return res.json({
    authenticated: true,
    user: upserted.user,
    sessionToken,
    claimedCount: upserted.claimedCount,
  });
});

app.get('/api/auth/google/session', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.json({ authenticated: false });
  }
  const existingBearer = extractBearerToken(req);
  const existingCookie = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const sessionToken = existingBearer || existingCookie || issueSessionForUser(res, user.id);
  return res.json({ authenticated: true, user: toPublicUser(user), sessionToken });
});

app.post('/api/auth/google/logout', (req, res) => {
  if (req.headers.origin && !isAllowedRequestOrigin(req.headers.origin)) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }
  const bearer = extractBearerToken(req);
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteAuthSession(bearer);
  deleteAuthSession(sid);
  deleteSessionUser(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  return res.json({ ok: true });
});

function parseValidHttpUrl(rawUrl?: string): URL | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Reject placeholder values such as "Http", "http", "http://", "null", "undefined"
  if (/^(https?:\/?\/?)$/i.test(trimmed) || /^(http|https|null|undefined)$/i.test(trimmed)) {
    return null;
  }

  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
    const parsed = new URL(candidate);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname.includes('.') || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

// Send WhatsApp OTP via WAHA if configured
app.post('/api/auth/whatsapp/send-otp', async (req, res) => {
  const { phone, code } = req.body;
  if (!phone || !code) {
    return res.status(400).json({ error: 'Missing phone or code' });
  }

  const cleanPhone = phone.replace(/\D/g, '');
  const parsedWahaUrl = parseValidHttpUrl(process.env.WAHA_API_URL);

  if (parsedWahaUrl) {
    try {
      const endpoint = new URL('/api/sendText', parsedWahaUrl.origin).toString();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: `${cleanPhone}@c.us`,
          text: `Your FareShare verification code is: ${code}. Do not share this code with anyone.`,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!resp.ok) {
        return res.json({
          success: true,
          channel: 'simulated',
          message: `WAHA server returned HTTP ${resp.status}; code generated.`,
          simulated: true,
        });
      }

      const data = await resp.json().catch(() => ({}));
      return res.json({ success: true, channel: 'waha', data });
    } catch {
      return res.json({
        success: true,
        channel: 'simulated',
        message: 'WAHA server unreachable; verification code generated.',
        simulated: true,
      });
    }
  }

  return res.json({
    success: true,
    channel: 'simulated',
    message: 'WAHA_API_URL not configured; verification code generated.',
  });
});

// -------------------------------------------------------------
// Vite Middleware / Static Serving
// -------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FareShare server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
