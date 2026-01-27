import { describe, expect, it, beforeEach } from 'vitest';
import {
  getCategoryColor,
  getBadgeColorClass,
  getColorPresets,
  getTransactionTypeColor,
  getTransactionTypeUI,
  getOwnerColor,
  getSourceColorClass,
  updateCategoryColorCache,
  clearCategoryColorCache,
  chartColors,
  badgeColors,
  sourceColors,
  EXPENSE_COLOR_PRESETS,
  INCOME_COLOR_PRESETS,
  transaction,
  owner,
  ui,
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
      expect(presets).toHaveLength(16);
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
        '관리비', '대출이자', '기존할부', '세금/기부', '양육비',
        '식료품', '외식/커피', '통신/교통', '쇼핑', '병원/미용',
        '육아', '여행', '부모님지출', '친구/동료', '경조사/선물',
        '가전/가구', '기타',
      ];

      expenseCategories.forEach((cat) => {
        expect(chartColors[cat]).toBeDefined();
        expect(badgeColors[cat]).toBeDefined();
      });
    });

    it('소득 카테고리 색상이 7개 정의되어 있다', () => {
      const incomeCategories = [
        '급여', '상여', '정부/환급', '강연/자문', '금융소득', '부모님지원', '기타소득',
      ];

      incomeCategories.forEach((cat) => {
        expect(chartColors[cat]).toBeDefined();
        expect(badgeColors[cat]).toBeDefined();
      });
    });

    it('지출 카테고리에 violet/purple 색상이 없다', () => {
      // chartColors에서 지출 카테고리들의 색상이 violet/purple이 아닌지 확인
      const expenseCategories = [
        '관리비', '대출이자', '기존할부', '세금/기부', '양육비',
        '식료품', '외식/커피', '통신/교통', '쇼핑', '병원/미용',
        '육아', '여행', '부모님지출', '친구/동료', '경조사/선물',
        '가전/가구', '기타',
      ];

      // violet/purple 계열 hex 색상 (7C3AED, 8B5CF6, A855F7, C084FC, 9333EA 등)
      const violetPurpleHexPattern = /^#(7C3AED|8B5CF6|A855F7|C084FC|9333EA|D8B4FE)/i;

      expenseCategories.forEach((cat) => {
        const color = chartColors[cat];
        expect(color).not.toMatch(violetPurpleHexPattern);
      });
    });

    it('지출 배지 클래스에 violet/purple이 없다', () => {
      const expenseCategories = [
        '관리비', '대출이자', '기존할부', '세금/기부', '양육비',
        '식료품', '외식/커피', '통신/교통', '쇼핑', '병원/미용',
        '육아', '여행', '부모님지출', '친구/동료', '경조사/선물',
        '가전/가구', '기타',
      ];

      expenseCategories.forEach((cat) => {
        const badge = badgeColors[cat];
        expect(badge).not.toContain('violet');
        expect(badge).not.toContain('purple');
      });
    });

    it('EXPENSE_COLOR_PRESETS에 violet/purple이 없다', () => {
      EXPENSE_COLOR_PRESETS.forEach((preset) => {
        // 색상 이름에 violet/purple이 없어야 함
        expect(preset.name).not.toContain('바이올렛');
        expect(preset.name).not.toContain('퍼플');

        // 배지 클래스에도 violet/purple이 없어야 함
        expect(preset.badge).not.toContain('violet');
        expect(preset.badge).not.toContain('purple');
      });
    });
  });

  describe('ui semantic colors', () => {
    it('ui 객체가 income/expense/action 속성을 가진다', () => {
      expect(ui.income).toBeDefined();
      expect(ui.expense).toBeDefined();
      expect(ui.action).toBeDefined();
    });

    it('income UI 스타일이 emerald 계열이다', () => {
      expect(ui.income.text).toContain('emerald');
      expect(ui.income.bg).toContain('emerald');
    });

    it('expense UI 스타일이 blue 계열이다', () => {
      expect(ui.expense.text).toContain('blue');
      expect(ui.expense.bg).toContain('blue');
    });

    it('action 스타일이 적절한 색상을 가진다', () => {
      expect(ui.action.create.icon).toContain('emerald');
      expect(ui.action.update.icon).toContain('blue');
      expect(ui.action.delete.icon).toContain('red');
      expect(ui.action.upload.icon).toContain('indigo');
    });
  });

  describe('getTransactionTypeUI', () => {
    it('expense 타입에 대해 expense UI를 반환한다', () => {
      const result = getTransactionTypeUI('expense');
      expect(result).toBe(ui.expense);
      expect(result.text).toContain('blue');
    });

    it('income 타입에 대해 income UI를 반환한다', () => {
      const result = getTransactionTypeUI('income');
      expect(result).toBe(ui.income);
      expect(result.text).toContain('emerald');
    });
  });

  describe('source colors (소스 타입 색상)', () => {
    it('모든 소스 색상이 회색 계열(slate/gray/zinc)이다', () => {
      const grayPatterns = /slate|gray|zinc/;

      Object.entries(sourceColors).forEach(([source, colorClass]) => {
        expect(colorClass).toMatch(grayPatterns);
      });
    });

    it('주요 카드사 소스가 정의되어 있다', () => {
      const cardSources = ['현대카드', '롯데카드', '삼성카드', 'KB국민카드'];
      cardSources.forEach((source) => {
        expect(sourceColors[source]).toBeDefined();
      });
    });

    it('은행 소스가 정의되어 있다', () => {
      const bankSources = ['토스뱅크', '우리은행'];
      bankSources.forEach((source) => {
        expect(sourceColors[source]).toBeDefined();
      });
    });

    it('상품권 소스가 정의되어 있다', () => {
      const voucherSources = ['온누리', '성남', '온누리상품권', '성남상품권'];
      voucherSources.forEach((source) => {
        expect(sourceColors[source]).toBeDefined();
      });
    });

    it('소스 색상에 컬러풀한 색상(red, blue, yellow, orange, green 등)이 없다', () => {
      const colorfulPatterns = /red|blue|yellow|orange|green|pink|purple|violet|indigo|cyan|sky|emerald|teal/;

      Object.entries(sourceColors).forEach(([source, colorClass]) => {
        expect(colorClass).not.toMatch(colorfulPatterns);
      });
    });
  });

  describe('getSourceColorClass', () => {
    it('정의된 소스에 대해 색상 클래스를 반환한다', () => {
      expect(getSourceColorClass('현대카드')).toBe(sourceColors['현대카드']);
      expect(getSourceColorClass('우리은행')).toBe(sourceColors['우리은행']);
    });

    it('정의되지 않은 소스에 대해 기타 색상을 반환한다', () => {
      expect(getSourceColorClass('알수없는소스')).toBe(sourceColors['기타']);
    });
  });
});
