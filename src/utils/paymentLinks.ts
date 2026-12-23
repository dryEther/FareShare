import { PaymentHandles } from '../types';

export interface PaymentLinkOption {
  id: 'venmo' | 'paypal' | 'cashapp' | 'upi' | 'zelle';
  name: string;
  badge: string;
  color: string;
  hasHandle: boolean;
  handleValue?: string;
  deepLinkUrl?: string;
  webFallbackUrl?: string;
}

/**
 * Builds payment deep links and web URLs for mobile and desktop wallets.
 */
export function buildPaymentLinks(
  recipientHandles: PaymentHandles | undefined,
  recipientName: string,
  amount: number,
  currency: string,
  note = 'FareShare settlement'
): PaymentLinkOption[] {
  const options: PaymentLinkOption[] = [];
  const cleanAmount = Math.max(0, amount).toFixed(2);
  const encodedNote = encodeURIComponent(note || 'FareShare settlement');

  // 1. Venmo
  const venmoUser = recipientHandles?.venmo?.replace(/^@/, '').trim();
  if (venmoUser) {
    options.push({
      id: 'venmo',
      name: 'Venmo',
      badge: `@${venmoUser}`,
      color: 'bg-[#008CFF] hover:bg-[#0077DB] text-white',
      hasHandle: true,
      handleValue: venmoUser,
      deepLinkUrl: `venmo://paycharge?txn=pay&recipients=${encodeURIComponent(venmoUser)}&amount=${cleanAmount}&note=${encodedNote}`,
      webFallbackUrl: `https://account.venmo.com/pay?recipients=${encodeURIComponent(venmoUser)}&amount=${cleanAmount}&note=${encodedNote}`,
    });
  } else {
    options.push({
      id: 'venmo',
      name: 'Venmo',
      badge: 'Not linked',
      color: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
      hasHandle: false,
    });
  }

  // 2. PayPal.Me
  const paypalUser = recipientHandles?.paypal?.replace(/^@/, '').trim();
  if (paypalUser) {
    options.push({
      id: 'paypal',
      name: 'PayPal.Me',
      badge: `paypal.me/${paypalUser}`,
      color: 'bg-[#003087] hover:bg-[#002466] text-white',
      hasHandle: true,
      handleValue: paypalUser,
      deepLinkUrl: `paypal://paypalme/${encodeURIComponent(paypalUser)}/${cleanAmount}`,
      webFallbackUrl: `https://paypal.me/${encodeURIComponent(paypalUser)}/${cleanAmount}`,
    });
  } else {
    options.push({
      id: 'paypal',
      name: 'PayPal.Me',
      badge: 'Not linked',
      color: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
      hasHandle: false,
    });
  }

  // 3. Cash App
  const cashAppUser = recipientHandles?.cashapp?.replace(/^\$/, '').trim();
  if (cashAppUser) {
    options.push({
      id: 'cashapp',
      name: 'Cash App',
      badge: `$${cashAppUser}`,
      color: 'bg-[#00D632] hover:bg-[#00BA2B] text-white',
      hasHandle: true,
      handleValue: cashAppUser,
      deepLinkUrl: `cashme://$${encodeURIComponent(cashAppUser)}/${cleanAmount}`,
      webFallbackUrl: `https://cash.app/$${encodeURIComponent(cashAppUser)}/${cleanAmount}`,
    });
  } else {
    options.push({
      id: 'cashapp',
      name: 'Cash App',
      badge: 'Not linked',
      color: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
      hasHandle: false,
    });
  }

  // 4. UPI (Unified Payments Interface - Standard for India & Asia)
  const upiId = recipientHandles?.upi?.trim();
  const upiCurrency = currency === '₹' || currency.toUpperCase() === 'INR' ? 'INR' : 'INR';
  if (upiId) {
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(recipientName)}&am=${cleanAmount}&cu=${upiCurrency}&tn=${encodedNote}`;
    options.push({
      id: 'upi',
      name: 'UPI / GPay / PhonePe',
      badge: upiId,
      color: 'bg-[#5F259F] hover:bg-[#4E1E82] text-white',
      hasHandle: true,
      handleValue: upiId,
      deepLinkUrl: upiUri,
      webFallbackUrl: upiUri,
    });
  } else {
    options.push({
      id: 'upi',
      name: 'UPI',
      badge: 'Not linked',
      color: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
      hasHandle: false,
    });
  }

  // 5. Zelle
  const zelleInfo = recipientHandles?.zelle?.trim();
  if (zelleInfo) {
    options.push({
      id: 'zelle',
      name: 'Zelle',
      badge: zelleInfo,
      color: 'bg-[#7414CA] hover:bg-[#600FA8] text-white',
      hasHandle: true,
      handleValue: zelleInfo,
    });
  }

  return options;
}
