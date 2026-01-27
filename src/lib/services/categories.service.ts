/**
 * 카테고리 서비스
 * 비즈니스 로직 처리
 */

import {
  fetchCategories,
  fetchExpenseCategories,
  fetchIncomeCategories,
  getCategoryById,
  getCategoryByName,
  createCategory,
  updateCategory,
  deactivateCategory,
  deleteCategory,
  updateCategoryOrders,
  countTransactionsByCategory,
  migrateTransactionsCategory,
  type CategoryRecord,
  type CreateCategoryDto,
  type UpdateCategoryDto,
} from '@/lib/repositories/categories.repo';
import type { Owner, TransactionType } from '@/types';

/** 서비스 결과 타입 */
interface ServiceResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * 전체 카테고리 조회
 */
export async function getCategories(
  options?: {
    transactionType?: TransactionType;
    activeOnly?: boolean;
    owner?: Owner | null;
  }
): Promise<ServiceResult<CategoryRecord[]>> {
  const result = await fetchCategories(options);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data || [] };
}

/**
 * 지출 카테고리 조회
 */
export async function getExpenseCategories(
  owner?: Owner | null
): Promise<ServiceResult<CategoryRecord[]>> {
  const result = await fetchExpenseCategories(owner);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data || [] };
}

/**
 * 소득 카테고리 조회
 */
export async function getIncomeCategories(
  owner?: Owner | null
): Promise<ServiceResult<CategoryRecord[]>> {
  const result = await fetchIncomeCategories(owner);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data || [] };
}

/**
 * 카테고리 단건 조회
 */
export async function getCategory(id: string): Promise<ServiceResult<CategoryRecord>> {
  const result = await getCategoryById(id);

  if (result.error) {
    return { success: false, error: result.error };
  }

  if (!result.data) {
    return { success: false, error: '카테고리를 찾을 수 없습니다.' };
  }

  return { success: true, data: result.data };
}

/**
 * 카테고리명으로 조회
 */
export async function getCategoryInfo(
  name: string,
  owner?: Owner | null
): Promise<ServiceResult<CategoryRecord>> {
  const result = await getCategoryByName(name, owner);

  if (result.error) {
    return { success: false, error: result.error };
  }

  if (!result.data) {
    return { success: false, error: '카테고리를 찾을 수 없습니다.' };
  }

  return { success: true, data: result.data };
}

/**
 * 새 카테고리 생성
 */
export async function createNewCategory(
  dto: CreateCategoryDto
): Promise<ServiceResult<CategoryRecord>> {
  // 이름 중복 체크 (transaction_type 제외 - 동일 이름 완전 차단)
  // DB 제약조건 UNIQUE(name, owner)와 일치시킴
  const existing = await getCategoryByName(dto.name, dto.owner);
  if (existing.data) {
    return { success: false, error: '이미 존재하는 카테고리명입니다. (소득/지출 무관)' };
  }

  const result = await createCategory(dto);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 카테고리 수정
 */
export async function updateExistingCategory(
  id: string,
  dto: UpdateCategoryDto
): Promise<ServiceResult<CategoryRecord>> {
  // 카테고리 존재 확인
  const existing = await getCategoryById(id);
  if (existing.error || !existing.data) {
    return { success: false, error: '카테고리를 찾을 수 없습니다.' };
  }

  // 이름 변경 시 중복 체크 (transaction_type 제외 - 동일 이름 완전 차단)
  // DB 제약조건 UNIQUE(name, owner)와 일치시킴
  if (dto.name && dto.name !== existing.data.name) {
    const duplicate = await getCategoryByName(dto.name, existing.data.owner);
    if (duplicate.data) {
      return { success: false, error: '이미 존재하는 카테고리명입니다. (소득/지출 무관)' };
    }
  }

  const result = await updateCategory(id, dto);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 카테고리 삭제 (soft delete)
 * 해당 카테고리의 거래는 대체 카테고리로 이동
 */
export async function softDeleteCategory(
  id: string,
  replacementCategoryName: string
): Promise<ServiceResult<{ deletedId: string; migratedCount: number }>> {
  // 카테고리 존재 확인
  const existing = await getCategoryById(id);
  if (existing.error || !existing.data) {
    return { success: false, error: '카테고리를 찾을 수 없습니다.' };
  }

  // 대체 카테고리 확인 (같은 transaction_type 내에서 찾기)
  const replacement = await getCategoryByName(
    replacementCategoryName,
    existing.data.owner,
    existing.data.transaction_type
  );
  if (replacement.error || !replacement.data) {
    return { success: false, error: '대체 카테고리를 찾을 수 없습니다.' };
  }

  // 거래 마이그레이션
  const migrationResult = await migrateTransactionsCategory(
    existing.data.name,
    replacementCategoryName
  );

  if (migrationResult.error) {
    return { success: false, error: `거래 이동 실패: ${migrationResult.error}` };
  }

  // 카테고리 비활성화
  const deactivateResult = await deactivateCategory(id);

  if (deactivateResult.error) {
    return { success: false, error: deactivateResult.error };
  }

  return {
    success: true,
    data: {
      deletedId: id,
      migratedCount: migrationResult.data || 0,
    },
  };
}

/**
 * 카테고리 완전 삭제
 */
export async function hardDeleteCategory(
  id: string,
  replacementCategoryName: string
): Promise<ServiceResult<{ deletedId: string; migratedCount: number }>> {
  // 카테고리 존재 확인
  const existing = await getCategoryById(id);
  if (existing.error || !existing.data) {
    return { success: false, error: '카테고리를 찾을 수 없습니다.' };
  }

  // 대체 카테고리 확인 (같은 transaction_type 내에서 찾기)
  const replacement = await getCategoryByName(
    replacementCategoryName,
    existing.data.owner,
    existing.data.transaction_type
  );
  if (replacement.error || !replacement.data) {
    return { success: false, error: '대체 카테고리를 찾을 수 없습니다.' };
  }

  // 거래 마이그레이션
  const migrationResult = await migrateTransactionsCategory(
    existing.data.name,
    replacementCategoryName
  );

  if (migrationResult.error) {
    return { success: false, error: `거래 이동 실패: ${migrationResult.error}` };
  }

  // 카테고리 삭제
  const deleteResult = await deleteCategory(id);

  if (deleteResult.error) {
    return { success: false, error: deleteResult.error };
  }

  return {
    success: true,
    data: {
      deletedId: id,
      migratedCount: migrationResult.data || 0,
    },
  };
}

/**
 * 카테고리 순서 업데이트
 */
export async function updateCategoryDisplayOrders(
  orders: { id: string; display_order: number }[]
): Promise<ServiceResult<boolean>> {
  const result = await updateCategoryOrders(orders);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: true };
}

/**
 * 카테고리 병합
 * 여러 카테고리를 하나로 통합
 */
export async function mergeCategories(
  sourceIds: string[],
  targetCategoryName: string,
  owner?: Owner,
  transactionType?: TransactionType
): Promise<ServiceResult<{ mergedCount: number; totalMigrated: number }>> {
  if (sourceIds.length < 1) {
    return { success: false, error: '병합할 카테고리를 선택해주세요.' };
  }

  // 대상 카테고리 확인 (transaction_type 포함)
  const target = await getCategoryByName(targetCategoryName, owner, transactionType);
  if (target.error || !target.data) {
    return { success: false, error: '대상 카테고리를 찾을 수 없습니다.' };
  }

  let totalMigrated = 0;
  const mergedIds: string[] = [];

  for (const sourceId of sourceIds) {
    const source = await getCategoryById(sourceId);
    if (source.error || !source.data) continue;

    // 자기 자신으로 병합 방지
    if (source.data.name === targetCategoryName) continue;

    // transaction_type이 다른 카테고리 병합 방지
    if (source.data.transaction_type !== target.data.transaction_type) continue;

    // 거래 마이그레이션
    const migrationResult = await migrateTransactionsCategory(
      source.data.name,
      targetCategoryName,
      owner
    );

    if (!migrationResult.error) {
      totalMigrated += migrationResult.data || 0;
    }

    // 소스 카테고리 비활성화
    await deactivateCategory(sourceId);
    mergedIds.push(sourceId);
  }

  return {
    success: true,
    data: {
      mergedCount: mergedIds.length,
      totalMigrated,
    },
  };
}

/**
 * 카테고리 분할
 * 하나의 카테고리를 여러 개로 분할 (새 카테고리들 생성)
 */
export async function splitCategory(
  sourceId: string,
  newCategories: CreateCategoryDto[]
): Promise<ServiceResult<{ createdCategories: CategoryRecord[] }>> {
  if (newCategories.length < 1) {
    return { success: false, error: '생성할 카테고리를 입력해주세요.' };
  }

  // 소스 카테고리 확인
  const source = await getCategoryById(sourceId);
  if (source.error || !source.data) {
    return { success: false, error: '분할할 카테고리를 찾을 수 없습니다.' };
  }

  const createdCategories: CategoryRecord[] = [];

  for (const newCat of newCategories) {
    const result = await createCategory({
      ...newCat,
      transaction_type: source.data.transaction_type,
    });

    if (!result.error && result.data) {
      createdCategories.push(result.data);
    }
  }

  return {
    success: true,
    data: { createdCategories },
  };
}

/**
 * 특정 카테고리의 거래 수 조회
 */
export async function getCategoryTransactionCount(
  categoryName: string,
  owner?: Owner
): Promise<ServiceResult<number>> {
  const result = await countTransactionsByCategory(categoryName, owner);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data || 0 };
}

/**
 * 거래 일괄 카테고리 변경
 */
export async function migrateTransactions(
  fromCategory: string,
  toCategory: string,
  owner?: Owner
): Promise<ServiceResult<number>> {
  const result = await migrateTransactionsCategory(fromCategory, toCategory, owner);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data || 0 };
}
