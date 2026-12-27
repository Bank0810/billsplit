import type {
  Bill,
  BillCalculationResult,
  CalculationStep,
  PersonBreakdown,
  PersonItemLine,
} from '../types/bill';

const BPS_DENOMINATOR = 10000n;

/**
 * Safely parse a decimal currency string (e.g. "123.45", "1,250.5", "250")
 * into exact integer satang without floating point arithmetic.
 */
export function parseBahtToSatang(input: string): number {
  const cleaned = input.replace(/[,฿\s]/g, '').trim();
  if (!cleaned) return 0;
  if (!/^\d+(\.\d*)?$/.test(cleaned)) return 0;

  const [intPart = '0', fracPart = ''] = cleaned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const thirdDigit = fracPart.length > 2 ? Number(fracPart[2]) : 0;

  let satang = BigInt(intPart) * 100n + BigInt(paddedFrac);
  if (thirdDigit >= 5) {
    satang += 1n;
  }
  return Number(satang);
}

/**
 * Safely parse a decimal percent string (e.g. "10", "7.5", "12.25")
 * into integer basis points (1% = 100 bps, max 100% = 10000 bps).
 */
export function parsePercentToBps(input: string): number {
  const cleaned = input.replace(/[%\s]/g, '').trim();
  if (!cleaned) return 0;
  if (!/^\d+(\.\d*)?$/.test(cleaned)) return 0;

  const [intPart = '0', fracPart = ''] = cleaned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const thirdDigit = fracPart.length > 2 ? Number(fracPart[2]) : 0;

  let bps = BigInt(intPart) * 100n + BigInt(paddedFrac);
  if (thirdDigit >= 5) {
    bps += 1n;
  }
  if (bps > 10000n) bps = 10000n;
  return Number(bps);
}

/**
 * Convert basis points back to clean percentage string (e.g. 1000 -> "10", 750 -> "7.5").
 */
export function formatBpsToPercent(bps: number): string {
  const whole = Math.floor(bps / 100);
  const frac = Math.abs(bps % 100);
  if (frac === 0) return String(whole);
  const fracStr = String(frac).padStart(2, '0').replace(/0+$/, '');
  return `${whole}.${fracStr}`;
}

/**
 * Round half up for exact BigInt division (numerator >= 0, denominator > 0).
 */
function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) return 0n;
  if (numerator <= 0n) return 0n;
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/**
 * Calculate percentage of a satang amount using basis points with exact BigInt arithmetic.
 */
export function applyBps(amountSatang: bigint, bps: number): bigint {
  if (amountSatang <= 0n || bps <= 0) return 0n;
  return divRoundHalfUp(amountSatang * BigInt(bps), BPS_DENOMINATOR);
}

/**
 * Distribute an exact integer total across participants proportionally to integer weights
 * using the Largest Remainder Method (Hamilton apportionment) with BigInt precision.
 *
 * Guarantees: sum(returned array) === total (when totalWeight > 0).
 * Tie-breaking is deterministic by participant index so results never flicker.
 */
export function allocateByWeights(total: bigint, weights: bigint[]): bigint[] {
  const count = weights.length;
  if (count === 0) return [];
  if (total === 0n) return weights.map(() => 0n);

  const isNegative = total < 0n;
  const absTotal = isNegative ? -total : total;

  let totalWeight = 0n;
  for (const w of weights) {
    if (w > 0n) totalWeight += w;
  }

  // Fallback: if all weights are zero, split equally among all entries
  const effectiveWeights = totalWeight > 0n ? weights.map((w) => (w > 0n ? w : 0n)) : weights.map(() => 1n);
  const effectiveSum = totalWeight > 0n ? totalWeight : BigInt(count);

  const quotients: bigint[] = new Array(count);
  const remainders: { index: number; remainder: bigint }[] = new Array(count);
  let distributed = 0n;

  for (let i = 0; i < count; i++) {
    const num = absTotal * effectiveWeights[i];
    const q = num / effectiveSum;
    const r = num % effectiveSum;
    quotients[i] = q;
    remainders[i] = { index: i, remainder: r };
    distributed += q;
  }

  let leftover = absTotal - distributed;
  remainders.sort((a, b) => {
    if (b.remainder > a.remainder) return 1;
    if (b.remainder < a.remainder) return -1;
    return a.index - b.index;
  });

  for (let i = 0; leftover > 0n && i < remainders.length; i++) {
    if (effectiveWeights[remainders[i].index] > 0n) {
      quotients[remainders[i].index] += 1n;
      leftover -= 1n;
    }
  }

  if (isNegative) {
    return quotients.map((q) => -q);
  }
  return quotients;
}

/**
 * Format satang value as plain baht string with 2 decimals (e.g. "1,000.45").
 */
export function formatSatangPlain(satang: number): string {
  const isNeg = satang < 0;
  const abs = Math.abs(Math.trunc(satang));
  const baht = Math.floor(abs / 100);
  const rem = abs % 100;
  const formattedBaht = baht.toLocaleString('en-US');
  return `${isNeg ? '-' : ''}${formattedBaht}.${String(rem).padStart(2, '0')}`;
}

/**
 * Pure calculation engine for BillSplit.
 * Uses integer satang + BigInt math to eliminate floating-point errors
 * and guarantee sum(people.netSatang) === grandTotalSatang.
 */
export function calculateBill(bill: Bill): BillCalculationResult {
  const { participants, items, tax, splitMode, customMode, customAmountsSatang } = bill;
  const steps: CalculationStep[] = [];

  // 1. Subtotal = sum(unitPriceSatang * quantity)
  let subtotal = 0n;
  for (const item of items) {
    const qty = Math.max(0, Math.trunc(item.quantity));
    const unit = Math.max(0, Math.trunc(item.unitPriceSatang));
    subtotal += BigInt(unit) * BigInt(qty);
  }

  steps.push({
    id: 'subtotal',
    labelTh: 'ยอดรวมค่าอาหาร (Subtotal)',
    labelEn: 'Subtotal',
    formula: `${items.length} รายการ`,
    amountSatang: Number(subtotal),
    kind: 'base',
  });

  // Helper to compute capped discounts relative to a given base
  const computeDiscount = (base: bigint) => {
    const pctDisc = tax.percentDiscountEnabled ? applyBps(base, tax.percentDiscountBps) : 0n;
    const rawFixed = tax.fixedDiscountEnabled ? BigInt(Math.max(0, Math.trunc(tax.fixedDiscountSatang))) : 0n;
    const cappedPct = pctDisc > base ? base : pctDisc;
    const remainingAfterPct = base - cappedPct;
    const cappedFixed = rawFixed > remainingAfterPct ? remainingAfterPct : rawFixed;
    return { pctDisc: cappedPct, fixedDisc: cappedFixed, total: cappedPct + cappedFixed };
  };

  let percentDiscount = 0n;
  let fixedDiscount = 0n;
  let totalDiscount = 0n;
  let serviceCharge = 0n;
  let vat = 0n;
  let grandTotal = 0n;

  const pushDiscountSteps = (baseLabel: string, baseVal: bigint) => {
    if (tax.percentDiscountEnabled && tax.percentDiscountBps > 0 && percentDiscount > 0n) {
      steps.push({
        id: 'discount_pct',
        labelTh: `ส่วนลด ${formatBpsToPercent(tax.percentDiscountBps)}%`,
        labelEn: `Discount ${formatBpsToPercent(tax.percentDiscountBps)}%`,
        formula: `${formatSatangPlain(Number(baseVal))} × ${formatBpsToPercent(tax.percentDiscountBps)}% (${baseLabel})`,
        amountSatang: Number(percentDiscount),
        kind: 'subtract',
      });
    }
    if (tax.fixedDiscountEnabled && fixedDiscount > 0n) {
      steps.push({
        id: 'discount_fixed',
        labelTh: 'ส่วนลดจำนวนเงิน',
        labelEn: 'Fixed Discount',
        formula: `หักจาก${baseLabel}`,
        amountSatang: Number(fixedDiscount),
        kind: 'subtract',
      });
    }
  };

  const pushScStep = (baseLabel: string, baseVal: bigint) => {
    if (tax.serviceChargeEnabled && tax.serviceChargeBps > 0) {
      steps.push({
        id: 'service_charge',
        labelTh: `Service Charge ${formatBpsToPercent(tax.serviceChargeBps)}%`,
        labelEn: `Service Charge ${formatBpsToPercent(tax.serviceChargeBps)}%`,
        formula: `${baseLabel} (${formatSatangPlain(Number(baseVal))}) × ${formatBpsToPercent(tax.serviceChargeBps)}%`,
        amountSatang: Number(serviceCharge),
        kind: 'add',
      });
    }
  };

  const pushVatStep = (baseLabel: string, baseVal: bigint) => {
    if (tax.vatEnabled && tax.vatBps > 0) {
      steps.push({
        id: 'vat',
        labelTh: `VAT ${formatBpsToPercent(tax.vatBps)}%`,
        labelEn: `VAT ${formatBpsToPercent(tax.vatBps)}%`,
        formula: `${baseLabel} (${formatSatangPlain(Number(baseVal))}) × ${formatBpsToPercent(tax.vatBps)}%`,
        amountSatang: Number(vat),
        kind: 'add',
      });
    }
  };

  if (tax.discountTiming === 'before_sc') {
    const disc = computeDiscount(subtotal);
    percentDiscount = disc.pctDisc;
    fixedDiscount = disc.fixedDisc;
    totalDiscount = disc.total;
    const afterDiscount = subtotal - totalDiscount;
    pushDiscountSteps('ยอดค่าอาหาร', subtotal);

    serviceCharge = tax.serviceChargeEnabled ? applyBps(afterDiscount, tax.serviceChargeBps) : 0n;
    pushScStep(totalDiscount > 0n ? 'ยอดหลังหักส่วนลด' : 'Subtotal', afterDiscount);

    const vatBaseAmount =
      tax.vatBase === 'subtotal_plus_sc' ? afterDiscount + serviceCharge : afterDiscount;
    const vatBaseLabel =
      tax.vatBase === 'subtotal_plus_sc'
        ? tax.serviceChargeEnabled && serviceCharge > 0n
          ? totalDiscount > 0n
            ? 'ยอดหลังลด + SC'
            : 'Subtotal + SC'
          : totalDiscount > 0n
            ? 'ยอดหลังส่วนลด'
            : 'Subtotal'
        : totalDiscount > 0n
          ? 'ยอดหลังส่วนลด'
          : 'Subtotal';
    vat = tax.vatEnabled ? applyBps(vatBaseAmount, tax.vatBps) : 0n;
    pushVatStep(vatBaseLabel, vatBaseAmount);

    grandTotal = afterDiscount + serviceCharge + vat;
  } else if (tax.discountTiming === 'after_sc') {
    serviceCharge = tax.serviceChargeEnabled ? applyBps(subtotal, tax.serviceChargeBps) : 0n;
    pushScStep('Subtotal', subtotal);

    const withSc = subtotal + serviceCharge;
    const disc = computeDiscount(withSc);
    percentDiscount = disc.pctDisc;
    fixedDiscount = disc.fixedDisc;
    totalDiscount = disc.total;
    pushDiscountSteps(serviceCharge > 0n ? 'Subtotal + SC' : 'Subtotal', withSc);

    const vatBaseAmount =
      tax.vatBase === 'subtotal_plus_sc'
        ? withSc - totalDiscount
        : subtotal > totalDiscount
          ? subtotal - totalDiscount
          : 0n;
    const vatBaseLabel =
      tax.vatBase === 'subtotal_plus_sc' ? 'ยอดหลังหักส่วนลด' : 'Subtotal หลังหักส่วนลด';
    vat = tax.vatEnabled ? applyBps(vatBaseAmount, tax.vatBps) : 0n;
    pushVatStep(vatBaseLabel, vatBaseAmount);

    grandTotal = withSc - totalDiscount + vat;
  } else {
    // after_vat
    serviceCharge = tax.serviceChargeEnabled ? applyBps(subtotal, tax.serviceChargeBps) : 0n;
    pushScStep('Subtotal', subtotal);

    const vatBaseAmount = tax.vatBase === 'subtotal_plus_sc' ? subtotal + serviceCharge : subtotal;
    const vatBaseLabel =
      tax.vatBase === 'subtotal_plus_sc' && serviceCharge > 0n ? 'Subtotal + SC' : 'Subtotal';
    vat = tax.vatEnabled ? applyBps(vatBaseAmount, tax.vatBps) : 0n;
    pushVatStep(vatBaseLabel, vatBaseAmount);

    const beforeDiscount = subtotal + serviceCharge + vat;
    const disc = computeDiscount(beforeDiscount);
    percentDiscount = disc.pctDisc;
    fixedDiscount = disc.fixedDisc;
    totalDiscount = disc.total;
    pushDiscountSteps('ยอดรวมก่อนส่วนลด', beforeDiscount);

    grandTotal = beforeDiscount - totalDiscount;
  }

  steps.push({
    id: 'grand_total',
    labelTh: 'ยอดสุทธิทั้งหมด (Grand Total)',
    labelEn: 'Grand Total',
    formula: 'ยอดรวมที่ต้องชำระจริง',
    amountSatang: Number(grandTotal),
    kind: 'total',
  });

  // 2. Per-person allocation
  const n = participants.length;
  const unassignedItemIds: string[] = [];
  const personItemLines: PersonItemLine[][] = participants.map(() => []);
  const personSubtotals: bigint[] = participants.map(() => 0n);

  let hasCustomMismatch = false;
  let customDeltaSatang = 0;

  let people: PersonBreakdown[] = [];

  if (n > 0) {
    const idToIndex = new Map<string, number>();
    participants.forEach((p, idx) => idToIndex.set(p.id, idx));

    if (splitMode === 'equal') {
      const equalWeights = participants.map(() => 1n);
      const subShares = allocateByWeights(subtotal, equalWeights);
      const scShares = allocateByWeights(serviceCharge, equalWeights);
      const vatShares = allocateByWeights(vat, equalWeights);
      const discShares = allocateByWeights(totalDiscount, equalWeights);

      // Build net shares directly to guarantee exact balance, adjusting vat/sub if needed
      const targetNetShares = allocateByWeights(grandTotal, equalWeights);

      people = participants.map((p, i) => {
        const sub = subShares[i];
        const sc = scShares[i];
        const vt = vatShares[i];
        const disc = discShares[i];
        const rawNet = sub + sc + vt - disc;
        const drift = targetNetShares[i] - rawNet;
        // Absorb any 1-satang cross-bucket rounding drift into subtotal or net display coherently
        // To ensure sub + sc + vt - disc === net ALWAYS for each individual card:
        const adjustedDisc = drift < 0n ? disc - drift : disc;
        const adjustedSub = drift > 0n ? sub + drift : sub;
        const net = adjustedSub + sc + vt - adjustedDisc;

        const lines: PersonItemLine[] = items.map((item) => {
          const itemTotal = BigInt(Math.max(0, Math.trunc(item.unitPriceSatang))) * BigInt(Math.max(0, Math.trunc(item.quantity)));
          const perItem = allocateByWeights(itemTotal, equalWeights)[i];
          return {
            itemId: item.id,
            itemName: item.name,
            shareSatang: Number(perItem),
            shareWeight: 1,
            totalWeight: n,
            quantity: item.quantity,
          };
        });

        return {
          participantId: p.id,
          name: p.name,
          colorIndex: p.colorIndex,
          subtotalSatang: Number(adjustedSub),
          serviceChargeSatang: Number(sc),
          vatSatang: Number(vt),
          discountSatang: Number(adjustedDisc),
          netSatang: Number(net),
          items: lines,
        };
      });
    } else if (splitMode === 'individual' || splitMode === 'shared') {
      for (const item of items) {
        const itemTotal = BigInt(Math.max(0, Math.trunc(item.unitPriceSatang))) * BigInt(Math.max(0, Math.trunc(item.quantity)));
        if (itemTotal === 0n) continue;

        const validIds = item.participantIds.filter((pid) => idToIndex.has(pid));
        const activeWeights: { idx: number; weight: bigint }[] = [];

        if (splitMode === 'shared') {
          for (const pid of validIds) {
            const rawW = item.weights?.[pid] ?? 1;
            const w = Math.max(0, Math.round(rawW * 100)); // supports fractional weights like 0.5, 1.5
            if (w > 0) {
              activeWeights.push({ idx: idToIndex.get(pid)!, weight: BigInt(w) });
            }
          }
        } else {
          for (const pid of validIds) {
            activeWeights.push({ idx: idToIndex.get(pid)!, weight: 1n });
          }
        }

        if (activeWeights.length === 0) {
          unassignedItemIds.push(item.id);
          // For invariant safety during live editing, distribute unassigned item evenly across everyone
          // while flagging unassignedItemIds so UI clearly prompts the user to assign it.
          const fallbackWeights = participants.map(() => 1n);
          const shares = allocateByWeights(itemTotal, fallbackWeights);
          for (let i = 0; i < n; i++) {
            personSubtotals[i] += shares[i];
          }
          continue;
        }

        const weightArray = activeWeights.map((aw) => aw.weight);
        const totalWeightVal = activeWeights.reduce((acc, aw) => acc + Number(aw.weight), 0);
        const shares = allocateByWeights(itemTotal, weightArray);

        activeWeights.forEach((aw, k) => {
          personSubtotals[aw.idx] += shares[k];
          const displayW = splitMode === 'shared' ? Number(aw.weight) / 100 : 1;
          const displayTotalW = splitMode === 'shared' ? totalWeightVal / 100 : activeWeights.length;
          personItemLines[aw.idx].push({
            itemId: item.id,
            itemName: item.name,
            shareSatang: Number(shares[k]),
            shareWeight: displayW,
            totalWeight: displayTotalW,
            quantity: item.quantity,
          });
        });
      }

      // Proportional allocation of SC, VAT, and Discount based on each person's food subtotal
      const scShares = allocateByWeights(serviceCharge, personSubtotals);
      const vatShares = allocateByWeights(vat, personSubtotals);
      const discShares = allocateByWeights(totalDiscount, personSubtotals);

      // Reconcile per-person net = sub + sc + vat - disc
      // Because sum(sub) = subtotal, sum(sc) = serviceCharge, sum(vat) = vat, sum(disc) = totalDiscount,
      // sum(net) ALWAYS equals subtotal + serviceCharge + vat - totalDiscount === grandTotal!
      people = participants.map((p, i) => {
        const sub = personSubtotals[i];
        const sc = scShares[i];
        const vt = vatShares[i];
        const disc = discShares[i];
        const net = sub + sc + vt - disc;
        return {
          participantId: p.id,
          name: p.name,
          colorIndex: p.colorIndex,
          subtotalSatang: Number(sub),
          serviceChargeSatang: Number(sc),
          vatSatang: Number(vt),
          discountSatang: Number(disc),
          netSatang: Number(net),
          items: personItemLines[i],
        };
      });
    } else {
      // Custom Split
      const customRaw = participants.map((p) => BigInt(Math.max(0, Math.trunc(customAmountsSatang[p.id] ?? 0))));
      const customSum = customRaw.reduce((acc, v) => acc + v, 0n);

      if (customMode === 'net') {
        customDeltaSatang = Number(customSum - grandTotal);
        hasCustomMismatch = customSum !== grandTotal;

        const baseWeights = customSum > 0n ? customRaw : participants.map(() => 1n);
        const subShares = allocateByWeights(subtotal, baseWeights);
        const scShares = allocateByWeights(serviceCharge, baseWeights);
        const vatShares = allocateByWeights(vat, baseWeights);
        const discShares = allocateByWeights(totalDiscount, baseWeights);

        people = participants.map((p, i) => ({
          participantId: p.id,
          name: p.name,
          colorIndex: p.colorIndex,
          subtotalSatang: Number(subShares[i]),
          serviceChargeSatang: Number(scShares[i]),
          vatSatang: Number(vatShares[i]),
          discountSatang: Number(discShares[i]),
          netSatang: Number(customRaw[i]),
          items: [],
        }));
      } else {
        // customMode === 'subtotal'
        customDeltaSatang = Number(customSum - subtotal);
        hasCustomMismatch = customSum !== subtotal;

        const baseWeights = customSum > 0n ? customRaw : participants.map(() => 1n);
        const scShares = allocateByWeights(serviceCharge, baseWeights);
        const vatShares = allocateByWeights(vat, baseWeights);
        const discShares = allocateByWeights(totalDiscount, baseWeights);

        people = participants.map((p, i) => {
          const sub = customRaw[i];
          const sc = scShares[i];
          const vt = vatShares[i];
          const disc = discShares[i];
          return {
            participantId: p.id,
            name: p.name,
            colorIndex: p.colorIndex,
            subtotalSatang: Number(sub),
            serviceChargeSatang: Number(sc),
            vatSatang: Number(vt),
            discountSatang: Number(disc),
            netSatang: Number(sub + sc + vt - disc),
            items: [],
          };
        });
      }
    }
  }

  const sumPeopleNetSatang = people.reduce((acc, p) => acc + p.netSatang, 0);
  const isBalanced = n === 0 ? true : sumPeopleNetSatang === Number(grandTotal);

  return {
    subtotalSatang: Number(subtotal),
    percentDiscountSatang: Number(percentDiscount),
    fixedDiscountSatang: Number(fixedDiscount),
    totalDiscountSatang: Number(totalDiscount),
    serviceChargeSatang: Number(serviceCharge),
    vatSatang: Number(vat),
    grandTotalSatang: Number(grandTotal),
    steps,
    people,
    sumPeopleNetSatang,
    hasCustomMismatch,
    customDeltaSatang,
    unassignedItemIds,
    isBalanced,
  };
}

/**
 * Helper to create a balanced customAmountsSatang record from current bill totals.
 */
export function buildBalancedCustomAmounts(bill: Bill): Record<string, number> {
  const res = calculateBill({ ...bill, splitMode: 'equal' });
  const result: Record<string, number> = {};
  const target =
    bill.customMode === 'net' ? BigInt(res.grandTotalSatang) : BigInt(res.subtotalSatang);
  const shares = allocateByWeights(
    target,
    bill.participants.map(() => 1n)
  );
  bill.participants.forEach((p, idx) => {
    result[p.id] = Number(shares[idx]);
  });
  return result;
}
