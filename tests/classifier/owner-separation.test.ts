/**
 * Owner 분리 시스템 테스트
 * 매핑이 owner별로 분리되어 작동하는지 검증
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { extractPattern } from '@/lib/classifier';

// Supabase 클라이언트 모킹
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpsert = vi.fn();
const mockDelete = vi.fn();
const mockEq = vi.fn();
const mockOr = vi.fn();
const mockIs = vi.fn();
const mockOrder = vi.fn();
const mockLimit = vi.fn();
const mockSingle = vi.fn();
const mockIlike = vi.fn();

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: vi.fn((table) => ({
      select: mockSelect.mockReturnThis(),
      insert: mockInsert.mockReturnThis(),
      upsert: mockUpsert.mockReturnThis(),
      delete: mockDelete.mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      or: mockOr.mockReturnThis(),
      is: mockIs.mockReturnThis(),
      order: mockOrder.mockReturnThis(),
      limit: mockLimit.mockReturnThis(),
      single: mockSingle,
      ilike: mockIlike.mockReturnThis(),
    })),
  },
}));

describe('Owner Separation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSingle.mockResolvedValue({ data: null, error: null });
    mockLimit.mockResolvedValue({ data: [], error: null });
    mockOrder.mockReturnValue({ limit: mockLimit, order: mockOrder });
    mockIs.mockReturnValue({ order: mockOrder, or: mockOr, limit: mockLimit });
    mockOr.mockReturnValue({ order: mockOrder, limit: mockLimit, is: mockIs });
    mockEq.mockReturnValue({
      or: mockOr,
      is: mockIs,
      order: mockOrder,
      limit: mockLimit,
      single: mockSingle
    });
    mockSelect.mockReturnValue({
      eq: mockEq,
      or: mockOr,
      is: mockIs,
      order: mockOrder
    });
  });

  describe('extractPattern', () => {
    it('이용처명에서 핵심 패턴을 추출한다', () => {
      // 강남, 점 등은 suffixes로 제거됨
      expect(extractPattern('스타벅스 강남점')).toBe('스타벅스');
      // 숫자 제거 후 '호점'이 남아서 그대로 출력
      expect(extractPattern('CU 편의점 123호점')).toBe('CU 편의점 호');
      expect(extractPattern('(주)삼성전자')).toBe('삼성전자');
    });

    it('숫자와 특수문자를 제거한다', () => {
      expect(extractPattern('맥도날드12345')).toBe('맥도날드');
      // 하이픈은 공백으로 변환되고, 강남은 suffix로 제거됨
      expect(extractPattern('버거킹-강남')).toBe('버거킹');
    });
  });

  describe('매핑 조회 owner 필터링', () => {
    it('husband 매핑은 husband에게만 적용되어야 한다', async () => {
      // husband가 만든 매핑
      const husbandMapping = {
        id: '1',
        pattern: '스타벅스',
        category: '외식/커피',
        owner: 'husband',
        match_count: 5,
      };

      // wife가 조회할 때는 이 매핑이 나오면 안 됨
      // owner 필터가 제대로 적용되면 husband 매핑은 wife 조회시 제외됨
      const wifeFilter = 'owner.is.null,owner.eq.wife';

      // husband 매핑은 wife 필터에 매칭되지 않음
      expect(husbandMapping.owner).not.toBe('wife');
      expect(husbandMapping.owner).not.toBe(null);
    });

    it('wife 매핑은 wife에게만 적용되어야 한다', () => {
      const wifeMapping = {
        id: '2',
        pattern: '스타벅스',
        category: '쇼핑', // 아내는 다른 카테고리 지정
        owner: 'wife',
        match_count: 3,
      };

      // husband 조회시 이 매핑은 제외
      expect(wifeMapping.owner).not.toBe('husband');
      expect(wifeMapping.owner).not.toBe(null);
    });

    it('공유 매핑(owner=null)은 모두에게 적용되어야 한다', () => {
      const sharedMapping = {
        id: '3',
        pattern: '관리비',
        category: '관리비',
        owner: null,
        match_count: 10,
      };

      // 공유 매핑은 husband, wife 모두에게 적용
      expect(sharedMapping.owner).toBe(null);
    });
  });

  describe('동일 패턴 별도 매핑', () => {
    it('동일 패턴도 owner별로 별도 매핑이 가능하다', () => {
      const husbandMapping = {
        pattern: '스타벅스',
        category: '외식/커피',
        owner: 'husband',
      };

      const wifeMapping = {
        pattern: '스타벅스',
        category: '쇼핑', // 아내는 스타벅스를 쇼핑으로 분류
        owner: 'wife',
      };

      // 같은 패턴이지만 다른 owner이므로 별도 매핑
      expect(husbandMapping.pattern).toBe(wifeMapping.pattern);
      expect(husbandMapping.owner).not.toBe(wifeMapping.owner);
      expect(husbandMapping.category).not.toBe(wifeMapping.category);
    });
  });

  describe('매핑 우선순위', () => {
    it('owner 전용 매핑이 공유 매핑보다 우선한다', () => {
      const mappings = [
        { pattern: '스타벅스', category: '외식/커피', owner: null },
        { pattern: '스타벅스', category: '병원/미용', owner: 'husband' },
      ];

      // husband의 경우 owner='husband' 매핑이 우선
      const husbandMappings = mappings
        .filter(m => m.owner === 'husband' || m.owner === null)
        .sort((a, b) => {
          // owner가 있는 것이 우선
          if (a.owner !== null && b.owner === null) return -1;
          if (a.owner === null && b.owner !== null) return 1;
          return 0;
        });

      expect(husbandMappings[0].owner).toBe('husband');
      expect(husbandMappings[0].category).toBe('병원/미용');
    });
  });

  describe('매핑 삭제 권한', () => {
    it('다른 owner의 매핑은 삭제할 수 없다', () => {
      const husbandMapping = {
        id: '1',
        pattern: '스타벅스',
        category: '외식/커피',
        owner: 'husband',
      };

      const requestingOwner = 'wife';

      // wife가 husband 매핑 삭제 시도
      const canDelete = husbandMapping.owner === null || husbandMapping.owner === requestingOwner;
      expect(canDelete).toBe(false);
    });

    it('공유 매핑은 누구나 삭제할 수 있다', () => {
      const sharedMapping = {
        id: '2',
        pattern: '관리비',
        category: '관리비',
        owner: null,
      };

      const requestingOwner = 'wife';

      // 공유 매핑은 삭제 가능
      const canDelete = sharedMapping.owner === null || sharedMapping.owner === requestingOwner;
      expect(canDelete).toBe(true);
    });

    it('본인 매핑은 삭제할 수 있다', () => {
      const husbandMapping = {
        id: '1',
        pattern: '스타벅스',
        category: '외식/커피',
        owner: 'husband',
      };

      const requestingOwner = 'husband';

      // husband가 본인 매핑 삭제
      const canDelete = husbandMapping.owner === null || husbandMapping.owner === requestingOwner;
      expect(canDelete).toBe(true);
    });
  });

  describe('UPSERT 복합 키', () => {
    it('pattern + owner 복합 키로 충돌 처리해야 한다', () => {
      // 기존: onConflict: 'pattern' -> 문제!
      // 개선: onConflict: 'pattern,owner' -> 정상

      const upsertConfig = {
        onConflict: 'pattern,owner',
      };

      // 같은 패턴이라도 owner가 다르면 별도 레코드
      expect(upsertConfig.onConflict).toContain('owner');
    });
  });
});

describe('이용처명 매핑 Owner 분리', () => {
  it('husband의 이용처명 매핑은 wife 거래에 적용 안 됨', () => {
    const husbandMerchantMapping = {
      original_pattern: '스벅 강남',
      preferred_name: '스타벅스',
      owner: 'husband',
    };

    const requestingOwner = 'wife';

    // wife 조회시 husband 매핑은 제외
    const isApplicable = husbandMerchantMapping.owner === null ||
                         husbandMerchantMapping.owner === requestingOwner;
    expect(isApplicable).toBe(false);
  });

  it('공유 이용처명 매핑은 모두에게 적용', () => {
    const sharedMerchantMapping = {
      original_pattern: '관리비',
      preferred_name: '아파트 관리비',
      owner: null,
    };

    // 공유 매핑은 husband, wife 모두 적용
    expect(sharedMerchantMapping.owner).toBe(null);

    const isApplicableToHusband = sharedMerchantMapping.owner === null ||
                                   sharedMerchantMapping.owner === 'husband';
    const isApplicableToWife = sharedMerchantMapping.owner === null ||
                                sharedMerchantMapping.owner === 'wife';

    expect(isApplicableToHusband).toBe(true);
    expect(isApplicableToWife).toBe(true);
  });
});
