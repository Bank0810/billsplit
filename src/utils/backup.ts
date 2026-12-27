import type { AppPreferences, Bill, BillItem, Participant, TaxSettings } from '../types/bill';
import { DEFAULT_TAX_SETTINGS } from '../types/bill';

export interface BillSplitBackup {
  app: 'BillSplit';
  schemaVersion: 1;
  exportedAt: string;
  bills: Bill[];
  draft?: Bill;
  preferences?: AppPreferences;
}

export function createBackupPayload(
  bills: Bill[],
  draft: Bill,
  preferences: AppPreferences
): BillSplitBackup {
  return {
    app: 'BillSplit',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    bills,
    draft,
    preferences,
  };
}

export function downloadBackupJson(payload: BillSplitBackup): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const datePart = payload.exportedAt.slice(0, 10);
  const filename = `billsplit-backup-${datePart}.json`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function validateTax(raw: unknown): TaxSettings {
  if (!isRecord(raw)) return { ...DEFAULT_TAX_SETTINGS };
  return {
    serviceChargeEnabled:
      typeof raw.serviceChargeEnabled === 'boolean'
        ? raw.serviceChargeEnabled
        : DEFAULT_TAX_SETTINGS.serviceChargeEnabled,
    serviceChargeBps:
      typeof raw.serviceChargeBps === 'number' && Number.isFinite(raw.serviceChargeBps)
        ? Math.max(0, Math.min(10000, Math.round(raw.serviceChargeBps)))
        : DEFAULT_TAX_SETTINGS.serviceChargeBps,
    vatEnabled:
      typeof raw.vatEnabled === 'boolean' ? raw.vatEnabled : DEFAULT_TAX_SETTINGS.vatEnabled,
    vatBps:
      typeof raw.vatBps === 'number' && Number.isFinite(raw.vatBps)
        ? Math.max(0, Math.min(10000, Math.round(raw.vatBps)))
        : DEFAULT_TAX_SETTINGS.vatBps,
    vatBase:
      raw.vatBase === 'subtotal_only' || raw.vatBase === 'subtotal_plus_sc'
        ? raw.vatBase
        : DEFAULT_TAX_SETTINGS.vatBase,
    percentDiscountEnabled:
      typeof raw.percentDiscountEnabled === 'boolean'
        ? raw.percentDiscountEnabled
        : DEFAULT_TAX_SETTINGS.percentDiscountEnabled,
    percentDiscountBps:
      typeof raw.percentDiscountBps === 'number' && Number.isFinite(raw.percentDiscountBps)
        ? Math.max(0, Math.min(10000, Math.round(raw.percentDiscountBps)))
        : DEFAULT_TAX_SETTINGS.percentDiscountBps,
    fixedDiscountEnabled:
      typeof raw.fixedDiscountEnabled === 'boolean'
        ? raw.fixedDiscountEnabled
        : DEFAULT_TAX_SETTINGS.fixedDiscountEnabled,
    fixedDiscountSatang:
      typeof raw.fixedDiscountSatang === 'number' && Number.isFinite(raw.fixedDiscountSatang)
        ? Math.max(0, Math.round(raw.fixedDiscountSatang))
        : DEFAULT_TAX_SETTINGS.fixedDiscountSatang,
    discountTiming:
      raw.discountTiming === 'before_sc' ||
      raw.discountTiming === 'after_sc' ||
      raw.discountTiming === 'after_vat'
        ? raw.discountTiming
        : DEFAULT_TAX_SETTINGS.discountTiming,
  };
}

function validateBill(raw: unknown): Bill | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (!Array.isArray(raw.participants) || !Array.isArray(raw.items)) return null;

  const participants: Participant[] = raw.participants
    .filter((p): p is Record<string, unknown> => isRecord(p) && typeof p.id === 'string')
    .map((p, idx) => ({
      id: p.id as string,
      name: typeof p.name === 'string' ? p.name : `Person ${idx + 1}`,
      colorIndex:
        typeof p.colorIndex === 'number' && Number.isFinite(p.colorIndex)
          ? Math.abs(Math.trunc(p.colorIndex)) % 8
          : idx % 8,
    }));

  if (participants.length === 0) return null;

  const items: BillItem[] = raw.items
    .filter((it): it is Record<string, unknown> => isRecord(it) && typeof it.id === 'string')
    .map((it) => {
      const weights: Record<string, number> | undefined = isRecord(it.weights)
        ? Object.fromEntries(
            Object.entries(it.weights).filter(
              (entry): entry is [string, number] =>
                typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] >= 0
            )
          )
        : undefined;

      return {
        id: it.id as string,
        name: typeof it.name === 'string' ? it.name : 'Item',
        unitPriceSatang:
          typeof it.unitPriceSatang === 'number' && Number.isFinite(it.unitPriceSatang)
            ? Math.max(0, Math.round(it.unitPriceSatang))
            : 0,
        quantity:
          typeof it.quantity === 'number' && Number.isFinite(it.quantity)
            ? Math.max(1, Math.round(it.quantity))
            : 1,
        participantIds: Array.isArray(it.participantIds)
          ? it.participantIds.filter((pid): pid is string => typeof pid === 'string')
          : [],
        weights,
      };
    });

  const splitMode =
    raw.splitMode === 'equal' ||
    raw.splitMode === 'individual' ||
    raw.splitMode === 'shared' ||
    raw.splitMode === 'custom'
      ? raw.splitMode
      : 'individual';

  const customMode = raw.customMode === 'subtotal' ? 'subtotal' : 'net';

  const customAmountsSatang: Record<string, number> = isRecord(raw.customAmountsSatang)
    ? Object.fromEntries(
        Object.entries(raw.customAmountsSatang)
          .filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
          .map(([k, v]) => [k, Math.round(v as number)])
      )
    : {};

  const now = new Date().toISOString();
  return {
    id: raw.id,
    restaurantName: typeof raw.restaurantName === 'string' ? raw.restaurantName : '',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
    participants,
    items,
    splitMode,
    tax: validateTax(raw.tax),
    customMode,
    customAmountsSatang,
    note: typeof raw.note === 'string' ? raw.note : '',
  };
}

export function parseAndValidateBackup(jsonText: string): {
  ok: true;
  backup: BillSplitBackup;
} | {
  ok: false;
  error: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON file' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Backup file format is invalid' };
  }

  if (parsed.app !== 'BillSplit' || !Array.isArray(parsed.bills)) {
    return { ok: false, error: 'Not a BillSplit backup file' };
  }

  const validBills = parsed.bills
    .map(validateBill)
    .filter((b): b is Bill => b !== null);

  if (parsed.bills.length > 0 && validBills.length === 0) {
    return { ok: false, error: 'No valid bills found in backup file' };
  }

  const validDraft = parsed.draft ? validateBill(parsed.draft) ?? undefined : undefined;

  let validPrefs: AppPreferences | undefined;
  if (isRecord(parsed.preferences)) {
    validPrefs = {
      language: parsed.preferences.language === 'en' ? 'en' : 'th',
      theme:
        parsed.preferences.theme === 'light' || parsed.preferences.theme === 'dark'
          ? parsed.preferences.theme
          : 'system',
      currencySymbol:
        typeof parsed.preferences.currencySymbol === 'string' &&
        parsed.preferences.currencySymbol.trim()
          ? parsed.preferences.currencySymbol
          : '฿',
      defaultTax: validateTax(parsed.preferences.defaultTax),
    };
  }

  return {
    ok: true,
    backup: {
      app: 'BillSplit',
      schemaVersion: 1,
      exportedAt:
        typeof parsed.exportedAt === 'string'
          ? parsed.exportedAt
          : new Date().toISOString(),
      bills: validBills,
      draft: validDraft,
      preferences: validPrefs,
    },
  };
}
