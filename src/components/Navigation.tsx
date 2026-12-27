import React from 'react';
import {
  Home,
  ReceiptText,
  History,
  Settings,
  Plus,
  Users,
  Percent,
  FileCheck2,
} from 'lucide-react';
import type { AppLanguage, ScreenId } from '../types/bill';

interface NavigationProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  language: AppLanguage;
  onStartNewBill: () => void;
  savedCount: number;
}

const BILL_WORKFLOW_SCREENS: ScreenId[] = ['new_bill', 'split', 'tax', 'summary'];

export const DesktopSidebar: React.FC<NavigationProps> = ({
  activeScreen,
  onNavigate,
  language,
  onStartNewBill,
  savedCount,
}) => {
  const isTh = language === 'th';

  const navItem = (
    screen: ScreenId,
    label: string,
    icon: React.ReactNode,
    meta?: string
  ) => {
    const active = activeScreen === screen;
    return (
      <button
        key={screen}
        type="button"
        onClick={() => onNavigate(screen)}
        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
          active
            ? 'bg-emerald-50 text-[#0D7A5F] dark:bg-emerald-950/50 dark:text-[#2DD4A8]'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          {icon}
          <span className="truncate">{label}</span>
        </span>
        {meta && (
          <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
            {meta}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#13161C] sticky top-0 h-screen px-4 py-6 no-print">
      <div className="flex items-center gap-3 px-2 mb-6">
        <img
          src="/icon.svg"
          alt="BillSplit"
          className="w-8 h-8 rounded-lg shrink-0"
        />
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          BillSplit
        </span>
      </div>

      <button
        type="button"
        onClick={onStartNewBill}
        className="w-full h-11 mb-6 flex items-center justify-center gap-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-medium transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
      >
        <Plus className="w-4 h-4 shrink-0" />
        {isTh ? 'สร้างบิลใหม่' : 'New Bill'}
      </button>

      <nav className="flex-1 space-y-1 overflow-y-auto">
        {navItem('home', isTh ? 'หน้าหลัก' : 'Home', <Home className="w-[18px] h-[18px] shrink-0" />)}
        {navItem(
          'history',
          isTh ? 'ประวัติบิล' : 'History',
          <History className="w-[18px] h-[18px] shrink-0" />,
          savedCount > 0 ? String(savedCount) : undefined
        )}

        <div className="pt-5 pb-2 px-3 text-xs font-medium text-slate-400 dark:text-slate-500">
          {isTh ? 'บิลที่กำลังทำ' : 'Active Bill'}
        </div>
        {navItem('new_bill', isTh ? 'รายการอาหาร' : 'Bill Items', <ReceiptText className="w-[18px] h-[18px] shrink-0" />)}
        {navItem('split', isTh ? 'แบ่งค่าอาหาร' : 'Split Bill', <Users className="w-[18px] h-[18px] shrink-0" />)}
        {navItem('tax', isTh ? 'ภาษี & ส่วนลด' : 'Tax Settings', <Percent className="w-[18px] h-[18px] shrink-0" />)}
        {navItem('summary', isTh ? 'สรุปยอด' : 'Summary', <FileCheck2 className="w-[18px] h-[18px] shrink-0" />)}
      </nav>

      <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800/70">
        {navItem('settings', isTh ? 'ตั้งค่าแอป' : 'Settings', <Settings className="w-[18px] h-[18px] shrink-0" />)}
      </div>
    </aside>
  );
};

interface MobileBottomNavProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  language: AppLanguage;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeScreen,
  onNavigate,
  language,
}) => {
  const isTh = language === 'th';
  const isBillActive = BILL_WORKFLOW_SCREENS.includes(activeScreen);

  const tabs: { id: ScreenId; label: string; icon: React.ReactNode; active: boolean }[] = [
    {
      id: 'home',
      label: isTh ? 'หน้าหลัก' : 'Home',
      icon: <Home className="w-[22px] h-[22px]" />,
      active: activeScreen === 'home',
    },
    {
      id: isBillActive ? activeScreen : 'new_bill',
      label: isTh ? 'คำนวณ' : 'Bill',
      icon: <ReceiptText className="w-[22px] h-[22px]" />,
      active: isBillActive,
    },
    {
      id: 'history',
      label: isTh ? 'ประวัติ' : 'History',
      icon: <History className="w-[22px] h-[22px]" />,
      active: activeScreen === 'history',
    },
    {
      id: 'settings',
      label: isTh ? 'ตั้งค่า' : 'Settings',
      icon: <Settings className="w-[22px] h-[22px]" />,
      active: activeScreen === 'settings',
    },
  ];

  return (
    <nav
      aria-label="Primary"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#13161C]/90 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80 pb-safe no-print"
    >
      <div className="grid grid-cols-4 h-16">
        {tabs.map((tab) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => onNavigate(tab.id)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              tab.active
                ? 'text-[#0D7A5F] dark:text-[#2DD4A8]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {tab.icon}
            <span className="text-[11px] font-medium leading-none whitespace-nowrap">
              {tab.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
};

interface BillStepTabsProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  language: AppLanguage;
}

export const BillStepTabs: React.FC<BillStepTabsProps> = ({
  activeScreen,
  onNavigate,
  language,
}) => {
  const isTh = language === 'th';
  const steps: { id: ScreenId; label: string }[] = [
    { id: 'new_bill', label: isTh ? '1. รายการ' : '1. Items' },
    { id: 'split', label: isTh ? '2. แบ่งบิล' : '2. Split' },
    { id: 'tax', label: isTh ? '3. ภาษี' : '3. Tax' },
    { id: 'summary', label: isTh ? '4. สรุป' : '4. Summary' },
  ];

  return (
    <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 no-print">
      {steps.map((s) => {
        const active = activeScreen === s.id;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onNavigate(s.id)}
            className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap truncate ${
              active
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#13161C] dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
};
