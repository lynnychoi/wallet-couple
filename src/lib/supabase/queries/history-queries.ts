/**
 * 액션 히스토리 관련 쿼리
 */

import { supabase } from '../client';
import type {
  ActionHistory,
  CreateActionHistoryDto,
  Owner,
} from '@/types';
import type { QueryResult } from './types';

/**
 * 액션 히스토리 생성
 */
export async function createActionHistory(
  historyData: CreateActionHistoryDto
): Promise<QueryResult<ActionHistory>> {
  try {
    const { data, error } = await supabase
      .from('action_history')
      .insert(historyData)
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as ActionHistory, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 액션 히스토리 조회 (최근 N개)
 */
export async function getActionHistory(
  limit: number = 10,
  owner?: Owner
): Promise<QueryResult<ActionHistory[]>> {
  try {
    let query = supabase
      .from('action_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as ActionHistory[], error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 특정 시점 이후의 액션 되돌리기
 */
export async function undoActionsFromHistory(
  historyId: string,
  owner?: Owner
): Promise<QueryResult<{ undone: number }>> {
  try {
    const { data: targetHistory, error: targetError } = await supabase
      .from('action_history')
      .select('*')
      .eq('id', historyId)
      .single();

    if (targetError || !targetHistory) {
      return { data: null, error: '히스토리를 찾을 수 없습니다.' };
    }

    if (owner && targetHistory.owner && targetHistory.owner !== owner) {
      return { data: null, error: '다른 사용자의 히스토리를 되돌릴 수 없습니다.' };
    }

    let historyQuery = supabase
      .from('action_history')
      .select('*')
      .gte('created_at', targetHistory.created_at)
      .order('created_at', { ascending: false });

    if (owner) {
      historyQuery = historyQuery.eq('owner', owner);
    }

    const { data: histories, error: historyError } = await historyQuery;

    if (historyError || !histories) {
      return { data: null, error: '히스토리 조회 실패' };
    }

    let undone = 0;

    for (const history of histories) {
      const success = await undoSingleAction(history as ActionHistory);
      if (success) undone++;
    }

    let deleteQuery = supabase
      .from('action_history')
      .delete()
      .gte('created_at', targetHistory.created_at);

    if (owner) {
      deleteQuery = deleteQuery.eq('owner', owner);
    }

    await deleteQuery;

    return { data: { undone }, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 단일 액션 되돌리기
 */
async function undoSingleAction(history: ActionHistory): Promise<boolean> {
  try {
    switch (history.action_type) {
      case 'create': {
        if (history.entity_type === 'transaction' && history.entity_id) {
          await supabase
            .from('transactions')
            .delete()
            .eq('id', history.entity_id);
        } else if (history.entity_type === 'file' && history.entity_id) {
          await supabase
            .from('uploaded_files')
            .delete()
            .eq('id', history.entity_id);
        }
        return true;
      }

      case 'update': {
        if (history.entity_type === 'transaction' && history.entity_id && history.previous_data) {
          await supabase
            .from('transactions')
            .update(history.previous_data)
            .eq('id', history.entity_id);
        }
        return true;
      }

      case 'delete': {
        if (history.entity_type === 'transaction' && history.entity_id) {
          await supabase
            .from('transactions')
            .update({ is_deleted: false })
            .eq('id', history.entity_id);
        }
        return true;
      }

      case 'upload': {
        if (history.entity_id) {
          await supabase
            .from('uploaded_files')
            .delete()
            .eq('id', history.entity_id);
        }
        return true;
      }

      case 'bulk_update': {
        if (history.previous_data && Array.isArray(history.previous_data)) {
          for (const prevItem of history.previous_data as Record<string, unknown>[]) {
            if (prevItem.id) {
              await supabase
                .from('transactions')
                .update(prevItem)
                .eq('id', prevItem.id);
            }
          }
        }
        return true;
      }

      case 'bulk_delete': {
        if (history.affected_ids && history.affected_ids.length > 0) {
          await supabase
            .from('transactions')
            .update({ is_deleted: false })
            .in('id', history.affected_ids);
        }
        return true;
      }

      default:
        return false;
    }
  } catch {
    return false;
  }
}
