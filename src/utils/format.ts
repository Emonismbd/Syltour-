import { CurrencyCode } from '../types/syltour';

const USD_RATE = 120;

export function formatPrice(bdtAmount: number, currency: CurrencyCode): string {
  if (bdtAmount <= 0) {
    return 'Free';
  }
  if (currency === 'USD') {
    const usd = Math.max(1, Math.round(bdtAmount / USD_RATE));
    return `$${usd.toLocaleString('en-US')}`;
  }
  return `৳${bdtAmount.toLocaleString('en-US')}`;
}

export function formatCompactPrice(bdtAmount: number, currency: CurrencyCode): string {
  if (currency === 'USD') {
    const usd = Math.round(bdtAmount / USD_RATE);
    return `$${usd.toLocaleString('en-US')}`;
  }
  if (bdtAmount >= 1000) {
    const k = Math.round(bdtAmount / 1000);
    return `৳${k}k`;
  }
  return `৳${bdtAmount}`;
}
