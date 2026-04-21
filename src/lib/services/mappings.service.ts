import type { Category, Owner } from '@/types';
import {
  fetchCategoryMappings,
  fetchMerchantMappings,
  getCategoryMappingById,
  getMerchantMappingById,
  updateCategoryMapping,
  updateMerchantMapping,
  createMerchantMapping,
  updateMappingOwner,
  deleteMapping,
  createMappingHistory,
  fetchMappingHistory,
  getHistoryById,
  type CategoryMapping,
  type MerchantNameMapping,
  type MappingHistory,
} from '@/lib/repositories/mappings.repo';

export interface MappingsResult {
  categoryMappings: CategoryMapping[];
  merchantMappings: MerchantNameMapping[];
}

/**
 * 모든 매핑 조회
 * @param owner 소유자 필터 (지정하면 해당 owner 또는 공유 매핑만, 미지정시 전체)
 */
export async function fetchAllMappings(owner?: Owner | null): Promise<{ data: MappingsResult | null; error: string | null }> {
  const [categories, merchants] = await Promise.all([
    fetchCategoryMappings(owner),
    fetchMerchantMappings(owner),
  ]);

  if (categories.error) {
    return { data: null, error: categories.error };
  }
  if (merchants.error) {
    return { data: null, error: merchants.error };
  }

  return {
    data: {
      categoryMappings: categories.data || [],
      merchantMappings: merchants.data || [],
    },
    error: null,
  };
}

export async function saveCategoryMapping(merchantName: string, category: Category, owner?: string | null, sourceCategory?: string | null) {
  const { saveManualMapping } = await import('@/lib/classifier');
  const result = await saveManualMapping(merchantName, category, owner, sourceCategory);

  // 매핑 생성/업데이트 히스토리 기록
  if (result.id) {
    await createMappingHistory({
      action_type: 'create',
      entity_type: 'mapping',
      entity_id: result.id,
      description: `카테고리 매핑 생성: ${merchantName} → ${category}`,
      previous_data: null,
      new_data: { pattern: merchantName, category, owner },
      owner: owner || null,
    });
  }

  return result;
}

export async function updateCategoryMappingWithHistory(
  id: string,
  category: Category
): Promise<{ error: string | null; updated: boolean }> {
  const prev = await getCategoryMappingById(id);
  if (prev.error) {
    return { error: prev.error, updated: false };
  }

  const prevData = prev.data;
  // 같은 값으로 변경 시 업데이트 생략
  if (prevData && prevData.category === category) {
    return { error: null, updated: false };
  }

  const updateResult = await updateCategoryMapping(id, category);
  if (updateResult.error) {
    return { error: updateResult.error, updated: false };
  }

  if (prevData) {
    await createMappingHistory({
      action_type: 'update',
      entity_type: 'mapping',
      entity_id: id,
      description: `카테고리 매핑 변경: ${prevData.pattern} (${prevData.category} → ${category})`,
      previous_data: { category: prevData.category, source: prevData.source },
      new_data: { category, source: 'manual' },
      owner: prevData.owner || null,
    });
  }

  return { error: null, updated: true };
}

export async function createMerchantMappingWithHistory(
  originalPattern: string,
  preferredName: string,
  owner: Owner | null
): Promise<{ error: string | null; data: import('@/lib/repositories/mappings.repo').MerchantNameMapping | null }> {
  const result = await createMerchantMapping(originalPattern, preferredName, owner);
  if (result.error) return { error: result.error, data: null };

  await createMappingHistory({
    action_type: 'create',
    entity_type: 'mapping',
    entity_id: result.data?.id || null,
    description: `이용처명 매핑 생성: ${originalPattern} → ${preferredName}`,
    previous_data: null,
    new_data: { original_pattern: originalPattern, preferred_name: preferredName },
    owner,
  });

  return { error: null, data: result.data };
}

export async function updateMerchantMappingWithHistory(
  id: string,
  preferredName: string
): Promise<{ error: string | null; updated: boolean }> {
  const prev = await getMerchantMappingById(id);
  if (prev.error) {
    return { error: prev.error, updated: false };
  }

  const prevData = prev.data;
  // 같은 값으로 변경 시 업데이트 생략
  if (prevData && prevData.preferred_name === preferredName) {
    return { error: null, updated: false };
  }

  const updateResult = await updateMerchantMapping(id, preferredName);
  if (updateResult.error) {
    return { error: updateResult.error, updated: false };
  }

  if (prevData) {
    await createMappingHistory({
      action_type: 'update',
      entity_type: 'mapping',
      entity_id: id,
      description: `이용처명 매핑 변경: ${prevData.original_pattern} (${prevData.preferred_name} → ${preferredName})`,
      previous_data: { preferred_name: prevData.preferred_name },
      new_data: { preferred_name: preferredName },
      owner: prevData.owner || null,
    });
  }

  return { error: null, updated: true };
}

export async function updateMappingOwnerWithHistory(
  type: 'category' | 'merchant',
  id: string,
  newOwner: Owner | null
): Promise<{ error: string | null; updated: boolean }> {
  const prev = type === 'category'
    ? await getCategoryMappingById(id)
    : await getMerchantMappingById(id);

  if (prev.error) return { error: prev.error, updated: false };

  const prevData = prev.data;
  if (prevData && prevData.owner === newOwner) return { error: null, updated: false };

  const updateResult = await updateMappingOwner(type, id, newOwner);
  if (updateResult.error) return { error: updateResult.error, updated: false };

  if (prevData) {
    const ownerLabel = (o: Owner | null) => o ?? '공통';
    await createMappingHistory({
      action_type: 'update',
      entity_type: 'mapping',
      entity_id: id,
      description: `매핑 소유자 변경: ${ownerLabel(prevData.owner as Owner | null)} → ${ownerLabel(newOwner)}`,
      previous_data: { owner: prevData.owner },
      new_data: { owner: newOwner },
      owner: newOwner,
    });
  }

  return { error: null, updated: true };
}

async function getMappingOwner(
  type: 'category' | 'merchant',
  id: string
): Promise<string | null> {
  const result = type === 'category'
    ? await getCategoryMappingById(id)
    : await getMerchantMappingById(id);
  return result.data?.owner || null;
}

/**
 * 매핑 삭제
 * @param type 매핑 타입
 * @param id 매핑 ID
 * @param restoreTransactions 트랜잭션 복구 여부
 * @param requiredOwner 삭제 허용 owner (지정 시 해당 owner의 매핑만 삭제 가능)
 */
export async function deleteMappingByType(
  type: 'category' | 'merchant',
  id: string,
  restoreTransactions: boolean = true,
  requiredOwner?: Owner | null
): Promise<{ error: string | null; restored: number }> {
  // 0. 삭제 전에 매핑 조회 (owner 정보 확보)
  const mappingOwner = await getMappingOwner(type, id);

  // 1. 삭제 전에 이 매핑으로 인해 영향받은 트랜잭션들을 복구
  let restoredCount = 0;
  if (restoreTransactions) {
    const restoreResult = await restoreTransactionsFromMapping(id);
    if (restoreResult.error) {
      console.error('트랜잭션 복구 실패:', restoreResult.error);
    } else {
      restoredCount = restoreResult.restored;
    }
  }

  // 2. 매핑 삭제 (owner 검증 포함)
  const result = await deleteMapping(type, id, requiredOwner);
  if (result.error) {
    return { error: result.error, restored: restoredCount };
  }

  // 3. 매핑 삭제 히스토리 기록 (기존 히스토리는 보존)
  await createMappingHistory({
    action_type: 'delete',
    entity_type: 'mapping',
    entity_id: id,
    description: `${type === 'category' ? '카테고리' : '이용처명'} 매핑 삭제${restoredCount > 0 ? ` (${restoredCount}건 복구)` : ''}`,
    previous_data: null,
    new_data: null,
    owner: mappingOwner,
  });

  return { error: null, restored: restoredCount };
}

/**
 * 특정 매핑으로 인해 변경된 트랜잭션들을 원래 값으로 복구
 */
export async function restoreTransactionsFromMapping(
  mappingId: string
): Promise<{ error: string | null; restored: number }> {
  const { supabase } = await import('@/lib/supabase/client');

  // 1. 이 매핑으로 인해 영향받은 히스토리 조회
  const { data: histories, error: historyError } = await supabase
    .from('action_history')
    .select('*')
    .eq('action_type', 'mapping_apply')
    .eq('mapping_id', mappingId);

  if (historyError) {
    return { error: historyError.message, restored: 0 };
  }

  if (!histories || histories.length === 0) {
    return { error: null, restored: 0 };
  }

  // 2. 각 트랜잭션을 이전 값으로 복구
  let restoredCount = 0;
  for (const history of histories) {
    if (history.entity_id && history.previous_data) {
      const prevData = history.previous_data as Record<string, unknown>;
      const updateData: Record<string, unknown> = {};

      if (prevData.category) {
        updateData.category = prevData.category;
      }
      if (prevData.merchant_name) {
        updateData.merchant_name = prevData.merchant_name;
      }

      if (Object.keys(updateData).length > 0) {
        const { error: updateError } = await supabase
          .from('transactions')
          .update(updateData)
          .eq('id', history.entity_id);

        if (!updateError) {
          restoredCount++;
        }
      }
    }
  }

  console.log(`[매핑 삭제 복구] ${restoredCount}건의 트랜잭션 복구 완료`);
  return { error: null, restored: restoredCount };
}

export async function fetchMappingHistoryById(mappingId: string) {
  return fetchMappingHistory(mappingId);
}

export async function restoreMappingFromHistory(
  historyId: string
): Promise<{ error: string | null }> {
  const historyResult = await getHistoryById(historyId);
  if (historyResult.error || !historyResult.data) {
    return { error: historyResult.error || '히스토리를 찾을 수 없습니다.' };
  }

  const history = historyResult.data as MappingHistory;
  if (!history.previous_data) {
    return { error: '복구할 이전 데이터가 없습니다.' };
  }

  const entityId = history.entity_id;
  const previousData = history.previous_data as Record<string, unknown>;

  if (previousData.category !== undefined) {
    const updateResult = await updateCategoryMapping(entityId || '', previousData.category as Category);
    if (updateResult.error) {
      return { error: updateResult.error };
    }

    await createMappingHistory({
      action_type: 'update',
      entity_type: 'mapping',
      entity_id: entityId,
      description: `카테고리 매핑 복구: ${previousData.category}`,
      previous_data: history.new_data,
      new_data: previousData,
      owner: history.owner || null,
    });
    return { error: null };
  }

  if (previousData.preferred_name !== undefined) {
    const updateResult = await updateMerchantMapping(entityId || '', previousData.preferred_name as string);
    if (updateResult.error) {
      return { error: updateResult.error };
    }

    await createMappingHistory({
      action_type: 'update',
      entity_type: 'mapping',
      entity_id: entityId,
      description: `이용처명 매핑 복구: ${previousData.preferred_name}`,
      previous_data: history.new_data,
      new_data: previousData,
      owner: history.owner || null,
    });
    return { error: null };
  }

  return { error: '알 수 없는 매핑 타입입니다.' };
}
