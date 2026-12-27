import React, { useEffect, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Monitor,
  Trash2,
  Download,
  Upload,
  ShieldCheck,
  Wifi,
  WifiOff,
  Database,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import type { AppPreferences, ThemeMode } from '../types/bill';
import { formatBpsToPercent, parsePercentToBps } from '../engine/calculator';
import type { StorageHealth } from '../utils/db';
import { getStorageHealth, requestPersistentStorage } from '../utils/db';
import {
  type BillSplitBackup,
  parseAndValidateBackup,
} from '../utils/backup';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useSWStatus } from '../hooks/useSWStatus';
import { formatDateTime } from '../utils/format';
import { PWAInstallCard } from './PWAInstallCard';

interface SettingsScreenProps {
  prefs: AppPreferences;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  savedCount: number;
  storageEngine: 'indexeddb' | 'localstorage';
  lastBackupAt: string | null;
  onExportBackup: () => void;
  onRestoreBackup: (backup: BillSplitBackup, mode: 'merge' | 'replace') => Promise<void>;
  onClearAllHistory: () => void;
  onToast: (message: string) => void;
}

const CURRENCIES = ['฿', '$', '€', '¥', '£'];

function formatBytes(bytes: number | null): string {
  if (bytes === null) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  prefs,
  onUpdatePrefs,
  savedCount,
  storageEngine,
  lastBackupAt,
  onExportBackup,
  onRestoreBackup,
  onClearAllHistory,
  onToast,
}) => {
  const isTh = prefs.language === 'th';
  const isOnline = useOnlineStatus();
  const sw = useSWStatus();
  const [confirmClear, setConfirmClear] = useState(false);
  const [storageHealth, setStorageHealth] = useState<StorageHealth | null>(null);
  const [requestingPersist, setRequestingPersist] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<BillSplitBackup | null>(null);
  const [restoring, setRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void getStorageHealth(storageEngine).then(setStorageHealth);
  }, [storageEngine, savedCount]);

  const handleRequestPersist = async () => {
    setRequestingPersist(true);
    try {
      const granted = await requestPersistentStorage();
      const updated = await getStorageHealth(storageEngine);
      setStorageHealth(updated);
      onToast(
        granted
          ? isTh
            ? 'เปิดการป้องกันข้อมูลถาวรเรียบร้อยแล้ว'
            : 'Persistent storage granted'
          : isTh
            ? 'เบราว์เซอร์นี้จัดการพื้นที่อัตโนมัติ แนะนำให้สำรองไฟล์ JSON เป็นระยะ'
            : 'Browser manages eviction automatically; consider JSON backups'
      );
    } finally {
      setRequestingPersist(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        onToast(
          isTh
            ? `ไฟล์สำรองไม่ถูกต้อง: ${result.error}`
            : `Invalid backup: ${result.error}`
        );
        return;
      }
      setPendingBackup(result.backup);
    } catch {
      onToast(isTh ? 'ไม่สามารถอ่านไฟล์ได้' : 'Could not read file');
    }
  };

  const handleConfirmRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    setRestoring(true);
    try {
      await onRestoreBackup(pendingBackup, mode);
      setPendingBackup(null);
    } finally {
      setRestoring(false);
    }
  };

  const themes: { id: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { id: 'system', label: isTh ? 'ตามระบบ' : 'System', icon: <Monitor className="w-4 h-4" /> },
    { id: 'light', label: isTh ? 'สว่าง' : 'Light', icon: <Sun className="w-4 h-4" /> },
    { id: 'dark', label: isTh ? 'มืด' : 'Dark', icon: <Moon className="w-4 h-4" /> },
  ];

  const isIOSReminderVisible =
    savedCount > 0 && (!lastBackupAt || storageHealth?.persisted === false);

  return (
    <div className="space-y-6">
      {/* Install App */}
      <PWAInstallCard language={prefs.language} />

      {/* Offline & Storage Diagnostics */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {isTh ? 'สถานะออฟไลน์และพื้นที่เก็บข้อมูล' : 'Offline & Local Storage Status'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isTh
                ? 'แอปคำนวณและบันทึกข้อมูลในเครื่อง 100% ไม่ต้องใช้เซิร์ฟเวอร์'
                : 'Calculations and storage run 100% locally on this device'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
            {isOnline ? (
              <>
                <Wifi className="w-4 h-4 text-[#0D7A5F] dark:text-[#2DD4A8]" />
                {isTh ? 'ออนไลน์' : 'Online'}
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                {isTh ? 'ออฟไลน์' : 'Offline'}
              </>
            )}
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
              {sw.offlineReady || sw.isControlled ? (
                <CheckCircle2 className="w-4 h-4 text-[#0D7A5F] dark:text-[#2DD4A8] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              {isTh ? 'Service Worker (Workbox)' : 'Service Worker (Workbox)'}
            </span>
            <span className="text-xs font-medium text-slate-900 dark:text-white text-right">
              {sw.offlineReady || sw.isControlled
                ? isTh
                  ? `พร้อมใช้งานออฟไลน์${sw.cacheCount > 0 ? ` (${sw.cacheCount} ไฟล์)` : ''}`
                  : `Offline ready${sw.cacheCount > 0 ? ` (${sw.cacheCount} cached)` : ''}`
                : isTh
                  ? 'กำลังแคชไฟล์...'
                  : 'Caching assets...'}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <Database className="w-4 h-4 text-slate-500 shrink-0" />
              {isTh ? 'ฐานข้อมูลในเครื่อง' : 'Local Database'}
            </span>
            <span className="text-xs font-mono text-slate-900 dark:text-white">
              {storageEngine === 'indexeddb' ? 'IndexedDB' : 'localStorage (Fallback)'}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-400">
              {isTh ? 'พื้นที่ที่ใช้โดยประมาณ' : 'Estimated Usage'}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-900 dark:text-white">
              {storageHealth ? formatBytes(storageHealth.usageBytes) : '-'}
              {storageHealth?.quotaBytes ? ` / ${formatBytes(storageHealth.quotaBytes)}` : ''}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-slate-600 dark:text-slate-400">
              {isTh ? 'การป้องกันข้อมูลถาวร' : 'Persistent Storage'}
            </span>
            {storageHealth?.persisted ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0D7A5F] dark:text-[#2DD4A8]">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isTh ? 'เปิดใช้งานแล้ว' : 'Protected'}
              </span>
            ) : storageHealth?.persistenceSupported ? (
              <button
                type="button"
                disabled={requestingPersist}
                onClick={handleRequestPersist}
                className="text-xs font-medium text-[#0D7A5F] dark:text-[#2DD4A8] hover:underline cursor-pointer disabled:opacity-50"
              >
                {requestingPersist
                  ? isTh
                    ? 'กำลังขอสิทธิ์...'
                    : 'Requesting...'
                  : isTh
                    ? 'ขอสิทธิ์ป้องกันการลบ'
                    : 'Enable protection'}
              </button>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isTh ? 'จัดการโดย iOS / Safari' : 'Managed by browser'}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* JSON Backup & Restore (iOS eviction safeguard) */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5 space-y-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {isTh ? 'สำรองและกู้คืนข้อมูล (JSON Backup)' : 'JSON Backup & Restore'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            {isTh
              ? 'ส่งออกประวัติบิลทั้งหมดเป็นไฟล์ JSON เก็บไว้ในแอป Files หรือ iCloud Drive เพื่อป้องกันข้อมูลสูญหายหาก iOS ล้างแคชอัตโนมัติ'
              : 'Export all bills to a JSON file in Files or iCloud Drive to safeguard against iOS Safari cache eviction.'}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5">
            {lastBackupAt
              ? `${isTh ? 'สำรองล่าสุด' : 'Last backup'}: ${formatDateTime(lastBackupAt, prefs.language)}`
              : isTh
                ? 'ยังไม่เคยสำรองข้อมูลไว้'
                : 'No backup created yet'}
          </p>
        </div>

        {isIOSReminderVisible && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {isTh
                ? 'แนะนำให้กดสำรองข้อมูลเป็นไฟล์ JSON เก็บไว้เป็นระยะ โดยเฉพาะเมื่อใช้งานบน Safari iOS'
                : 'We recommend exporting a JSON backup periodically when using Safari on iOS.'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[46px] px-4 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            {isTh ? 'สำรองข้อมูล (.json)' : 'Export Backup (.json)'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[46px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4 shrink-0" />
            {isTh ? 'กู้คืนจากไฟล์ (.json)' : 'Restore Backup (.json)'}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelected}
            className="hidden"
          />
        </div>
      </section>

      {/* Appearance & Language */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/70">
        <div className="p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {isTh ? 'ธีมการแสดงผล' : 'Appearance'}
          </h2>
          <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {themes.map((t) => {
              const active = prefs.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdatePrefs({ theme: t.id })}
                  className={`min-h-[42px] px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#13161C] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {isTh ? 'ภาษา (Language)' : 'Language'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isTh ? 'เลือกภาษาที่ใช้แสดงผลในแอป' : 'Choose interface language'}
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => onUpdatePrefs({ language: 'th' })}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                prefs.language === 'th'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#13161C] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              ไทย
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ language: 'en' })}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                prefs.language === 'en'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#13161C] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="p-5 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {isTh ? 'สัญลักษณ์สกุลเงิน' : 'Currency Symbol'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isTh ? 'แสดงนำหน้าจำนวนเงินในทุกหน้าและใบเสร็จ' : 'Prefix shown before amounts'}
            </p>
          </div>
          <div className="flex gap-1.5">
            {CURRENCIES.map((sym) => {
              const active = prefs.currencySymbol === sym;
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => onUpdatePrefs({ currencySymbol: sym })}
                  className={`w-10 h-10 rounded-xl font-mono text-sm font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0D7A5F] border-[#0D7A5F] text-white dark:bg-[#2DD4A8] dark:border-[#2DD4A8] dark:text-slate-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {sym}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Default Tax Rates for New Bills */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5 space-y-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {isTh ? 'ค่าเริ่มต้นสำหรับบิลใหม่' : 'Defaults for New Bills'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isTh
              ? 'กำหนดอัตรา Service Charge และ VAT เริ่มต้นอัตโนมัติ'
              : 'Default Service Charge and VAT rates when starting a new bill'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Service Charge (%)
            </label>
            <input
              type="text"
              inputMode="decimal"
              defaultValue={formatBpsToPercent(prefs.defaultTax.serviceChargeBps)}
              key={`def-sc-${prefs.defaultTax.serviceChargeBps}`}
              onBlur={(e) => {
                onUpdatePrefs({
                  defaultTax: {
                    ...prefs.defaultTax,
                    serviceChargeBps: parsePercentToBps(e.target.value),
                  },
                });
                onToast(isTh ? 'บันทึกค่าเริ่มต้นแล้ว' : 'Defaults saved');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              VAT (%)
            </label>
            <input
              type="text"
              inputMode="decimal"
              defaultValue={formatBpsToPercent(prefs.defaultTax.vatBps)}
              key={`def-vat-${prefs.defaultTax.vatBps}`}
              onBlur={(e) => {
                onUpdatePrefs({
                  defaultTax: {
                    ...prefs.defaultTax,
                    vatBps: parsePercentToBps(e.target.value),
                  },
                });
                onToast(isTh ? 'บันทึกค่าเริ่มต้นแล้ว' : 'Defaults saved');
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
            />
          </div>
        </div>
      </section>

      {/* Local Data Management */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {isTh ? 'ข้อมูลประวัติในเครื่อง' : 'Local History Data'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isTh
                ? `บันทึกอยู่ใน ${storageEngine === 'indexeddb' ? 'IndexedDB' : 'เครื่อง'} ทั้งหมด ${savedCount} บิล`
                : `${savedCount} bill(s) stored locally`}
            </p>
          </div>

          {confirmClear ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {isTh ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllHistory();
                  setConfirmClear(false);
                }}
                className="min-h-[38px] px-3 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                {isTh ? 'ยืนยันลบ' : 'Confirm'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={savedCount === 0}
              onClick={() => setConfirmClear(true)}
              className="min-h-[40px] px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isTh ? 'ล้างประวัติ' : 'Clear All'}
            </button>
          )}
        </div>
      </section>

      {/* Restore Confirmation Sheet */}
      {pendingBackup && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => !restoring && setPendingBackup(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200 dark:border-slate-800 p-6 pb-8 sm:pb-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-5 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {isTh ? 'ยืนยันการกู้คืนข้อมูล' : 'Restore Backup'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isTh
                    ? `พบ ${pendingBackup.bills.length} บิล จากไฟล์เมื่อ ${formatDateTime(pendingBackup.exportedAt, prefs.language)}`
                    : `Found ${pendingBackup.bills.length} bill(s) exported ${formatDateTime(pendingBackup.exportedAt, prefs.language)}`}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPendingBackup(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={restoring}
                onClick={() => void handleConfirmRestore('merge')}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                {isTh
                  ? 'รวมกับประวัติที่มีอยู่ (แนะนำ)'
                  : 'Merge with existing history (Recommended)'}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => void handleConfirmRestore('replace')}
                className="w-full min-h-[48px] px-4 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                {isTh
                  ? 'แทนที่ประวัติทั้งหมดด้วยไฟล์สำรอง'
                  : 'Replace all history with backup'}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => setPendingBackup(null)}
                className="w-full min-h-[44px] px-4 rounded-xl text-slate-600 dark:text-slate-300 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isTh ? 'ยกเลิก' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
