import React, { useState } from 'react';
import {
  X,
  BellRing,
  Send,
  Share2,
  Copy,
  Check,
  MessageSquare,
  Smartphone,
  Sparkles,
  Smile,
  Coffee,
  Briefcase,
} from 'lucide-react';
import { SimplifiedDebt, Group, Member } from '../../types';
import { formatCurrency } from '../../utils/currency';

interface PaymentReminderModalProps {
  debt: SimplifiedDebt | null;
  group: Group;
  currentUser: Member;
  isOpen: boolean;
  onClose: () => void;
  onSendRealtimeNudge: (params: {
    senderName: string;
    recipientId: string;
    recipientName: string;
    amount: number;
    currency: string;
    groupTitle: string;
    customMessage?: string;
  }) => Promise<any>;
}

const MESSAGE_PRESETS = [
  {
    label: 'Friendly & Casual',
    icon: Smile,
    text: (name: string, amt: string, grp: string) =>
      `Hey ${name}! Whenever you have a moment, could you please settle the ${amt} for ${grp} on FareShare? Thanks so much! 😊`,
  },
  {
    label: 'Playful',
    icon: Coffee,
    text: (name: string, amt: string, grp: string) =>
      `Friendly nudge! ☕ ${name}, here's your friendly reminder for ${amt} for ${grp}. FareShare makes it super quick to settle!`,
  },
  {
    label: 'Direct & Clear',
    icon: Briefcase,
    text: (name: string, amt: string, grp: string) =>
      `Hi ${name}, checking in regarding the outstanding balance of ${amt} for ${grp}. Let me know if you need payment details!`,
  },
];

export const PaymentReminderModal: React.FC<PaymentReminderModalProps> = ({
  debt,
  group,
  currentUser,
  isOpen,
  onClose,
  onSendRealtimeNudge,
}) => {
  const amtFormatted = debt ? formatCurrency(debt.amount, group.currency) : '';
  const debtorFirstName = debt?.from?.name ? debt.from.name.split(' ')[0] : 'Friend';

  const [message, setMessage] = useState(() =>
    debt ? MESSAGE_PRESETS[0].text(debtorFirstName, amtFormatted, group.name) : ''
  );
  const [isSending, setIsSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen || !debt) return null;

  // Real-time In-App SSE Nudge
  const handleSendNudge = async () => {
    setIsSending(true);
    try {
      await onSendRealtimeNudge({
        senderName: currentUser.name,
        recipientId: debt.from.id,
        recipientName: debt.from.name,
        amount: debt.amount,
        currency: group.currency,
        groupTitle: group.name,
        customMessage: message,
      });
      setSentSuccess(true);
      setTimeout(() => {
        setSentSuccess(false);
        onClose();
      }, 1500);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSending(false);
    }
  };

  // WhatsApp 1-tap share
  const handleWhatsAppShare = () => {
    const encoded = encodeURIComponent(message);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  // Native Web Share Sheet
  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `FareShare Reminder: ${group.name}`,
          text: message,
          url: window.location.href,
        });
      } catch (err) {
        // user cancelled
      }
    } else {
      handleCopyText();
    }
  };

  // Copy text to clipboard
  const handleCopyText = () => {
    navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col transition-colors duration-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 dark:text-amber-400">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Send Payment Reminder</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                To {debt.from.name} for {amtFormatted}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Preset tone buttons */}
          <div>
            <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1.5">Choose Tone</label>
            <div className="flex flex-wrap gap-2">
              {MESSAGE_PRESETS.map((preset, idx) => {
                const PresetIcon = preset.icon;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setMessage(preset.text(debtorFirstName, amtFormatted, group.name))}
                    aria-label={preset.label}
                    title={preset.label}
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
                  >
                    <PresetIcon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable message textarea */}
          <div>
            <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-1">Message Preview</label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 resize-none leading-relaxed"
            />
          </div>

          {/* Real-time Nudge Button */}
          <button
            type="button"
            onClick={handleSendNudge}
            disabled={isSending || sentSuccess}
            aria-label={sentSuccess ? 'Real-Time Nudge Delivered' : isSending ? 'Delivering Nudge' : 'Send In-App Real-Time Nudge'}
            title={sentSuccess ? 'Real-Time Nudge Delivered' : 'Send In-App Real-Time Nudge'}
            className="w-full min-h-[44px] py-3 rounded-xl bg-gradient-to-r from-amber-600 to-emerald-600 hover:from-amber-500 hover:to-emerald-500 text-white shadow-lg shadow-emerald-900/20 transition flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            {sentSuccess ? (
              <Check className="w-5 h-5" />
            ) : (
              <BellRing className={`w-5 h-5 ${isSending ? 'animate-spin' : ''}`} />
            )}
          </button>

          {/* Social Sharing Channels */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80">
            <label className="block text-slate-700 dark:text-slate-400 font-semibold mb-2">
              Social Sharing & Direct Links
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleWhatsAppShare}
                aria-label="Share via WhatsApp"
                title="Share via WhatsApp"
                className="min-h-[42px] flex items-center justify-center py-2 px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 transition cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </button>

              <button
                type="button"
                onClick={handleNativeShare}
                aria-label="Share"
                title="Share"
                className="min-h-[42px] flex items-center justify-center py-2 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                aria-label={copied ? 'Copied' : 'Copy Message'}
                title={copied ? 'Copied' : 'Copy Message'}
                className="min-h-[42px] flex items-center justify-center py-2 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
