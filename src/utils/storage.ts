import type { AppPreferences, Bill, TaxSettings } from '../types/bill';
import { DEFAULT_PREFERENCES, DEFAULT_TAX_SETTINGS } from '../types/bill';
import { createId } from './format';

const BILLS_KEY = 'billsplit_history_v1';
const DRAFT_KEY = 'billsplit_draft_v1';
const PREFS_KEY = 'billsplit_prefs_v1';

export function createEmptyBill(defaultTax: TaxSettings = DEFAULT_TAX_SETTINGS): Bill {
  const now = new Date().toISOString();
  const p1 = { id: createId('p'), name: 'คนที่ 1', colorIndex: 0 };
  const p2 = { id: createId('p'), name: 'คนที่ 2', colorIndex: 1 };
  return {
    id: createId('bill'),
    restaurantName: '',
    createdAt: now,
    updatedAt: now,
    participants: [p1, p2],
    items: [],
    splitMode: 'individual',
    tax: { ...defaultTax },
    customMode: 'net',
    customAmountsSatang: {},
    note: '',
  };
}

/**
 * Sample bill loader triggered ONLY by explicit user button click ("ลองตัวอย่าง 4 คน")
 * using the exact scenario described in the user specification.
 */
export function createExampleBill(defaultTax: TaxSettings = DEFAULT_TAX_SETTINGS): Bill {
  const now = new Date().toISOString();
  const p1 = { id: createId('p'), name: 'นัท', colorIndex: 0 };
  const p2 = { id: createId('p'), name: 'บี', colorIndex: 1 };
  const p3 = { id: createId('p'), name: 'ซี', colorIndex: 2 };
  const p4 = { id: createId('p'), name: 'ดี', colorIndex: 3 };
  const allIds = [p1.id, p2.id, p3.id, p4.id];
  return {
    id: createId('bill'),
    restaurantName: 'ตัวอย่างบิล 4 คน',
    createdAt: now,
    updatedAt: now,
    participants: [p1, p2, p3, p4],
    items: [
      { id: createId('i'), name: 'อาหาร A', unitPriceSatang: 25000, quantity: 1, participantIds: [p1.id] },
      { id: createId('i'), name: 'อาหาร B', unitPriceSatang: 18000, quantity: 1, participantIds: [p2.id] },
      { id: createId('i'), name: 'อาหาร C', unitPriceSatang: 32000, quantity: 1, participantIds: [p3.id] },
      { id: createId('i'), name: 'เครื่องดื่ม', unitPriceSatang: 10000, quantity: 1, participantIds: allIds },
    ],
    splitMode: 'individual',
    tax: {
      ...defaultTax,
      serviceChargeEnabled: true,
      serviceChargeBps: 1000,
      vatEnabled: true,
      vatBps: 700,
      vatBase: 'subtotal_plus_sc',
      percentDiscountEnabled: false,
      fixedDiscountEnabled: false,
    },
    customMode: 'net',
    customAmountsSatang: {},
    note: '',
  };
}

export function loadSavedBills(): Bill[] {
  try {
    const raw = localStorage.getItem(BILLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Bill[];
  } catch {
    return [];
  }
}

export function saveBills(bills: Bill[]): void {
  try {
    localStorage.setItem(BILLS_KEY, JSON.stringify(bills));
  } catch {
    // Storage quota exceeded or disabled
  }
}

export function loadDraftBill(defaultTax: TaxSettings = DEFAULT_TAX_SETTINGS): Bill {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return createEmptyBill(defaultTax);
    const parsed = JSON.parse(raw) as Bill;
    if (!parsed || !Array.isArray(parsed.participants) || !Array.isArray(parsed.items)) {
      return createEmptyBill(defaultTax);
    }
    return parsed;
  } catch {
    return createEmptyBill(defaultTax);
  }
}

export function saveDraftBill(bill: Bill): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(bill));
  } catch {
    // Ignore storage errors
  }
}

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      language: parsed.language === 'en' ? 'en' : 'th',
      theme: parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : 'system',
      currencySymbol: typeof parsed.currencySymbol === 'string' && parsed.currencySymbol.trim()
        ? parsed.currencySymbol
        : '฿',
      defaultTax: {
        ...DEFAULT_TAX_SETTINGS,
        ...(parsed.defaultTax ?? {}),
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}
