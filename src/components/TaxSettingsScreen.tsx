import React from 'react';
import { ArrowRight } from 'lucide-react';
import type {
  AppLanguage,
  Bill,
  BillCalculationResult,
  DiscountTiming,
  ScreenId,
  VatBase,
} from '../types/bill';
import {
  formatBpsToPercent,
  formatSatangPlain,
  parseBahtToSatang,
  parsePercentToBps,
} from '../engine/calculator';
import { formatMoney } from '../utils/format';

interface TaxSettingsScreenProps {
  bill: Bill;
  calc: BillCalculationResult;
  onChange: (updater: (prev: Bill) => Bill) => void;
  language: AppLanguage;
  currencySymbol: string;
  onNavigate: (screen: ScreenId) => void;
}

const Switch: React.FC<{
  checked: boolean;
  onToggle: () => void;
  label: string;
}> = ({ checked, onToggle, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onToggle}
    className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
      checked ? 'bg-[#0D7A5F] dark:bg-[#2DD4A8]' : 'bg-slate-300 dark:bg-slate-700'
    }`}
  >
    <span
      className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

export const TaxSettingsScreen: React.FC<TaxSettingsScreenProps> = ({
  bill,
  calc,
  onChange,
  language,
  currencySymbol,
  onNavigate,
}) => {
  const isTh = language === 'th';
  const { tax } = bill;

  const updateTax = (patch: Partial<Bill['tax']>) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      tax: { ...prev.tax, ...patch },
    }));
  };

  const vatBases: { id: VatBase; title: string; desc: string }[] = [
    {
      id: 'subtotal_plus_sc',
      title: isTh ? 'คิด VAT รวม Service Charge' : 'Subtotal + Service Charge',
      desc: isTh ? 'สูตรมาตรฐานร้านอาหารในไทย: (ค่าอาหาร + SC) × VAT%' : '(Subtotal + SC) × VAT%',
    },
    {
      id: 'subtotal_only',
      title: isTh ? 'คิด VAT เฉพาะค่าอาหาร' : 'Subtotal Only',
      desc: isTh ? 'ไม่นำ Service Charge มารวมเป็นฐานภาษี VAT' : 'Calculate VAT before Service Charge',
    },
  ];

  const timings: { id: DiscountTiming; label: string }[] = [
    {
      id: 'before_sc',
      label: isTh ? 'ก่อนคิด SC & VAT' : 'Before SC & VAT',
    },
    {
      id: 'after_sc',
      label: isTh ? 'หลัง SC ก่อน VAT' : 'After SC, Before VAT',
    },
    {
      id: 'after_vat',
      label: isTh ? 'หักท้ายบิลหลัง VAT' : 'After VAT',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Service Charge & VAT */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/70">
        {/* Service Charge */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Service Charge (%)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isTh ? 'ค่าบริการเพิ่มเติม (ค่าเริ่มต้น 10%)' : 'Default 10%'}
              </p>
            </div>
            <Switch
              checked={tax.serviceChargeEnabled}
              onToggle={() =>
                updateTax({ serviceChargeEnabled: !tax.serviceChargeEnabled })
              }
              label="Toggle Service Charge"
            />
          </div>

          {tax.serviceChargeEnabled && (
            <div className="flex items-center gap-3 pt-1">
              <div className="relative w-32">
                <input
                  type="text"
                  inputMode="decimal"
                  defaultValue={formatBpsToPercent(tax.serviceChargeBps)}
                  key={`sc-${tax.serviceChargeBps}`}
                  onBlur={(e) =>
                    updateTax({ serviceChargeBps: parsePercentToBps(e.target.value) })
                  }
                  className="w-full h-11 px-3.5 pr-8 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  %
                </span>
              </div>
              <span className="font-mono tabular-nums text-sm text-slate-600 dark:text-slate-300">
                = {formatMoney(calc.serviceChargeSatang, currencySymbol)}
              </span>
            </div>
          )}
        </div>

        {/* VAT */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                VAT (%)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isTh ? 'ภาษีมูลค่าเพิ่ม (ค่าเริ่มต้น 7%)' : 'Value Added Tax (Default 7%)'}
              </p>
            </div>
            <Switch
              checked={tax.vatEnabled}
              onToggle={() => updateTax({ vatEnabled: !tax.vatEnabled })}
              label="Toggle VAT"
            />
          </div>

          {tax.vatEnabled && (
            <>
              <div className="flex items-center gap-3 pt-1">
                <div className="relative w-32">
                  <input
                    type="text"
                    inputMode="decimal"
                    defaultValue={formatBpsToPercent(tax.vatBps)}
                    key={`vat-${tax.vatBps}`}
                    onBlur={(e) =>
                      updateTax({ vatBps: parsePercentToBps(e.target.value) })
                    }
                    className="w-full h-11 px-3.5 pr-8 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    %
                  </span>
                </div>
                <span className="font-mono tabular-nums text-sm text-slate-600 dark:text-slate-300">
                  = {formatMoney(calc.vatSatang, currencySymbol)}
                </span>
              </div>

              <div className="pt-2 space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {isTh ? 'ฐานในการคำนวณ VAT' : 'VAT Calculation Base'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {vatBases.map((b) => {
                    const active = tax.vatBase === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => updateTax({ vatBase: b.id })}
                        className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0D7A5F] bg-emerald-50/70 dark:border-[#2DD4A8] dark:bg-emerald-950/30'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <p
                          className={`text-xs font-semibold ${
                            active
                              ? 'text-[#0D7A5F] dark:text-[#2DD4A8]'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {b.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          {b.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Discounts */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/70">
        {/* Percent Discount */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {isTh ? 'ส่วนลดเปอร์เซ็นต์ (%)' : 'Percentage Discount (%)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isTh ? 'เช่น ส่วนลดสมาชิก 10% หรือบัตรเครดิต 15%' : 'e.g. Member or card promo'}
              </p>
            </div>
            <Switch
              checked={tax.percentDiscountEnabled}
              onToggle={() =>
                updateTax({ percentDiscountEnabled: !tax.percentDiscountEnabled })
              }
              label="Toggle Percent Discount"
            />
          </div>

          {tax.percentDiscountEnabled && (
            <div className="flex items-center gap-3 pt-1">
              <div className="relative w-32">
                <input
                  type="text"
                  inputMode="decimal"
                  defaultValue={formatBpsToPercent(tax.percentDiscountBps)}
                  key={`dp-${tax.percentDiscountBps}`}
                  onBlur={(e) =>
                    updateTax({
                      percentDiscountBps: parsePercentToBps(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3.5 pr-8 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  %
                </span>
              </div>
              <span className="font-mono tabular-nums text-sm text-[#0D7A5F] dark:text-[#2DD4A8]">
                -{formatMoney(calc.percentDiscountSatang, currencySymbol)}
              </span>
            </div>
          )}
        </div>

        {/* Fixed Discount */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {isTh ? 'ส่วนลดจำนวนเงินคงที่' : 'Fixed Amount Discount'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isTh ? 'เช่น คูปองเงินสด 100 บาท' : 'e.g. Cash voucher'}
              </p>
            </div>
            <Switch
              checked={tax.fixedDiscountEnabled}
              onToggle={() =>
                updateTax({ fixedDiscountEnabled: !tax.fixedDiscountEnabled })
              }
              label="Toggle Fixed Discount"
            />
          </div>

          {tax.fixedDiscountEnabled && (
            <div className="flex items-center gap-3 pt-1">
              <div className="relative w-36">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  {currencySymbol}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  defaultValue={formatSatangPlain(tax.fixedDiscountSatang).replace(/,/g, '')}
                  key={`df-${tax.fixedDiscountSatang}`}
                  onBlur={(e) =>
                    updateTax({
                      fixedDiscountSatang: parseBahtToSatang(e.target.value),
                    })
                  }
                  className="w-full h-11 pl-7 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
                />
              </div>
              <span className="font-mono tabular-nums text-sm text-[#0D7A5F] dark:text-[#2DD4A8]">
                -{formatMoney(calc.fixedDiscountSatang, currencySymbol)}
              </span>
            </div>
          )}
        </div>

        {/* Calculation Order */}
        {(tax.percentDiscountEnabled || tax.fixedDiscountEnabled) && (
          <div className="p-5 space-y-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isTh ? 'ลำดับการหักส่วนลด' : 'Discount Calculation Order'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {timings.map((t) => {
                const active = tax.discountTiming === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => updateTax({ discountTiming: t.id })}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0D7A5F] border-[#0D7A5F] text-white dark:bg-[#2DD4A8] dark:border-[#2DD4A8] dark:text-slate-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Step-by-Step Breakdown */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
          {isTh ? 'ขั้นตอนการคำนวณอย่างละเอียด' : 'Step-by-Step Calculation'}
        </h2>
        <div className="space-y-3">
          {calc.steps.map((step) => (
            <div
              key={step.id}
              className={`flex items-start justify-between gap-4 ${
                step.kind === 'total'
                  ? 'pt-3 border-t border-slate-200 dark:border-slate-700'
                  : ''
              }`}
            >
              <div className="min-w-0">
                <p
                  className={`text-sm ${
                    step.kind === 'total'
                      ? 'font-semibold text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isTh ? step.labelTh : step.labelEn}
                </p>
                <p className="text-xs font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                  {step.formula}
                </p>
              </div>
              <span
                className={`font-mono tabular-nums shrink-0 ${
                  step.kind === 'total'
                    ? 'text-lg font-semibold text-[#0D7A5F] dark:text-[#2DD4A8]'
                    : step.kind === 'subtract'
                      ? 'text-sm font-medium text-[#0D7A5F] dark:text-[#2DD4A8]'
                      : 'text-sm font-medium text-slate-900 dark:text-white'
                }`}
              >
                {step.kind === 'subtract' ? '-' : ''}
                {formatMoney(step.amountSatang, currencySymbol)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <button
        type="button"
        onClick={() => onNavigate('summary')}
        className="w-full h-12 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <span>{isTh ? 'ถัดไป: ดูสรุปยอดและแชร์' : 'Next: Summary & Share'}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};
