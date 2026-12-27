import assert from 'node:assert/strict';
import test from 'node:test';
import type { Bill } from '../types/bill';
import { DEFAULT_TAX_SETTINGS } from '../types/bill';
import {
  allocateByWeights,
  calculateBill,
  parseBahtToSatang,
  parsePercentToBps,
} from './calculator';

function makeBill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: 'test-bill',
    restaurantName: 'Test Restaurant',
    createdAt: '2026-12-27T12:00:00.000Z',
    updatedAt: '2026-12-27T12:00:00.000Z',
    participants: [
      { id: 'p1', name: 'A', colorIndex: 0 },
      { id: 'p2', name: 'B', colorIndex: 1 },
    ],
    items: [{ id: 'i1', name: 'Item 1', unitPriceSatang: 10000, quantity: 1, participantIds: ['p1', 'p2'] }],
    splitMode: 'equal',
    tax: { ...DEFAULT_TAX_SETTINGS },
    customMode: 'net',
    customAmountsSatang: {},
    ...overrides,
  };
}

function assertExactBalance(bill: Bill, label: string) {
  const res = calculateBill(bill);
  assert.equal(
    res.sumPeopleNetSatang,
    res.grandTotalSatang,
    `${label}: sum of people (${res.sumPeopleNetSatang}) must equal grandTotal (${res.grandTotalSatang})`
  );
  assert.equal(res.isBalanced, true, `${label}: isBalanced must be true`);
  for (const p of res.people) {
    assert.equal(
      p.subtotalSatang + p.serviceChargeSatang + p.vatSatang - p.discountSatang,
      p.netSatang,
      `${label}: person ${p.name} breakdown must reconcile exactly`
    );
  }
  return res;
}

test('parsing currency and percent strings accurately without float errors', () => {
  assert.equal(parseBahtToSatang('0.1'), 10);
  assert.equal(parseBahtToSatang('19.99'), 1999);
  assert.equal(parseBahtToSatang('1,234.56'), 123456);
  assert.equal(parseBahtToSatang('100.005'), 10001); // round half up
  assert.equal(parsePercentToBps('10'), 1000);
  assert.equal(parsePercentToBps('7'), 700);
  assert.equal(parsePercentToBps('7.25'), 725);
});

test('QA 1: Equal split between 2 people with SC 10% and VAT 7%', () => {
  const bill = makeBill({
    items: [{ id: 'i1', name: 'Dinner', unitPriceSatang: 100000, quantity: 1, participantIds: ['p1', 'p2'] }],
  });
  const res = assertExactBalance(bill, '2-person equal');
  assert.equal(res.subtotalSatang, 100000);
  assert.equal(res.serviceChargeSatang, 10000);
  assert.equal(res.vatSatang, 7700);
  assert.equal(res.grandTotalSatang, 117700);
  assert.equal(res.people[0].netSatang, 58850);
  assert.equal(res.people[1].netSatang, 58850);
});

test('QA 2: Equal split between 5 people', () => {
  const people = Array.from({ length: 5 }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Person ${i + 1}`,
    colorIndex: i,
  }));
  const bill = makeBill({
    participants: people,
    items: [{ id: 'i1', name: 'Set Menu', unitPriceSatang: 123456, quantity: 1, participantIds: people.map((p) => p.id) }],
  });
  const res = assertExactBalance(bill, '5-person equal');
  assert.equal(res.subtotalSatang, 123456);
  assert.equal(res.sumPeopleNetSatang, res.grandTotalSatang);
});

test('QA 3: Uneven split (3 people and 7 people) distributes satang remainders cleanly', () => {
  const three = ['p1', 'p2', 'p3'].map((id, i) => ({ id, name: id, colorIndex: i }));
  const res3 = assertExactBalance(
    makeBill({
      participants: three,
      tax: { ...DEFAULT_TAX_SETTINGS, serviceChargeEnabled: false, vatEnabled: false },
      items: [{ id: 'i1', name: 'Coffee', unitPriceSatang: 10000, quantity: 1, participantIds: three.map((p) => p.id) }],
    }),
    '100 / 3'
  );
  assert.deepEqual(
    res3.people.map((p) => p.netSatang),
    [3334, 3333, 3333]
  );

  const seven = Array.from({ length: 7 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, colorIndex: i }));
  const res7 = assertExactBalance(
    makeBill({
      participants: seven,
      items: [{ id: 'i1', name: 'Buffet', unitPriceSatang: 100000, quantity: 1, participantIds: seven.map((p) => p.id) }],
    }),
    '1000 / 7 with SC+VAT'
  );
  const nets = res7.people.map((p) => p.netSatang);
  assert.ok(Math.max(...nets) - Math.min(...nets) <= 1, 'Difference must be at most 1 satang');
});

test('QA 4: Service Charge only', () => {
  const bill = makeBill({
    tax: { ...DEFAULT_TAX_SETTINGS, serviceChargeEnabled: true, serviceChargeBps: 1000, vatEnabled: false },
    items: [{ id: 'i1', name: 'Steak', unitPriceSatang: 50000, quantity: 2, participantIds: ['p1', 'p2'] }],
  });
  const res = assertExactBalance(bill, 'SC only');
  assert.equal(res.subtotalSatang, 100000);
  assert.equal(res.serviceChargeSatang, 10000);
  assert.equal(res.vatSatang, 0);
  assert.equal(res.grandTotalSatang, 110000);
});

test('QA 5: VAT only', () => {
  const bill = makeBill({
    tax: { ...DEFAULT_TAX_SETTINGS, serviceChargeEnabled: false, vatEnabled: true, vatBps: 700 },
    items: [{ id: 'i1', name: 'Ramen', unitPriceSatang: 30000, quantity: 1, participantIds: ['p1', 'p2'] }],
  });
  const res = assertExactBalance(bill, 'VAT only');
  assert.equal(res.serviceChargeSatang, 0);
  assert.equal(res.vatSatang, 2100);
  assert.equal(res.grandTotalSatang, 32100);
});

test('QA 6: Both VAT and Service Charge with both VAT base modes', () => {
  const billPlusSc = makeBill({
    tax: { ...DEFAULT_TAX_SETTINGS, vatBase: 'subtotal_plus_sc' },
    items: [{ id: 'i1', name: 'Meal', unitPriceSatang: 85000, quantity: 1, participantIds: ['p1', 'p2'] }],
  });
  const resPlus = assertExactBalance(billPlusSc, 'VAT on Subtotal + SC');
  // Prompt example: 850 + SC 85 = 935, VAT 7% = 65.45, Grand Total = 1000.45
  assert.equal(resPlus.serviceChargeSatang, 8500);
  assert.equal(resPlus.vatSatang, 6545);
  assert.equal(resPlus.grandTotalSatang, 100045);

  const billSubOnly = makeBill({
    tax: { ...DEFAULT_TAX_SETTINGS, vatBase: 'subtotal_only' },
    items: [{ id: 'i1', name: 'Meal', unitPriceSatang: 85000, quantity: 1, participantIds: ['p1', 'p2'] }],
  });
  const resSub = assertExactBalance(billSubOnly, 'VAT on Subtotal only');
  // SC = 85.00, VAT = 850 * 7% = 59.50, Grand Total = 994.50
  assert.equal(resSub.serviceChargeSatang, 8500);
  assert.equal(resSub.vatSatang, 5950);
  assert.equal(resSub.grandTotalSatang, 99450);
});

test('QA 7: Discounts (% and Fixed) across all calculation orders', () => {
  // Before SC: 1000 - 10% (100) - 50 = 850, SC 10% = 85, VAT 7% of 935 = 65.45, Total = 1000.45
  const before = assertExactBalance(
    makeBill({
      items: [{ id: 'i1', name: 'Meal', unitPriceSatang: 100000, quantity: 1, participantIds: ['p1', 'p2'] }],
      tax: {
        ...DEFAULT_TAX_SETTINGS,
        percentDiscountEnabled: true,
        percentDiscountBps: 1000,
        fixedDiscountEnabled: true,
        fixedDiscountSatang: 5000,
        discountTiming: 'before_sc',
      },
    }),
    'discount before SC'
  );
  assert.equal(before.totalDiscountSatang, 15000);
  assert.equal(before.serviceChargeSatang, 8500);
  assert.equal(before.vatSatang, 6545);
  assert.equal(before.grandTotalSatang, 100045);

  // After SC: 1000 + 100 = 1100, - 10% (110) = 990, VAT 7% = 69.30, Total = 1059.30
  const afterSc = assertExactBalance(
    makeBill({
      items: [{ id: 'i1', name: 'Meal', unitPriceSatang: 100000, quantity: 1, participantIds: ['p1', 'p2'] }],
      tax: {
        ...DEFAULT_TAX_SETTINGS,
        percentDiscountEnabled: true,
        percentDiscountBps: 1000,
        discountTiming: 'after_sc',
      },
    }),
    'discount after SC'
  );
  assert.equal(afterSc.serviceChargeSatang, 10000);
  assert.equal(afterSc.totalDiscountSatang, 11000);
  assert.equal(afterSc.vatSatang, 6930);
  assert.equal(afterSc.grandTotalSatang, 105930);

  // After VAT: 1000 + 100 + 77 = 1177, - 100 fixed = 1077
  const afterVat = assertExactBalance(
    makeBill({
      items: [{ id: 'i1', name: 'Meal', unitPriceSatang: 100000, quantity: 1, participantIds: ['p1', 'p2'] }],
      tax: {
        ...DEFAULT_TAX_SETTINGS,
        fixedDiscountEnabled: true,
        fixedDiscountSatang: 10000,
        discountTiming: 'after_vat',
      },
    }),
    'discount after VAT'
  );
  assert.equal(afterVat.grandTotalSatang, 107700);
});

test('QA 8: Shared items with custom proportional weights', () => {
  const people = ['p1', 'p2', 'p3'].map((id, i) => ({ id, name: id, colorIndex: i }));
  const bill = makeBill({
    participants: people,
    splitMode: 'shared',
    tax: { ...DEFAULT_TAX_SETTINGS, serviceChargeEnabled: false, vatEnabled: false },
    items: [
      {
        id: 'i1',
        name: 'Shared Hotpot',
        unitPriceSatang: 60000,
        quantity: 1,
        participantIds: ['p1', 'p2', 'p3'],
        weights: { p1: 2, p2: 1, p3: 1 }, // p1 eats double share (300), p2 (150), p3 (150)
      },
    ],
  });
  const res = assertExactBalance(bill, 'weighted shared item');
  assert.deepEqual(
    res.people.map((p) => p.netSatang),
    [30000, 15000, 15000]
  );
});

test('QA 9: Participant who does not eat any items pays exactly 0', () => {
  const people = ['p1', 'p2', 'p3', 'p4'].map((id, i) => ({ id, name: id, colorIndex: i }));
  const bill = makeBill({
    participants: people,
    splitMode: 'individual',
    items: [
      { id: 'i1', name: 'อาหาร A', unitPriceSatang: 25000, quantity: 1, participantIds: ['p1'] },
      { id: 'i2', name: 'อาหาร B', unitPriceSatang: 18000, quantity: 1, participantIds: ['p2'] },
      { id: 'i3', name: 'อาหาร C', unitPriceSatang: 32000, quantity: 1, participantIds: ['p3'] },
      { id: 'i4', name: 'เครื่องดื่ม', unitPriceSatang: 10000, quantity: 1, participantIds: ['p1', 'p2', 'p3'] },
    ],
  });
  const res = assertExactBalance(bill, 'zero-item diner');
  assert.equal(res.subtotalSatang, 85000);
  assert.equal(res.grandTotalSatang, 100045);
  assert.equal(res.people[3].subtotalSatang, 0);
  assert.equal(res.people[3].serviceChargeSatang, 0);
  assert.equal(res.people[3].vatSatang, 0);
  assert.equal(res.people[3].netSatang, 0);
});

test('QA 10: High-value bill (50,000,000 THB) has zero overflow or floating-point error', () => {
  const people = ['p1', 'p2', 'p3'].map((id, i) => ({ id, name: id, colorIndex: i }));
  const bill = makeBill({
    participants: people,
    items: [
      {
        id: 'i1',
        name: 'Corporate Gala Banquet',
        unitPriceSatang: 5000000000, // 50,000,000.00 THB
        quantity: 1,
        participantIds: ['p1', 'p2', 'p3'],
      },
    ],
  });
  const res = assertExactBalance(bill, '50M THB bill');
  assert.equal(res.subtotalSatang, 5000000000);
  assert.equal(res.serviceChargeSatang, 500000000);
  assert.equal(res.vatSatang, 385000000);
  assert.equal(res.grandTotalSatang, 5885000000);
});

test('QA 11: Rounding stress test across odd primes and satang fractions', () => {
  const amounts = [1, 7, 33, 99, 101, 333, 999, 12345, 77777];
  const counts = [2, 3, 5, 6, 7, 9, 11];
  for (const amt of amounts) {
    for (const c of counts) {
      const weights = Array.from({ length: c }, () => 1n);
      const shares = allocateByWeights(BigInt(amt), weights);
      const sum = shares.reduce((a, b) => a + b, 0n);
      assert.equal(sum, BigInt(amt), `allocateByWeights failed for ${amt}/${c}`);
    }
  }
});

test('QA 12: Prompt example (4 people, A=250, B=180, C=320, Drink=100)', () => {
  const people = ['นัท', 'บี', 'ซี', 'ดี'].map((name, i) => ({ id: `p${i + 1}`, name, colorIndex: i }));
  const bill = makeBill({
    participants: people,
    splitMode: 'individual',
    items: [
      { id: 'i1', name: 'อาหาร A', unitPriceSatang: 25000, quantity: 1, participantIds: ['p1'] },
      { id: 'i2', name: 'อาหาร B', unitPriceSatang: 18000, quantity: 1, participantIds: ['p2'] },
      { id: 'i3', name: 'อาหาร C', unitPriceSatang: 32000, quantity: 1, participantIds: ['p3'] },
      { id: 'i4', name: 'เครื่องดื่ม', unitPriceSatang: 10000, quantity: 1, participantIds: ['p1', 'p2', 'p3', 'p4'] },
    ],
  });
  const res = assertExactBalance(bill, 'prompt example 4 people');
  assert.equal(res.subtotalSatang, 85000);
  assert.equal(res.serviceChargeSatang, 8500);
  assert.equal(res.vatSatang, 6545);
  assert.equal(res.grandTotalSatang, 100045);
  assert.equal(res.people[0].subtotalSatang, 27500);
  assert.equal(res.people[1].subtotalSatang, 20500);
  assert.equal(res.people[2].subtotalSatang, 34500);
  assert.equal(res.people[3].subtotalSatang, 2500);
});
