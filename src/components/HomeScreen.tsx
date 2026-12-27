import React from 'react';
import {
  Plus,
  ArrowRight,
  ChevronRight,
  ReceiptText,
  Calculator,
} from 'lucide-react';
import type {
  AppLanguage,
  Bill,
  BillCalculationResult,
  ScreenId,
} from '../types/bill';
import { calculateBill } from '../engine/calculator';
import { formatDateOnly, formatMoney } from '../utils/format';
import { getSplitModeLabel } from '../i18n/strings';
import { PWAInstallCard } from './PWAInstallCard';

interface HomeScreenProps {
  activeBill: Bill;
  activeCalc: BillCalculationResult;
  savedBills: Bill[];
  language: AppLanguage;
  currencySymbol: string;
  onStartNewBill: () => void;
  onLoadExample: () => void;
  onOpenBill: (bill: Bill) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  activeBill,
  activeCalc,
  savedBills,
  language,
  currencySymbol,
  onStartNewBill,
  onLoadExample,
  onOpenBill,
  onNavigate,
}) => {
  const isTh = language === 'th';
  const hasActiveDraft =
    activeBill.items.length > 0 || activeBill.restaurantName.trim().length > 0;
  const recentBills = savedBills.slice(0, 5);

  const totalSavedSatang = savedBills.reduce((sum, b) => {
    return sum + calculateBill(b).grandTotalSatang;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Hero / Primary Card */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-6 sm:p-8">
        <p className="text-xs font-medium text-[#0D7A5F] dark:text-[#2DD4A8]">
          {isTh ? 'คำนวณและแบ่งค่าอาหาร' : 'Smart Bill Calculator'}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-2 [text-wrap:balance]">
          {isTh
            ? 'หารค่าอาหารแม่นยำทุกรายการ ลงตัวถึงสตางค์'
            : 'Split every bill accurately, down to the satang'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2.5 max-w-xl leading-relaxed">
          {isTh
            ? 'รองรับ Service Charge, VAT, ส่วนลด และวิธีแบ่งบิล 4 รูปแบบ พร้อมคำนวณแบบออฟไลน์และเก็บข้อมูลไว้ในเครื่องของคุณ'
            : 'Supports Service Charge, VAT, discounts, and 4 split modes with exact integer math and offline storage.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartNewBill}
            className="min-h-[48px] px-5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            {isTh ? 'สร้างบิลใหม่' : 'New Bill'}
          </button>

          <button
            type="button"
            onClick={onLoadExample}
            className="min-h-[48px] px-5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calculator className="w-4 h-4 shrink-0" />
            {isTh ? 'ลองตัวอย่าง 4 คน' : 'Try 4-Person Example'}
          </button>
        </div>
      </section>

      {/* Active Draft Resume */}
      {hasActiveDraft && (
        <section>
          <button
            type="button"
            onClick={() => onNavigate('new_bill')}
            className="w-full text-left rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {isTh ? 'บิลที่กำลังดำเนินการ' : 'Current Draft'}
                </p>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                  {activeBill.restaurantName.trim() ||
                    (isTh ? 'บิลยังไม่มีชื่อร้าน' : 'Untitled Bill')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {activeBill.participants.length} {isTh ? 'คน' : 'people'} ·{' '}
                  {activeBill.items.length} {isTh ? 'รายการ' : 'items'} ·{' '}
                  {getSplitModeLabel(activeBill.splitMode, language)}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono tabular-nums text-lg font-semibold text-[#0D7A5F] dark:text-[#2DD4A8]">
                  {formatMoney(activeCalc.grandTotalSatang, currencySymbol)}
                </span>
                <ChevronRight className="w-5 h-5 text-slate-400" />
              </div>
            </div>
          </button>
        </section>
      )}

      {/* Quick Stats */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isTh ? 'บิลที่บันทึกแล้ว' : 'Saved Bills'}
          </p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white mt-1.5">
            {savedBills.length}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isTh ? 'ยอดรวมที่บันทึก' : 'Total Recorded'}
          </p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white mt-1.5 truncate">
            {formatMoney(totalSavedSatang, currencySymbol)}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isTh ? 'รูปแบบการแบ่ง' : 'Split Modes'}
          </p>
          <p className="font-display text-base font-semibold text-slate-900 dark:text-white mt-2">
            {isTh ? 'เท่ากัน · รายคน · กลาง · กำหนดเอง' : 'Equal · Item · Shared · Custom'}
          </p>
        </div>
      </section>

      {/* Install PWA Card */}
      <PWAInstallCard language={language} />

      {/* Recent History */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800/70">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {isTh ? 'บิลล่าสุด' : 'Recent Bills'}
          </h2>
          {savedBills.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="min-h-[36px] text-xs font-medium text-[#0D7A5F] dark:text-[#2DD4A8] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {isTh ? 'ดูทั้งหมด' : 'View all'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recentBills.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <ReceiptText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {isTh ? 'ยังไม่มีประวัติบิลที่บันทึกไว้' : 'No saved bills yet'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isTh
                ? 'เมื่อคำนวณเสร็จสามารถกดบันทึกบิลเพื่อดูย้อนหลังหรือแก้ไขได้'
                : 'Save a bill from the Summary screen to access it anytime.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {recentBills.map((bill) => {
              const bCalc = calculateBill(bill);
              return (
                <li key={bill.id}>
                  <button
                    type="button"
                    onClick={() => onOpenBill(bill)}
                    className="w-full min-h-[64px] px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {bill.restaurantName.trim() ||
                          (isTh ? 'บิลค่าอาหาร' : 'Untitled Bill')}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {formatDateOnly(bill.createdAt, language)} ·{' '}
                        {bill.participants.length} {isTh ? 'คน' : 'people'} ·{' '}
                        {getSplitModeLabel(bill.splitMode, language)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                        {formatMoney(bCalc.grandTotalSatang, currencySymbol)}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
