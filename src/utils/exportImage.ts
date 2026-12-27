import type { AppLanguage, Bill, BillCalculationResult } from '../types/bill';
import { formatBpsToPercent } from '../engine/calculator';
import { formatDateTime, formatMoney } from './format';

/**
 * Generates a crisp high-DPI PNG receipt image entirely client-side (offline-safe).
 */
export async function renderBillReceiptBlob(
  bill: Bill,
  calc: BillCalculationResult,
  language: AppLanguage,
  currencySymbol = '฿'
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const isTh = language === 'th';
  const dpr = 2;
  const width = 440;
  const padX = 28;
  const contentW = width - padX * 2;

  const fontDisplay = '"Prompt", "IBM Plex Sans Thai", system-ui, sans-serif';
  const fontBody = '"IBM Plex Sans Thai", "Prompt", system-ui, sans-serif';
  const fontMono = '"IBM Plex Mono", ui-monospace, monospace';

  // Calculate dynamic height
  const itemsCount = bill.items.length;
  const peopleCount = calc.people.length;
  const taxLinesCount =
    1 +
    (calc.totalDiscountSatang > 0 ? 1 : 0) +
    (bill.tax.serviceChargeEnabled && calc.serviceChargeSatang > 0 ? 1 : 0) +
    (bill.tax.vatEnabled && calc.vatSatang > 0 ? 1 : 0);

  const noteHeight = bill.note?.trim() ? 48 : 0;
  const height =
    148 +
    (itemsCount > 0 ? 32 + itemsCount * 28 + 20 : 0) +
    32 +
    taxLinesCount * 26 +
    58 +
    (peopleCount > 0 ? 38 + peopleCount * 52 : 0) +
    noteHeight +
    56;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable');
  }
  ctx.scale(dpr, dpr);

  // Outer light background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Top emerald accent bar
  ctx.fillStyle = '#0D7A5F';
  ctx.fillRect(0, 0, width, 6);

  let y = 38;

  // Brand + title
  ctx.fillStyle = '#0D7A5F';
  ctx.font = `600 13px ${fontDisplay}`;
  ctx.textAlign = 'left';
  ctx.fillText('BillSplit', padX, y);

  ctx.fillStyle = '#64748B';
  ctx.font = `400 12px ${fontBody}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatDateTime(bill.createdAt, language), width - padX, y);

  y += 32;
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 22px ${fontDisplay}`;
  ctx.textAlign = 'left';
  const title = bill.restaurantName.trim() || (isTh ? 'สรุปบิลค่าอาหาร' : 'Bill Summary');
  ctx.fillText(title.slice(0, 32), padX, y);

  y += 24;
  ctx.fillStyle = '#64748B';
  ctx.font = `400 13px ${fontBody}`;
  ctx.fillText(
    `${calc.people.length} ${isTh ? 'คน' : 'people'} · ${bill.items.length} ${isTh ? 'รายการ' : 'items'}`,
    padX,
    y
  );

  y += 24;
  const drawDivider = () => {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 20;
  };

  drawDivider();

  // Items
  if (itemsCount > 0) {
    ctx.fillStyle = '#475569';
    ctx.font = `600 12px ${fontDisplay}`;
    ctx.textAlign = 'left';
    ctx.fillText(isTh ? 'รายการอาหาร' : 'Items', padX, y);
    y += 24;

    for (const item of bill.items) {
      const qtyPart = item.quantity > 1 ? ` ×${item.quantity}` : '';
      const label = `${item.name}${qtyPart}`;
      ctx.fillStyle = '#1E293B';
      ctx.font = `400 14px ${fontBody}`;
      ctx.textAlign = 'left';
      ctx.fillText(label.length > 26 ? `${label.slice(0, 25)}…` : label, padX, y);

      ctx.fillStyle = '#0F172A';
      ctx.font = `500 14px ${fontMono}`;
      ctx.textAlign = 'right';
      ctx.fillText(
        formatMoney(item.unitPriceSatang * item.quantity, currencySymbol),
        width - padX,
        y
      );
      y += 28;
    }
    y += 6;
    drawDivider();
  }

  // Tax summary
  const drawRow = (label: string, val: string, isDiscount = false) => {
    ctx.fillStyle = '#475569';
    ctx.font = `400 14px ${fontBody}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, padX, y);

    ctx.fillStyle = isDiscount ? '#0D7A5F' : '#0F172A';
    ctx.font = `500 14px ${fontMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(val, width - padX, y);
    y += 26;
  };

  drawRow(isTh ? 'ยอดรวมค่าอาหาร' : 'Subtotal', formatMoney(calc.subtotalSatang, currencySymbol));
  if (calc.totalDiscountSatang > 0) {
    drawRow(
      isTh ? 'ส่วนลด' : 'Discount',
      `-${formatMoney(calc.totalDiscountSatang, currencySymbol)}`,
      true
    );
  }
  if (bill.tax.serviceChargeEnabled && calc.serviceChargeSatang > 0) {
    drawRow(
      `Service Charge (${formatBpsToPercent(bill.tax.serviceChargeBps)}%)`,
      formatMoney(calc.serviceChargeSatang, currencySymbol)
    );
  }
  if (bill.tax.vatEnabled && calc.vatSatang > 0) {
    drawRow(
      `VAT (${formatBpsToPercent(bill.tax.vatBps)}%)`,
      formatMoney(calc.vatSatang, currencySymbol)
    );
  }

  y += 8;
  // Grand total box
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(padX, y - 22, contentW, 48);
  ctx.fillStyle = '#0F172A';
  ctx.font = `600 15px ${fontDisplay}`;
  ctx.textAlign = 'left';
  ctx.fillText(isTh ? 'ยอดรวมสุทธิ' : 'Grand Total', padX + 14, y + 7);
  ctx.fillStyle = '#0D7A5F';
  ctx.font = `600 20px ${fontMono}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatMoney(calc.grandTotalSatang, currencySymbol), width - padX - 14, y + 8);
  y += 48;

  // Per person section
  if (peopleCount > 0) {
    ctx.fillStyle = '#475569';
    ctx.font = `600 12px ${fontDisplay}`;
    ctx.textAlign = 'left';
    ctx.fillText(isTh ? 'ยอดที่แต่ละคนต้องจ่าย' : 'Per Person Breakdown', padX, y);
    y += 24;

    for (const p of calc.people) {
      ctx.fillStyle = '#0F172A';
      ctx.font = `600 15px ${fontDisplay}`;
      ctx.textAlign = 'left';
      ctx.fillText(p.name.slice(0, 22), padX, y);

      ctx.fillStyle = '#0D7A5F';
      ctx.font = `600 15px ${fontMono}`;
      ctx.textAlign = 'right';
      ctx.fillText(formatMoney(p.netSatang, currencySymbol), width - padX, y);

      y += 18;
      ctx.fillStyle = '#64748B';
      ctx.font = `400 11px ${fontMono}`;
      ctx.textAlign = 'left';
      const detailParts = [
        `${isTh ? 'อาหาร' : 'Food'} ${formatMoney(p.subtotalSatang, currencySymbol)}`,
      ];
      if (p.serviceChargeSatang > 0) {
        detailParts.push(`SC ${formatMoney(p.serviceChargeSatang, currencySymbol)}`);
      }
      if (p.vatSatang > 0) {
        detailParts.push(`VAT ${formatMoney(p.vatSatang, currencySymbol)}`);
      }
      if (p.discountSatang > 0) {
        detailParts.push(`-${formatMoney(p.discountSatang, currencySymbol)}`);
      }
      ctx.fillText(detailParts.join(' · '), padX, y);
      y += 14;
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(width - padX, y);
      ctx.stroke();
      y += 20;
    }
  }

  if (bill.note?.trim()) {
    ctx.fillStyle = '#64748B';
    ctx.font = `400 12px ${fontBody}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${isTh ? 'หมายเหตุ' : 'Note'}: ${bill.note.trim().slice(0, 48)}`, padX, y + 6);
    y += 32;
  }

  // Footer
  ctx.fillStyle = '#94A3B8';
  ctx.font = `400 11px ${fontBody}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    isTh ? 'คำนวณด้วย BillSplit · แม่นยำระดับสตางค์' : 'Calculated with BillSplit · Exact satang math',
    width / 2,
    height - 20
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export image'));
    }, 'image/png');
  });
}

export async function downloadBillImage(
  bill: Bill,
  calc: BillCalculationResult,
  language: AppLanguage,
  currencySymbol = '฿'
): Promise<void> {
  const blob = await renderBillReceiptBlob(bill, calc, language, currencySymbol);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (bill.restaurantName.trim() || 'billsplit')
    .replace(/[^\wก-๙-]+/g, '-')
    .slice(0, 32);
  a.href = url;
  a.download = `${slug}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
