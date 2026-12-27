import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowRight,
  Users,
  Minus,
  Check,
} from 'lucide-react';
import type {
  AppLanguage,
  Bill,
  BillItem,
  Participant,
  ScreenId,
} from '../types/bill';
import { formatSatangPlain, parseBahtToSatang } from '../engine/calculator';
import { AVATAR_PALETTE, createId, formatMoney, getInitials } from '../utils/format';

interface NewBillScreenProps {
  bill: Bill;
  onChange: (updater: (prev: Bill) => Bill) => void;
  language: AppLanguage;
  currencySymbol: string;
  onNavigate: (screen: ScreenId) => void;
}

export const NewBillScreen: React.FC<NewBillScreenProps> = ({
  bill,
  onChange,
  language,
  currencySymbol,
  onNavigate,
}) => {
  const isTh = language === 'th';

  // Quick-add item form state
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemQty, setItemQty] = useState(1);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  // Add person input
  const [newPersonName, setNewPersonName] = useState('');

  // Effective selection defaults to all participants when empty and adding new
  const effectiveSelected =
    selectedParticipantIds.length > 0
      ? selectedParticipantIds.filter((id) =>
          bill.participants.some((p) => p.id === id)
        )
      : bill.participants.map((p) => p.id);

  const toggleFormParticipant = (pid: string) => {
    const base = effectiveSelected;
    if (base.includes(pid)) {
      if (base.length === 1) return; // keep at least 1 selected
      setSelectedParticipantIds(base.filter((id) => id !== pid));
    } else {
      setSelectedParticipantIds([...base, pid]);
    }
  };

  const handleAddPerson = () => {
    const trimmed = newPersonName.trim();
    const fallbackName = isTh
      ? `คนที่ ${bill.participants.length + 1}`
      : `Person ${bill.participants.length + 1}`;
    const newPerson: Participant = {
      id: createId('p'),
      name: trimmed || fallbackName,
      colorIndex: bill.participants.length % AVATAR_PALETTE.length,
    };
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      participants: [...prev.participants, newPerson],
    }));
    setNewPersonName('');
  };

  const handleRemovePerson = (pid: string) => {
    if (bill.participants.length <= 1) return;
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      participants: prev.participants.filter((p) => p.id !== pid),
      items: prev.items.map((item) => ({
        ...item,
        participantIds: item.participantIds.filter((id) => id !== pid),
      })),
    }));
    setSelectedParticipantIds((prev) => prev.filter((id) => id !== pid));
  };

  const handleRenamePerson = (pid: string, name: string) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      participants: prev.participants.map((p) =>
        p.id === pid ? { ...p, name } : p
      ),
    }));
  };

  const resetItemForm = () => {
    setItemName('');
    setItemPrice('');
    setItemQty(1);
    setSelectedParticipantIds([]);
    setEditingItemId(null);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    const priceSatang = parseBahtToSatang(itemPrice);
    if (priceSatang <= 0) return;

    const finalName =
      itemName.trim() ||
      (isTh ? `รายการที่ ${bill.items.length + 1}` : `Item ${bill.items.length + 1}`);
    const qty = Math.max(1, Math.trunc(itemQty));
    const pids =
      effectiveSelected.length > 0
        ? effectiveSelected
        : bill.participants.map((p) => p.id);

    if (editingItemId) {
      onChange((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        items: prev.items.map((it) =>
          it.id === editingItemId
            ? {
                ...it,
                name: finalName,
                unitPriceSatang: priceSatang,
                quantity: qty,
                participantIds: pids,
              }
            : it
        ),
      }));
    } else {
      const newItem: BillItem = {
        id: createId('i'),
        name: finalName,
        unitPriceSatang: priceSatang,
        quantity: qty,
        participantIds: pids,
      };
      onChange((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        items: [...prev.items, newItem],
      }));
    }
    resetItemForm();
  };

  const handleEditItem = (item: BillItem) => {
    setEditingItemId(item.id);
    setItemName(item.name);
    setItemPrice(formatSatangPlain(item.unitPriceSatang).replace(/,/g, ''));
    setItemQty(item.quantity);
    setSelectedParticipantIds(item.participantIds);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteItem = (itemId: string) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      items: prev.items.filter((it) => it.id !== itemId),
    }));
    if (editingItemId === itemId) resetItemForm();
  };

  const updateItemQtyInline = (itemId: string, delta: number) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      items: prev.items.map((it) =>
        it.id === itemId
          ? { ...it, quantity: Math.max(1, it.quantity + delta) }
          : it
      ),
    }));
  };

  const subtotalSatang = bill.items.reduce(
    (sum, it) => sum + it.unitPriceSatang * it.quantity,
    0
  );

  return (
    <div className="space-y-6">
      {/* Restaurant Name */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
        <label
          htmlFor="restaurant-name"
          className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2"
        >
          {isTh ? 'ชื่อร้านอาหาร / ชื่อบิล' : 'Restaurant / Bill Name'}
        </label>
        <input
          id="restaurant-name"
          type="text"
          value={bill.restaurantName}
          onChange={(e) =>
            onChange((prev) => ({
              ...prev,
              updatedAt: new Date().toISOString(),
              restaurantName: e.target.value,
            }))
          }
          placeholder={
            isTh ? 'เช่น ชาบูร้านโปรด, มื้อกลางวันทีม' : 'e.g. Sushi Bar, Team Lunch'
          }
          className="w-full h-12 px-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40 focus:border-[#0D7A5F]"
        />
      </section>

      {/* Participants */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-500" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {isTh ? 'ผู้ร่วมรับประทาน' : 'Participants'}
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {bill.participants.length} {isTh ? 'คน' : 'people'}
          </span>
        </div>

        <div className="space-y-2.5">
          {bill.participants.map((p) => (
            <div key={p.id} className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${AVATAR_PALETTE[p.colorIndex % AVATAR_PALETTE.length]}`}
              >
                {getInitials(p.name)}
              </div>
              <input
                type="text"
                value={p.name}
                onChange={(e) => handleRenamePerson(p.id, e.target.value)}
                aria-label={isTh ? 'ชื่อผู้ร่วมรับประทาน' : 'Participant name'}
                className="flex-1 min-w-0 h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40 focus:border-[#0D7A5F]"
              />
              <button
                type="button"
                onClick={() => handleRemovePerson(p.id)}
                disabled={bill.participants.length <= 1}
                aria-label={isTh ? 'ลบรายชื่อ' : 'Remove participant'}
                className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-30 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={newPersonName}
            onChange={(e) => setNewPersonName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddPerson();
              }
            }}
            placeholder={isTh ? 'เพิ่มชื่อเพื่อน...' : 'Add friend name...'}
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/70 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40 focus:border-[#0D7A5F]"
          />
          <button
            type="button"
            onClick={handleAddPerson}
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {isTh ? 'เพิ่มคน' : 'Add'}
          </button>
        </div>
      </section>

      {/* Add / Edit Food Item */}
      <form
        onSubmit={handleSaveItem}
        className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {editingItemId
              ? isTh
                ? 'แก้ไขรายการอาหาร'
                : 'Edit Item'
              : isTh
                ? 'เพิ่มรายการอาหาร'
                : 'Add Food Item'}
          </h2>
          {editingItemId && (
            <button
              type="button"
              onClick={resetItemForm}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              {isTh ? 'ยกเลิกแก้ไข' : 'Cancel'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6">
            <label
              htmlFor="item-name"
              className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5"
            >
              {isTh ? 'ชื่ออาหาร / เครื่องดื่ม' : 'Item name'}
            </label>
            <input
              id="item-name"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={isTh ? 'เช่น ต้มยำกุ้ง, น้ำเปล่า' : 'e.g. Pad Thai, Iced Tea'}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40 focus:border-[#0D7A5F]"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="item-price"
              className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5"
            >
              {isTh ? `ราคา/หน่วย (${currencySymbol})` : `Unit Price (${currencySymbol})`}
            </label>
            <input
              id="item-price"
              type="text"
              inputMode="decimal"
              value={itemPrice}
              onChange={(e) => setItemPrice(e.target.value)}
              placeholder="0.00"
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40 focus:border-[#0D7A5F]"
            />
          </div>

          <div className="sm:col-span-3">
            <span className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              {isTh ? 'จำนวน' : 'Qty'}
            </span>
            <div className="h-11 flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 px-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setItemQty((q) => Math.max(1, q - 1))}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-mono tabular-nums text-sm font-medium text-slate-900 dark:text-white">
                {itemQty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setItemQty((q) => q + 1)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Assign who ate this item */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isTh ? 'ผู้รับประทานรายการนี้' : 'Who had this item?'}
            </span>
            <button
              type="button"
              onClick={() =>
                setSelectedParticipantIds(bill.participants.map((p) => p.id))
              }
              className="text-xs font-medium text-[#0D7A5F] dark:text-[#2DD4A8] cursor-pointer"
            >
              {isTh ? 'เลือกทุกคน' : 'Select all'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {bill.participants.map((p) => {
              const selected = effectiveSelected.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleFormParticipant(p.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-[#0D7A5F] border-[#0D7A5F] text-white dark:bg-[#2DD4A8] dark:border-[#2DD4A8] dark:text-slate-950'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5" />}
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={parseBahtToSatang(itemPrice) <= 0}
          className="w-full h-12 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] disabled:opacity-40 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" />
          {editingItemId
            ? isTh
              ? 'บันทึกรายการ'
              : 'Save Item'
            : isTh
              ? 'เพิ่มลงบิล'
              : 'Add to Bill'}
        </button>
      </form>

      {/* Item List */}
      <section className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/70 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {isTh ? 'รายการในบิล' : 'Items Added'} ({bill.items.length})
          </h2>
          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
            {formatMoney(subtotalSatang, currencySymbol)}
          </span>
        </div>

        {bill.items.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {isTh
              ? 'ยังไม่มีรายการอาหาร กรอกชื่อและราคาด้านบนเพื่อเริ่มต้น'
              : 'No items yet. Add your first dish above.'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {bill.items.map((item) => {
              const lineTotal = item.unitPriceSatang * item.quantity;
              const eaters = item.participantIds
                .map((id) => bill.participants.find((p) => p.id === id)?.name)
                .filter(Boolean);
              return (
                <li key={item.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleEditItem(item)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {formatMoney(item.unitPriceSatang, currencySymbol)} × {item.quantity}{' '}
                        ·{' '}
                        {eaters.length === bill.participants.length
                          ? isTh
                            ? 'ทุกคน'
                            : 'Everyone'
                          : eaters.length > 0
                            ? eaters.join(', ')
                            : isTh
                              ? 'ยังไม่ระบุคน'
                              : 'Unassigned'}
                      </p>
                    </button>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white shrink-0">
                      {formatMoney(lineTotal, currencySymbol)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => updateItemQtyInline(item.id, -1)}
                        className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => updateItemQtyInline(item.id, 1)}
                        className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditItem(item)}
                        className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {isTh ? 'แก้ไข' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        aria-label={isTh ? 'ลบรายการ' : 'Delete item'}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Next Step */}
      <button
        type="button"
        onClick={() => onNavigate('split')}
        className="w-full h-12 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <span>{isTh ? 'ถัดไป: เลือกวิธีแบ่งค่าอาหาร' : 'Next: Choose Split Method'}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};
