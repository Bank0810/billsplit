import React, { useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  ImageDown,
  FileDown,
  Bookmark,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { AppLanguage, Bill, BillCalculationResult } from '../types/bill';
import { formatBpsToPercent } from '../engine/calculator';
import { AVATAR_PALETTE, formatDateTime, formatMoney, getInitials } from '../utils/format';
import { getSplitModeLabel } from '../i18n/strings';
import { buildBillShareText } from '../utils/shareText';
import { downloadBillImage, renderBillReceiptBlob } from '../utils/exportImage';

interface SummaryScreenProps {
  bill: Bill;
  calc: BillCalculationResult;
  language: AppLanguage;
  currencySymbol: string;
  isSaved: boolean;
  onSaveBill: () => void;
  onUpdateNote: (note: string) => void;
  onToast: (message: string) => void;
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  bill,
  calc,
  language,
  currencySymbol,
  isSaved,
  onSaveBill,
  onUpdateNote,
  onToast,
}) => {
  const isTh = language === 'th';
  const [copied, setCopied] = useState(false);
  const [exportingImage, setExportingImage] = useState(false);
  const [expandedPersonId, setExpandedPersonId] = useState<string | null>(null);

  const handleCopy = async () => {
    const text = buildBillShareText(bill, calc, language, currencySymbol);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onToast(isTh ? 'คัดลอกรายละเอียดบิลแล้ว' : 'Bill details copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast(isTh ? 'ไม่สามารถคัดลอกได้ กรุณาลองอีกครั้ง' : 'Could not copy');
    }
  };

  const handleShare = async () => {
    const text = buildBillShareText(bill, calc, language, currencySymbol);
    const title = bill.restaurantName.trim() || 'BillSplit';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        // Try sharing image + text when supported (iOS 15+ Safari)
        const blob = await renderBillReceiptBlob(bill, calc, language, currencySymbol);
        const file = new File([blob], 'billsplit-receipt.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title, text, files: [file] });
          return;
        }
        await navigator.share({ title, text });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        // Fall through to text share or clipboard
      }
    }
    await handleCopy();
  };

  const handleExportImage = async () => {
    setExportingImage(true);
    try {
      await downloadBillImage(bill, calc, language, currencySymbol);
      onToast(isTh ? 'บันทึกรูปภาพใบเสร็จแล้ว' : 'Receipt image downloaded');
    } catch {
      onToast(isTh ? 'สร้างรูปภาพไม่สำเร็จ' : 'Failed to export image');
    } finally {
      setExportingImage(false);
    }
  };

  const handleExportPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Grand Total Summary Card */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatDateTime(bill.createdAt, language)} ·{' '}
              {getSplitModeLabel(bill.splitMode, language)}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1 truncate">
              {bill.restaurantName.trim() ||
                (isTh ? 'สรุปบิลค่าอาหาร' : 'Bill Summary')}
            </h2>
          </div>

          <button
            type="button"
            onClick={onSaveBill}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isSaved
                ? 'bg-emerald-50 text-[#0D7A5F] dark:bg-emerald-950/50 dark:text-[#2DD4A8]'
                : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
            {isSaved
              ? isTh
                ? 'อัปเดตประวัติ'
                : 'Update History'
              : isTh
                ? 'บันทึกบิล'
                : 'Save Bill'}
          </button>
        </div>

        <div className="mt-6 pt-5 border-t border-dashed border-slate-200 dark:border-slate-800 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600 dark:text-slate-400">
              {isTh ? 'ยอดรวมค่าอาหาร (Subtotal)' : 'Subtotal'}
            </span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(calc.subtotalSatang, currencySymbol)}
            </span>
          </div>

          {calc.totalDiscountSatang > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                {isTh ? 'ส่วนลดรวม' : 'Discount'}
              </span>
              <span className="font-mono tabular-nums text-[#0D7A5F] dark:text-[#2DD4A8]">
                -{formatMoney(calc.totalDiscountSatang, currencySymbol)}
              </span>
            </div>
          )}

          {bill.tax.serviceChargeEnabled && (
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                Service Charge ({formatBpsToPercent(bill.tax.serviceChargeBps)}%)
              </span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(calc.serviceChargeSatang, currencySymbol)}
              </span>
            </div>
          )}

          {bill.tax.vatEnabled && (
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                VAT ({formatBpsToPercent(bill.tax.vatBps)}%)
              </span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(calc.vatSatang, currencySymbol)}
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-baseline justify-between gap-4">
          <div>
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {isTh ? 'ยอดสุทธิทั้งหมด (Grand Total)' : 'Grand Total'}
            </p>
            <div className="flex items-center gap-1.5 text-xs mt-1">
              {calc.isBalanced && !calc.hasCustomMismatch ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-[#2DD4A8]" />
                  <span className="text-slate-500 dark:text-slate-400">
                    {isTh
                      ? `รวมทุกคน ${formatMoney(calc.sumPeopleNetSatang, currencySymbol)} ตรงกันพอดี`
                      : `Sum matches ${formatMoney(calc.sumPeopleNetSatang, currencySymbol)}`}
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span className="text-amber-700 dark:text-amber-400">
                    {isTh
                      ? `ยอดกำหนดเองรวม ${formatMoney(calc.sumPeopleNetSatang, currencySymbol)}`
                      : `Custom sum is ${formatMoney(calc.sumPeopleNetSatang, currencySymbol)}`}
                  </span>
                </>
              )}
            </div>
          </div>
          <span className="font-mono tabular-nums text-3xl font-semibold text-[#0D7A5F] dark:text-[#2DD4A8]">
            {formatMoney(calc.grandTotalSatang, currencySymbol)}
          </span>
        </div>
      </section>

      {/* Share & Export Actions */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={handleShare}
          className="min-h-[48px] px-4 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Share2 className="w-4 h-4 shrink-0" />
          {isTh ? 'แชร์ผลลัพธ์' : 'Share'}
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[48px] px-4 rounded-xl bg-white dark:bg-[#13161C] border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          {copied ? (
            <Check className="w-4 h-4 text-[#0D7A5F] dark:text-[#2DD4A8] shrink-0" />
          ) : (
            <Copy className="w-4 h-4 shrink-0" />
          )}
          {copied ? (isTh ? 'คัดลอกแล้ว' : 'Copied') : isTh ? 'คัดลอก' : 'Copy'}
        </button>

        <button
          type="button"
          onClick={handleExportImage}
          disabled={exportingImage}
          className="min-h-[48px] px-4 rounded-xl bg-white dark:bg-[#13161C] border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <ImageDown className="w-4 h-4 shrink-0" />
          {exportingImage
            ? isTh
              ? 'กำลังสร้าง...'
              : 'Saving...'
            : isTh
              ? 'รูปภาพ PNG'
              : 'Image'}
        </button>

        <button
          type="button"
          onClick={handleExportPdf}
          className="min-h-[48px] px-4 rounded-xl bg-white dark:bg-[#13161C] border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileDown className="w-4 h-4 shrink-0" />
          PDF / Print
        </button>
      </section>

      {/* Per Person Breakdown */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/70">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {isTh
              ? `จำนวนเงินที่แต่ละคนต้องจ่าย (${calc.people.length} คน)`
              : `Per Person Breakdown (${calc.people.length})`}
          </h3>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
          {calc.people.map((p) => {
            const isExpanded = expandedPersonId === p.participantId;
            return (
              <li key={p.participantId}>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedPersonId(isExpanded ? null : p.participantId)
                  }
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${AVATAR_PALETTE[p.colorIndex % AVATAR_PALETTE.length]}`}
                    >
                      {getInitials(p.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {p.name}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {isTh ? 'อาหาร' : 'Food'}{' '}
                        {formatMoney(p.subtotalSatang, currencySymbol)}
                        {p.serviceChargeSatang > 0 &&
                          ` · SC ${formatMoney(p.serviceChargeSatang, currencySymbol)}`}
                        {p.vatSatang > 0 &&
                          ` · VAT ${formatMoney(p.vatSatang, currencySymbol)}`}
                        {p.discountSatang > 0 &&
                          ` · -${formatMoney(p.discountSatang, currencySymbol)}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-base font-semibold text-[#0D7A5F] dark:text-[#2DD4A8]">
                      {formatMoney(p.netSatang, currencySymbol)}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-4 pt-1 bg-slate-50/60 dark:bg-slate-900/40 text-xs space-y-2">
                    {p.items.length > 0 && (
                      <div className="pb-2 border-b border-slate-200/70 dark:border-slate-800 space-y-1.5">
                        <p className="font-medium text-slate-500 dark:text-slate-400">
                          {isTh ? 'รายการที่ร่วมรับประทาน' : 'Items included'}
                        </p>
                        {p.items.map((line) => (
                          <div
                            key={line.itemId}
                            className="flex items-center justify-between text-slate-700 dark:text-slate-300"
                          >
                            <span className="truncate pr-2">
                              {line.itemName}
                              {line.totalWeight > 1 && (
                                <span className="text-slate-400">
                                  {' '}
                                  ({line.shareWeight}/{line.totalWeight})
                                </span>
                              )}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              {formatMoney(line.shareSatang, currencySymbol)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-1 text-slate-600 dark:text-slate-400">
                      <div className="flex justify-between">
                        <span>{isTh ? 'ค่าอาหาร' : 'Food Subtotal'}</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(p.subtotalSatang, currencySymbol)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Service Charge</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(p.serviceChargeSatang, currencySymbol)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>VAT</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(p.vatSatang, currencySymbol)}
                        </span>
                      </div>
                      {p.discountSatang > 0 && (
                        <div className="flex justify-between text-[#0D7A5F] dark:text-[#2DD4A8]">
                          <span>{isTh ? 'ส่วนลด' : 'Discount'}</span>
                          <span className="font-mono tabular-nums">
                            -{formatMoney(p.discountSatang, currencySymbol)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-slate-200/70 dark:border-slate-800 font-semibold text-slate-900 dark:text-white">
                        <span>{isTh ? 'ยอดสุทธิ' : 'Net Total'}</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(p.netSatang, currencySymbol)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Optional Note */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
        <label
          htmlFor="bill-note"
          className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2"
        >
          {isTh ? 'หมายเหตุเพิ่มเติม (แสดงในใบเสร็จ)' : 'Note (included on receipt)'}
        </label>
        <input
          id="bill-note"
          type="text"
          value={bill.note ?? ''}
          onChange={(e) => onUpdateNote(e.target.value)}
          placeholder={
            isTh
              ? 'เช่น โอนเข้า PromptPay 08x-xxx-xxxx'
              : 'e.g. PromptPay / bank transfer details'
          }
          className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40 focus:border-[#0D7A5F]"
        />
      </section>
    </div>
  );
};
