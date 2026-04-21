import { supabase } from '@/lib/supabase/client';
import type { Category, Owner } from '@/types';

export interface CategoryMapping {
  id: string;
  pattern: string;
  category: Category;
  source: 'ai' | 'manual';
  match_count: number;
  owner: 'husband' | 'wife' | null;
  source_category: string | null;
  created_at: string;
}

export interface MerchantNameMapping {
  id: string;
  original_pattern: string;
  preferred_name: string;
  match_count: number;
  owner: 'husband' | 'wife' | null;
  created_at: string;
}

export interface MappingHistory {
  id: string;
  action_type: string;
  entity_type: string;
  entity_id: string | null;
  description: string;
  previous_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  owner: string | null;
  created_at: string;
}

/**
 * 카테고리 매핑 조회
 * @param owner 소유자 필터 (지정하면 해당 owner 또는 공유 매핑만, 미지정시 전체)
 */
export async function fetchCategoryMappings(owner?: Owner | null) {
  let query = supabase
    .from('category_mappings')
    .select('*');

  // owner 필터 적용
  if (owner !== undefined) {
    if (owner) {
      query = query.or(`owner.is.null,owner.eq.${owner}`);
    } else {
      query = query.is('owner', null);
    }
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: (data || []) as CategoryMapping[], error: null };
}

/**
 * 이용처명 매핑 조회
 * @param owner 소유자 필터 (지정하면 해당 owner 또는 공유 매핑만, 미지정시 전체)
 */
export async function fetchMerchantMappings(owner?: Owner | null) {
  let query = supabase
    .from('merchant_name_mappings')
    .select('*');

  // owner 필터 적용
  if (owner !== undefined) {
    if (owner) {
      query = query.or(`owner.is.null,owner.eq.${owner}`);
    } else {
      query = query.is('owner', null);
    }
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: (data || []) as MerchantNameMapping[], error: null };
}

export async function getCategoryMappingById(id: string) {
  const { data, error } = await supabase
    .from('category_mappings')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as CategoryMapping, error: null };
}

export async function getMerchantMappingById(id: string) {
  const { data, error } = await supabase
    .from('merchant_name_mappings')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as MerchantNameMapping, error: null };
}

export async function updateCategoryMapping(id: string, category: Category) {
  const { data, error } = await supabase
    .from('category_mappings')
    .update({ category, source: 'manual' })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return { data: null, error: '매핑을 찾을 수 없습니다.' };
    }
    return { data: null, error: error.message };
  }

  return { data: data as CategoryMapping, error: null };
}

export async function createMerchantMapping(
  originalPattern: string,
  preferredName: string,
  owner: Owner | null
) {
  const { data, error } = await supabase
    .from('merchant_name_mappings')
    .insert({ original_pattern: originalPattern, preferred_name: preferredName, match_count: 0, owner })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as MerchantNameMapping, error: null };
}

export async function updateMerchantMapping(id: string, preferredName: string) {
  const { data, error } = await supabase
    .from('merchant_name_mappings')
    .update({ preferred_name: preferredName })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return { data: null, error: '매핑을 찾을 수 없습니다.' };
    }
    return { data: null, error: error.message };
  }

  return { data: data as MerchantNameMapping, error: null };
}

export async function updateMappingOwner(
  type: 'category' | 'merchant',
  id: string,
  newOwner: Owner | null
) {
  const tableName = type === 'category' ? 'category_mappings' : 'merchant_name_mappings';
  const { data, error } = await supabase
    .from(tableName)
    .update({ owner: newOwner })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    if (error.code === 'PGRST116') return { data: null, error: '매핑을 찾을 수 없습니다.' };
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

/**
 * 매핑 삭제
 * @param type 매핑 타입 (category | merchant)
 * @param id 매핑 ID
 * @param requiredOwner 삭제 허용 owner (지정 시 해당 owner의 매핑만 삭제 가능)
 */
export async function deleteMapping(
  type: 'category' | 'merchant',
  id: string,
  requiredOwner?: Owner | null
) {
  const tableName = type === 'category' ? 'category_mappings' : 'merchant_name_mappings';

  // owner 검증이 필요한 경우 먼저 확인
  if (requiredOwner !== undefined) {
    const { data: existing, error: fetchError } = await supabase
      .from(tableName)
      .select('owner')
      .eq('id', id)
      .single();

    if (fetchError) {
      return { data: null, error: fetchError.message };
    }

    // 다른 owner의 매핑은 삭제 불가
    if (existing?.owner !== null && existing?.owner !== requiredOwner) {
      return { data: null, error: '다른 사용자의 매핑은 삭제할 수 없습니다.' };
    }
  }

  const { error } = await supabase.from(tableName).delete().eq('id', id);

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: true, error: null };
}

export async function createMappingHistory(
  history: Omit<MappingHistory, 'id' | 'created_at'>
) {
  const { error } = await supabase.from('action_history').insert(history);
  if (error) {
    return { data: null, error: error.message };
  }
  return { data: true, error: null };
}

export async function fetchMappingHistory(mappingId: string) {
  const { data, error } = await supabase
    .from('action_history')
    .select('*')
    .eq('entity_type', 'mapping')
    .eq('entity_id', mappingId)
    .order('created_at', { ascending: false });

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: (data || []) as MappingHistory[], error: null };
}

export async function getHistoryById(historyId: string) {
  const { data, error } = await supabase
    .from('action_history')
    .select('*')
    .eq('id', historyId)
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as MappingHistory, error: null };
}
