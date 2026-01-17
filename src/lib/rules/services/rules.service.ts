/**
 * 은행 거래 룰 CRUD 서비스
 *
 * 룰 생성, 조회, 수정, 삭제 기능 제공
 */

import type {
  BankRule,
  CreateBankRuleDto,
  UpdateBankRuleDto,
  Owner,
  SourceType,
} from '@/types';
import {
  getRulesByOwner,
  getAllRules,
  getRuleById,
  createRule,
  updateRule,
  deleteRule,
  toggleRuleEnabled,
  clearRulesCache,
} from '../repositories/rules.repo';
import { sortRulesByPriority } from '../core/priority';

/** 서비스 응답 타입 */
export interface ServiceResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * owner별 룰 목록 조회
 * 우선순위 순으로 정렬됨
 */
export async function getRules(
  owner: Owner,
  options?: {
    enabledOnly?: boolean;
    sourceType?: SourceType;
  }
): Promise<ServiceResult<BankRule[]>> {
  const result = await getRulesByOwner(owner, options);

  if (result.error) {
    return { success: false, error: result.error };
  }

  // 우선순위 순으로 정렬
  const sortedRules = sortRulesByPriority(result.data);

  return { success: true, data: sortedRules };
}

/**
 * 모든 룰 조회 (관리자용)
 */
export async function getAllRulesForAdmin(options?: {
  enabledOnly?: boolean;
  limit?: number;
  offset?: number;
}): Promise<ServiceResult<BankRule[]>> {
  const result = await getAllRules(options);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data };
}

/**
 * 룰 단건 조회
 */
export async function getRule(id: string): Promise<ServiceResult<BankRule>> {
  const result = await getRuleById(id);

  if (result.error) {
    return { success: false, error: result.error };
  }

  if (!result.data) {
    return { success: false, error: '룰을 찾을 수 없습니다.' };
  }

  return { success: true, data: result.data };
}

/**
 * 룰 생성
 */
export async function createNewRule(
  dto: CreateBankRuleDto
): Promise<ServiceResult<BankRule>> {
  // 유효성 검사
  if (!dto.name || dto.name.trim().length === 0) {
    return { success: false, error: '룰 이름은 필수입니다.' };
  }

  if (!dto.match_value || dto.match_value.trim().length === 0) {
    return { success: false, error: '매칭 값은 필수입니다.' };
  }

  // 액션이 하나 이상 있어야 함
  const hasAction =
    dto.action_flow_type != null ||
    dto.action_category != null ||
    dto.action_merchant_name != null ||
    dto.action_ignore === true;

  if (!hasAction) {
    return { success: false, error: '최소 하나의 액션이 필요합니다.' };
  }

  const result = await createRule({
    ...dto,
    name: dto.name.trim(),
    match_value: dto.match_value.trim(),
    action_merchant_name: dto.action_merchant_name?.trim() || null,
  });

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 룰 수정
 */
export async function updateExistingRule(
  id: string,
  dto: UpdateBankRuleDto
): Promise<ServiceResult<BankRule>> {
  // 기존 룰 확인
  const existing = await getRuleById(id);
  if (!existing.data) {
    return { success: false, error: '룰을 찾을 수 없습니다.' };
  }

  const result = await updateRule(id, {
    ...dto,
    name: dto.name?.trim(),
    match_value: dto.match_value?.trim(),
    action_merchant_name: dto.action_merchant_name?.trim() || null,
  });

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 룰 삭제
 */
export async function deleteExistingRule(
  id: string
): Promise<ServiceResult<{ id: string }>> {
  const result = await deleteRule(id);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 룰 활성화/비활성화
 */
export async function toggleRule(
  id: string,
  enabled: boolean
): Promise<ServiceResult<BankRule>> {
  const result = await toggleRuleEnabled(id, enabled);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 캐시 무효화
 */
export function invalidateRulesCache(owner?: Owner): void {
  clearRulesCache(owner);
}

/**
 * 룰 복제
 */
export async function duplicateRule(
  id: string,
  newOwner?: Owner
): Promise<ServiceResult<BankRule>> {
  const existing = await getRuleById(id);
  if (!existing.data) {
    return { success: false, error: '룰을 찾을 수 없습니다.' };
  }

  const { id: _, created_at, updated_at, match_count, ...rest } = existing.data;

  const newRule: CreateBankRuleDto = {
    ...rest,
    owner: newOwner || existing.data.owner,
    name: `${existing.data.name} (복사)`,
  };

  return createNewRule(newRule);
}
