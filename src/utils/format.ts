import { formatSatangPlain } from '../engine/calculator';

export function formatMoney(satang: number, symbol = '฿'): string {
  return `${symbol}${formatSatangPlain(satang)}`;
}

export function formatMoneyShort(satang: number): string {
  return formatSatangPlain(satang);
}

export function formatDateTime(iso: string, language: 'th' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(language === 'th' ? 'th-TH' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(iso: string, language: 'th' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(language === 'th' ? 'th-TH' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const AVATAR_PALETTE = [
  'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300',
  'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300',
  'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
] as const;

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  // Support Thai & English names cleanly
  return Array.from(trimmed)[0]?.toUpperCase() ?? '?';
}
