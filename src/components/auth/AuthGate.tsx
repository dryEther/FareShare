import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  LogIn,
  UserPlus,
  Check,
  Copy,
  RotateCw,
} from 'lucide-react';
import { User as UserType } from '../../types';
import { StorageService } from '../../utils/storage';
import { CloudSyncService, setSessionToken } from '../../utils/cloudSync';
import { SUPPORTED_CURRENCIES } from '../../utils/currency';
import { ThemeToggle } from '../common/ThemeToggle';
import { FareShareLogo } from '../common/FareShareLogo';

const GoogleIcon = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
    />
  </svg>
);

interface GoogleConfig {
  configured: boolean;
  hasValidClientId: boolean;
  hasValidClientSecret: boolean;
  callbackUrl: string;
}

interface AuthGateProps {
  onAuthenticated: (user: UserType) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');

  // Sign in form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [currency, setCurrency] = useState('$');

  // Status & feedback
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Google SSO state
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showGoogleConfigNotice, setShowGoogleConfigNotice] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [googleConfig, setGoogleConfig] = useState<GoogleConfig | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const clientNonceRef = useRef<string | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const completeServerUserAuth = useCallback(
    (serverUser: UserType, claimedCount = 0) => {
      const cleanEmail = serverUser.email.trim().toLowerCase();
      const existing = StorageService.getSavedAccounts().find(
        (a) => a.id === serverUser.id || a.email.toLowerCase() === cleanEmail
      );

      const mergedUser: UserType = {
        ...existing,
        ...serverUser,
        id: serverUser.id, // Always adopt canonical server user ID
        email: cleanEmail,
        name: serverUser.name || existing?.name || cleanEmail.split('@')[0],
        preferredCurrency: serverUser.preferredCurrency || existing?.preferredCurrency || currency,
        phone: serverUser.phone || existing?.phone,
        phoneCountryCode: serverUser.phoneCountryCode || existing?.phoneCountryCode,
        avatar: serverUser.hasCustomAvatar
          ? serverUser.avatar
          : serverUser.avatar || existing?.avatar,
      };

      StorageService.setCurrentUser(mergedUser);
      StorageService.saveAccount(mergedUser);
      StorageService.syncNewAccountWithInvites(mergedUser);
      setFeedback(
        claimedCount > 0
          ? `Signed in as ${mergedUser.name} · linked ${claimedCount} shared invite${claimedCount === 1 ? '' : 's'}`
          : `Signed in as ${mergedUser.name}`
      );
      setTimeout(() => onAuthenticated(mergedUser), 180);
    },
    [currency, onAuthenticated]
  );

  const finalizeGoogleSession = useCallback(
    async (handoffCode?: string): Promise<boolean> => {
      const clientNonce = clientNonceRef.current;

      // 1. Primary: exchange initiating clientNonce (+ handoffCode if received via postMessage)
      if (clientNonce) {
        try {
          const res = await fetch('/api/auth/google/exchange', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ clientNonce, handoffCode }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.authenticated && data.user?.email) {
              clientNonceRef.current = null;
              if (typeof data.sessionToken === 'string') {
                setSessionToken(data.sessionToken);
              }
              completeServerUserAuth(data.user as UserType, data.claimedCount || 0);
              return true;
            }
          }
        } catch {
          // fall through to cookie session check
        }
      }

      // 2. Fallback: check HttpOnly session cookie
      try {
        const res = await fetch('/api/auth/google/session', {
          credentials: 'include',
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (data.authenticated && data.user?.email) {
          clientNonceRef.current = null;
          if (typeof data.sessionToken === 'string') {
            setSessionToken(data.sessionToken);
          }
          completeServerUserAuth(data.user as UserType, data.claimedCount || 0);
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [completeServerUserAuth]
  );

  useEffect(() => {
    fetch('/api/auth/google/config', { credentials: 'include' })
      .then((r) => r.json())
      .then((cfg: GoogleConfig) => setGoogleConfig(cfg))
      .catch(() => {});

    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        const ok = await finalizeGoogleSession(
          typeof event.data.handoffCode === 'string' ? event.data.handoffCode : undefined
        );
        setGoogleLoading(false);
        if (!ok) {
          setError('Google sign-in session could not be verified. Please try again.');
        }
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        clientNonceRef.current = null;
        setGoogleLoading(false);
        setError(event.data.error || 'Google sign-in failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [stopPolling, finalizeGoogleSession]);

  const handleGoogleSSO = async () => {
    setError('');
    setFeedback('');

    if (!googleConfig?.configured) {
      setShowGoogleConfigNotice(true);
      return;
    }

    setGoogleLoading(true);
    try {
      const res = await fetch('/api/auth/google/url', { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setShowGoogleConfigNotice(true);
        setError(data.error || 'Google SSO is not configured.');
        setGoogleLoading(false);
        return;
      }

      clientNonceRef.current = typeof data.clientNonce === 'string' ? data.clientNonce : null;

      const width = 520;
      const height = 640;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      const popup = window.open(
        data.url,
        'fareshare_google_sso',
        `width=${width},height=${height},left=${left},top=${top}`
      );

      if (!popup) {
        clientNonceRef.current = null;
        setError('Pop-up blocked by browser. Please allow pop-ups for Google Sign-In.');
        setGoogleLoading(false);
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        // Re-check via clientNonce exchange or session cookie in case COOP severed window.opener
        await finalizeGoogleSession();
        clientNonceRef.current = null;
        setGoogleLoading(false);
      }, 500);
    } catch (err: any) {
      clientNonceRef.current = null;
      setError('Failed to start Google Sign-In: ' + (err?.message || 'Network error'));
      setGoogleLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const result = await CloudSyncService.login({
        email: cleanEmail,
        password: loginPassword,
      });

      if (result.ok && result.user) {
        completeServerUserAuth(result.user, result.claimedCount || 0);
        return;
      }

      // Offline standalone fallback if server cannot be reached
      if (result.offline) {
        const accounts = StorageService.getSavedAccounts();
        const match = accounts.find((a) => a.email.toLowerCase() === cleanEmail);
        if (match && StorageService.verifyPassword(match.email, loginPassword)) {
          StorageService.setCurrentUser(match);
          setFeedback(`Signed in offline as ${match.name}`);
          setTimeout(() => onAuthenticated(match), 150);
          return;
        }
      }

      setError(result.error || 'Incorrect email or password. Please try again.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const result = await CloudSyncService.register({
        name: name.trim(),
        email: cleanEmail,
        password,
        preferredCurrency: currency,
      });

      if (result.ok && result.user) {
        completeServerUserAuth(result.user, result.claimedCount || 0);
        return;
      }

      // Offline standalone fallback if server cannot be reached
      if (result.offline) {
        const existing = StorageService.getSavedAccounts().find(
          (a) => a.email.toLowerCase() === cleanEmail
        );
        if (existing) {
          setError('An account with this email already exists on this device.');
          return;
        }
        const newUser: UserType = {
          id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name: name.trim(),
          email: cleanEmail,
          emailVerified: false,
          phoneVerified: false,
          preferredCurrency: currency,
          authProvider: 'password',
          createdAt: new Date().toISOString(),
        };
        StorageService.saveAccount(newUser);
        StorageService.setCurrentUser(newUser);
        StorageService.syncNewAccountWithInvites(newUser);
        setFeedback(`Welcome to FareShare, ${newUser.name}`);
        setTimeout(() => onAuthenticated(newUser), 150);
        return;
      }

      setError(result.error || 'Unable to create account.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const displayCallbackUrl = `${window.location.origin}/auth/callback`;

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(displayCallbackUrl);
      setCopiedCallback(true);
      setTimeout(() => setCopiedCallback(false), 2000);
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#f5f6f8] dark:bg-[#090b10] text-slate-900 dark:text-slate-100 relative overflow-x-hidden flex flex-col justify-between p-4 sm:p-6 transition-colors duration-200">
      {/* Whisper-soft radial wash behind auth card */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full bg-teal-400/[0.09] dark:bg-teal-400/[0.06] blur-3xl"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full px-1 sm:px-2 lg:px-4 flex items-center justify-between py-2">
        <div className="flex items-center gap-2.5">
          <FareShareLogo size="md" />
          <span className="font-semibold text-base tracking-tight text-slate-900 dark:text-white">
            FareShare
          </span>
        </div>
        <ThemeToggle showLabel />
      </header>

      {/* Centered Auth Card */}
      <main className="relative z-10 w-full max-w-md mx-auto my-auto py-6">
        <div className="surface-hero rounded-[28px]">
          <div className="p-6 sm:p-8 space-y-6">
            {/* Headline */}
            <div className="space-y-1.5 text-center">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                {tab === 'signin' ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {tab === 'signin'
                  ? 'Sign in to manage shared expenses and balances.'
                  : 'Start splitting bills cleanly with friends and groups.'}
              </p>
            </div>

            {/* 2-Tab Recessed Segmented Control: Sign In / Register */}
            <div className="grid grid-cols-2 p-1 rounded-2xl surface-recessed gap-1">
              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setError('');
                  setFeedback('');
                  setShowGoogleConfigNotice(false);
                }}
                aria-label="Sign In"
                title="Sign In"
                className={`min-h-[42px] rounded-xl transition cursor-pointer flex items-center justify-center ${
                  tab === 'signin'
                    ? 'segment-active'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <LogIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setError('');
                  setFeedback('');
                  setShowGoogleConfigNotice(false);
                }}
                aria-label="Register"
                title="Register"
                className={`min-h-[42px] rounded-xl transition cursor-pointer flex items-center justify-center ${
                  tab === 'signup'
                    ? 'segment-active'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>

            {/* Status Banners */}
            {feedback && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-[#047857] dark:text-[#34d399] text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-[#be123c] dark:text-[#fb7185] text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Google SSO Primary Icon Button */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGoogleSSO}
                disabled={googleLoading}
                aria-label="Continue with Google"
                title="Continue with Google"
                className="w-full min-h-[46px] rounded-2xl btn-secondary flex items-center justify-center cursor-pointer transition tactile-press disabled:opacity-60"
              >
                {googleLoading ? (
                  <RotateCw className="w-5 h-5 animate-spin text-slate-400" />
                ) : (
                  <GoogleIcon />
                )}
              </button>

              {showGoogleConfigNotice && (
                <div className="p-3.5 rounded-2xl bg-[#f8f9fb] dark:bg-white/[0.03] border border-slate-900/[0.07] dark:border-white/[0.08] space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Google OAuth secrets required
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Set valid{' '}
                    <span className="font-mono text-slate-700 dark:text-slate-200">
                      GOOGLE_CLIENT_ID
                    </span>
                    {googleConfig && !googleConfig.hasValidClientId ? ' (missing or invalid)' : ''}{' '}
                    and{' '}
                    <span className="font-mono text-slate-700 dark:text-slate-200">
                      GOOGLE_CLIENT_SECRET
                    </span>
                    {googleConfig && !googleConfig.hasValidClientSecret ? ' (missing)' : ''} in{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Settings &gt; Secrets
                    </span>
                    , and register this Authorized Redirect URI in Google Cloud Console:
                  </p>
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-black/30 border border-slate-900/[0.08] dark:border-white/[0.08]">
                    <span className="font-mono text-[11px] truncate flex-1 text-slate-700 dark:text-slate-300">
                      {displayCallbackUrl}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCallback}
                      aria-label={copiedCallback ? 'Copied callback URI' : 'Copy callback URI'}
                      title={copiedCallback ? 'Copied' : 'Copy URI'}
                      className="w-8 h-8 rounded-lg btn-secondary flex items-center justify-center cursor-pointer shrink-0"
                    >
                      {copiedCallback ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Hairline Divider */}
            <div className="relative flex items-center">
              <div className="flex-1 border-t border-slate-900/[0.07] dark:border-white/[0.08]" />
              <span className="px-3 text-[11px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                or with email
              </span>
              <div className="flex-1 border-t border-slate-900/[0.07] dark:border-white/[0.08]" />
            </div>

            {/* SIGN IN FORM */}
            {tab === 'signin' && (
              <form onSubmit={handleEmailSignIn} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20 focus:border-[#0d7a72]/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20 focus:border-[#0d7a72]/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      title={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  aria-label="Sign In"
                  title="Sign In"
                  className="w-full min-h-[48px] rounded-2xl accent-bg tactile-press cursor-pointer flex items-center justify-center mt-1 disabled:opacity-60"
                >
                  {authSubmitting ? (
                    <RotateCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <ArrowRight className="w-5 h-5" />
                  )}
                </button>
              </form>
            )}

            {/* REGISTER FORM */}
            {tab === 'signup' && (
              <form onSubmit={handleEmailSignUp} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20 focus:border-[#0d7a72]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20 focus:border-[#0d7a72]/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="6+ characters"
                        className="w-full min-h-[44px] pl-10 pr-9 py-2.5 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20 focus:border-[#0d7a72]/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        title={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full min-h-[44px] px-2.5 py-2.5 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20 cursor-pointer"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.symbol}>
                          {c.symbol} {c.code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  aria-label="Create Account"
                  title="Create Account"
                  className="w-full min-h-[48px] rounded-2xl accent-bg tactile-press cursor-pointer flex items-center justify-center mt-1 disabled:opacity-60"
                >
                  {authSubmitting ? (
                    <RotateCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <ArrowRight className="w-5 h-5" />
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 text-center py-2 text-[11px] text-slate-400 dark:text-slate-500">
        End-to-end encrypted group ledgers · Private by default
      </footer>
    </div>
  );
};
