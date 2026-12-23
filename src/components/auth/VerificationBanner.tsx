import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Mail,
  Smartphone,
  ArrowRight,
  Sparkles,
  X,
} from 'lucide-react';
import { User as UserType } from '../../types';
import { VerificationModal } from './VerificationModal';

const WhatsAppIcon = () => (
  <svg className="w-3.5 h-3.5 shrink-0 fill-[#25D366]" viewBox="0 0 24 24">
    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.974.532 1.905.814 3.149.814 3.182 0 5.767-2.587 5.768-5.766.001-3.182-2.585-5.768-5.768-5.768zm7.848 5.767c-.002 4.33-3.524 7.85-7.848 7.85-1.328 0-2.613-.341-3.743-.984l-4.15 1.089 1.109-4.043c-.707-1.182-1.081-2.535-1.08-3.912.002-4.329 3.525-7.851 7.849-7.851 4.326.001 7.848 3.523 7.848 7.851zm-5.717 2.684c-.167.469-.824.877-1.282.932-.38.046-.874.072-2.607-.643-2.083-.86-3.42-2.983-3.524-3.123-.105-.139-.844-1.121-.844-2.14 0-1.018.535-1.517.724-1.724.19-.208.417-.26.556-.26.139 0 .278.001.399.007.129.006.302-.049.472.359.176.422.599 1.46.652 1.568.053.107.088.234.017.375-.07.14-.105.228-.209.351-.104.123-.221.275-.316.369-.105.105-.214.218-.092.428.122.209.544.896 1.168 1.452.802.714 1.478.935 1.687 1.039.209.105.331.088.453-.053.122-.14.522-.607.662-.816.139-.209.278-.174.47-.104.191.07 1.218.574 1.427.678.209.105.348.157.399.244.053.087.053.504-.114.973z" />
  </svg>
);

interface VerificationBannerProps {
  currentUser: UserType;
  onUserUpdated: (user: UserType) => void;
}

export const VerificationBanner: React.FC<VerificationBannerProps> = ({
  currentUser,
  onUserUpdated,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [targetTab, setTargetTab] = useState<'phone' | 'email'>('phone');
  const [isDismissed, setIsDismissed] = useState(false);

  const isEmailVerified = Boolean(currentUser.emailVerified);
  const isPhoneVerified = Boolean(currentUser.phoneVerified);

  // If both verified or dismissed, hide
  if ((isEmailVerified && isPhoneVerified) || isDismissed) {
    return null;
  }

  const handleOpenVerification = (tab: 'phone' | 'email') => {
    setTargetTab(tab);
    setIsModalOpen(true);
  };

  return (
    <>
      <div className="mx-4 sm:mx-6 my-2.5 max-w-4xl sm:mx-auto">
        <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-teal-500/10 border border-amber-500/20 dark:border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Account Verification & 2FA Setup
                </p>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300">
                  Action Required
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                Verify your email or mobile phone to enable 2FA security, WhatsApp reminders, and group invite notifications.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
            {!isPhoneVerified && (
              <button
                type="button"
                onClick={() => handleOpenVerification('phone')}
                aria-label="Verify Phone (2FA)"
                title="Verify Phone (2FA)"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center justify-center cursor-pointer shadow-xs"
              >
                <WhatsAppIcon />
              </button>
            )}

            {!isEmailVerified && (
              <button
                type="button"
                onClick={() => handleOpenVerification('email')}
                aria-label="Verify Email"
                title="Verify Email"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 transition flex items-center justify-center cursor-pointer"
              >
                <Mail className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsDismissed(true)}
              aria-label="Dismiss verification banner"
              title="Dismiss for this session"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <VerificationModal
        currentUser={currentUser}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUserUpdated={onUserUpdated}
        initialTab={targetTab}
      />
    </>
  );
};
