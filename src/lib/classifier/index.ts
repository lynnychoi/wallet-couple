/**
 * AI 카테고리 분류 서비스
 * Claude API를 사용하여 거래 내역을 자동으로 분류
 * 캐시된 매핑을 우선 사용하고, 새 이용처만 AI 분류
 */

import Anthropic from '@anthropic-ai/sdk';
import { supabase } from '@/lib/supabase/client';
import { CATEGORY_SET_A, INCOME_CATEGORIES, type Category, type CategoryA, type IncomeCategory, type Owner } from '@/types';
import { fetchExpenseCategories, fetchIncomeCategories, type CategoryRecord } from '@/lib/repositories/categories.repo';

/** 분류 대상 거래 */
export interface ClassifyInput {
  index: number;
  merchant: string;
  amount: number;
}

/** 분류 결과 */
export interface ClassifyResult {
  index: number;
  category: Category;
}

/** 카테고리 매핑 */
interface CategoryMapping {
  id: string;
  pattern: string;
  category: Category;
  source: 'ai' | 'manual';
  match_count: number;
  source_category: string | null;
}

/** 배치 크기 (한 번에 분류할 거래 수) */
const BATCH_SIZE = 50;

/** 지출 카테고리 설명 (AI 분류용 - '기존할부'는 카드 로더 전용이므로 제외) */
const CATEGORY_DESCRIPTIONS: Partial<Record<CategoryA, string>> = {
  '식료품': '마트, 슈퍼, 편의점에서 구매한 식재료, 생필품',
  '외식/커피': '음식점, 카페, 배달음식, 커피, 음료',
  '쇼핑': '의류, 잡화, 온라인쇼핑, 백화점',
  '관리비': '아파트 관리비, 공과금, 가스비, 전기요금',
  '통신/교통': '휴대폰요금, 인터넷, 교통비, 주유, 주차, 택시, 기차, SRT, KTX',
  '육아': '어린이집, 유치원, 학원, 아이용품, 장난감, 아이 병원비',
  '병원/미용': '병원, 약국, 의료비, 미용실, 피부관리, 네일, 화장품',
  '대출이자': '대출이자, 카드이자, 금융비용, 토스뱅크 이자',
  '양육비': '양육비 이체, 양육 관련 고정 지출',
  '세금/기부': '국세, 지방세, 자동차세, 재산세, 주민세, 경찰청, 교통범칙금, 기부, 후원, 성금, 적십자, 유니세프, 굿네이버스',
};

/** 소득 카테고리 설명 */
const INCOME_CATEGORY_DESCRIPTIONS: Record<IncomeCategory, string> = {
  '급여': '월급, 정기 급여, 회사에서 받는 급여',
  '상여': '보너스, 인센티브, 추석/명절 상여금',
  '정부/환급': '정부 지원금, 세금 환급, 연말정산 환급, 육아수당',
  '강연/자문': '강연료, 원고료, 인세, 컨설팅비, 자문료, 부업 수입',
  '금융소득': '이자, 배당금, 투자 수익, 예금 이자',
  '부모님지원': '부모님이 주신 돈, 용돈, 가족 지원금, 부모님 송금',
  '기타소득': '중고 판매, 경품, 기타 수입',
};

/** 동적 카테고리 캐시 */
let dynamicExpenseCategories: CategoryRecord[] | null = null;
let dynamicIncomeCategories: CategoryRecord[] | null = null;
let lastCategoryFetchTime = 0;
const CATEGORY_CACHE_TTL = 5 * 60 * 1000; // 5분

/**
 * 동적 카테고리 조회 (캐시 사용)
 */
async function getDynamicCategories(type: 'expense' | 'income'): Promise<CategoryRecord[]> {
  const now = Date.now();

  // 캐시 만료 체크
  if (now - lastCategoryFetchTime > CATEGORY_CACHE_TTL) {
    dynamicExpenseCategories = null;
    dynamicIncomeCategories = null;
  }

  if (type === 'expense') {
    if (!dynamicExpenseCategories) {
      const result = await fetchExpenseCategories(null, true);
      if (result.data) {
        // manual 카테고리도 포함 (사용자가 추가한 카테고리)
        dynamicExpenseCategories = result.data;
        lastCategoryFetchTime = now;
      }
    }
    return dynamicExpenseCategories || [];
  } else {
    if (!dynamicIncomeCategories) {
      const result = await fetchIncomeCategories(null, true);
      if (result.data) {
        // manual 카테고리도 포함 (사용자가 추가한 카테고리)
        dynamicIncomeCategories = result.data;
        lastCategoryFetchTime = now;
      }
    }
    return dynamicIncomeCategories || [];
  }
}

/**
 * 카테고리 캐시 초기화
 */
export function clearCategoryCache(): void {
  dynamicExpenseCategories = null;
  dynamicIncomeCategories = null;
  lastCategoryFetchTime = 0;
}

/**
 * 이용처명에서 패턴 추출
 * 숫자, 지점명, 특수문자 등을 제거하여 핵심 키워드만 추출
 */
export function extractPattern(merchantName: string): string {
  let pattern = merchantName;

  // 숫자 제거 (전화번호, 지점번호 등)
  pattern = pattern.replace(/\d+/g, '');

  // 일반적인 지점명/접미사 패턴 제거
  const suffixes = [
    '점$', '호점$', '지점$', '본점$', '직영점$', '가맹점$',
    '역점$', '역사점$', '타워점$', '센터점$',
    '몰점$', '마트점$', '백화점$', '아울렛$',
    '강남$', '홍대$', '신촌$', '잠실$', '판교$', '분당$',
    '서울$', '부산$', '대구$', '인천$', '광주$', '대전$',
  ];

  for (const suffix of suffixes) {
    pattern = pattern.replace(new RegExp(suffix), '');
  }

  // 괄호 안의 내용 제거 (주식회사 표시 등)
  pattern = pattern.replace(/\([^)]*\)/g, '');
  pattern = pattern.replace(/\[[^\]]*\]/g, '');

  // (주), 주식회사 등 제거
  pattern = pattern.replace(/^\(주\)/g, '');
  pattern = pattern.replace(/^주식회사/g, '');
  pattern = pattern.replace(/^㈜/g, '');

  // 특수문자 및 공백 정리
  pattern = pattern.replace(/[-_/\\.,]/g, ' ').trim();
  pattern = pattern.replace(/\s+/g, ' ');

  // 최소 2글자 이상
  if (pattern.length < 2) {
    return merchantName.slice(0, 4);
  }

  return pattern.trim();
}

/**
 * 캐시된 매핑에서 카테고리 조회
 * similarity 함수를 사용하여 유사한 패턴 매칭
 * @param patterns 검색할 패턴 목록
 * @param owner 소유자 필터 (null이면 owner가 null인 매핑만, 지정하면 해당 owner 또는 null인 매핑)
 */
async function lookupCachedMappings(
  patterns: string[],
  owner?: Owner | null
): Promise<Map<string, CategoryMapping>> {
  const mappingMap = new Map<string, CategoryMapping>();

  if (patterns.length === 0) return mappingMap;

  // owner 필터 조건 생성
  const ownerFilter = owner
    ? `owner.is.null,owner.eq.${owner}`
    : 'owner.is.null';

  // 각 패턴에 대해 유사도 검색
  for (const pattern of patterns) {
    try {
      // 1. 정확히 일치하는 패턴 찾기 (owner 필터 적용, AI 매핑만)
      let exactQuery = supabase
        .from('category_mappings')
        .select('*')
        .eq('pattern', pattern)
        .is('source_category', null);

      // owner 필터 적용
      if (owner) {
        exactQuery = exactQuery.or(`owner.is.null,owner.eq.${owner}`);
      } else {
        exactQuery = exactQuery.is('owner', null);
      }

      const { data: exactMatches } = await exactQuery
        .order('owner', { ascending: false, nullsFirst: false }) // owner 있는 것 우선
        .limit(1);

      if (exactMatches && exactMatches.length > 0) {
        mappingMap.set(pattern, exactMatches[0] as CategoryMapping);
        continue;
      }

      // 2. 패턴이 포함된 매핑 찾기 (예: "택시" 패턴이 있으면 "택시 부산바" 매칭, AI 매핑만)
      let containsQuery = supabase
        .from('category_mappings')
        .select('*')
        .or(`pattern.ilike.%${pattern}%,pattern.ilike.${pattern}%`)
        .is('source_category', null);

      if (owner) {
        containsQuery = containsQuery.or(ownerFilter);
      } else {
        containsQuery = containsQuery.is('owner', null);
      }

      const { data: containsMatch } = await containsQuery
        .order('owner', { ascending: false, nullsFirst: false })
        .order('match_count', { ascending: false })
        .limit(1);

      if (containsMatch && containsMatch.length > 0) {
        mappingMap.set(pattern, containsMatch[0] as CategoryMapping);
        continue;
      }

      // 3. 이 패턴을 포함하는 기존 매핑 찾기 (예: 기존 "스타벅스 강남" 매핑이 있을 때 "스타벅스" 검색, AI 매핑만)
      let partialQuery = supabase
        .from('category_mappings')
        .select('*')
        .ilike('pattern', `${pattern.split(' ')[0]}%`)
        .is('source_category', null);

      if (owner) {
        partialQuery = partialQuery.or(ownerFilter);
      } else {
        partialQuery = partialQuery.is('owner', null);
      }

      const { data: partialMatch } = await partialQuery
        .order('owner', { ascending: false, nullsFirst: false })
        .order('match_count', { ascending: false })
        .limit(1);

      if (partialMatch && partialMatch.length > 0) {
        mappingMap.set(pattern, partialMatch[0] as CategoryMapping);
      }
    } catch (error) {
      console.error(`패턴 조회 실패: ${pattern}`, error);
    }
  }

  return mappingMap;
}

/**
 * 수동 오버라이드 매핑 조회 (source_category IS NOT NULL)
 * 정확 패턴 매치만 사용 (fuzzy 매칭은 위험)
 * @param patterns 검색할 패턴 목록
 * @param owner 소유자 필터
 * @returns Map<pattern, Array<{ source_category, category }>>
 */
async function lookupManualOverrides(
  patterns: string[],
  owner?: Owner | null
): Promise<Map<string, Array<{ source_category: string; category: Category }>>> {
  const overrideMap = new Map<string, Array<{ source_category: string; category: Category }>>();

  if (patterns.length === 0) return overrideMap;

  try {
    let query = supabase
      .from('category_mappings')
      .select('pattern, source_category, category')
      .in('pattern', patterns)
      .not('source_category', 'is', null);

    // owner 필터 적용
    if (owner) {
      query = query.or(`owner.is.null,owner.eq.${owner}`);
    } else {
      query = query.is('owner', null);
    }

    const { data } = await query;

    if (data) {
      for (const row of data) {
        const existing = overrideMap.get(row.pattern) || [];
        existing.push({
          source_category: row.source_category as string,
          category: row.category as Category,
        });
        overrideMap.set(row.pattern, existing);
      }
    }
  } catch (error) {
    console.error('수동 오버라이드 조회 실패:', error);
  }

  return overrideMap;
}

/**
 * 새로운 카테고리 매핑 저장
 * @param mappings 저장할 매핑 목록
 * @param owner 소유자 (남편/아내)
 */
async function saveMappings(
  mappings: { pattern: string; category: Category; source: 'ai' | 'manual' }[],
  owner?: Owner | null
): Promise<void> {
  if (mappings.length === 0) return;

  for (const mapping of mappings) {
    try {
      // source_category=null (AI 매핑) 기존 존재 여부 확인
      let checkQuery = supabase
        .from('category_mappings')
        .select('id')
        .eq('pattern', mapping.pattern)
        .is('source_category', null);

      if (owner) {
        checkQuery = checkQuery.eq('owner', owner);
      } else {
        checkQuery = checkQuery.is('owner', null);
      }

      const { data: existing } = await checkQuery.maybeSingle();

      if (existing) {
        // 기존 매핑 업데이트
        await supabase
          .from('category_mappings')
          .update({
            category: mapping.category,
            source: mapping.source,
          })
          .eq('id', existing.id);
      } else {
        // 새 매핑 삽입
        await supabase
          .from('category_mappings')
          .insert({
            pattern: mapping.pattern,
            category: mapping.category,
            source: mapping.source,
            match_count: 1,
            owner: owner || null,
            source_category: null,
          });
      }
    } catch (error) {
      console.error(`매핑 저장 실패: ${mapping.pattern}`, error);
    }
  }
}

/**
 * 매핑 사용 횟수 증가
 */
async function incrementMatchCount(patterns: string[]): Promise<void> {
  if (patterns.length === 0) return;

  for (const pattern of patterns) {
    try {
      await supabase.rpc('increment_match_count', { pattern_to_update: pattern });
    } catch {
      // RPC가 없으면 직접 업데이트
      await supabase
        .from('category_mappings')
        .update({ match_count: supabase.rpc('match_count + 1') })
        .eq('pattern', pattern);
    }
  }
}

/**
 * Claude API 클라이언트 생성
 */
function createClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY 환경변수가 설정되지 않았습니다.');
  }

  return new Anthropic({ apiKey });
}

/**
 * 시스템 프롬프트 생성 (동적 카테고리 지원)
 */
function buildSystemPrompt(categories: CategoryRecord[]): string {
  let categoryList: string;

  if (categories.length > 0) {
    // 동적 카테고리 사용
    categoryList = categories
      .map((cat) => `- ${cat.name}: ${cat.description || cat.name}`)
      .join('\n');
  } else {
    // 폴백: 하드코딩 카테고리
    categoryList = Object.entries(CATEGORY_DESCRIPTIONS)
      .map(([cat, desc]) => `- ${cat}: ${desc}`)
      .join('\n');
  }

  return `당신은 한국 가계부 카테고리 분류 전문가입니다.
주어진 가맹점명과 금액을 분석하여 적절한 카테고리로 분류해주세요.

사용 가능한 카테고리:
${categoryList}

규칙:
1. 가맹점명에서 키워드를 분석하여 가장 적합한 카테고리를 선택합니다.
2. 확실하지 않은 경우 '기타'로 분류합니다.
3. 응답은 반드시 JSON 배열 형식으로만 해주세요.
4. 각 항목은 {index: number, category: string} 형식입니다.
5. '기존할부' 카테고리는 절대 사용하지 마세요. 이 카테고리는 카드 명세서에서만 자동 할당됩니다.

예시 응답:
[{"index":0,"category":"외식/커피"},{"index":1,"category":"식료품"}]`;
}

/**
 * 시스템 프롬프트 생성 (하위 호환성)
 */
function getSystemPrompt(): string {
  return buildSystemPrompt([]);
}

/**
 * 배치 분류 요청 (AI) - 동적 카테고리 지원
 */
async function classifyBatchWithAI(
  client: Anthropic,
  items: ClassifyInput[],
  dynamicCategories?: CategoryRecord[]
): Promise<ClassifyResult[]> {
  const itemsText = items
    .map((item) => `${item.index}. "${item.merchant}" (${item.amount.toLocaleString()}원)`)
    .join('\n');

  // 동적 카테고리가 제공되면 사용, 아니면 하드코딩
  const systemPrompt = dynamicCategories && dynamicCategories.length > 0
    ? buildSystemPrompt(dynamicCategories)
    : getSystemPrompt();

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: `다음 거래 내역들을 분류해주세요:\n\n${itemsText}`,
      },
    ],
    system: systemPrompt,
  });

  // 응답에서 JSON 추출
  const content = message.content[0];
  if (content.type !== 'text') {
    throw new Error('예상치 못한 응답 형식');
  }

  // JSON 배열 추출 (텍스트에서 [] 사이의 내용)
  const jsonMatch = content.text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    console.error('JSON 파싱 실패:', content.text);
    // 파싱 실패 시 모두 기타로 분류
    return items.map((item) => ({
      index: item.index,
      category: '기타' as Category,
    }));
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]) as { index: number; category: string }[];

    // 유효한 카테고리 이름 집합 구성
    const validCategoryNames = dynamicCategories && dynamicCategories.length > 0
      ? new Set(dynamicCategories.map(c => c.name))
      : new Set(CATEGORY_SET_A as readonly string[]);

    // AI가 할당해서는 안 되는 카테고리 제거 (카드 로더 전용)
    const AI_EXCLUDED_CATEGORIES = ['기존할부'];
    AI_EXCLUDED_CATEGORIES.forEach(c => validCategoryNames.delete(c));

    // 유효한 카테고리인지 검증
    return parsed.map((item) => ({
      index: item.index,
      category: validCategoryNames.has(item.category)
        ? (item.category as Category)
        : ('기타' as Category),
    }));
  } catch (e) {
    console.error('JSON 파싱 오류:', e);
    return items.map((item) => ({
      index: item.index,
      category: '기타' as Category,
    }));
  }
}

/** 분류 진행 상황 콜백 */
export type ProgressCallback = (current: number, total: number, phase: 'cache' | 'ai') => void;

/**
 * 거래 내역 일괄 분류
 * 1순위: 캐시된 매핑 사용
 * 2순위: AI 분류 (새로운 이용처)
 *
 * @param items 분류할 거래 목록
 * @param onProgress 진행 상황 콜백 (선택적)
 * @param signal AbortSignal (취소용, 선택적)
 * @param owner 소유자 (매핑 필터링 및 저장용)
 * @returns 인덱스별 카테고리 맵
 */
export async function classifyTransactions(
  items: ClassifyInput[],
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
  owner?: Owner | null
): Promise<Map<number, Category>> {
  if (items.length === 0) {
    return new Map();
  }

  const results = new Map<number, Category>();

  // 1. 패턴 추출
  const patternMap = new Map<number, string>(); // index -> pattern
  const patterns: string[] = [];

  for (const item of items) {
    const pattern = extractPattern(item.merchant);
    patternMap.set(item.index, pattern);
    if (!patterns.includes(pattern)) {
      patterns.push(pattern);
    }
  }

  // 2. 캐시된 매핑 조회 (owner 필터 적용)
  const cachedMappings = await lookupCachedMappings(patterns, owner);

  // 3. 캐시에서 찾은 항목 처리
  const uncachedItems: ClassifyInput[] = [];
  const matchedPatterns: string[] = [];
  let processedCount = 0;
  const totalCount = items.length;

  for (const item of items) {
    // 취소 확인
    if (signal?.aborted) {
      throw new Error('Classification aborted');
    }

    const pattern = patternMap.get(item.index)!;
    const cached = cachedMappings.get(pattern);

    if (cached) {
      results.set(item.index, cached.category as Category);
      matchedPatterns.push(pattern);
      processedCount++;
      onProgress?.(processedCount, totalCount, 'cache');
      console.log(`[캐시 매칭] ${item.merchant} → ${pattern} → ${cached.category}`);
    } else {
      uncachedItems.push(item);
    }
  }

  // 매칭된 패턴의 카운트 증가 (비동기, 결과 대기 안함)
  incrementMatchCount(matchedPatterns).catch(console.error);

  // 4. 캐시에 없는 항목은 AI 분류
  if (uncachedItems.length > 0) {
    console.log(`[AI 분류] ${uncachedItems.length}개 항목 분류 필요`);

    const client = createClient();
    const newMappings: { pattern: string; category: Category; source: 'ai' }[] = [];

    // 동적 카테고리 조회
    const dynamicCategories = await getDynamicCategories('expense');

    // 배치로 나누어 처리
    for (let i = 0; i < uncachedItems.length; i += BATCH_SIZE) {
      // 취소 확인
      if (signal?.aborted) {
        throw new Error('Classification aborted');
      }

      const batch = uncachedItems.slice(i, i + BATCH_SIZE);

      try {
        const batchResults = await classifyBatchWithAI(client, batch, dynamicCategories);

        batchResults.forEach((result) => {
          results.set(result.index, result.category);
          processedCount++;
          onProgress?.(processedCount, totalCount, 'ai');

          // 새 매핑 저장 준비
          const pattern = patternMap.get(result.index)!;
          if (!newMappings.find(m => m.pattern === pattern)) {
            newMappings.push({
              pattern,
              category: result.category,
              source: 'ai',
            });
          }
        });
      } catch (error) {
        // 취소된 경우 다시 throw
        if (signal?.aborted) {
          throw new Error('Classification aborted');
        }
        console.error(`배치 ${i / BATCH_SIZE + 1} 분류 실패:`, error);
        // 실패한 배치는 기타로 분류
        batch.forEach((item) => {
          results.set(item.index, '기타');
          processedCount++;
          onProgress?.(processedCount, totalCount, 'ai');
        });
      }
    }

    // 5. 새 매핑 저장 (비동기, 결과 대기 안함) - owner 포함
    if (newMappings.length > 0) {
      console.log(`[매핑 저장] ${newMappings.length}개 새 패턴 저장 (owner: ${owner})`);
      saveMappings(newMappings, owner).catch(console.error);
    }
  }

  // Phase 2: 수동 오버라이드 적용
  const PROTECTED_CATEGORIES = ['기존할부'];
  const manualOverrides = await lookupManualOverrides(patterns, owner);

  if (manualOverrides.size > 0) {
    for (const item of items) {
      const currentCategory = results.get(item.index);
      if (!currentCategory || PROTECTED_CATEGORIES.includes(currentCategory)) continue;

      const pattern = patternMap.get(item.index)!;
      const overrides = manualOverrides.get(pattern);
      const match = overrides?.find(o => o.source_category === currentCategory);
      if (match) {
        console.log(`[수동 오버라이드] ${item.merchant} (${currentCategory} → ${match.category})`);
        results.set(item.index, match.category);
      }
    }
  }

  return results;
}

/**
 * 단일 거래 분류 (테스트용)
 */
export async function classifySingle(
  merchant: string,
  amount: number
): Promise<Category> {
  const results = await classifyTransactions([
    { index: 0, merchant, amount },
  ]);
  return results.get(0) || '기타';
}

/**
 * 소득 카테고리 시스템 프롬프트 생성 (동적 카테고리 지원)
 */
function buildIncomeSystemPrompt(categories: CategoryRecord[]): string {
  let categoryList: string;

  if (categories.length > 0) {
    // 동적 카테고리 사용
    categoryList = categories
      .map((cat) => `- ${cat.name}: ${cat.description || cat.name}`)
      .join('\n');
  } else {
    // 폴백: 하드코딩 카테고리
    categoryList = Object.entries(INCOME_CATEGORY_DESCRIPTIONS)
      .map(([cat, desc]) => `- ${cat}: ${desc}`)
      .join('\n');
  }

  return `당신은 한국 가계부 소득 카테고리 분류 전문가입니다.
주어진 입금 내역(이체자명, 적요)과 금액을 분석하여 적절한 소득 카테고리로 분류해주세요.

사용 가능한 소득 카테고리:
${categoryList}

규칙:
1. 입금 내역에서 키워드를 분석하여 가장 적합한 카테고리를 선택합니다.
2. "월급여", "급여" 키워드가 포함되면 "급여"로 분류합니다.
3. "상여", "보너스", "인센티브" 키워드가 포함되면 "상여"로 분류합니다.
4. "환급", "정부", "수당" 키워드가 포함되면 "정부/환급"으로 분류합니다.
5. 회사명이나 기관명이 보이고 금액이 크면 "강연/자문" (부업 수입)으로 분류합니다.
6. "이자", "배당" 키워드가 포함되면 "금융소득"으로 분류합니다.
7. 확실하지 않은 경우 '기타소득'으로 분류합니다.
8. 응답은 반드시 JSON 배열 형식으로만 해주세요.
9. 각 항목은 {index: number, category: string} 형식입니다.

예시 응답:
[{"index":0,"category":"급여"},{"index":1,"category":"강연/자문"}]`;
}

/**
 * 소득 카테고리 시스템 프롬프트 생성 (하위 호환성)
 */
function getIncomeSystemPrompt(): string {
  return buildIncomeSystemPrompt([]);
}

/**
 * 소득 배치 분류 요청 (AI) - 동적 카테고리 지원
 */
async function classifyIncomeBatchWithAI(
  client: Anthropic,
  items: ClassifyInput[],
  dynamicCategories?: CategoryRecord[]
): Promise<ClassifyResult[]> {
  const itemsText = items
    .map((item) => `${item.index}. "${item.merchant}" (${item.amount.toLocaleString()}원)`)
    .join('\n');

  // 동적 카테고리가 제공되면 사용, 아니면 하드코딩
  const systemPrompt = dynamicCategories && dynamicCategories.length > 0
    ? buildIncomeSystemPrompt(dynamicCategories)
    : getIncomeSystemPrompt();

  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: `다음 입금 내역들을 소득 카테고리로 분류해주세요:\n\n${itemsText}`,
      },
    ],
    system: systemPrompt,
  });

  const content = message.content[0];
  if (content.type !== 'text') {
    throw new Error('예상치 못한 응답 형식');
  }

  const jsonMatch = content.text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    console.error('JSON 파싱 실패:', content.text);
    return items.map((item) => ({
      index: item.index,
      category: '기타소득' as Category,
    }));
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]) as { index: number; category: string }[];

    // 유효한 카테고리 이름 집합 구성
    const validCategoryNames = dynamicCategories && dynamicCategories.length > 0
      ? new Set(dynamicCategories.map(c => c.name))
      : new Set(INCOME_CATEGORIES as readonly string[]);

    return parsed.map((item) => ({
      index: item.index,
      category: validCategoryNames.has(item.category)
        ? (item.category as Category)
        : ('기타소득' as Category),
    }));
  } catch (e) {
    console.error('JSON 파싱 오류:', e);
    return items.map((item) => ({
      index: item.index,
      category: '기타소득' as Category,
    }));
  }
}

/**
 * 소득 거래 내역 일괄 분류
 * 소득 카테고리 전용 AI 분류 (동적 카테고리 지원)
 *
 * @param items 분류할 소득 거래 목록
 * @param onProgress 진행 상황 콜백 (선택적)
 * @param signal AbortSignal (취소용, 선택적)
 * @param owner 소유자 (향후 매핑 저장 시 사용)
 * @returns 인덱스별 카테고리 맵
 */
export async function classifyIncomeTransactions(
  items: ClassifyInput[],
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
  owner?: Owner | null
): Promise<Map<number, Category>> {
  if (items.length === 0) {
    return new Map();
  }

  const results = new Map<number, Category>();
  const client = createClient();
  let processedCount = 0;
  const totalCount = items.length;

  // 동적 카테고리 조회
  const dynamicCategories = await getDynamicCategories('income');

  // 배치로 나누어 처리
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    if (signal?.aborted) {
      throw new Error('Classification aborted');
    }

    const batch = items.slice(i, i + BATCH_SIZE);

    try {
      const batchResults = await classifyIncomeBatchWithAI(client, batch, dynamicCategories);

      batchResults.forEach((result) => {
        results.set(result.index, result.category);
        processedCount++;
        onProgress?.(processedCount, totalCount, 'ai');
      });
    } catch (error) {
      if (signal?.aborted) {
        throw new Error('Classification aborted');
      }
      console.error(`소득 배치 ${i / BATCH_SIZE + 1} 분류 실패:`, error);
      batch.forEach((item) => {
        results.set(item.index, '기타소득');
        processedCount++;
        onProgress?.(processedCount, totalCount, 'ai');
      });
    }
  }

  return results;
}

/** saveManualMapping 반환 타입 */
export interface SaveMappingResult {
  id: string | null;
  error: string | null;
}

/**
 * 수동 카테고리 변경 시 매핑 저장/업데이트
 * 사용자가 직접 수정한 카테고리는 우선순위가 높음
 * @param sourceCategory 원래 카테고리 (수동 매핑 시 조건부 적용용)
 * @returns 저장된 매핑의 ID와 에러 정보
 */
export async function saveManualMapping(
  merchantName: string,
  category: Category,
  owner?: string | null,
  sourceCategory?: string | null
): Promise<SaveMappingResult> {
  const pattern = extractPattern(merchantName);
  const srcCat = sourceCategory || null;

  console.log(`[수동 매핑] ${merchantName} → ${pattern} → ${category} (owner: ${owner}, source_category: ${srcCat})`);

  try {
    // source_category 포함하여 기존 매핑 존재 여부 확인
    let checkQuery = supabase
      .from('category_mappings')
      .select('id, match_count')
      .eq('pattern', pattern);

    if (srcCat) {
      checkQuery = checkQuery.eq('source_category', srcCat);
    } else {
      checkQuery = checkQuery.is('source_category', null);
    }

    if (owner) {
      checkQuery = checkQuery.eq('owner', owner);
    } else {
      checkQuery = checkQuery.is('owner', null);
    }

    const { data: existing } = await checkQuery.maybeSingle();

    if (existing) {
      // 기존 매핑 업데이트
      const { data, error } = await supabase
        .from('category_mappings')
        .update({
          category,
          source: 'manual',
          match_count: existing.match_count + 1,
        })
        .eq('id', existing.id)
        .select('id')
        .single();

      if (error) {
        console.error('수동 매핑 업데이트 실패:', error);
        return { id: null, error: error.message };
      }
      return { id: data?.id || null, error: null };
    } else {
      // 새 매핑 삽입
      const { data, error } = await supabase
        .from('category_mappings')
        .insert({
          pattern,
          category,
          source: 'manual',
          match_count: 1,
          owner: owner || null,
          source_category: srcCat,
        })
        .select('id')
        .single();

      if (error) {
        console.error('수동 매핑 삽입 실패:', error);
        return { id: null, error: error.message };
      }
      return { id: data?.id || null, error: null };
    }
  } catch (error) {
    console.error('수동 매핑 저장 실패:', error);
    return { id: null, error: String(error) };
  }
}

/** 이용처명 매핑 */
interface MerchantNameMapping {
  original_pattern: string;
  preferred_name: string;
  match_count: number;
}

/**
 * 이용처명 매핑 일괄 조회
 * 패턴별로 사용자가 선호하는 이름이 있는지 확인
 * @param merchantNames 이용처명 목록
 * @param owner 소유자 필터 (해당 owner 또는 공유 매핑만 조회)
 */
export async function lookupMerchantNameMappings(
  merchantNames: string[],
  owner?: Owner | null
): Promise<Map<string, string>> {
  const mappingMap = new Map<string, string>(); // original merchant -> preferred name

  if (merchantNames.length === 0) return mappingMap;

  // 각 이용처명의 패턴 추출
  const patternToOriginal = new Map<string, string[]>(); // pattern -> [original names]
  for (const name of merchantNames) {
    const pattern = extractPattern(name);
    const existing = patternToOriginal.get(pattern) || [];
    existing.push(name);
    patternToOriginal.set(pattern, existing);
  }

  // 모든 매핑을 가져와서 패턴으로 비교
  // (original_pattern에 원본 이용처명이 저장되어 있음)
  try {
    let query = supabase
      .from('merchant_name_mappings')
      .select('original_pattern, preferred_name, match_count, owner');

    // owner 필터 적용: 해당 owner 또는 공유(null) 매핑만
    if (owner) {
      query = query.or(`owner.is.null,owner.eq.${owner}`);
    } else {
      query = query.is('owner', null);
    }

    const { data: mappings } = await query
      .order('owner', { ascending: false, nullsFirst: false }); // owner 있는 것 우선

    if (mappings && mappings.length > 0) {
      // owner가 지정된 매핑이 우선되도록 처리
      const processedPatterns = new Set<string>();

      for (const mapping of mappings as (MerchantNameMapping & { owner: Owner | null })[]) {
        // 저장된 원본 이용처명에서 패턴 추출하여 비교
        const storedPattern = extractPattern(mapping.original_pattern);

        // 이미 owner 매핑이 적용된 패턴은 스킵
        if (processedPatterns.has(storedPattern) && mapping.owner === null) {
          continue;
        }

        const originalNames = patternToOriginal.get(storedPattern) || [];
        for (const originalName of originalNames) {
          // owner 매핑이 우선
          if (!mappingMap.has(originalName) || mapping.owner !== null) {
            mappingMap.set(originalName, mapping.preferred_name);
            console.log(`[이용처 매핑] ${originalName} → ${mapping.preferred_name} (owner: ${mapping.owner})`);
          }
        }

        if (mapping.owner !== null) {
          processedPatterns.add(storedPattern);
        }
      }
    }
  } catch (error) {
    console.error('이용처명 매핑 조회 실패:', error);
  }

  return mappingMap;
}

/**
 * 거래 목록에 이용처명 매핑 적용
 * 사용자가 수정한 이용처명으로 자동 변환
 * @param items 거래 목록
 * @param owner 소유자 필터 (해당 owner의 매핑만 적용)
 */
export async function applyMerchantNameMappings<T extends { merchant: string }>(
  items: T[],
  owner?: Owner | null
): Promise<T[]> {
  if (items.length === 0) return items;

  const merchantNames = items.map(item => item.merchant);
  const mappings = await lookupMerchantNameMappings(merchantNames, owner);

  if (mappings.size === 0) return items;

  return items.map(item => {
    const preferredName = mappings.get(item.merchant);
    if (preferredName) {
      return { ...item, merchant: preferredName };
    }
    return item;
  });
}
