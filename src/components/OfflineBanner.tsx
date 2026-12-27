import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import type { AppLanguage } from '../types/bill';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { triggerSWUpdate, useSWStatus } from '../hooks/useSWStatus';

interface OfflineBannerProps {
  language: AppLanguage;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({ language }) => {
  const isOnline = useOnlineStatus();
  const { updateAvailable } = useSWStatus();
  const isTh = language === 'th';

  if (updateAvailable) {
    return (
      <div
        role="status"
        className="fixed bottom-20 lg:bottom-5 left-4 right-4 lg:left-auto lg:right-5 z-50 flex items-center justify-between gap-3 rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 px-4 py-2.5 text-xs font-medium shadow-lg no-print"
      >
        <span>
          {isTh ? 'มีเวอร์ชันใหม่พร้อมใช้งานแล้ว' : 'A new version is ready'}
        </span>
        <button
          type="button"
          onClick={triggerSWUpdate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D7A5F] text-white cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {isTh ? 'อัปเดต' : 'Update'}
        </button>
      </div>
    );
  }

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 right-4 lg:left-auto lg:right-5 z-50 flex items-center justify-center gap-2 rounded-xl bg-amber-600 text-white px-4 py-2.5 text-xs font-medium shadow-lg no-print"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isTh
          ? 'โหมดออฟไลน์ — คำนวณและบันทึกบิลลง IndexedDB ในเครื่องได้ตามปกติ'
          : 'Offline mode — calculations and IndexedDB storage remain active'}
      </span>
    </div>
  );
};
