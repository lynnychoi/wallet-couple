import { describe, expect, it, beforeEach } from 'vitest';
import {
  getCategoryColor,
  getBadgeColorClass,
  getColorPresets,
  getTransactionTypeColor,
  getOwnerColor,
  updateCategoryColorCache,
  clearCategoryColorCache,
  chartColors,
  badgeColors,
  EXPENSE_COLOR_PRESETS,
  INCOME_COLOR_PRESETS,
  transaction,
  owner,
} from '@/constants/colors';

describe('colors utility', () => {
  beforeEach(() => {
    clearCategoryColorCache();
  });

  describe('getCategoryColor', () => {
    it('하드코딩된 카테고리 색상을 반환한다', () => {
      expect(getCategoryColor('식료품')).toBe('#0EA5E9');
      expect(getCategoryColor('급여')).toBe('#059669');
      expect(getCategoryColor('기타')).toBe('#94A3B8');
    });

    it('존재하지 않는 카테고리는 기타 색상을 반환한다', () => {
      expect(getCategoryColor('없는카테고리')).toBe(chartColors['기타']);
    });

    it('동적 캐시에서 우선 조회한다', () => {
      updateCategoryColorCache([
        {
          name: '커스텀카테고리',
          chart_color: '#FF0000',
          badge_class: 'bg-red-50 text-red-700',
        },
      ]);

      expect(getCategoryColor('커스텀카테고리')).toBe('#FF0000');
    });

    it('동적 캐시가 하드코딩보다 우선한다', () => {
      updateCategoryColorCache([
        {
          name: '식료품',
          chart_color: '#00FF00',
          badge_class: 'bg-green-50 text-green-700',
        },
      ]);

      expect(getCategoryColor('식료품')).toBe('#00FF00');
    });
  });

  describe('getBadgeColorClass', () => {
    it('하드코딩된 배지 클래스를 반환한다', () => {
      expect(getBadgeColorClass('식료품')).toBe('bg-sky-50 text-sky-700');
      expect(getBadgeColorClass('급여')).toBe('bg-emerald-100 text-emerald-700');
    });

    it('존재하지 않는 카테고리는 기타 배지를 반환한다', () => {
      expect(getBadgeColorClass('없는카테고리')).toBe(badgeColors['기타']);
    });

    it('동적 캐시에서 우선 조회한다', () => {
      updateCategoryColorCache([
        {
          name: '커스텀카테고리',
          chart_color: '#FF0000',
          badge_class: 'bg-red-50 text-red-700',
        },
      ]);

      expect(getBadgeColorClass('커스텀카테고리')).toBe('bg-red-50 text-red-700');
    });
  });

  describe('getColorPresets', () => {
    it('지출 타입에 대해 지출 프리셋을 반환한다', () => {
      const presets = getColorPresets('expense');
      expect(presets).toBe(EXPENSE_COLOR_PRESETS);
      expect(presets).toHaveLength(14);
    });

    it('소득 타입에 대해 소득 프리셋을 반환한다', () => {
      const presets = getColorPresets('income');
      expect(presets).toBe(INCOME_COLOR_PRESETS);
      expect(presets).toHaveLength(14);
    });

    it('프리셋에 필수 속성이 있다', () => {
      const expensePreset = EXPENSE_COLOR_PRESETS[0];
      expect(expensePreset).toHaveProperty('color');
      expect(expensePreset).toHaveProperty('badge');
      expect(expensePreset).toHaveProperty('name');
    });
  });

  describe('getTransactionTypeColor', () => {
    it('지출 색상을 반환한다', () => {
      expect(getTransactionTypeColor('expense')).toBe(transaction.expense);
    });

    it('소득 색상을 반환한다', () => {
      expect(getTransactionTypeColor('income')).toBe(transaction.income);
    });
  });

  describe('getOwnerColor', () => {
    it('남편 색상을 반환한다', () => {
      expect(getOwnerColor('husband')).toBe(owner.husband);
    });

    it('아내 색상을 반환한다', () => {
      expect(getOwnerColor('wife')).toBe(owner.wife);
    });

    it('1인 모드 색상을 반환한다', () => {
      expect(getOwnerColor('solo')).toBe(owner.solo);
    });
  });

  describe('updateCategoryColorCache / clearCategoryColorCache', () => {
    it('캐시를 업데이트하고 초기화한다', () => {
      updateCategoryColorCache([
        { name: '테스트', chart_color: '#123456', badge_class: 'test-class' },
      ]);

      expect(getCategoryColor('테스트')).toBe('#123456');

      clearCategoryColorCache();

      expect(getCategoryColor('테스트')).toBe(chartColors['기타']);
    });

    it('여러 카테고리를 한번에 업데이트한다', () => {
      updateCategoryColorCache([
        { name: '카테고리1', chart_color: '#111111', badge_class: 'class-1' },
        { name: '카테고리2', chart_color: '#222222', badge_class: 'class-2' },
        { name: '카테고리3', chart_color: '#333333', badge_class: 'class-3' },
      ]);

      expect(getCategoryColor('카테고리1')).toBe('#111111');
      expect(getCategoryColor('카테고리2')).toBe('#222222');
      expect(getCategoryColor('카테고리3')).toBe('#333333');
    });
  });

  describe('transaction_type 구분 색상', () => {
    it('같은 카테고리명이라도 transaction_type에 따라 다른 색상 반환', () => {
      updateCategoryColorCache([
        { name: '부모님', transaction_type: 'expense', chart_color: '#F472B6', badge_class: 'bg-pink-50 text-pink-600' },
        { name: '부모님', transaction_type: 'income', chart_color: '#65A30D', badge_class: 'bg-lime-100 text-lime-700' },
      ]);

      expect(getCategoryColor('부모님', 'expense')).toBe('#F472B6');
      expect(getCategoryColor('부모님', 'income')).toBe('#65A30D');
    });

    it('transaction_type 없이 호출하면 마지막으로 캐시된 색상 반환', () => {
      updateCategoryColorCache([
        { name: '테스트카테고리', transaction_type: 'expense', chart_color: '#111111', badge_class: 'class-1' },
        { name: '테스트카테고리', transaction_type: 'income', chart_color: '#222222', badge_class: 'class-2' },
      ]);

      // transaction_type 없이 호출 - 마지막으로 캐시된 값(income)
      expect(getCategoryColor('테스트카테고리')).toBe('#222222');
    });

    it('getBadgeColorClass도 transaction_type 구분', () => {
      updateCategoryColorCache([
        { name: '테스트', transaction_type: 'expense', chart_color: '#000', badge_class: 'bg-blue-50 text-blue-700' },
        { name: '테스트', transaction_type: 'income', chart_color: '#FFF', badge_class: 'bg-green-50 text-green-700' },
      ]);

      expect(getBadgeColorClass('테스트', 'expense')).toBe('bg-blue-50 text-blue-700');
      expect(getBadgeColorClass('테스트', 'income')).toBe('bg-green-50 text-green-700');
    });

    it('캐시에 없는 카테고리는 하드코딩 색상으로 폴백', () => {
      clearCategoryColorCache();

      // transaction_type 제공해도 캐시에 없으면 하드코딩 색상 반환
      expect(getCategoryColor('식료품', 'expense')).toBe('#0EA5E9');
      expect(getCategoryColor('급여', 'income')).toBe('#059669');
    });
  });

  describe('color constants', () => {
    it('지출 카테고리 색상이 17개 정의되어 있다', () => {
      const expenseCategories = [
        '관리비', '대출이자', '기존할부', '세금', '양육비',
        '식료품', '외식/커피', '통신/교통', '쇼핑', '병원/미용',
        '육아', '여행', '부모님', '친구/동료', '경조사/선물',
        '가전/가구', '기타',
      ];

      expenseCategories.forEach((cat) => {
        expect(chartColors[cat]).toBeDefined();
        expect(badgeColors[cat]).toBeDefined();
      });
    });

    it('소득 카테고리 색상이 6개 정의되어 있다', () => {
      const incomeCategories = [
        '급여', '상여', '정부/환급', '강연/자문', '금융소득', '기타소득',
      ];

      incomeCategories.forEach((cat) => {
        expect(chartColors[cat]).toBeDefined();
        expect(badgeColors[cat]).toBeDefined();
      });
    });
  });
});
