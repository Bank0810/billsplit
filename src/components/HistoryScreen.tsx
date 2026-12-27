import React, { useMemo, useState } from 'react';
import {
  Search,
  Trash2,
  ChevronRight,
  ReceiptText,
  Copy,
  Download,
  X,
} from 'lucide-react';
import type { AppLanguage, Bill } from '../types/bill';
import { calculateBill } from '../engine/calculator';
import { formatDateTime, formatMoney } from '../utils/format';
import { getSplitModeLabel } from '../i18n/strings';

interface HistoryScreenProps {
  bills: Bill[];
  language: AppLanguage;
  currencySymbol: string;
  onOpenBill: (bill: Bill) => void;
  onDuplicateBill: (bill: Bill) => void;
  onDeleteBill: (billId: string) => void;
  onStartNewBill: () => void;
  onExportBackup?: () => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  bills,
  language,
  currencySymbol,
  onOpenBill,
  onDuplicateBill,
  onDeleteBill,
  onStartNewBill,
  onExportBackup,
}) => {
  const isTh = language === 'th';
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredBills = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return bills;
    return bills.filter((bill) => {
      if (bill.restaurantName.toLowerCase().includes(q)) return true;
      if (bill.participants.some((p) => p.name.toLowerCase().includes(q))) return true;
      if (bill.items.some((i) => i.name.toLowerCase().includes(q))) return true;
      if ((bill.note ?? '').toLowerCase().includes(q)) return true;
      return false;
    });
  }, [bills, query]);

  return (
    <div className="space-y-6">
      {/* Search Bar + Quick Backup */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isTh
                ? 'ค้นหาชื่อร้าน ชื่อคน หรือรายการอาหาร...'
                : 'Search restaurant, person, or item...'
            }
            className="w-full h-12 pl-11 pr-10 rounded-xl bg-white dark:bg-[#13161C] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40 focus:border-[#0D7A5F]"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {onExportBackup && bills.length > 0 && (
          <button
            type="button"
            onClick={onExportBackup}
            className="h-12 px-4 rounded-xl bg-white dark:bg-[#13161C] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">{isTh ? 'สำรอง JSON' : 'Backup'}</span>
          </button>
        )}
      </div>

      {/* Results */}
      {filteredBills.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 px-6 py-14 text-center">
          <ReceiptText className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {query
              ? isTh
                ? 'ไม่พบบิลที่ตรงกับคำค้นหา'
                : 'No bills match your search'
              : isTh
                ? 'ยังไม่มีประวัติการคำนวณ'
                : 'No saved bills yet'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {query
              ? isTh
                ? 'ลองค้นด้วยชื่อร้านหรือชื่อเพื่อนคนอื่น'
                : 'Try another restaurant or participant name.'
              : isTh
                ? 'สร้างบิลและกดบันทึกในหน้าสรุปยอดเพื่อเก็บประวัติไว้ในเครื่อง'
                : 'Create a bill and tap Save from the Summary screen.'}
          </p>
          {!query && (
            <button
              type="button"
              onClick={onStartNewBill}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-medium cursor-pointer"
            >
              {isTh ? 'สร้างบิลใหม่' : 'New Bill'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBills.map((bill) => {
            const calc = calculateBill(bill);
            const confirming = confirmDeleteId === bill.id;
            return (
              <div
                key={bill.id}
                className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => onOpenBill(bill)}
                  className="w-full p-5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                      {bill.restaurantName.trim() ||
                        (isTh ? 'บิลค่าอาหาร' : 'Untitled Bill')}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                      {formatDateTime(bill.updatedAt, language)} ·{' '}
                      {bill.participants.length} {isTh ? 'คน' : 'people'} ·{' '}
                      {bill.items.length} {isTh ? 'รายการ' : 'items'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {getSplitModeLabel(bill.splitMode, language)} ·{' '}
                      {bill.participants.map((p) => p.name).join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-lg font-semibold text-[#0D7A5F] dark:text-[#2DD4A8]">
                      {formatMoney(calc.grandTotalSatang, currencySymbol)}
                    </span>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </div>
                </button>

                <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800/70 flex items-center justify-end gap-2">
                  {confirming ? (
                    <>
                      <span className="text-xs text-rose-600 dark:text-rose-400 mr-auto">
                        {isTh ? 'ยืนยันลบบิลนี้?' : 'Delete this bill?'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {isTh ? 'ยกเลิก' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteBill(bill.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[36px] px-3 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                      >
                        {isTh ? 'ลบเลย' : 'Delete'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onDuplicateBill(bill)}
                        className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {isTh ? 'ทำสำเนา' : 'Duplicate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(bill.id)}
                        className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {isTh ? 'ลบ' : 'Delete'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
