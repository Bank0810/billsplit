export type SplitMode = 'equal' | 'individual' | 'shared' | 'custom';

export type VatBase = 'subtotal_plus_sc' | 'subtotal_only';

export type DiscountTiming = 'before_sc' | 'after_sc' | 'after_vat';

export type CustomInputMode = 'subtotal' | 'net';

export type ScreenId =
  | 'home'
  | 'new_bill'
  | 'split'
  | 'tax'
  | 'summary'
  | 'history'
  | 'settings';

export type AppLanguage = 'th' | 'en';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Participant {
  id: string;
  name: string;
  /** Optional custom color index 0-7 for subtle avatar initial badge */
  colorIndex: number;
}

export interface BillItem {
  id: string;
  name: string;
  /** Unit price in integer satang (1 THB = 100 satang) */
  unitPriceSatang: number;
  /** Positive integer quantity */
  quantity: number;
  /** IDs of participants sharing this item (for individual & shared modes) */
  participantIds: string[];
  /** Optional weights per participantId (defaults to 1 each for shared mode) */
  weights?: Record<string, number>;
}

export interface TaxSettings {
  serviceChargeEnabled: boolean;
  /** Rate in basis points (10% = 1000) */
  serviceChargeBps: number;
  vatEnabled: boolean;
  /** Rate in basis points (7% = 700) */
  vatBps: number;
  /** Whether VAT base includes Service Charge */
  vatBase: VatBase;
  percentDiscountEnabled: boolean;
  /** Discount percentage in basis points (5% = 500) */
  percentDiscountBps: number;
  fixedDiscountEnabled: boolean;
  /** Fixed discount in integer satang */
  fixedDiscountSatang: number;
  /** Where discounts are applied in the calculation pipeline */
  discountTiming: DiscountTiming;
}

export interface Bill {
  id: string;
  restaurantName: string;
  /** ISO date string */
  createdAt: string;
  updatedAt: string;
  participants: Participant[];
  items: BillItem[];
  splitMode: SplitMode;
  tax: TaxSettings;
  customMode: CustomInputMode;
  /** ParticipantId -> exact satang (subtotal or net depending on customMode) */
  customAmountsSatang: Record<string, number>;
  note?: string;
}

export interface CalculationStep {
  id: string;
  labelTh: string;
  labelEn: string;
  formula: string;
  amountSatang: number;
  /** Sign for visual presentation */
  kind: 'base' | 'add' | 'subtract' | 'total';
}

export interface PersonItemLine {
  itemId: string;
  itemName: string;
  shareSatang: number;
  shareWeight: number;
  totalWeight: number;
  quantity: number;
}

export interface PersonBreakdown {
  participantId: string;
  name: string;
  colorIndex: number;
  subtotalSatang: number;
  serviceChargeSatang: number;
  vatSatang: number;
  discountSatang: number;
  netSatang: number;
  items: PersonItemLine[];
}

export interface BillCalculationResult {
  subtotalSatang: number;
  percentDiscountSatang: number;
  fixedDiscountSatang: number;
  totalDiscountSatang: number;
  serviceChargeSatang: number;
  vatSatang: number;
  grandTotalSatang: number;
  steps: CalculationStep[];
  people: PersonBreakdown[];
  /** Sum of all people's net amounts (always checked against grandTotalSatang) */
  sumPeopleNetSatang: number;
  /** True when custom mode inputs do not match bill total (subtotal or net) */
  hasCustomMismatch: boolean;
  /** Difference (customSum - targetSum) in satang */
  customDeltaSatang: number;
  /** Unassigned items count (in individual/shared mode) */
  unassignedItemIds: string[];
  /** True when sumPeopleNetSatang === grandTotalSatang */
  isBalanced: boolean;
}

export interface AppPreferences {
  language: AppLanguage;
  theme: ThemeMode;
  defaultTax: TaxSettings;
  currencySymbol: string;
}

export const DEFAULT_TAX_SETTINGS: TaxSettings = {
  serviceChargeEnabled: true,
  serviceChargeBps: 1000, // 10%
  vatEnabled: true,
  vatBps: 700, // 7%
  vatBase: 'subtotal_plus_sc',
  percentDiscountEnabled: false,
  percentDiscountBps: 0,
  fixedDiscountEnabled: false,
  fixedDiscountSatang: 0,
  discountTiming: 'before_sc',
};

export const DEFAULT_PREFERENCES: AppPreferences = {
  language: 'th',
  theme: 'system',
  defaultTax: DEFAULT_TAX_SETTINGS,
  currencySymbol: '฿',
};
