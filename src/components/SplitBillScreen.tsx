import React from 'react';
import {
  ArrowRight,
  Check,
  AlertCircle,
  Scale,
  Plus,
  Minus,
} from 'lucide-react';
import type {
  AppLanguage,
  Bill,
  BillCalculationResult,
  ScreenId,
  SplitMode,
} from '../types/bill';
import {
  buildBalancedCustomAmounts,
  formatSatangPlain,
  parseBahtToSatang,
} from '../engine/calculator';
import { formatMoney } from '../utils/format';
import { getSplitModeDesc, getSplitModeLabel } from '../i18n/strings';

interface SplitBillScreenProps {
  bill: Bill;
  calc: BillCalculationResult;
  onChange: (updater: (prev: Bill) => Bill) => void;
  language: AppLanguage;
  currencySymbol: string;
  onNavigate: (screen: ScreenId) => void;
}

const MODES: SplitMode[] = ['equal', 'individual', 'shared', 'custom'];

export const SplitBillScreen: React.FC<SplitBillScreenProps> = ({
  bill,
  calc,
  onChange,
  language,
  currencySymbol,
  onNavigate,
}) => {
  const isTh = language === 'th';

  const setSplitMode = (mode: SplitMode) => {
    onChange((prev) => {
      if (mode === 'custom' && Object.keys(prev.customAmountsSatang).length === 0) {
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          splitMode: mode,
          customAmountsSatang: buildBalancedCustomAmounts({ ...prev, splitMode: mode }),
        };
      }
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        splitMode: mode,
      };
    });
  };

  const toggleItemPerson = (itemId: string, pid: string) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const exists = item.participantIds.includes(pid);
        const nextIds = exists
          ? item.participantIds.filter((id) => id !== pid)
          : [...item.participantIds, pid];
        const nextWeights = { ...(item.weights ?? {}) };
        if (!exists && !nextWeights[pid]) {
          nextWeights[pid] = 1;
        }
        return {
          ...item,
          participantIds: nextIds,
          weights: nextWeights,
        };
      }),
    }));
  };

  const assignItemToAll = (itemId: string) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      items: prev.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              participantIds: prev.participants.map((p) => p.id),
            }
          : item
      ),
    }));
  };

  const adjustWeight = (itemId: string, pid: string, delta: number) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const current = item.weights?.[pid] ?? (item.participantIds.includes(pid) ? 1 : 0);
        const next = Math.max(0, Math.round((current + delta) * 10) / 10);
        const nextWeights = { ...(item.weights ?? {}), [pid]: next };
        const nextIds =
          next > 0
            ? Array.from(new Set([...item.participantIds, pid]))
            : item.participantIds.filter((id) => id !== pid);
        return {
          ...item,
          participantIds: nextIds,
          weights: nextWeights,
        };
      }),
    }));
  };

  const setCustomAmount = (pid: string, raw: string) => {
    const satang = parseBahtToSatang(raw);
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      customAmountsSatang: {
        ...prev.customAmountsSatang,
        [pid]: satang,
      },
    }));
  };

  const autoBalanceCustom = () => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      customAmountsSatang: buildBalancedCustomAmounts(prev),
    }));
  };

  const targetCustomTotal =
    bill.customMode === 'net' ? calc.grandTotalSatang : calc.subtotalSatang;

  return (
    <div className="space-y-6">
      {/* Split Mode Selector */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
          {isTh ? 'เลือกรูปแบบการแบ่งค่าอาหาร' : 'Select Split Method'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {MODES.map((mode) => {
            const active = bill.splitMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setSplitMode(mode)}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#0D7A5F] bg-emerald-50/70 dark:border-[#2DD4A8] dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-display text-sm font-semibold ${
                      active
                        ? 'text-[#0D7A5F] dark:text-[#2DD4A8]'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {getSplitModeLabel(mode, language)}
                  </span>
                  {active && (
                    <Check className="w-4 h-4 text-[#0D7A5F] dark:text-[#2DD4A8] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {getSplitModeDesc(mode, language)}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mode Body */}
      {bill.splitMode === 'equal' && (
        <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {isTh ? 'หารเท่ากันทุกคน' : 'Equal Split Preview'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isTh
                  ? `รวม ${bill.participants.length} คน เศษสตางค์กระจายให้ลงตัวอัตโนมัติ`
                  : `Across ${bill.participants.length} people with exact satang distribution`}
              </p>
            </div>
            <span className="font-mono tabular-nums text-lg font-semibold text-[#0D7A5F] dark:text-[#2DD4A8]">
              {formatMoney(calc.grandTotalSatang, currencySymbol)}
            </span>
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {calc.people.map((p) => (
              <li
                key={p.participantId}
                className="py-3 flex items-center justify-between text-sm"
              >
                <span className="font-medium text-slate-900 dark:text-white">
                  {p.name}
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {formatMoney(p.netSatang, currencySymbol)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(bill.splitMode === 'individual' || bill.splitMode === 'shared') && (
        <section className="space-y-4">
          {calc.unassignedItemIds.length > 0 && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isTh
                  ? `มี ${calc.unassignedItemIds.length} รายการที่ยังไม่ได้เลือกคนรับประทาน (ระบบหารเท่ากันชั่วคราวจนกว่าจะเลือก)`
                  : `${calc.unassignedItemIds.length} item(s) have no diners selected yet (temporarily split equally).`}
              </span>
            </div>
          )}

          {bill.items.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {isTh
                  ? 'ยังไม่มีรายการอาหาร กรุณาเพิ่มรายการก่อนแบ่งบิล'
                  : 'No items yet. Add items before assigning them.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('new_bill')}
                className="mt-4 min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
              >
                {isTh ? 'ไปเพิ่มรายการอาหาร' : 'Go to Add Items'}
              </button>
            </div>
          ) : (
            bill.items.map((item) => {
              const lineTotal = item.unitPriceSatang * item.quantity;
              const isUnassigned = calc.unassignedItemIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl bg-white dark:bg-[#13161C] border p-5 ${
                    isUnassigned
                      ? 'border-amber-300 dark:border-amber-700'
                      : 'border-slate-200/80 dark:border-slate-800/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {formatMoney(item.unitPriceSatang, currencySymbol)} × {item.quantity}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                        {formatMoney(lineTotal, currencySymbol)}
                      </p>
                      <button
                        type="button"
                        onClick={() => assignItemToAll(item.id)}
                        className="text-xs font-medium text-[#0D7A5F] dark:text-[#2DD4A8] mt-1 cursor-pointer"
                      >
                        {isTh ? 'หารทุกคน' : 'All'}
                      </button>
                    </div>
                  </div>

                  {bill.splitMode === 'individual' ? (
                    <div className="mt-3.5 flex flex-wrap gap-2">
                      {bill.participants.map((p) => {
                        const selected = item.participantIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleItemPerson(item.id, p.id)}
                            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                              selected
                                ? 'bg-[#0D7A5F] border-[#0D7A5F] text-white dark:bg-[#2DD4A8] dark:border-[#2DD4A8] dark:text-slate-950'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {selected && <Check className="w-3.5 h-3.5" />}
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-3.5 divide-y divide-slate-100 dark:divide-slate-800/70">
                      {bill.participants.map((p) => {
                        const w =
                          item.participantIds.includes(p.id)
                            ? item.weights?.[p.id] ?? 1
                            : 0;
                        return (
                          <div
                            key={p.id}
                            className="py-2.5 flex items-center justify-between gap-3"
                          >
                            <span
                              className={`text-sm truncate ${
                                w > 0
                                  ? 'text-slate-900 dark:text-white font-medium'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {p.name}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                aria-label="Decrease share"
                                onClick={() => adjustWeight(item.id, p.id, -1)}
                                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-12 text-center font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-white">
                                {w} {isTh ? 'ส่วน' : 'sh'}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase share"
                                onClick={() => adjustWeight(item.id, p.id, 1)}
                                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      )}

      {bill.splitMode === 'custom' && (
        <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    customMode: 'net',
                    customAmountsSatang: buildBalancedCustomAmounts({
                      ...prev,
                      customMode: 'net',
                    }),
                  }))
                }
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                  bill.customMode === 'net'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#13161C] dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isTh ? 'กำหนดยอดสุทธิ' : 'Final Net'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    customMode: 'subtotal',
                    customAmountsSatang: buildBalancedCustomAmounts({
                      ...prev,
                      customMode: 'subtotal',
                    }),
                  }))
                }
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                  bill.customMode === 'subtotal'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#13161C] dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isTh ? 'ก่อนภาษี/SC' : 'Before Tax/SC'}
              </button>
            </div>

            <button
              type="button"
              onClick={autoBalanceCustom}
              className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-[#0D7A5F] dark:text-[#2DD4A8] inline-flex items-center gap-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer whitespace-nowrap"
            >
              <Scale className="w-3.5 h-3.5" />
              {isTh ? 'แบ่งให้ลงตัวอัตโนมัติ' : 'Auto-balance'}
            </button>
          </div>

          <div className="space-y-3">
            {bill.participants.map((p) => {
              const satang = bill.customAmountsSatang[p.id] ?? 0;
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {p.name}
                  </span>
                  <div className="relative w-36 shrink-0">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      {currencySymbol}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      defaultValue={formatSatangPlain(satang).replace(/,/g, '')}
                      key={`${p.id}-${bill.customMode}-${satang}`}
                      onBlur={(e) => setCustomAmount(p.id, e.target.value)}
                      className="w-full h-11 pl-7 pr-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40 focus:border-[#0D7A5F]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={`rounded-xl px-4 py-3 text-xs flex items-center justify-between gap-2 ${
              calc.hasCustomMismatch
                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
            }`}
          >
            <span>
              {calc.hasCustomMismatch
                ? isTh
                  ? `ส่วนต่างจากยอด${bill.customMode === 'net' ? 'สุทธิ' : 'ค่าอาหาร'}จริง`
                  : 'Difference from bill total'
                : isTh
                  ? 'ยอดรวมตรงกับบิลจริงแล้ว'
                  : 'Matches bill total exactly'}
            </span>
            <span className="font-mono tabular-nums font-semibold">
              {calc.customDeltaSatang > 0 ? '+' : ''}
              {formatMoney(calc.customDeltaSatang, currencySymbol)}
              {calc.hasCustomMismatch && (
                <span className="font-normal opacity-80">
                  {' '}
                  ({isTh ? 'เป้าหมาย' : 'target'} {formatMoney(targetCustomTotal, currencySymbol)})
                </span>
              )}
            </span>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => onNavigate('tax')}
        className="w-full h-12 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <span>{isTh ? 'ถัดไป: ตั้งค่า VAT & Service Charge' : 'Next: VAT & Service Charge'}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};
