import type { AppLanguage, SplitMode } from '../types/bill';

export function getSplitModeLabel(mode: SplitMode, lang: AppLanguage): string {
  if (lang === 'en') {
    switch (mode) {
      case 'equal':
        return 'Equal Split';
      case 'individual':
        return 'Individual Split';
      case 'shared':
        return 'Shared Items';
      case 'custom':
        return 'Custom Split';
    }
  }
  switch (mode) {
    case 'equal':
      return 'หารเท่ากัน';
    case 'individual':
      return 'จ่ายตามที่สั่ง';
    case 'shared':
      return 'อาหารกลาง / สัดส่วน';
    case 'custom':
      return 'กำหนดเงินเอง';
  }
}

export function getSplitModeDesc(mode: SplitMode, lang: AppLanguage): string {
  if (lang === 'en') {
    switch (mode) {
      case 'equal':
        return 'Everyone pays an equal share of the final bill';
      case 'individual':
        return 'Assign each dish to the people who ordered it';
      case 'shared':
        return 'Split shared dishes with custom ratios or weights';
      case 'custom':
        return 'Enter exact baht amounts for each person';
    }
  }
  switch (mode) {
    case 'equal':
      return 'หารยอดรวมทั้งบิลเท่ากันทุกคน ปัดเศษสตางค์อัตโนมัติ';
    case 'individual':
      return 'เลือกว่าใครกินรายการไหนบ้าง คิดภาษีตามสัดส่วนจริง';
    case 'shared':
      return 'แบ่งอาหารกลางตามสัดส่วน เช่น กิน 2 ส่วน vs 1 ส่วน';
    case 'custom':
      return 'ระบุยอดเงินเองรายบุคคล พร้อมแจ้งเตือนส่วนต่าง';
  }
}
