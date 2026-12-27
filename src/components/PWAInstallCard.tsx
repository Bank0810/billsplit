import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone } from 'lucide-react';
import type { AppLanguage } from '../types/bill';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallCardProps {
  language: AppLanguage;
  compact?: boolean;
}

export const PWAInstallCard: React.FC<PWAInstallCardProps> = ({
  language,
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isTh = language === 'th';

  if (isInstalled) return null;

  const handleAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={handleAction}
          className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          {isTh ? 'ติดตั้งแอป' : 'Install App'}
        </button>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#0D7A5F] dark:text-[#2DD4A8] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {isTh
                  ? isIOS
                    ? 'เพิ่ม BillSplit ลงหน้าจอโฮม iPhone'
                    : 'ติดตั้ง BillSplit เป็นแอปบนเครื่อง'
                  : 'Install BillSplit on your device'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {isTh
                  ? 'เปิดใช้งานแบบเต็มจอได้ทันที และคำนวณได้แม้ออฟไลน์ ไม่ต้องผ่าน App Store'
                  : 'Launch standalone from your Home Screen and calculate offline.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAction}
            className="min-h-[44px] px-4 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            {isTh ? (isIOS ? 'ดูวิธี' : 'ติดตั้ง') : isIOS ? 'How to' : 'Install'}
          </button>
        </div>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200 dark:border-slate-800 p-6 pb-8 sm:pb-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-5 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {isTh ? 'วิธีเพิ่มลงหน้าจอโฮม iPhone' : 'Add to iPhone Home Screen'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isTh
                    ? 'ใช้งานผ่าน Safari เพื่อเปิดแบบเต็มจอเหมือนแอปจริง'
                    : 'Use Safari to install BillSplit as a standalone app.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowIOSGuide(false)}
                className="w-10 h-10 -mt-1 -mr-1 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ol className="mt-5 space-y-4 text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
                  <Share className="w-4 h-4" />
                </div>
                <p className="pt-1 leading-relaxed">
                  {isTh ? (
                    <>
                      แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบเครื่องมือด้านล่างของ Safari
                    </>
                  ) : (
                    <>
                      Tap the <strong>Share</strong> button in the Safari toolbar.
                    </>
                  )}
                </p>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <p className="pt-1 leading-relaxed">
                  {isTh ? (
                    <>
                      เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong>
                    </>
                  ) : (
                    <>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </>
                  )}
                </p>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center shrink-0 text-[#0D7A5F] dark:text-[#2DD4A8] font-display font-semibold text-xs">
                  3
                </div>
                <p className="pt-1 leading-relaxed">
                  {isTh ? (
                    <>
                      กด <strong>เพิ่ม (Add)</strong> มุมขวาบน เพื่อเริ่มใช้งานแบบเต็มจอและออฟไลน์
                    </>
                  ) : (
                    <>
                      Tap <strong>Add</strong> in the top-right corner to launch standalone.
                    </>
                  )}
                </p>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 w-full h-11 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium cursor-pointer"
            >
              {isTh ? 'เข้าใจแล้ว' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
