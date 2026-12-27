import React from 'react';
import { ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  AppLanguage,
  Bill,
  BillCalculationResult,
  ScreenId,
} from '../types/bill';
import { formatBpsToPercent } from '../engine/calculator';
import { formatMoney } from '../utils/format';
import { getSplitModeLabel } from '../i18n/strings';

interface ReceiptPreviewPanelProps {
  bill: Bill;
  calc: BillCalculationResult;
  language: AppLanguage;
  currencySymbol: string;
  onNavigate: (screen: ScreenId) => void;
  activeScreen: ScreenId;
}

export const ReceiptPreviewPanel: React.FC<ReceiptPreviewPanelProps> = ({
  bill,
  calc,
  language,
  currencySymbol,
  onNavigate,
  activeScreen,
}) => {
  const isTh = language === 'th';

  return (
    <aside className="hidden xl:block w-88 shrink-0 no-print">
      <div className="sticky top-6 rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-6">
        <div className="flex items-start justify-between gap-2 pb-4 border-b border-dashed border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isTh ? 'พรีวิวบิลแบบเรียลไทม์' : 'Live Receipt Preview'}
            </p>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate mt-0.5">
              {bill.restaurantName.trim() || (isTh ? 'บิลค่าอาหารใหม่' : 'Untitled Bill')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {bill.participants.length} {isTh ? 'คน' : 'people'} · {bill.items.length}{' '}
              {isTh ? 'รายการ' : 'items'} · {getSplitModeLabel(bill.splitMode, language)}
            </p>
          </div>
        </div>

        <div className="py-4 space-y-2.5 text-sm border-b border-dashed border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">
              {isTh ? 'ยอดค่าอาหาร' : 'Subtotal'}
            </span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(calc.subtotalSatang, currencySymbol)}
            </span>
          </div>

          {calc.totalDiscountSatang > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                {isTh ? 'ส่วนลด' : 'Discount'}
              </span>
              <span className="font-mono tabular-nums text-[#0D7A5F] dark:text-[#2DD4A8]">
                -{formatMoney(calc.totalDiscountSatang, currencySymbol)}
              </span>
            </div>
          )}

          {bill.tax.serviceChargeEnabled && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                Service Charge {formatBpsToPercent(bill.tax.serviceChargeBps)}%
              </span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(calc.serviceChargeSatang, currencySymbol)}
              </span>
            </div>
          )}

          {bill.tax.vatEnabled && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                VAT {formatBpsToPercent(bill.tax.vatBps)}%
              </span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(calc.vatSatang, currencySymbol)}
              </span>
            </div>
          )}
        </div>

        <div className="py-4 flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {isTh ? 'ยอดรวมสุทธิ' : 'Grand Total'}
          </span>
          <span className="font-mono tabular-nums text-2xl font-semibold text-[#0D7A5F] dark:text-[#2DD4A8]">
            {formatMoney(calc.grandTotalSatang, currencySymbol)}
          </span>
        </div>

        {calc.people.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/70 space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              {isTh ? 'ยอดรายบุคคล' : 'Per Person'}
            </p>
            {calc.people.slice(0, 6).map((p) => (
              <div key={p.participantId} className="flex items-center justify-between text-sm">
                <span className="text-slate-700 dark:text-slate-300 truncate pr-2">
                  {p.name}
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {formatMoney(p.netSatang, currencySymbol)}
                </span>
              </div>
            ))}
            {calc.people.length > 6 && (
              <p className="text-xs text-slate-400 dark:text-slate-500 pt-1">
                + {calc.people.length - 6} {isTh ? 'คนเพิ่มเติม' : 'more'}
              </p>
            )}
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/70 flex items-center gap-2 text-xs">
          {calc.isBalanced && !calc.hasCustomMismatch ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-[#2DD4A8] shrink-0" />
              <span className="text-slate-600 dark:text-slate-400">
                {isTh ? 'ยอดรวมทุกคนตรงกับยอดบิล' : 'Totals match exactly'}
              </span>
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-amber-700 dark:text-amber-400">
                {isTh ? 'ยอดกำหนดเองยังไม่เท่าบิลจริง' : 'Custom amounts differ from bill'}
              </span>
            </>
          )}
        </div>

        {activeScreen !== 'summary' && (
          <button
            type="button"
            onClick={() => onNavigate('summary')}
            className="mt-5 w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>{isTh ? 'ดูสรุปและแชร์บิล' : 'View Summary & Share'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
};
