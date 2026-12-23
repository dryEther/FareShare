import React, { useState, useEffect } from 'react';
import {
  User as UserIcon,
  X,
  Check,
  Globe,
  CreditCard,
  Sparkles,
  Trash2,
  Mail,
  Phone,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  KeyRound,
  AlertCircle,
  LogIn,
  UserPlus,
  Send,
  Smartphone,
  Lock,
} from 'lucide-react';
import { User as UserType } from '../../types';
import { StorageService, DEFAULT_USER } from '../../utils/storage';
import { SUPPORTED_CURRENCIES } from '../../utils/currency';
import { getAvatarGradient } from '../../utils/colors';

interface AuthModalProps {
  currentUser: UserType;
  onUserChange: (user: UserType) => void;
  onAccountCreated?: (
    newUser: UserType,
    syncInfo: { matchesFound: number; syncedGroupNames: string[] }
  ) => void;
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'create' | 'signin' | 'profile' | 'handles';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  currentUser,
  onUserChange,
  onAccountCreated,
  isOpen,
  onClose,
  initialTab = 'create',
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'signin' | 'profile' | 'handles'>(initialTab);

  // Profile / Handles editing state
  const [profileName, setProfileName] = useState(currentUser.name === 'User' ? '' : currentUser.name);
  const [profileEmail, setProfileEmail] = useState(currentUser.email);
  const [profilePhone, setProfilePhone] = useState(currentUser.phone || '');
  const [preferredCurrency, setPreferredCurrency] = useState(currentUser.preferredCurrency || '$');
  const [venmo, setVenmo] = useState(currentUser.paymentHandles?.venmo || '');
  const [zelle, setZelle] = useState(currentUser.paymentHandles?.zelle || '');
  const [paypal, setPaypal] = useState(currentUser.paymentHandles?.paypal || '');
  const [cashapp, setCashapp] = useState(currentUser.paymentHandles?.cashapp || '');
  const [upi, setUpi] = useState(currentUser.paymentHandles?.upi || '');
  const [feedback, setFeedback] = useState('');

  // CREATE ACCOUNT WITH VERIFICATION STATE
  const [createStep, setCreateStep] = useState<'form' | 'verify' | 'success'>('form');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newCurrency, setNewCurrency] = useState('$');

  // Verification codes (simulated server-issued OTPs)
  const [generatedEmailOtp, setGeneratedEmailOtp] = useState('');
  const [generatedPhoneOtp, setGeneratedPhoneOtp] = useState('');
  const [enteredEmailOtp, setEnteredEmailOtp] = useState('');
  const [enteredPhoneOtp, setEnteredPhoneOtp] = useState('');
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [emailOtpError, setEmailOtpError] = useState('');
  const [phoneOtpError, setPhoneOtpError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Result of invite syncing
  const [syncInfo, setSyncInfo] = useState<{ matchesFound: number; syncedGroupNames: string[] }>({
    matchesFound: 0,
    syncedGroupNames: [],
  });

  // Saved accounts for fast persona / account switching
  const [savedAccounts, setSavedAccounts] = useState<UserType[]>(() =>
    StorageService.getSavedAccounts()
  );

  // Resend timer countdown
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  if (!isOpen) return null;

  const isUserFullyVerified = Boolean(
    currentUser.id &&
    currentUser.id !== 'usr_me' &&
    currentUser.emailVerified &&
    currentUser.phoneVerified
  );

  // Generate 6-digit random codes
  const generateCodes = () => {
    const emailCode = Math.floor(100000 + Math.random() * 900000).toString();
    const phoneCode = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedEmailOtp(emailCode);
    setGeneratedPhoneOtp(phoneCode);
    return { emailCode, phoneCode };
  };

  // Step 1: Submit Form -> Transition to Verification Step
  const handleStartVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      alert('Please enter your full name.');
      return;
    }
    if (!newEmail.trim() || !newEmail.includes('@')) {
      alert('Please enter a valid email address.');
      return;
    }
    const cleanPhone = newPhone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 7) {
      alert('Please enter a valid mobile number with at least 7 digits.');
      return;
    }

    generateCodes();
    setIsEmailVerified(false);
    setIsPhoneVerified(false);
    setEnteredEmailOtp('');
    setEnteredPhoneOtp('');
    setEmailOtpError('');
    setPhoneOtpError('');
    setResendCooldown(30);
    setCreateStep('verify');
  };

  // Resend Verification Codes
  const handleResendCodes = () => {
    if (resendCooldown > 0) return;
    const { emailCode, phoneCode } = generateCodes();
    setResendCooldown(30);
    setEmailOtpError('');
    setPhoneOtpError('');
    setFeedback(`New verification codes sent to ${newEmail} and ${newPhone}!`);
    setTimeout(() => setFeedback(''), 3000);
  };

  // Verify Email Code
  const handleVerifyEmail = () => {
    if (!enteredEmailOtp.trim()) {
      setEmailOtpError('Please enter the 6-digit email code.');
      return;
    }
    if (enteredEmailOtp.trim() === generatedEmailOtp) {
      setIsEmailVerified(true);
      setEmailOtpError('');
    } else {
      setEmailOtpError('Incorrect code. Please check the simulated email notice above.');
    }
  };

  // Verify Phone Code
  const handleVerifyPhone = () => {
    if (!enteredPhoneOtp.trim()) {
      setPhoneOtpError('Please enter the 6-digit SMS code.');
      return;
    }
    if (enteredPhoneOtp.trim() === generatedPhoneOtp) {
      setIsPhoneVerified(true);
      setPhoneOtpError('');
    } else {
      setPhoneOtpError('Incorrect code. Please check the simulated SMS notice above.');
    }
  };

  // Quick Demo Autofill Helper
  const handleAutofillBoth = () => {
    setEnteredEmailOtp(generatedEmailOtp);
    setEnteredPhoneOtp(generatedPhoneOtp);
    setIsEmailVerified(true);
    setIsPhoneVerified(true);
    setEmailOtpError('');
    setPhoneOtpError('');
  };

  // Finalize Account Creation
  const handleCompleteAccountCreation = () => {
    if (!isEmailVerified || !isPhoneVerified) {
      alert('Both Email and Mobile number must be verified to create your account.');
      return;
    }

    const newUser: UserType = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: newName.trim(),
      email: newEmail.trim().toLowerCase(),
      phone: newPhone.trim(),
      emailVerified: true,
      phoneVerified: true,
      createdAt: new Date().toISOString(),
      preferredCurrency: newCurrency,
      paymentHandles: {
        venmo: venmo.trim() || undefined,
        zelle: zelle.trim() || undefined,
        paypal: paypal.trim() || undefined,
        cashapp: cashapp.trim() || undefined,
        upi: upi.trim() || undefined,
      },
    };

    // 1. Save user to accounts list
    StorageService.saveAccount(newUser);
    StorageService.setCurrentUser(newUser);

    // 2. Perform automatic invite synchronization:
    // Matches any previously invited contacts with this email or phone, linking their groups and expenses!
    const syncResult = StorageService.syncNewAccountWithInvites(newUser);
    setSyncInfo({
      matchesFound: syncResult.matchesFound,
      syncedGroupNames: syncResult.syncedGroupNames,
    });

    onUserChange(newUser);
    onAccountCreated?.(newUser, {
      matchesFound: syncResult.matchesFound,
      syncedGroupNames: syncResult.syncedGroupNames,
    });

    setSavedAccounts(StorageService.getSavedAccounts());
    setCreateStep('success');
  };

  // Switch to an existing saved account
  const handleSwitchAccount = (account: UserType) => {
    StorageService.setCurrentUser(account);
    onUserChange(account);
    setFeedback(`Switched account to ${account.name}!`);
    setTimeout(() => {
      setFeedback('');
      onClose();
    }, 700);
  };

  // Save current profile changes
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserType = {
      ...currentUser,
      name: profileName.trim() || 'You',
      email: profileEmail.trim(),
      phone: profilePhone.trim() || undefined,
      preferredCurrency,
      paymentHandles: {
        venmo: venmo.trim() || undefined,
        zelle: zelle.trim() || undefined,
        paypal: paypal.trim() || undefined,
        cashapp: cashapp.trim() || undefined,
        upi: upi.trim() || undefined,
      },
    };
    onUserChange(updated);
    StorageService.setCurrentUser(updated);
    StorageService.saveAccount(updated);
    setFeedback('Profile & payment handles saved!');
    setTimeout(() => {
      setFeedback('');
      onClose();
    }, 800);
  };

  const handleClearAllData = () => {
    if (
      window.confirm(
        'Are you sure you want to clear all stored groups, expenses, and settings? This cannot be undone.'
      )
    ) {
      StorageService.clearAllData();
      onUserChange(DEFAULT_USER);
      setFeedback('All local data cleared!');
      setTimeout(() => {
        window.location.reload();
      }, 600);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-t-[32px] sm:rounded-3xl bg-white dark:bg-slate-900 border border-black/[0.06] dark:border-white/[0.08] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] transition-colors duration-200">
        {/* Mobile grab handle */}
        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mt-3 sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-full bg-gradient-to-tr ${getAvatarGradient(
                currentUser.name
              )} flex items-center justify-center text-white font-bold text-base shadow-xs`}
            >
              {(currentUser.name || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-tight">
                  {currentUser.name || 'Account'}
                </h3>
                {currentUser.emailVerified && currentUser.phoneVerified && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 truncate max-w-[240px]">
                {currentUser.email || currentUser.phone || 'Guest Profile'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            title="Close"
            className="w-9 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Control Tabs */}
        <div className="p-3 border-b border-black/[0.04] dark:border-white/[0.06]">
          <div className="p-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('create');
                setCreateStep('form');
              }}
              aria-label="Create Account"
              title="Create Account"
              className={`min-h-[38px] py-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                activeTab === 'create'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserPlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('signin')}
              aria-label="Switch Account"
              title="Switch Account"
              className={`min-h-[38px] py-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                activeTab === 'signin'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LogIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Profile Details"
              title="Profile Details"
              className={`min-h-[38px] py-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                activeTab === 'profile'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('handles')}
              aria-label="Payment Handles"
              title="Payment Handles"
              className={`min-h-[38px] py-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                activeTab === 'handles'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CreditCard className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {feedback && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-400 text-xs font-medium animate-in fade-in">
              <Check className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* TAB 1: CREATE ACCOUNT WITH DUAL VERIFICATION */}
          {activeTab === 'create' && (
            <div>
              {/* SUBSTEP 1: DETAILS FORM */}
              {createStep === 'form' && (
                <form onSubmit={handleStartVerification} className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-950 dark:text-emerald-200 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Two-Factor Mobile & Email Verification</p>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Both your email address and mobile number will be verified with real-time OTP security codes during sign up. When created, any expenses or groups you were invited to will sync automatically!
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="e.g. Maya Lin"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Email Address (for Verification Code) *
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          placeholder="maya@example.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Mobile Number (for SMS Verification Code) *
                      </label>
                      <div className="relative">
                        <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          required
                          value={newPhone}
                          onChange={(e) => setNewPhone(e.target.value)}
                          placeholder="+1 (555) 234-5678"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Used to verify your identity and auto-link group expenses added with your phone number.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Password (Optional)
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Currency
                        </label>
                        <select
                          value={newCurrency}
                          onChange={(e) => setNewCurrency(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
                        >
                          {SUPPORTED_CURRENCIES.map((c) => (
                            <option key={c.code} value={c.symbol}>
                              {c.symbol} ({c.code})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    aria-label="Send Verification Codes"
                    title="Send Verification Codes"
                    className="w-full min-h-[44px] py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition cursor-pointer flex items-center justify-center"
                  >
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </form>
              )}

              {/* SUBSTEP 2: DUAL OTP VERIFICATION */}
              {createStep === 'verify' && (
                <div className="space-y-4 animate-in fade-in duration-200">
                  {/* Live Simulation Notice Box */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-indigo-500/15 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300 tracking-wider flex items-center gap-1.5">
                        <Send className="w-3.5 h-3.5" />
                        Live Security Dispatch
                      </span>
                      <button
                        type="button"
                        onClick={handleAutofillBoth}
                        aria-label="Quick Autofill Both Codes"
                        title="Quick Autofill Both Codes"
                        className="w-8 h-8 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between">
                        <div className="min-w-0">
                          <p className="text-[10px] text-slate-400 truncate">Email to {newEmail}:</p>
                          <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                            {generatedEmailOtp}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEnteredEmailOtp(generatedEmailOtp);
                            setIsEmailVerified(true);
                            setEmailOtpError('');
                          }}
                          aria-label="Use Email Verification Code"
                          title="Use Code"
                          className="w-8 h-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition cursor-pointer shrink-0"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between">
                        <div className="min-w-0">
                          <p className="text-[10px] text-slate-400 truncate">SMS to {newPhone}:</p>
                          <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                            {generatedPhoneOtp}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEnteredPhoneOtp(generatedPhoneOtp);
                            setIsPhoneVerified(true);
                            setPhoneOtpError('');
                          }}
                          aria-label="Use SMS Verification Code"
                          title="Use Code"
                          className="w-8 h-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition cursor-pointer shrink-0"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Card 1: Email Code Verification */}
                  <div className={`p-4 rounded-2xl border transition ${
                    isEmailVerified
                      ? 'bg-emerald-500/5 border-emerald-500/30'
                      : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/[0.08] dark:border-white/[0.08]'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Email Verification Code</span>
                      </label>
                      {isEmailVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400">Sent to {newEmail}</span>
                      )}
                    </div>

                    {!isEmailVerified ? (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="Enter 6-digit code"
                            value={enteredEmailOtp}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '');
                              setEnteredEmailOtp(val);
                              if (val.length === 6 && val === generatedEmailOtp) {
                                setIsEmailVerified(true);
                                setEmailOtpError('');
                              }
                            }}
                            className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.1] dark:border-white/[0.1] text-xs sm:text-sm font-mono tracking-widest text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                          />
                          <button
                            type="button"
                            onClick={handleVerifyEmail}
                            aria-label="Verify Email Code"
                            title="Verify Email Code"
                            className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 text-white flex items-center justify-center transition cursor-pointer shrink-0"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                        {emailOtpError && (
                          <p className="text-[11px] text-rose-500 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            {emailOtpError}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                        ✓ Email address successfully verified ({newEmail})
                      </p>
                    )}
                  </div>

                  {/* Card 2: Mobile SMS Code Verification */}
                  <div className={`p-4 rounded-2xl border transition ${
                    isPhoneVerified
                      ? 'bg-emerald-500/5 border-emerald-500/30'
                      : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/[0.08] dark:border-white/[0.08]'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Mobile SMS Code</span>
                      </label>
                      {isPhoneVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400">Sent to {newPhone}</span>
                      )}
                    </div>

                    {!isPhoneVerified ? (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="Enter 6-digit code"
                            value={enteredPhoneOtp}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '');
                              setEnteredPhoneOtp(val);
                              if (val.length === 6 && val === generatedPhoneOtp) {
                                setIsPhoneVerified(true);
                                setPhoneOtpError('');
                              }
                            }}
                            className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-black/[0.1] dark:border-white/[0.1] text-xs sm:text-sm font-mono tracking-widest text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                          />
                          <button
                            type="button"
                            onClick={handleVerifyPhone}
                            aria-label="Verify SMS Code"
                            title="Verify SMS Code"
                            className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 text-white flex items-center justify-center transition cursor-pointer shrink-0"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                        {phoneOtpError && (
                          <p className="text-[11px] text-rose-500 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            {phoneOtpError}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                        ✓ Mobile number successfully verified ({newPhone})
                      </p>
                    )}
                  </div>

                  {/* Resend & Back Row */}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setCreateStep('form')}
                      aria-label="Change contact info"
                      title="Change contact info"
                      className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleResendCodes}
                      disabled={resendCooldown > 0}
                      aria-label={resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Verification Codes'}
                      title={resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Verification Codes'}
                      className="w-9 h-9 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 disabled:opacity-40 flex items-center justify-center transition cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Final Action Button */}
                  <button
                    type="button"
                    onClick={handleCompleteAccountCreation}
                    disabled={!isEmailVerified || !isPhoneVerified}
                    aria-label="Complete Account Creation & Sync"
                    title="Complete Account Creation & Sync"
                    className="w-full min-h-[44px] py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20 transition disabled:opacity-40 cursor-pointer flex items-center justify-center"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                  </button>
                </div>
              )}

              {/* SUBSTEP 3: SUCCESS & SYNC SUMMARY */}
              {createStep === 'success' && (
                <div className="text-center py-6 space-y-4 animate-in zoom-in-95 duration-200">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Account Verified & Created!
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Welcome, <span className="font-semibold text-slate-800 dark:text-slate-200">{newName}</span>. Both your email and mobile are authenticated.
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-2">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-500/20">
                      <Check className="w-3.5 h-3.5" /> Email: {newEmail}
                    </span>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-500/20">
                      <Check className="w-3.5 h-3.5" /> Phone: {newPhone}
                    </span>
                  </div>

                  {syncInfo.matchesFound > 0 ? (
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-left space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        <Sparkles className="w-4 h-4" />
                        <span>Automatic Ledger Sync Active!</span>
                      </div>
                      <p className="text-xs text-emerald-950 dark:text-emerald-200">
                        We found <span className="font-bold">{syncInfo.matchesFound} existing group/expense invite(s)</span> associated with this contact info ({syncInfo.syncedGroupNames.join(', ') || 'groups'}). They have been automatically synced to your new account.
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      You are ready to create your first group, invite friends, and split expenses seamlessly!
                    </p>
                  )}

                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNewName('');
                        setNewEmail('');
                        setNewPhone('');
                        setNewPassword('');
                        setIsEmailVerified(false);
                        setIsPhoneVerified(false);
                        setEnteredEmailOtp('');
                        setEnteredPhoneOtp('');
                        setCreateStep('form');
                      }}
                      aria-label="Create Another Account"
                      title="Create Another Account"
                      className="min-h-[44px] flex-1 py-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-200 transition cursor-pointer flex items-center justify-center"
                    >
                      <UserPlus className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Enter FareShare Dashboard"
                      title="Enter FareShare Dashboard"
                      className="min-h-[44px] flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition cursor-pointer flex items-center justify-center"
                    >
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SWITCH ACCOUNTS */}
          {activeTab === 'signin' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-1">
                  Saved Accounts on this Device
                </h4>
                <p className="text-[11px] text-slate-400">
                  Select a verified profile to switch your active persona instantly.
                </p>
              </div>

              <div className="space-y-2">
                {savedAccounts.length > 0 ? (
                  savedAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      onClick={() => handleSwitchAccount(acc)}
                      className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition ${
                        acc.id === currentUser.id
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : 'bg-black/[0.02] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-full bg-gradient-to-tr ${getAvatarGradient(
                            acc.name
                          )} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                        >
                          {acc.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {acc.name} {acc.id === currentUser.id ? '(Active)' : ''}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {acc.email || acc.phone || 'Local Profile'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {acc.emailVerified && acc.phoneVerified && (
                          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                            Verified
                          </span>
                        )}
                        <span className="text-xs text-slate-400">→</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.04] text-center text-xs text-slate-400">
                    No other saved accounts. Click "Create" to make a new verified account.
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('create');
                  setCreateStep('form');
                }}
                aria-label="Create Another Account with Verification"
                title="Create Another Account with Verification"
                className="w-full min-h-[42px] py-2.5 rounded-xl border border-dashed border-black/20 dark:border-white/20 text-slate-600 dark:text-slate-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition cursor-pointer flex items-center justify-center"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB 3: PROFILE DETAILS & VERIFICATION STATUS */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              {/* Verification Status Cards */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Email Status</span>
                    {currentUser.emailVerified ? (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                        <Check className="w-3 h-3" /> Verified
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-500">Unverified</span>
                    )}
                  </div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {currentUser.email || 'No email attached'}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.06] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Mobile Status</span>
                    {currentUser.phoneVerified ? (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                        <Check className="w-3 h-3" /> Verified
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-500">Unverified</span>
                    )}
                  </div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {currentUser.phone || 'No mobile attached'}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    placeholder="Your name"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    placeholder="you@example.com"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    placeholder="+1 (555) 000-0000"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-black/[0.05] dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={handleClearAllData}
                  aria-label="Clear All Stored Data"
                  title="Clear All Stored Data"
                  className="w-11 h-11 flex items-center justify-center rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  aria-label="Save Profile Updates"
                  title="Save Profile Updates"
                  className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer flex items-center justify-center"
                >
                  <Check className="w-5 h-5" />
                </button>
              </div>
            </form>
          )}

          {/* TAB 4: PAYMENT HANDLES */}
          {activeTab === 'handles' && (
            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <p className="text-slate-500 dark:text-slate-400">
                Your payment handles will be displayed to group members during Settle Up and payment nudges.
              </p>

              <div>
                <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">
                  Preferred Currency
                </label>
                <select
                  value={preferredCurrency}
                  onChange={(e) => setPreferredCurrency(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  {SUPPORTED_CURRENCIES.map((curr) => (
                    <option key={curr.code} value={curr.symbol}>
                      {curr.symbol} ({curr.name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">
                  Venmo Username
                </label>
                <div className="flex items-center rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 focus-within:border-emerald-500">
                  <span className="text-slate-400 font-bold mr-1">@</span>
                  <input
                    type="text"
                    value={venmo}
                    onChange={(e) => setVenmo(e.target.value)}
                    className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                    placeholder="your-handle"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">
                  Zelle (Phone or Email)
                </label>
                <input
                  type="text"
                  value={zelle}
                  onChange={(e) => setZelle(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  placeholder="phone or email"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">
                    Cash App ($tag)
                  </label>
                  <input
                    type="text"
                    value={cashapp}
                    onChange={(e) => setCashapp(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    placeholder="cashtag"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">
                    UPI ID (India)
                  </label>
                  <input
                    type="text"
                    value={upi}
                    onChange={(e) => setUpi(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    placeholder="username@bank"
                  />
                </div>
              </div>

              <button
                type="submit"
                aria-label="Save Payment Handles"
                title="Save Payment Handles"
                className="w-full mt-2 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer flex items-center justify-center"
              >
                <Check className="w-5 h-5" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
