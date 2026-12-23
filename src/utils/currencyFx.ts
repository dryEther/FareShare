export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
  flag: string;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', flag: '🇺🇸' },
  { code: 'EUR', symbol: '€', name: 'Euro', flag: '🇪🇺' },
  { code: 'GBP', symbol: '£', name: 'British Pound', flag: '🇬🇧' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', flag: '🇨🇦' },
  { code: 'AUD', symbol: 'AU$', name: 'Australian Dollar', flag: '🇦🇺' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', flag: '🇯🇵' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', flag: '🇮🇳' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', flag: '🇨🇭' },
  { code: 'SGD', symbol: 'SG$', name: 'Singapore Dollar', flag: '🇸🇬' },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', flag: '🇲🇽' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', flag: '🇧🇷' },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', flag: '🇸🇪' },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', flag: '🇳🇿' },
];

/**
 * Normalizes symbol or code to 3-letter standard ISO currency code.
 */
export function normalizeCurrencyCode(symbolOrCode: string): string {
  if (!symbolOrCode) return 'USD';
  const clean = symbolOrCode.trim().toUpperCase();

  const foundByCode = SUPPORTED_CURRENCIES.find((c) => c.code === clean);
  if (foundByCode) return foundByCode.code;

  const foundBySymbol = SUPPORTED_CURRENCIES.find((c) => c.symbol === symbolOrCode.trim());
  if (foundBySymbol) return foundBySymbol.code;

  if (clean.includes('$')) return 'USD';
  if (clean.includes('€')) return 'EUR';
  if (clean.includes('£')) return 'GBP';
  if (clean.includes('¥')) return 'JPY';
  if (clean.includes('₹')) return 'INR';

  return 'USD';
}

/**
 * Fallback static exchange rate table (relative to USD = 1.0)
 * Used if offline or external API is rate-limited.
 */
const BASELINE_USD_RATES: Record<string, number> = {
  USD: 1.0,
  EUR: 0.92,
  GBP: 0.78,
  CAD: 1.36,
  AUD: 1.52,
  JPY: 154.5,
  INR: 83.5,
  CHF: 0.91,
  SGD: 1.35,
  MXN: 17.2,
  BRL: 5.15,
  SEK: 10.6,
  NZD: 1.64,
};

const FX_CACHE_KEY = 'fareshare_fx_rates_cache';

interface FxCacheEntry {
  base: string;
  rates: Record<string, number>;
  timestamp: number;
}

/**
 * Fetch live exchange rates or return cached / fallback rates.
 */
export async function getExchangeRates(baseCurrency = 'USD'): Promise<Record<string, number>> {
  const base = normalizeCurrencyCode(baseCurrency);

  // 1. Check local cache (valid for 12 hours)
  try {
    const raw = localStorage.getItem(`${FX_CACHE_KEY}_${base}`);
    if (raw) {
      const parsed: FxCacheEntry = JSON.parse(raw);
      if (Date.now() - parsed.timestamp < 12 * 60 * 60 * 1000) {
        return parsed.rates;
      }
    }
  } catch {}

  // 2. Fetch from free open exchange rate API (open.er-api.com)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`https://open.er-api.com/v6/latest/${base}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (data && data.rates) {
        const rates = data.rates as Record<string, number>;
        try {
          localStorage.setItem(
            `${FX_CACHE_KEY}_${base}`,
            JSON.stringify({ base, rates, timestamp: Date.now() })
          );
        } catch {}
        return rates;
      }
    }
  } catch {
    // network or abort, fall back smoothly
  }

  // 3. Fallback calculation using baseline table
  const baseToUsdRate = BASELINE_USD_RATES[base] || 1.0;
  const rates: Record<string, number> = {};
  for (const [curr, usdRate] of Object.entries(BASELINE_USD_RATES)) {
    // 1 base = (1 / baseToUsdRate) * usdRate
    rates[curr] = (1 / baseToUsdRate) * usdRate;
  }
  return rates;
}

/**
 * Converts an amount from one currency to another using live or cached FX rate.
 */
export async function convertCurrency(
  amount: number,
  fromCurr: string,
  toCurr: string
): Promise<{ convertedAmount: number; rate: number; isFallback: boolean }> {
  const from = normalizeCurrencyCode(fromCurr);
  const to = normalizeCurrencyCode(toCurr);

  if (from === to) {
    return { convertedAmount: amount, rate: 1.0, isFallback: false };
  }

  try {
    const rates = await getExchangeRates(from);
    if (rates[to]) {
      const rate = rates[to];
      return {
        convertedAmount: parseFloat((amount * rate).toFixed(2)),
        rate,
        isFallback: false,
      };
    }
  } catch {}

  // Offline fallback
  const fromToUsd = BASELINE_USD_RATES[from] || 1.0;
  const toToUsd = BASELINE_USD_RATES[to] || 1.0;
  const rate = (1 / fromToUsd) * toToUsd;
  return {
    convertedAmount: parseFloat((amount * rate).toFixed(2)),
    rate,
    isFallback: true,
  };
}
