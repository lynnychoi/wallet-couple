/**
 * 기존 매핑 → 룰 마이그레이션 서비스
 *
 * 기존 테이블의 데이터를 bank_rules 테이블로 변환
 * - category_mappings → category 룰
 * - merchant_name_mappings → merchant 룰
 * - ignore_patterns → ignore 룰
 */

import { supabase } from '@/lib/supabase/client';
import type { CreateBankRuleDto, Owner, Category } from '@/types';
import { createRule } from '../repositories/rules.repo';

/** 마이그레이션 결과 */
export interface MigrationResult {
  success: boolean;
  migratedCount: number;
  skippedCount: number;
  errors: string[];
}

/** 카테고리 매핑 (기존 테이블) */
interface CategoryMapping {
  id: string;
  pattern: string;
  category: Category;
  source: 'ai' | 'manual';
  match_count: number;
  owner?: Owner | null;
}

/** 이용처명 매핑 (기존 테이블) */
interface MerchantNameMapping {
  id: string;
  original_pattern: string;
  preferred_name: string;
  match_count: number;
  owner?: Owner | null;
}

/** 무시 패턴 (기존 테이블) */
interface IgnorePattern {
  id: string;
  pattern: string;
  description: string | null;
  pattern_type: 'text' | 'amount' | 'merchant';
  owner: Owner | null;
  match_count: number;
}

/**
 * 카테고리 매핑을 bank_rules로 마이그레이션
 */
export async function migrateCategoryMappings(
  owner: Owner,
  options?: {
    manualOnly?: boolean;
    dryRun?: boolean;
  }
): Promise<MigrationResult> {
  const { manualOnly = true, dryRun = false } = options || {};
  const result: MigrationResult = {
    success: true,
    migratedCount: 0,
    skippedCount: 0,
    errors: [],
  };

  try {
    // 기존 매핑 조회
    let query = supabase
      .from('category_mappings')
      .select('*')
      .order('match_count', { ascending: false });

    if (manualOnly) {
      query = query.eq('source', 'manual');
    }

    // owner 필터 (NULL 포함)
    query = query.or(`owner.is.null,owner.eq.${owner}`);

    const { data, error } = await query;

    if (error) {
      result.success = false;
      result.errors.push(`카테고리 매핑 조회 실패: ${error.message}`);
      return result;
    }

    const mappings = (data || []) as CategoryMapping[];

    for (const mapping of mappings) {
      // 룰 생성 DTO
      const ruleDto: CreateBankRuleDto = {
        owner,
        name: `카테고리: ${mapping.pattern} → ${mapping.category}`,
        enabled: true,
        priority: 100,
        match_field: 'merchant',
        match_type: 'contains',
        match_value: mapping.pattern,
        action_category: mapping.category,
      };

      if (dryRun) {
        result.migratedCount++;
        continue;
      }

      const createResult = await createRule(ruleDto);

      if (createResult.error) {
        result.errors.push(`매핑 "${mapping.pattern}" 마이그레이션 실패: ${createResult.error}`);
        result.skippedCount++;
      } else {
        result.migratedCount++;
      }
    }
  } catch (error) {
    result.success = false;
    result.errors.push(`카테고리 매핑 마이그레이션 오류: ${String(error)}`);
  }

  return result;
}

/**
 * 이용처명 매핑을 bank_rules로 마이그레이션
 */
export async function migrateMerchantNameMappings(
  owner: Owner,
  options?: {
    dryRun?: boolean;
  }
): Promise<MigrationResult> {
  const { dryRun = false } = options || {};
  const result: MigrationResult = {
    success: true,
    migratedCount: 0,
    skippedCount: 0,
    errors: [],
  };

  try {
    // 기존 매핑 조회
    const { data, error } = await supabase
      .from('merchant_name_mappings')
      .select('*')
      .or(`owner.is.null,owner.eq.${owner}`)
      .order('match_count', { ascending: false });

    if (error) {
      result.success = false;
      result.errors.push(`이용처명 매핑 조회 실패: ${error.message}`);
      return result;
    }

    const mappings = (data || []) as MerchantNameMapping[];

    for (const mapping of mappings) {
      // 룰 생성 DTO
      const ruleDto: CreateBankRuleDto = {
        owner,
        name: `이용처: ${mapping.original_pattern} → ${mapping.preferred_name}`,
        enabled: true,
        priority: 100,
        match_field: 'merchant',
        match_type: 'contains',
        match_value: mapping.original_pattern,
        action_merchant_name: mapping.preferred_name,
      };

      if (dryRun) {
        result.migratedCount++;
        continue;
      }

      const createResult = await createRule(ruleDto);

      if (createResult.error) {
        result.errors.push(`매핑 "${mapping.original_pattern}" 마이그레이션 실패: ${createResult.error}`);
        result.skippedCount++;
      } else {
        result.migratedCount++;
      }
    }
  } catch (error) {
    result.success = false;
    result.errors.push(`이용처명 매핑 마이그레이션 오류: ${String(error)}`);
  }

  return result;
}

/**
 * 무시 패턴을 bank_rules로 마이그레이션
 */
export async function migrateIgnorePatterns(
  owner: Owner,
  options?: {
    dryRun?: boolean;
  }
): Promise<MigrationResult> {
  const { dryRun = false } = options || {};
  const result: MigrationResult = {
    success: true,
    migratedCount: 0,
    skippedCount: 0,
    errors: [],
  };

  try {
    // 기존 패턴 조회
    const { data, error } = await supabase
      .from('ignore_patterns')
      .select('*')
      .or(`owner.is.null,owner.eq.${owner}`)
      .order('match_count', { ascending: false });

    if (error) {
      result.success = false;
      result.errors.push(`무시 패턴 조회 실패: ${error.message}`);
      return result;
    }

    const patterns = (data || []) as IgnorePattern[];

    for (const pattern of patterns) {
      // 패턴 타입에 따른 룰 생성
      const ruleDto: CreateBankRuleDto = {
        owner,
        name: `무시: ${pattern.description || pattern.pattern}`,
        enabled: true,
        priority: 50, // 무시 룰은 우선순위 높게
        match_field: 'merchant',
        match_type: 'contains',
        match_value: pattern.pattern,
        action_ignore: true,
      };

      // 패턴 타입에 따른 조정
      switch (pattern.pattern_type) {
        case 'amount': {
          // 금액 패턴: <5000, >100000, =10000
          const match = pattern.pattern.match(/^([<>=])(\d+)$/);
          if (match) {
            const [, operator, amount] = match;
            const amountNum = parseInt(amount, 10);

            // 금액 조건으로 변환
            if (operator === '<') {
              ruleDto.max_amount = amountNum - 1;
              ruleDto.min_amount = null;
            } else if (operator === '>') {
              ruleDto.min_amount = amountNum + 1;
              ruleDto.max_amount = null;
            } else if (operator === '=') {
              ruleDto.min_amount = amountNum;
              ruleDto.max_amount = amountNum;
            }

            ruleDto.match_field = 'merchant';
            ruleDto.match_type = 'regex';
            ruleDto.match_value = '.*'; // 모든 이용처
          }
          break;
        }

        case 'text':
        case 'merchant': {
          // 와일드카드 패턴 변환
          if (pattern.pattern.includes('*')) {
            // *텍스트* → contains
            // 텍스트* → startsWith
            // *텍스트 → endsWith
            const trimmed = pattern.pattern.replace(/\*/g, '');

            if (pattern.pattern.startsWith('*') && pattern.pattern.endsWith('*')) {
              ruleDto.match_type = 'contains';
              ruleDto.match_value = trimmed;
            } else if (pattern.pattern.startsWith('*')) {
              ruleDto.match_type = 'endsWith';
              ruleDto.match_value = trimmed;
            } else if (pattern.pattern.endsWith('*')) {
              ruleDto.match_type = 'startsWith';
              ruleDto.match_value = trimmed;
            }
          } else {
            ruleDto.match_type = 'equals';
            ruleDto.match_value = pattern.pattern;
          }
          break;
        }
      }

      if (dryRun) {
        result.migratedCount++;
        continue;
      }

      const createResult = await createRule(ruleDto);

      if (createResult.error) {
        result.errors.push(`패턴 "${pattern.pattern}" 마이그레이션 실패: ${createResult.error}`);
        result.skippedCount++;
      } else {
        result.migratedCount++;
      }
    }
  } catch (error) {
    result.success = false;
    result.errors.push(`무시 패턴 마이그레이션 오류: ${String(error)}`);
  }

  return result;
}

/**
 * 모든 매핑을 bank_rules로 마이그레이션
 */
export async function migrateAllMappings(
  owner: Owner,
  options?: {
    dryRun?: boolean;
    manualCategoryOnly?: boolean;
  }
): Promise<{
  category: MigrationResult;
  merchant: MigrationResult;
  ignore: MigrationResult;
  totalMigrated: number;
  totalSkipped: number;
}> {
  const { dryRun = false, manualCategoryOnly = true } = options || {};

  const categoryResult = await migrateCategoryMappings(owner, {
    manualOnly: manualCategoryOnly,
    dryRun,
  });

  const merchantResult = await migrateMerchantNameMappings(owner, { dryRun });

  const ignoreResult = await migrateIgnorePatterns(owner, { dryRun });

  return {
    category: categoryResult,
    merchant: merchantResult,
    ignore: ignoreResult,
    totalMigrated:
      categoryResult.migratedCount +
      merchantResult.migratedCount +
      ignoreResult.migratedCount,
    totalSkipped:
      categoryResult.skippedCount +
      merchantResult.skippedCount +
      ignoreResult.skippedCount,
  };
}
