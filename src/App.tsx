import { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun, WifiOff } from 'lucide-react';
import type { AppPreferences, Bill, ScreenId } from './types/bill';
import { DEFAULT_PREFERENCES } from './types/bill';
import { calculateBill } from './engine/calculator';
import {
  createEmptyBill,
  createExampleBill,
  saveBills,
  saveDraftBill,
  savePreferences,
} from './utils/storage';
import {
  dbClearBills,
  dbDeleteBill,
  dbMergeBills,
  dbPutBill,
  dbReplaceAllBills,
  dbSaveDraft,
  dbSavePrefs,
  dbSetLastBackupAt,
  hydrateDatabase,
} from './utils/db';
import {
  type BillSplitBackup,
  createBackupPayload,
  downloadBackupJson,
} from './utils/backup';
import { createId } from './utils/format';
import { useThemeEffect } from './hooks/useTheme';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  BillStepTabs,
  DesktopSidebar,
  MobileBottomNav,
} from './components/Navigation';
import { ReceiptPreviewPanel } from './components/ReceiptPreviewPanel';
import { OfflineBanner } from './components/OfflineBanner';
import { PrintableReceipt } from './components/PrintableReceipt';
import { HomeScreen } from './components/HomeScreen';
import { NewBillScreen } from './components/NewBillScreen';
import { SplitBillScreen } from './components/SplitBillScreen';
import { TaxSettingsScreen } from './components/TaxSettingsScreen';
import { SummaryScreen } from './components/SummaryScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { SettingsScreen } from './components/SettingsScreen';

const BILL_SCREENS: ScreenId[] = ['new_bill', 'split', 'tax', 'summary'];

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [storageEngine, setStorageEngine] = useState<'indexeddb' | 'localstorage'>('indexeddb');
  const [prefs, setPrefs] = useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [savedBills, setSavedBills] = useState<Bill[]>([]);
  const [activeBill, setActiveBill] = useState<Bill>(() =>
    createEmptyBill(DEFAULT_PREFERENCES.defaultTax)
  );
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [activeScreen, setActiveScreen] = useState<ScreenId>('home');
  const [toast, setToast] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const latestDraftRef = useRef(activeBill);
  latestDraftRef.current = activeBill;

  useThemeEffect(prefs.theme);

  // Hydrate persistent state from IndexedDB on startup (auto-migrating from localStorage)
  useEffect(() => {
    let active = true;
    hydrateDatabase().then((store) => {
      if (!active) return;
      setPrefs(store.prefs);
      setSavedBills(store.bills);
      setActiveBill(store.draft);
      setLastBackupAt(store.lastBackupAt);
      setStorageEngine(store.engine);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist active draft immediately on change (IndexedDB + localStorage mirror)
  useEffect(() => {
    if (!hydrated) return;
    saveDraftBill(activeBill);
    if (storageEngine === 'indexeddb') {
      void dbSaveDraft(activeBill).catch(() => {});
    }
  }, [activeBill, hydrated, storageEngine]);

  // Persist preferences immediately (IndexedDB + localStorage mirror for zero-flash dark theme)
  useEffect(() => {
    if (!hydrated) return;
    savePreferences(prefs);
    if (storageEngine === 'indexeddb') {
      void dbSavePrefs(prefs).catch(() => {});
    }
  }, [prefs, hydrated, storageEngine]);

  // Keep localStorage mirror in sync for private-mode safety & instant recovery
  useEffect(() => {
    if (!hydrated) return;
    saveBills(savedBills);
  }, [savedBills, hydrated]);

  // Ensure draft is flushed before iOS suspends or closes the standalone app
  useEffect(() => {
    if (!hydrated) return;
    const flushDraft = () => {
      saveDraftBill(latestDraftRef.current);
      if (storageEngine === 'indexeddb') {
        void dbSaveDraft(latestDraftRef.current).catch(() => {});
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushDraft();
    };
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [hydrated, storageEngine]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  };

  const activeCalc = useMemo(() => calculateBill(activeBill), [activeBill]);
  const isBillSaved = useMemo(
    () => savedBills.some((b) => b.id === activeBill.id),
    [savedBills, activeBill.id]
  );

  const isTh = prefs.language === 'th';

  const handleNavigate = (screen: ScreenId) => {
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleStartNewBill = () => {
    setActiveBill(createEmptyBill(prefs.defaultTax));
    handleNavigate('new_bill');
  };

  const handleLoadExample = () => {
    setActiveBill(createExampleBill(prefs.defaultTax));
    handleNavigate('summary');
    showToast(
      isTh
        ? 'โหลดตัวอย่างบิล 4 คนเรียบร้อยแล้ว'
        : 'Loaded 4-person example bill'
    );
  };

  const handleSaveCurrentBill = () => {
    const stamped: Bill = {
      ...activeBill,
      updatedAt: new Date().toISOString(),
    };
    setActiveBill(stamped);
    setSavedBills((prev) => {
      const exists = prev.some((b) => b.id === stamped.id);
      if (exists) {
        return [stamped, ...prev.filter((b) => b.id !== stamped.id)];
      }
      return [stamped, ...prev];
    });
    if (storageEngine === 'indexeddb') {
      void dbPutBill(stamped).catch(() => {});
    }
    showToast(
      isBillSaved
        ? isTh
          ? 'อัปเดตบิลใน IndexedDB แล้ว'
          : 'Bill updated locally'
        : isTh
          ? 'บันทึกบิลลง IndexedDB แล้ว'
          : 'Bill saved locally'
    );
  };

  const handleOpenBill = (bill: Bill) => {
    setActiveBill(bill);
    handleNavigate('summary');
  };

  const handleDuplicateBill = (bill: Bill) => {
    const now = new Date().toISOString();
    const copy: Bill = {
      ...bill,
      id: createId('bill'),
      restaurantName: bill.restaurantName
        ? `${bill.restaurantName} (${isTh ? 'สำเนา' : 'Copy'})`
        : '',
      createdAt: now,
      updatedAt: now,
    };
    setSavedBills((prev) => [copy, ...prev]);
    if (storageEngine === 'indexeddb') {
      void dbPutBill(copy).catch(() => {});
    }
    setActiveBill(copy);
    handleNavigate('new_bill');
    showToast(isTh ? 'ทำสำเนาบิลแล้ว' : 'Bill duplicated');
  };

  const handleDeleteBill = (billId: string) => {
    setSavedBills((prev) => prev.filter((b) => b.id !== billId));
    if (storageEngine === 'indexeddb') {
      void dbDeleteBill(billId).catch(() => {});
    }
    showToast(isTh ? 'ลบบิลออกจากเครื่องแล้ว' : 'Bill deleted');
  };

  const handleClearAllHistory = () => {
    setSavedBills([]);
    if (storageEngine === 'indexeddb') {
      void dbClearBills().catch(() => {});
    }
    showToast(isTh ? 'ล้างประวัติทั้งหมดแล้ว' : 'History cleared');
  };

  const handleExportBackup = () => {
    try {
      const payload = createBackupPayload(savedBills, activeBill, prefs);
      downloadBackupJson(payload);
      setLastBackupAt(payload.exportedAt);
      if (storageEngine === 'indexeddb') {
        void dbSetLastBackupAt(payload.exportedAt).catch(() => {});
      }
      showToast(
        isTh
          ? `สำรองข้อมูล ${savedBills.length} บิลเป็นไฟล์ JSON แล้ว`
          : `Exported ${savedBills.length} bill(s) to JSON`
      );
    } catch {
      showToast(isTh ? 'สำรองข้อมูลไม่สำเร็จ' : 'Backup export failed');
    }
  };

  const handleRestoreBackup = async (
    backup: BillSplitBackup,
    mode: 'merge' | 'replace'
  ) => {
    try {
      if (mode === 'replace') {
        setSavedBills(backup.bills);
        if (storageEngine === 'indexeddb') {
          await dbReplaceAllBills(backup.bills);
        }
        if (backup.preferences) {
          setPrefs(backup.preferences);
        }
        if (backup.draft) {
          setActiveBill(backup.draft);
        }
        showToast(
          isTh
            ? `กู้คืนข้อมูลทั้งหมด ${backup.bills.length} บิลแล้ว`
            : `Restored ${backup.bills.length} bill(s)`
        );
      } else {
        if (storageEngine === 'indexeddb') {
          const merged = await dbMergeBills(backup.bills);
          setSavedBills(merged);
        } else {
          setSavedBills((prev) => {
            const map = new Map<string, Bill>();
            for (const b of prev) map.set(b.id, b);
            for (const b of backup.bills) map.set(b.id, b);
            return Array.from(map.values()).sort(
              (a, b) =>
                new Date(b.updatedAt || b.createdAt).getTime() -
                new Date(a.updatedAt || a.createdAt).getTime()
            );
          });
        }
        showToast(
          isTh
            ? `รวมข้อมูลจากไฟล์สำรอง ${backup.bills.length} บิลแล้ว`
            : `Merged ${backup.bills.length} bill(s) from backup`
        );
      }
    } catch {
      showToast(isTh ? 'กู้คืนข้อมูลไม่สำเร็จ' : 'Restore failed');
    }
  };

  const handleUpdatePrefs = (patch: Partial<AppPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  };

  const handleQuickToggleTheme = () => {
    const isDarkNow = document.documentElement.classList.contains('dark');
    handleUpdatePrefs({ theme: isDarkNow ? 'light' : 'dark' });
  };

  const pageTitle = (() => {
    switch (activeScreen) {
      case 'home':
        return 'BillSplit';
      case 'new_bill':
        return isTh ? 'รายการอาหาร' : 'New Bill';
      case 'split':
        return isTh ? 'แบ่งค่าอาหาร' : 'Split Bill';
      case 'tax':
        return isTh ? 'VAT & Service Charge' : 'Tax Settings';
      case 'summary':
        return isTh ? 'สรุปยอด' : 'Summary';
      case 'history':
        return isTh ? 'ประวัติบิล' : 'History';
      case 'settings':
        return isTh ? 'ตั้งค่าแอป' : 'Settings';
    }
  })();

  const showBillStepTabs = BILL_SCREENS.includes(activeScreen);

  // Brief minimal splash frame while IndexedDB hydrates (< 15ms typically)
  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7] dark:bg-[#090B0E]">
        <div className="flex flex-col items-center gap-3">
          <img src="/icon.svg" alt="BillSplit" className="w-14 h-14 rounded-2xl" />
          <span className="font-display text-base font-semibold text-slate-900 dark:text-white">
            BillSplit
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen flex bg-[#F4F5F7] dark:bg-[#090B0E] text-slate-900 dark:text-slate-100 no-print">
        {/* Desktop Sidebar Navigation */}
        <DesktopSidebar
          activeScreen={activeScreen}
          onNavigate={handleNavigate}
          language={prefs.language}
          onStartNewBill={handleStartNewBill}
          savedCount={savedBills.length}
        />

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Compact Sticky Mobile/Tablet Header (52px, single line) */}
          <header className="lg:hidden sticky top-0 z-30 h-[52px] pt-safe box-content bg-white/85 dark:bg-[#13161C]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeScreen === 'home' && (
                <img
                  src="/icon.svg"
                  alt="BillSplit"
                  className="w-7 h-7 rounded-lg shrink-0"
                />
              )}
              <span className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                {pageTitle}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isOnline && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                  <WifiOff className="w-3.5 h-3.5" />
                  {isTh ? 'ออฟไลน์' : 'Offline'}
                </span>
              )}
              <button
                type="button"
                onClick={handleQuickToggleTheme}
                aria-label={isTh ? 'สลับธีมสว่าง/มืด' : 'Toggle theme'}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <Sun className="w-[18px] h-[18px] hidden dark:block" />
                <Moon className="w-[18px] h-[18px] block dark:hidden" />
              </button>
            </div>
          </header>

          {/* Desktop Workspace Header + 2-Column Content */}
          <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8 mb-safe-nav lg:mb-0">
            <div className="hidden lg:flex items-center justify-between gap-4 mb-6">
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {pageTitle}
              </h1>
              <div className="flex items-center gap-3">
                {!isOnline && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                    <WifiOff className="w-4 h-4" />
                    {isTh ? 'โหมดออฟไลน์' : 'Offline'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleQuickToggleTheme}
                  aria-label={isTh ? 'สลับธีมสว่าง/มืด' : 'Toggle theme'}
                  className="h-10 px-3.5 rounded-xl bg-white dark:bg-[#13161C] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                >
                  <Sun className="w-4 h-4 hidden dark:block" />
                  <Moon className="w-4 h-4 block dark:hidden" />
                  <span>{isTh ? 'สลับธีม' : 'Theme'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-start gap-8">
              <div className="flex-1 min-w-0 space-y-5">
                {showBillStepTabs && (
                  <BillStepTabs
                    activeScreen={activeScreen}
                    onNavigate={handleNavigate}
                    language={prefs.language}
                  />
                )}

                {activeScreen === 'home' && (
                  <HomeScreen
                    activeBill={activeBill}
                    activeCalc={activeCalc}
                    savedBills={savedBills}
                    language={prefs.language}
                    currencySymbol={prefs.currencySymbol}
                    onStartNewBill={handleStartNewBill}
                    onLoadExample={handleLoadExample}
                    onOpenBill={handleOpenBill}
                    onNavigate={handleNavigate}
                  />
                )}

                {activeScreen === 'new_bill' && (
                  <NewBillScreen
                    bill={activeBill}
                    onChange={setActiveBill}
                    language={prefs.language}
                    currencySymbol={prefs.currencySymbol}
                    onNavigate={handleNavigate}
                  />
                )}

                {activeScreen === 'split' && (
                  <SplitBillScreen
                    bill={activeBill}
                    calc={activeCalc}
                    onChange={setActiveBill}
                    language={prefs.language}
                    currencySymbol={prefs.currencySymbol}
                    onNavigate={handleNavigate}
                  />
                )}

                {activeScreen === 'tax' && (
                  <TaxSettingsScreen
                    bill={activeBill}
                    calc={activeCalc}
                    onChange={setActiveBill}
                    language={prefs.language}
                    currencySymbol={prefs.currencySymbol}
                    onNavigate={handleNavigate}
                  />
                )}

                {activeScreen === 'summary' && (
                  <SummaryScreen
                    bill={activeBill}
                    calc={activeCalc}
                    language={prefs.language}
                    currencySymbol={prefs.currencySymbol}
                    isSaved={isBillSaved}
                    onSaveBill={handleSaveCurrentBill}
                    onUpdateNote={(note) =>
                      setActiveBill((prev) => ({
                        ...prev,
                        note,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    onToast={showToast}
                  />
                )}

                {activeScreen === 'history' && (
                  <HistoryScreen
                    bills={savedBills}
                    language={prefs.language}
                    currencySymbol={prefs.currencySymbol}
                    onOpenBill={handleOpenBill}
                    onDuplicateBill={handleDuplicateBill}
                    onDeleteBill={handleDeleteBill}
                    onStartNewBill={handleStartNewBill}
                    onExportBackup={handleExportBackup}
                  />
                )}

                {activeScreen === 'settings' && (
                  <SettingsScreen
                    prefs={prefs}
                    onUpdatePrefs={handleUpdatePrefs}
                    savedCount={savedBills.length}
                    storageEngine={storageEngine}
                    lastBackupAt={lastBackupAt}
                    onExportBackup={handleExportBackup}
                    onRestoreBackup={handleRestoreBackup}
                    onClearAllHistory={handleClearAllHistory}
                    onToast={showToast}
                  />
                )}
              </div>

              {/* Sticky Live Receipt Preview on wide desktop */}
              {showBillStepTabs && (
                <ReceiptPreviewPanel
                  bill={activeBill}
                  calc={activeCalc}
                  language={prefs.language}
                  currencySymbol={prefs.currencySymbol}
                  onNavigate={handleNavigate}
                  activeScreen={activeScreen}
                />
              )}
            </div>
          </main>
        </div>

        {/* Fixed Mobile Bottom Tab Bar */}
        <MobileBottomNav
          activeScreen={activeScreen}
          onNavigate={handleNavigate}
          language={prefs.language}
        />

        {/* Toast Feedback */}
        {toast && (
          <div
            role="status"
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium shadow-lg whitespace-nowrap"
          >
            {toast}
          </div>
        )}

        <OfflineBanner language={prefs.language} />
      </div>

      {/* Print-only Vector PDF Receipt */}
      <PrintableReceipt
        bill={activeBill}
        calc={activeCalc}
        language={prefs.language}
        currencySymbol={prefs.currencySymbol}
      />
    </>
  );
}
