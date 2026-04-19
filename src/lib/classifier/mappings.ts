/**
 * 카테고리 매핑 & 이용처명 매핑 관련 함수
 */

import { supabase } from '@/lib/supabase/client';
import type { Category, Owner } from '@/types';
import type { CategoryMapping, MerchantNameMapping, SaveMappingResult } from './types';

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
export async function lookupCachedMappings(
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

      // 3. 저장된 패턴이 입력 패턴의 prefix인 경우 (예: 저장 "GS25" → 입력 "GS25 역삼")
      //    단, 첫 단어만 비교하면 "KSNET 토스" 저장 시 "KSNET 신세계"에 오적용되므로
      //    전체 패턴을 fetch 후 JS에서 startsWith로 필터링
      let allMappingsQuery = supabase
        .from('category_mappings')
        .select('*')
        .is('source_category', null);

      if (owner) {
        allMappingsQuery = allMappingsQuery.or(ownerFilter);
      } else {
        allMappingsQuery = allMappingsQuery.is('owner', null);
      }

      const { data: allMappings } = await allMappingsQuery
        .order('owner', { ascending: false, nullsFirst: false })
        .order('match_count', { ascending: false });

      const lowerPattern = pattern.toLowerCase();
      // 입력 패턴이 저장 패턴으로 시작하는 것만 허용 (역방향 포함 방지)
      const partialMatch = (allMappings ?? []).filter(
        m => lowerPattern.startsWith(m.pattern.toLowerCase()) && m.pattern.length >= 2
      );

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
export async function lookupManualOverrides(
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
export async function saveMappings(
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
export async function incrementMatchCount(patterns: string[]): Promise<void> {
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
