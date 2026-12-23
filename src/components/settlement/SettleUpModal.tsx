import React, { useState } from 'react';
import {
  X,
  Check,
  DollarSign,
  CreditCard,
  Send,
  Sparkles,
  ExternalLink,
  Copy,
  CheckCircle2,
  ChevronRight,
  Pencil,
  Banknote,
  Smartphone,
  Zap,
  Building2,
  MoreHorizontal,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Group, Member, Settlement, PaymentHandles } from '../../types';
import { buildPaymentLinks, PaymentLinkOption } from '../../utils/paymentLinks';

interface SettleUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  group?: Group | null;
  friends?: Member[];
  currentUser: Member;
  initialPayerId?: string;
  initialRecipientId?: string;
  initialAmount?: number;
  onAddSettlement: (settlement: Settlement) => void;
  onUpdateMember?: (memberId: string, name: string, email?: string, phone?: string, paymentHandles?: PaymentHandles) => void;
}

const PAYMENT_METHODS = [
  'Cash',
  'Venmo',
  'PayPal',
  'CashApp',
  'UPI',
  'Zelle',
  'Bank Transfer',
  'Other',
] as const;

const PAYMENT_METHOD_ICONS: Record<(typeof PAYMENT_METHODS)[number], React.ComponentType<{ className?: string }>> = {
  Cash: Banknote,
  Venmo: Smartphone,
  PayPal: CreditCard,
  CashApp: DollarSign,
  UPI: Zap,
  Zelle: Send,
  'Bank Transfer': Building2,
  Other: MoreHorizontal,
};

export const SettleUpModal: React.FC<SettleUpModalProps> = ({
  isOpen,
  onClose,
  group,
  friends = [],
  currentUser,
  initialPayerId,
  initialRecipientId,
  initialAmount,
  onAddSettlement,
  onUpdateMember,
}) => {
  const allAvailableMembers = React.useMemo(() => {
    const map = new Map<string, Member>();
    if (group?.members) {
      group.members.forEach((m) => {
        map.set(m.id, m.id === currentUser.id ? { ...m, name: currentUser.name, email: currentUser.email } : m);
      });
    }
    friends.forEach((f) => {
      map.set(f.id, f.id === currentUser.id ? { ...f, name: currentUser.name, email: currentUser.email } : f);
    });
    // Current user ALWAYS takes priority
    map.set(currentUser.id, {
      id: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
      paymentHandles: currentUser.paymentHandles,
      isCurrentUser: true,
    });
    return Array.from(map.values());
  }, [group, friends, currentUser]);

  const otherMembers = allAvailableMembers.filter((m) => m.id !== currentUser.id);

  const [fromMemberId, setFromMemberId] = useState(initialPayerId || currentUser.id);
  const [toMemberId, setToMemberId] = useState(
    initialRecipientId || otherMembers[0]?.id || ''
  );
  const [amountStr, setAmountStr] = useState(initialAmount ? initialAmount.toFixed(2) : '');
  const [paymentMethod, setPaymentMethod] = useState<typeof PAYMENT_METHODS[number]>('Venmo');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [copiedHandle, setCopiedHandle] = useState<string | null>(null);

  // Inline handle edit state
  const [editingHandles, setEditingHandles] = useState(false);
  const [tempVenmo, setTempVenmo] = useState('');
  const [tempPaypal, setTempPaypal] = useState('');
  const [tempCashapp, setTempCashapp] = useState('');
  const [tempUpi, setTempUpi] = useState('');

  if (!isOpen) return null;

  const currency = group?.currency || currentUser.preferredCurrency || '$';
  const groupTitle = !group || group.id === 'non_group' ? 'Direct Friend Settlement' : group.name;

  const toMember = allAvailableMembers.find((m) => m.id === toMemberId);
  const toUserObj = (toMember?.id === currentUser.id ? currentUser : toMember) as any;
  const numAmount = parseFloat(amountStr) || 0;

  // Build deep links for recipient
  const paymentOptions: PaymentLinkOption[] = buildPaymentLinks(
    toUserObj?.paymentHandles,
    toUserObj?.name || 'Friend',
    numAmount,
    currency,
    notes || `FareShare settlement for ${groupTitle}`
  );

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHandle(label);
    setTimeout(() => setCopiedHandle(null), 2500);
  };

  const handleSaveHandles = () => {
    if (!toMember) return;
    const currentHandles = toMember.paymentHandles || {};
    const updatedHandles: PaymentHandles = {
      ...currentHandles,
      venmo: tempVenmo.trim() ? tempVenmo.trim().replace(/^@/, '') : currentHandles.venmo,
      paypal: tempPaypal.trim() ? tempPaypal.trim().replace(/^@/, '') : currentHandles.paypal,
      cashapp: tempCashapp.trim() ? tempCashapp.trim().replace(/^\$/, '') : currentHandles.cashapp,
      upi: tempUpi.trim() ? tempUpi.trim() : currentHandles.upi,
    };
    if (onUpdateMember) {
      onUpdateMember(toMember.id, toMember.name, toMember.email, toMember.phone, updatedHandles);
    }
    toMember.paymentHandles = updatedHandles;
    setEditingHandles(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(amountStr);
    if (!amount || amount <= 0 || !fromMemberId || !toMemberId) return;

    const isAdHoc = !group || group.id === 'non_group';
    const settlement: Settlement = {
      id: `stl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      groupId: group?.id || 'non_group',
      isAdHoc,
      friendIds: isAdHoc ? [fromMemberId, toMemberId].filter((id) => id !== currentUser.id) : undefined,
      fromMemberId,
      toMemberId,
      amount,
      currency,
      paymentMethod,
      date,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
    });

    onAddSettlement(settlement);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-t-[32px] sm:rounded-3xl bg-white dark:bg-slate-900 border border-black/[0.06] dark:border-white/[0.08] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] transition-colors duration-200">
        {/* Mobile grab handle */}
        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-tight">Record Settlement</h2>
              <p className="text-xs text-slate-400">{groupTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-9 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto">
          {/* From & To selection */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Who paid?</label>
              <select
                value={fromMemberId}
                onChange={(e) => setFromMemberId(e.target.value)}
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
              >
                {allAvailableMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.id === currentUser.id ? '(You)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">To whom?</label>
              <select
                value={toMemberId}
                onChange={(e) => setToMemberId(e.target.value)}
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
              >
                {allAvailableMembers
                  .filter((m) => m.id !== fromMemberId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.id === currentUser.id ? '(You)' : ''}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Amount input */}
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">
              Amount Paid ({currency})
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-slate-400 font-medium text-sm">
                {currency}
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] pl-8 pr-3.5 py-2.5 text-base font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          {/* 1-Tap Deep-Link Payment Section */}
          {numAmount > 0 && fromMemberId === currentUser.id && toMember && (
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  One-Tap Pay {toMember.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTempVenmo(toMember?.paymentHandles?.venmo || '');
                    setTempPaypal(toMember?.paymentHandles?.paypal || '');
                    setTempCashapp(toMember?.paymentHandles?.cashapp || '');
                    setTempUpi(toMember?.paymentHandles?.upi || '');
                    setEditingHandles(!editingHandles);
                  }}
                  aria-label={editingHandles ? 'Cancel editing handles' : 'Edit payment handles'}
                  title={editingHandles ? 'Cancel' : 'Edit handles'}
                  className="w-8 h-8 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center transition cursor-pointer"
                >
                  {editingHandles ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Inline handle inputs if user clicks Edit Handles */}
              {editingHandles && (
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-black/[0.06] dark:border-white/[0.08] space-y-2 text-xs">
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase">Venmo Handle</label>
                    <input
                      type="text"
                      placeholder="e.g. johndoe"
                      value={tempVenmo}
                      onChange={(e) => setTempVenmo(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase">PayPal.Me Username</label>
                    <input
                      type="text"
                      placeholder="e.g. johndoe"
                      value={tempPaypal}
                      onChange={(e) => setTempPaypal(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase">Cash App $cashtag</label>
                    <input
                      type="text"
                      placeholder="e.g. johndoe"
                      value={tempCashapp}
                      onChange={(e) => setTempCashapp(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase">UPI ID (e.g. name@okaxis)</label>
                    <input
                      type="text"
                      placeholder="e.g. john@okhdfcbank"
                      value={tempUpi}
                      onChange={(e) => setTempUpi(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveHandles}
                    aria-label="Save Payment Handles"
                    title="Save Payment Handles"
                    className="w-full min-h-[38px] py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer flex items-center justify-center"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Ready payment deep-link buttons */}
              <div className="grid grid-cols-2 gap-2">
                {paymentOptions
                  .filter((opt) => opt.hasHandle)
                  .map((opt) => (
                    <a
                      key={opt.id}
                      href={opt.deepLinkUrl || opt.webFallbackUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setPaymentMethod(opt.id === 'venmo' ? 'Venmo' : opt.id === 'paypal' ? 'PayPal' : opt.id === 'cashapp' ? 'CashApp' : 'UPI')}
                      className={`min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-1.5 font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer ${opt.color}`}
                    >
                      <span className="truncate">Pay via {opt.name}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
                    </a>
                  ))}
              </div>

              {paymentOptions.every((o) => !o.hasHandle) && !editingHandles && (
                <p className="text-[11px] text-slate-400">
                  Add {toMember.name}&apos;s Venmo, Cash App, PayPal, or UPI handle above to open wallet apps with 1 tap!
                </p>
              )}
            </div>
          )}

          {/* Payment Method Icon Selectors */}
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-2">
              Payment Method · <span className="text-slate-900 dark:text-white font-semibold">{paymentMethod}</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const MethodIcon = PAYMENT_METHOD_ICONS[pm];
                return (
                  <button
                    type="button"
                    key={pm}
                    onClick={() => setPaymentMethod(pm)}
                    aria-label={pm}
                    title={pm}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition cursor-pointer active:scale-95 ${
                      paymentMethod === pm
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs'
                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <MethodIcon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date & Note */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1.5">Memo / Ref</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Venmo #4928"
                className="w-full rounded-2xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          {/* Submit */}
          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-black/[0.04] dark:border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cancel"
              title="Cancel"
              className="w-11 h-11 rounded-full bg-black/[0.04] hover:bg-black/[0.07] dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-300 flex items-center justify-center cursor-pointer transition active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              type="submit"
              aria-label="Confirm Settlement"
              title="Confirm Settlement"
              className="w-11 h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer active:scale-95 flex items-center justify-center"
            >
              <Check className="w-5 h-5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
