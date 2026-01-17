/**
 * 은행 거래 룰 리포지토리
 *
 * bank_rules 테이블에 대한 CRUD 작업
 */

import { supabase } from '@/lib/supabase/client';
import type {
  BankRule,
  CreateBankRuleDto,
  UpdateBankRuleDto,
  Owner,
  SourceType,
} from '@/types';

/** 리포지토리 응답 타입 */
export interface RepoResult<T> {
  data: T | null;
  error: string | null;
}

/** 룰 목록 응답 */
export interface RulesListResult {
  data: BankRule[];
  error: string | null;
}

/** 캐시 */
let cachedRules: Map<string, BankRule[]> = new Map();
let cacheTime: Map<string, number> = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5분

/**
 * 캐시 무효화
 */
export function clearRulesCache(owner?: string): void {
  if (owner) {
    cachedRules.delete(owner);
    cacheTime.delete(owner);
  } else {
    cachedRules.clear();
    cacheTime.clear();
  }
}

/**
 * owner별 활성화된 룰 조회
 */
export async function getRulesByOwner(
  owner: Owner,
  options?: {
    enabledOnly?: boolean;
    sourceType?: SourceType;
  }
): Promise<RulesListResult> {
  const { enabledOnly = true, sourceType } = options || {};
  const cacheKey = `${owner}:${enabledOnly}:${sourceType || 'all'}`;

  // 캐시 확인
  const cached = cachedRules.get(cacheKey);
  const lastCacheTime = cacheTime.get(cacheKey) || 0;

  if (cached && Date.now() - lastCacheTime < CACHE_TTL) {
    return { data: cached, error: null };
  }

  // DB 조회
  let query = supabase
    .from('bank_rules')
    .select('*')
    .eq('owner', owner)
    .order('priority', { ascending: true });

  if (enabledOnly) {
    query = query.eq('enabled', true);
  }

  if (sourceType) {
    query = query.or(`source_type.is.null,source_type.eq.${sourceType}`);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Failed to fetch rules:', error);
    return { data: [], error: error.message };
  }

  const rules = (data || []) as BankRule[];

  // 캐시 업데이트
  cachedRules.set(cacheKey, rules);
  cacheTime.set(cacheKey, Date.now());

  return { data: rules, error: null };
}

/**
 * 모든 룰 조회 (관리자용)
 */
export async function getAllRules(options?: {
  enabledOnly?: boolean;
  limit?: number;
  offset?: number;
}): Promise<RulesListResult> {
  const { enabledOnly = false, limit = 100, offset = 0 } = options || {};

  let query = supabase
    .from('bank_rules')
    .select('*')
    .order('owner', { ascending: true })
    .order('priority', { ascending: true })
    .range(offset, offset + limit - 1);

  if (enabledOnly) {
    query = query.eq('enabled', true);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Failed to fetch all rules:', error);
    return { data: [], error: error.message };
  }

  return { data: (data || []) as BankRule[], error: null };
}

/**
 * 룰 단건 조회
 */
export async function getRuleById(id: string): Promise<RepoResult<BankRule>> {
  const { data, error } = await supabase
    .from('bank_rules')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Failed to fetch rule:', error);
    return { data: null, error: error.message };
  }

  return { data: data as BankRule, error: null };
}

/**
 * 룰 생성
 */
export async function createRule(
  dto: CreateBankRuleDto
): Promise<RepoResult<BankRule>> {
  const { data, error } = await supabase
    .from('bank_rules')
    .insert(dto)
    .select()
    .single();

  if (error) {
    console.error('Failed to create rule:', error);
    return { data: null, error: error.message };
  }

  // 캐시 무효화
  clearRulesCache(dto.owner);

  return { data: data as BankRule, error: null };
}

/**
 * 룰 수정
 */
export async function updateRule(
  id: string,
  dto: UpdateBankRuleDto
): Promise<RepoResult<BankRule>> {
  const { data, error } = await supabase
    .from('bank_rules')
    .update(dto)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Failed to update rule:', error);
    return { data: null, error: error.message };
  }

  // 캐시 전체 무효화 (owner가 변경될 수 있음)
  clearRulesCache();

  return { data: data as BankRule, error: null };
}

/**
 * 룰 삭제
 */
export async function deleteRule(id: string): Promise<RepoResult<{ id: string }>> {
  // 먼저 owner를 조회해서 캐시 무효화에 사용
  const { data: existing } = await supabase
    .from('bank_rules')
    .select('owner')
    .eq('id', id)
    .single();

  const { error } = await supabase
    .from('bank_rules')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Failed to delete rule:', error);
    return { data: null, error: error.message };
  }

  // 캐시 무효화
  if (existing) {
    clearRulesCache(existing.owner as Owner);
  } else {
    clearRulesCache();
  }

  return { data: { id }, error: null };
}

/**
 * 룰 활성화/비활성화 토글
 */
export async function toggleRuleEnabled(
  id: string,
  enabled: boolean
): Promise<RepoResult<BankRule>> {
  return updateRule(id, { enabled });
}

/**
 * 룰 match_count 증가
 */
export async function incrementRuleMatchCount(id: string): Promise<void> {
  try {
    await supabase.rpc('increment_bank_rule_match_count', { rule_id: id });
  } catch (error) {
    // RPC 실패 시 직접 업데이트
    await supabase
      .from('bank_rules')
      .update({ match_count: supabase.rpc('match_count + 1') })
      .eq('id', id);
  }
}

/**
 * 여러 룰의 match_count 일괄 증가
 */
export async function incrementRuleMatchCounts(ids: string[]): Promise<void> {
  for (const id of ids) {
    await incrementRuleMatchCount(id);
  }
}
