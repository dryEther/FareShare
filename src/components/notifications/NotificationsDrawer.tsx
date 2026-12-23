import React from 'react';
import { X, Bell, Check, CreditCard, Clock, CheckCheck } from 'lucide-react';
import { PaymentReminder } from '../../types';
import { formatCurrency } from '../../utils/currency';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: PaymentReminder[];
  onMarkAllRead: () => void;
  onSettleFromNotification: (nudge: PaymentReminder) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
  onSettleFromNotification,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/50 backdrop-blur-xs p-3 sm:p-6 animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[88vh] transition-colors duration-200">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 dark:text-amber-400">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Payment Nudges & Alerts</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {notifications.filter((n) => !n.read).length} unread notifications
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                aria-label="Mark all as read"
                title="Mark all as read"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              title="Close"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Notifications list */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
          {notifications.length === 0 ? (
            <div className="text-center py-10 text-slate-400 dark:text-slate-500 space-y-1">
              <Bell className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="font-semibold text-slate-600 dark:text-slate-400">All caught up!</p>
              <p className="text-[11px]">When friends send payment reminders, they appear here.</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                  !n.read
                    ? 'bg-amber-50/50 dark:bg-slate-800/80 border-amber-300 dark:border-amber-500/40 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center font-bold text-amber-600 dark:text-amber-400 text-xs">
                      {n.senderName.charAt(0)}
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white leading-tight">
                        {n.senderName} sent a reminder
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{n.groupTitle}</p>
                    </div>
                  </div>
                  <span className="font-extrabold text-amber-600 dark:text-amber-400 text-sm">
                    {formatCurrency(n.amount, n.currency)}
                  </span>
                </div>

                {n.customMessage && (
                  <p className="text-slate-700 dark:text-slate-300 bg-white/80 dark:bg-slate-950/40 p-2 rounded-lg text-xs leading-relaxed italic border border-slate-200 dark:border-slate-800/60">
                    "{n.customMessage}"
                  </p>
                )}

                <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSettleFromNotification(n);
                      onClose();
                    }}
                    aria-label="Settle Now"
                    title="Settle Now"
                    className="w-9 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
