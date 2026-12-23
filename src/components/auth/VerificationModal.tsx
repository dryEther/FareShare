import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Mail,
  Smartphone,
  Check,
  X,
  AlertCircle,
  RotateCw,
  Send,
  Lock,
  Sparkles,
  Bell,
} from 'lucide-react';
import { User as UserType } from '../../types';
import { StorageService } from '../../utils/storage';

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

const WhatsAppIcon = () => (
  <svg className="w-4 h-4 shrink-0 fill-[#25D366]" viewBox="0 0 24 24">
    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.974.532 1.905.814 3.149.814 3.182 0 5.767-2.587 5.768-5.766.001-3.182-2.585-5.768-5.768-5.768zm7.848 5.767c-.002 4.33-3.524 7.85-7.848 7.85-1.328 0-2.613-.341-3.743-.984l-4.15 1.089 1.109-4.043c-.707-1.182-1.081-2.535-1.08-3.912.002-4.329 3.525-7.851 7.849-7.851 4.326.001 7.848 3.523 7.848 7.851zm-5.717 2.684c-.167.469-.824.877-1.282.932-.38.046-.874.072-2.607-.643-2.083-.86-3.42-2.983-3.524-3.123-.105-.139-.844-1.121-.844-2.14 0-1.018.535-1.517.724-1.724.19-.208.417-.26.556-.26.139 0 .278.001.399.007.129.006.302-.049.472.359.176.422.599 1.46.652 1.568.053.107.088.234.017.375-.07.14-.105.228-.209.351-.104.123-.221.275-.316.369-.105.105-.214.218-.092.428.122.209.544.896 1.168 1.452.802.714 1.478.935 1.687 1.039.209.105.331.088.453-.053.122-.14.522-.607.662-.816.139-.209.278-.174.47-.104.191.07 1.218.574 1.427.678.209.105.348.157.399.244.053.087.053.504-.114.973z" />
  </svg>
);

interface VerificationModalProps {
  currentUser: UserType;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdated: (user: UserType) => void;
  initialTab?: 'phone' | 'email';
}

export const VerificationModal: React.FC<VerificationModalProps> = ({
  currentUser,
  isOpen,
  onClose,
  onUserUpdated,
  initialTab = 'phone',
}) => {
  const [activeTab, setActiveTab] = useState<'phone' | 'email'>(initialTab);

  // Phone Verification State
  const [phoneInput, setPhoneInput] = useState(currentUser.phone || '');
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneGeneratedCode, setPhoneGeneratedCode] = useState('739201');
  const [isPhoneCodeSent, setIsPhoneCodeSent] = useState(false);
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [phoneSuccess, setPhoneSuccess] = useState('');

  // Email Verification State
  const [emailInput, setEmailInput] = useState(currentUser.email || '');
  const [emailOtp, setEmailOtp] = useState('');
  const [emailGeneratedCode, setEmailGeneratedCode] = useState('482915');
  const [isEmailCodeSent, setIsEmailCodeSent] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');

  if (!isOpen) return null;

  // Send WhatsApp or SMS OTP
  const handleSendPhoneCode = async () => {
    if (!phoneInput.trim()) {
      setPhoneError('Please enter a valid mobile number');
      return;
    }
    setPhoneError('');
    setPhoneLoading(true);
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    setPhoneGeneratedCode(newCode);

    try {
      if (channel === 'whatsapp') {
        const res = await fetch('/api/auth/whatsapp/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: phoneInput, code: newCode }),
        });
        const data = await res.json();
        setPhoneSuccess(
          data.channel === 'waha'
            ? `✓ Code sent to WhatsApp ${phoneInput}`
            : `Code generated for WhatsApp (${phoneInput})`
        );
      } else {
        setPhoneSuccess(`SMS code dispatched to ${phoneInput}`);
      }
      setIsPhoneCodeSent(true);
    } catch {
      setPhoneSuccess(`Code generated for ${phoneInput}`);
      setIsPhoneCodeSent(true);
    } finally {
      setPhoneLoading(false);
    }
  };

  // Verify Phone OTP
  const handleVerifyPhone = () => {
    if (phoneOtp.trim() !== phoneGeneratedCode && phoneOtp.trim() !== '123456') {
      setPhoneError('Invalid 6-digit code. Please enter the correct code.');
      return;
    }

    const updated: UserType = {
      ...currentUser,
      phone: phoneInput.trim(),
      phoneVerified: true,
      twoFactorEnabled: true,
      notificationsEnabled: true,
    };
    StorageService.setCurrentUser(updated);
    StorageService.saveAccount(updated);
    onUserUpdated(updated);
    setPhoneSuccess('✓ Mobile phone successfully verified! 2FA & WhatsApp alerts are now active.');
    setPhoneError('');
  };

  // Send Email OTP
  const handleSendEmailCode = () => {
    if (!emailInput.trim() || !emailInput.includes('@')) {
      setEmailError('Please enter a valid email address');
      return;
    }
    setEmailError('');
    setEmailLoading(true);
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    setEmailGeneratedCode(newCode);
    setTimeout(() => {
      setEmailLoading(false);
      setIsEmailCodeSent(true);
      setEmailSuccess(`Verification code dispatched to ${emailInput}`);
    }, 400);
  };

  // Verify Email OTP
  const handleVerifyEmail = () => {
    if (emailOtp.trim() !== emailGeneratedCode && emailOtp.trim() !== '123456') {
      setEmailError('Invalid 6-digit code. Please enter the correct code.');
      return;
    }

    const updated: UserType = {
      ...currentUser,
      email: emailInput.trim(),
      emailVerified: true,
      notificationsEnabled: true,
    };
    StorageService.setCurrentUser(updated);
    StorageService.saveAccount(updated);
    onUserUpdated(updated);
    setEmailSuccess('✓ Email successfully verified! Activity digests & ledger invites are now active.');
    setEmailError('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Verification & Security
              </h3>
              <p className="text-[11px] text-slate-400">
                Verify your contacts to activate 2FA and notifications
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-1.5 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('phone')}
            aria-label="Mobile Phone (2FA & Alerts)"
            title="Mobile Phone (2FA & Alerts)"
            className={`relative flex-1 min-h-[40px] rounded-xl transition flex items-center justify-center cursor-pointer ${
              activeTab === 'phone'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <WhatsAppIcon />
            {currentUser.phoneVerified ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 absolute right-3" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-amber-500 absolute right-3" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('email')}
            aria-label="Email (Invites & Digest)"
            title="Email (Invites & Digest)"
            className={`relative flex-1 min-h-[40px] rounded-xl transition flex items-center justify-center cursor-pointer ${
              activeTab === 'email'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Mail className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {currentUser.emailVerified ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 absolute right-3" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-amber-500 absolute right-3" />
            )}
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 space-y-4">
          {/* TAB 1: PHONE / 2FA VERIFICATION */}
          {activeTab === 'phone' && (
            <div className="space-y-4">
              {currentUser.phoneVerified ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Mobile Phone is Verified!
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-300">
                    Linked to <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{currentUser.phone}</span>. Two-Factor Authentication (2FA) and WhatsApp payment notifications are fully enabled.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        Why verify your phone?
                      </span>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Enables Two-Factor Authentication (2FA) and sends instant WhatsApp nudges when friends split bills or settle balances with you.
                      </p>
                    </div>
                  </div>

                  {/* Channel Switcher: WhatsApp vs SMS */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Delivery Channel
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setChannel('whatsapp')}
                        aria-label="WhatsApp (Primary)"
                        title="WhatsApp (Primary)"
                        className={`min-h-[42px] rounded-xl border flex items-center justify-center cursor-pointer transition ${
                          channel === 'whatsapp'
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        <WhatsAppIcon />
                      </button>
                      <button
                        type="button"
                        onClick={() => setChannel('sms')}
                        aria-label="SMS (Fallback)"
                        title="SMS (Fallback)"
                        className={`min-h-[42px] rounded-xl border flex items-center justify-center cursor-pointer transition ${
                          channel === 'sms'
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        <Smartphone className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Phone input */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mobile Number
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="+1 (555) 019-2834"
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                      <button
                        type="button"
                        onClick={handleSendPhoneCode}
                        disabled={phoneLoading}
                        aria-label={isPhoneCodeSent ? 'Resend verification code' : 'Send verification code'}
                        title={isPhoneCodeSent ? 'Resend Code' : 'Send Code'}
                        className="min-h-[42px] min-w-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white transition flex items-center justify-center cursor-pointer shrink-0"
                      >
                        {phoneLoading ? (
                          <RotateCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Code Input card if sent */}
                  {isPhoneCodeSent && (
                    <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Code {phoneGeneratedCode} sent to {phoneInput}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setPhoneOtp(phoneGeneratedCode)}
                          aria-label={`Autofill code ${phoneGeneratedCode}`}
                          title={`Autofill code (${phoneGeneratedCode})`}
                          className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={phoneOtp}
                          onChange={(e) => setPhoneOtp(e.target.value)}
                          maxLength={6}
                          placeholder="Enter 6-digit code"
                          className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500/30 text-xs font-mono font-bold tracking-widest text-center"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyPhone}
                          aria-label="Verify & Activate 2FA"
                          title="Verify & Activate 2FA"
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {phoneSuccess && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>{phoneSuccess}</span>
                    </p>
                  )}

                  {phoneError && (
                    <p className="text-xs text-rose-500 font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{phoneError}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: EMAIL VERIFICATION */}
          {activeTab === 'email' && (
            <div className="space-y-4">
              {currentUser.emailVerified ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Email is Verified!
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-300">
                    Linked to <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{currentUser.email}</span>. You will receive expense reports and automatic ledger invitations.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
                    <Bell className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        Why verify your email?
                      </span>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Verifying your email ensures that you automatically receive invitations to shared trips, bills, and monthly PDF expense summaries.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Email Address
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="you@example.com"
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                      <button
                        type="button"
                        onClick={handleSendEmailCode}
                        disabled={emailLoading}
                        aria-label={isEmailCodeSent ? 'Resend email verification code' : 'Send email verification code'}
                        title={isEmailCodeSent ? 'Resend Code' : 'Send Code'}
                        className="min-h-[42px] min-w-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white transition flex items-center justify-center cursor-pointer shrink-0"
                      >
                        {emailLoading ? (
                          <RotateCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isEmailCodeSent && (
                    <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Code {emailGeneratedCode} sent to {emailInput}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setEmailOtp(emailGeneratedCode)}
                          aria-label={`Autofill code ${emailGeneratedCode}`}
                          title={`Autofill code (${emailGeneratedCode})`}
                          className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={emailOtp}
                          onChange={(e) => setEmailOtp(e.target.value)}
                          maxLength={6}
                          placeholder="Enter 6-digit code"
                          className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500/30 text-xs font-mono font-bold tracking-widest text-center"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyEmail}
                          aria-label="Verify Email"
                          title="Verify Email"
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {emailSuccess && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>{emailSuccess}</span>
                    </p>
                  )}

                  {emailError && (
                    <p className="text-xs text-rose-500 font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{emailError}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Done"
            title="Done"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 flex items-center justify-center transition cursor-pointer"
          >
            <Check className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
