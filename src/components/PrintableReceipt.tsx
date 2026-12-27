import React from 'react';
import type { AppLanguage, Bill, BillCalculationResult } from '../types/bill';
import { formatBpsToPercent } from '../engine/calculator';
import { formatDateTime, formatMoney } from '../utils/format';

interface PrintableReceiptProps {
  bill: Bill;
  calc: BillCalculationResult;
  language: AppLanguage;
  currencySymbol: string;
}

export const PrintableReceipt: React.FC<PrintableReceiptProps> = ({
  bill,
  calc,
  language,
  currencySymbol,
}) => {
  const isTh = language === 'th';

  return (
    <div className="print-only max-w-[180mm] mx-auto text-slate-900 bg-white">
      <div className="border-b-2 border-slate-900 pb-4 mb-6 flex items-end justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-emerald-800">BillSplit</p>
          <h1 className="font-display text-2xl font-bold mt-1">
            {bill.restaurantName.trim() || (isTh ? 'สรุปบิลค่าอาหาร' : 'Bill Summary')}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            {formatDateTime(bill.createdAt, language)} · {calc.people.length}{' '}
            {isTh ? 'คน' : 'people'} · {bill.items.length} {isTh ? 'รายการ' : 'items'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">{isTh ? 'ยอดรวมสุทธิ' : 'Grand Total'}</p>
          <p className="font-mono tabular-nums text-3xl font-bold text-slate-900">
            {formatMoney(calc.grandTotalSatang, currencySymbol)}
          </p>
        </div>
      </div>

      {bill.items.length > 0 && (
        <section className="mb-6">
          <h2 className="text-sm font-semibold mb-2">
            {isTh ? 'รายการอาหาร' : 'Items'}
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-left text-xs text-slate-500">
                <th className="py-2 font-medium">{isTh ? 'รายการ' : 'Item'}</th>
                <th className="py-2 font-medium text-right">{isTh ? 'จำนวน' : 'Qty'}</th>
                <th className="py-2 font-medium text-right">{isTh ? 'ราคา/หน่วย' : 'Unit'}</th>
                <th className="py-2 font-medium text-right">{isTh ? 'รวม' : 'Total'}</th>
              </tr>
            </thead>
            <tbody>
              {bill.items.map((item) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="py-2">{item.name}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{item.quantity}</td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {formatMoney(item.unitPriceSatang, currencySymbol)}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums font-medium">
                    {formatMoney(item.unitPriceSatang * item.quantity, currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="mb-6 border-t border-b border-slate-300 py-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <span>{isTh ? 'ยอดค่าอาหาร (Subtotal)' : 'Subtotal'}</span>
          <span className="font-mono tabular-nums">
            {formatMoney(calc.subtotalSatang, currencySymbol)}
          </span>
        </div>
        {calc.totalDiscountSatang > 0 && (
          <div className="flex justify-between">
            <span>{isTh ? 'ส่วนลด' : 'Discount'}</span>
            <span className="font-mono tabular-nums">
              -{formatMoney(calc.totalDiscountSatang, currencySymbol)}
            </span>
          </div>
        )}
        {bill.tax.serviceChargeEnabled && (
          <div className="flex justify-between">
            <span>Service Charge ({formatBpsToPercent(bill.tax.serviceChargeBps)}%)</span>
            <span className="font-mono tabular-nums">
              {formatMoney(calc.serviceChargeSatang, currencySymbol)}
            </span>
          </div>
        )}
        {bill.tax.vatEnabled && (
          <div className="flex justify-between">
            <span>VAT ({formatBpsToPercent(bill.tax.vatBps)}%)</span>
            <span className="font-mono tabular-nums">
              {formatMoney(calc.vatSatang, currencySymbol)}
            </span>
          </div>
        )}
        <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold text-base">
          <span>{isTh ? 'ยอดรวมสุทธิ' : 'Grand Total'}</span>
          <span className="font-mono tabular-nums">
            {formatMoney(calc.grandTotalSatang, currencySymbol)}
          </span>
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold mb-2">
          {isTh ? 'รายละเอียดการจ่ายรายบุคคล' : 'Per Person Breakdown'}
        </h2>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-slate-300 text-left text-xs text-slate-500">
              <th className="py-2 font-medium">{isTh ? 'ชื่อ' : 'Name'}</th>
              <th className="py-2 font-medium text-right">{isTh ? 'ค่าอาหาร' : 'Food'}</th>
              <th className="py-2 font-medium text-right">SC</th>
              <th className="py-2 font-medium text-right">VAT</th>
              <th className="py-2 font-medium text-right">{isTh ? 'ส่วนลด' : 'Disc'}</th>
              <th className="py-2 font-medium text-right">{isTh ? 'สุทธิ' : 'Net'}</th>
            </tr>
          </thead>
          <tbody>
            {calc.people.map((p) => (
              <tr key={p.participantId} className="border-b border-slate-100">
                <td className="py-2 font-medium">{p.name}</td>
                <td className="py-2 text-right font-mono tabular-nums">
                  {formatMoney(p.subtotalSatang, currencySymbol)}
                </td>
                <td className="py-2 text-right font-mono tabular-nums">
                  {formatMoney(p.serviceChargeSatang, currencySymbol)}
                </td>
                <td className="py-2 text-right font-mono tabular-nums">
                  {formatMoney(p.vatSatang, currencySymbol)}
                </td>
                <td className="py-2 text-right font-mono tabular-nums">
                  {p.discountSatang > 0 ? `-${formatMoney(p.discountSatang, currencySymbol)}` : '-'}
                </td>
                <td className="py-2 text-right font-mono tabular-nums font-semibold">
                  {formatMoney(p.netSatang, currencySymbol)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {bill.note?.trim() && (
        <p className="mt-6 text-xs text-slate-600">
          <strong>{isTh ? 'หมายเหตุ:' : 'Note:'}</strong> {bill.note.trim()}
        </p>
      )}
    </div>
  );
};
