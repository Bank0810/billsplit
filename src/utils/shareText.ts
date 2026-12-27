import type { AppLanguage, Bill, BillCalculationResult } from '../types/bill';
import { formatBpsToPercent } from '../engine/calculator';
import { formatDateOnly, formatMoney } from './format';

export function buildBillShareText(
  bill: Bill,
  calc: BillCalculationResult,
  language: AppLanguage,
  currencySymbol = '฿'
): string {
  const isTh = language === 'th';
  const title = bill.restaurantName.trim() || (isTh ? 'บิลค่าอาหาร' : 'Meal Bill');
  const lines: string[] = [];

  lines.push(`BillSplit — ${title}`);
  lines.push(formatDateOnly(bill.createdAt, language));
  lines.push('────────────────────');

  if (bill.items.length > 0) {
    lines.push(isTh ? 'รายการอาหาร:' : 'Items:');
    for (const item of bill.items) {
      const total = item.unitPriceSatang * item.quantity;
      const qtyPart = item.quantity > 1 ? ` ×${item.quantity}` : '';
      lines.push(`• ${item.name}${qtyPart}: ${formatMoney(total, currencySymbol)}`);
    }
    lines.push('────────────────────');
  }

  lines.push(`${isTh ? 'ยอดค่าอาหาร' : 'Subtotal'}: ${formatMoney(calc.subtotalSatang, currencySymbol)}`);
  if (calc.totalDiscountSatang > 0) {
    lines.push(
      `${isTh ? 'ส่วนลด' : 'Discount'}: -${formatMoney(calc.totalDiscountSatang, currencySymbol)}`
    );
  }
  if (bill.tax.serviceChargeEnabled && calc.serviceChargeSatang > 0) {
    lines.push(
      `Service Charge (${formatBpsToPercent(bill.tax.serviceChargeBps)}%): ${formatMoney(calc.serviceChargeSatang, currencySymbol)}`
    );
  }
  if (bill.tax.vatEnabled && calc.vatSatang > 0) {
    lines.push(
      `VAT (${formatBpsToPercent(bill.tax.vatBps)}%): ${formatMoney(calc.vatSatang, currencySymbol)}`
    );
  }
  lines.push(
    `${isTh ? 'ยอดรวมสุทธิ' : 'Grand Total'}: ${formatMoney(calc.grandTotalSatang, currencySymbol)}`
  );
  lines.push('────────────────────');
  lines.push(isTh ? 'ยอดที่แต่ละคนต้องจ่าย:' : 'Amount per person:');

  for (const p of calc.people) {
    lines.push(`• ${p.name}: ${formatMoney(p.netSatang, currencySymbol)}`);
  }

  if (bill.note?.trim()) {
    lines.push('────────────────────');
    lines.push(`${isTh ? 'หมายเหตุ' : 'Note'}: ${bill.note.trim()}`);
  }

  return lines.join('\n');
}
