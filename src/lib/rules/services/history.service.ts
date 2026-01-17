/**
 * 룰 적용 히스토리 서비스
 *
 * 재적용 및 롤백 기능 제공
 */

import { supabase } from '@/lib/supabase/client';
import type {
  Owner,
  RuleApplicationRun,
  RuleApplicationLog,
  Category,
  FlowType,
  SourceType,
} from '@/types';
import {
  createRun,
  completeRun,
  failRun,
  updateRunStatus,
  getRun,
  getRunsByOwner,
  createLogs,
  getLogsByRunId,
  deleteLogsByRunId,
} from '../repositories/history.repo';
import { getRulesByOwner } from '../repositories/rules.repo';
import { sortRulesByPriority } from '../core/priority';
import { normalizeTransaction, findMatchingRules } from '../core/matcher';
import type { ParsedTransaction, Transaction } from '@/types';

/** 서비스 응답 타입 */
export interface ServiceResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** 재적용 결과 */
export interface ReapplyResult {
  run: RuleApplicationRun;
  transactionsChanged: number;
  transactionsIgnored: number;
  rulesApplied: number;
}

/** 롤백 결과 */
export interface RollbackResult {
  run: RuleApplicationRun;
  transactionsRestored: number;
}

/**
 * 실행 목록 조회
 */
export async function getRuns(
  owner: Owner,
  options?: {
    limit?: number;
    offset?: number;
    status?: 'completed' | 'failed' | 'rolled_back';
  }
): Promise<ServiceResult<RuleApplicationRun[]>> {
  const result = await getRunsByOwner(owner, options);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data };
}

/**
 * 단일 실행 조회
 */
export async function getRunDetails(
  runId: string
): Promise<ServiceResult<{ run: RuleApplicationRun; logs: RuleApplicationLog[] }>> {
  const runResult = await getRun(runId);

  if (runResult.error || !runResult.data) {
    return { success: false, error: runResult.error || '실행을 찾을 수 없습니다.' };
  }

  const logsResult = await getLogsByRunId(runId);

  return {
    success: true,
    data: {
      run: runResult.data,
      logs: logsResult.data,
    },
  };
}

/**
 * 특정 기간에 룰 재적용
 */
export async function reapplyRules(
  owner: Owner,
  startDate: string,
  endDate: string,
  options?: {
    sourceType?: SourceType;
  }
): Promise<ServiceResult<ReapplyResult>> {
  const { sourceType } = options || {};

  // 1. 실행 생성
  const runResult = await createRun({
    owner,
    runType: 'reapply',
    startDate,
    endDate,
    sourceType,
  });

  if (runResult.error || !runResult.data) {
    return { success: false, error: runResult.error || '실행 생성 실패' };
  }

  const run = runResult.data;

  try {
    // 2. 해당 기간의 거래 조회
    let query = supabase
      .from('transactions')
      .select('*')
      .eq('owner', owner)
      .eq('is_deleted', false)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate);

    if (sourceType) {
      query = query.eq('source_type', sourceType);
    }

    const { data: transactions, error: txError } = await query;

    if (txError) {
      await failRun(run.id, txError.message);
      return { success: false, error: txError.message };
    }

    if (!transactions || transactions.length === 0) {
      await completeRun(run.id, {
        totalTransactions: 0,
        rulesApplied: 0,
        transactionsChanged: 0,
        transactionsIgnored: 0,
      });

      return {
        success: true,
        data: {
          run: { ...run, status: 'completed' as const },
          transactionsChanged: 0,
          transactionsIgnored: 0,
          rulesApplied: 0,
        },
      };
    }

    // 3. 룰 조회
    const rulesResult = await getRulesByOwner(owner, {
      enabledOnly: true,
      sourceType,
    });

    if (rulesResult.error) {
      await failRun(run.id, rulesResult.error);
      return { success: false, error: rulesResult.error };
    }

    const sortedRules = sortRulesByPriority(rulesResult.data);

    // 4. 각 거래에 룰 적용
    const logs: Array<{
      transactionId: string;
      ruleId?: string | null;
      runId: string;
      changedFields: string[];
      previousData: Record<string, unknown>;
      newData: Record<string, unknown>;
    }> = [];

    let transactionsChanged = 0;
    let transactionsIgnored = 0;
    let rulesApplied = 0;

    for (const tx of transactions as Transaction[]) {
      // ParsedTransaction으로 변환
      const parsed: ParsedTransaction = {
        date: tx.transaction_date,
        merchant: tx.merchant_name,
        amount: tx.amount,
        category: tx.category,
        is_installment: false,
        transaction_type: tx.transaction_type,
        rawDescription: (tx.raw_data as Record<string, string> | null)?.rawDescription,
        rawCounterparty: (tx.raw_data as Record<string, string> | null)?.rawCounterparty,
        rawMemo: (tx.raw_data as Record<string, string> | null)?.rawMemo,
        amountSigned: tx.transaction_type === 'income' ? tx.amount : -tx.amount,
      };

      const normalized = normalizeTransaction(parsed);
      const matchingRules = findMatchingRules(normalized, sortedRules, tx.source_type);

      if (matchingRules.length === 0) {
        continue;
      }

      // 첫 번째 매칭 룰 적용
      const rule = matchingRules[0];
      const updates: Record<string, unknown> = {};
      const changedFields: string[] = [];
      const previousData: Record<string, unknown> = {};

      // Ignore 룰
      if (rule.action_ignore) {
        if (!tx.is_ignored) {
          previousData.is_ignored = tx.is_ignored;
          previousData.flow_type = tx.flow_type;
          updates.is_ignored = true;
          updates.flow_type = 'IGNORE';
          changedFields.push('is_ignored', 'flow_type');
          transactionsIgnored++;
        }
      }

      // FlowType 룰
      if (rule.action_flow_type && rule.action_flow_type !== tx.flow_type) {
        previousData.flow_type = tx.flow_type;
        updates.flow_type = rule.action_flow_type;
        changedFields.push('flow_type');
      }

      // Category 룰
      if (rule.action_category && rule.action_category !== tx.category) {
        previousData.category = tx.category;
        updates.category = rule.action_category;
        changedFields.push('category');
      }

      // Merchant 룰
      if (rule.action_merchant_name && rule.action_merchant_name !== tx.merchant_name) {
        previousData.merchant_name = tx.merchant_name;
        updates.merchant_name = rule.action_merchant_name;
        changedFields.push('merchant_name');
      }

      if (changedFields.length > 0) {
        // DB 업데이트
        const { error: updateError } = await supabase
          .from('transactions')
          .update(updates)
          .eq('id', tx.id);

        if (updateError) {
          console.error('Failed to update transaction:', updateError);
          continue;
        }

        // 로그 기록
        logs.push({
          transactionId: tx.id,
          ruleId: rule.id,
          runId: run.id,
          changedFields,
          previousData,
          newData: updates,
        });

        transactionsChanged++;
        rulesApplied++;
      }
    }

    // 5. 로그 저장
    if (logs.length > 0) {
      await createLogs(logs);
    }

    // 6. 실행 완료
    const completedRun = await completeRun(run.id, {
      totalTransactions: transactions.length,
      rulesApplied,
      transactionsChanged,
      transactionsIgnored,
    });

    return {
      success: true,
      data: {
        run: completedRun.data || run,
        transactionsChanged,
        transactionsIgnored,
        rulesApplied,
      },
    };
  } catch (error) {
    await failRun(run.id, String(error));
    return { success: false, error: String(error) };
  }
}

/**
 * 실행 롤백
 */
export async function rollbackRun(
  runId: string
): Promise<ServiceResult<RollbackResult>> {
  // 1. 실행 조회
  const runResult = await getRun(runId);

  if (runResult.error || !runResult.data) {
    return { success: false, error: runResult.error || '실행을 찾을 수 없습니다.' };
  }

  const run = runResult.data;

  if (run.status !== 'completed') {
    return { success: false, error: '완료된 실행만 롤백할 수 있습니다.' };
  }

  // 2. 로그 조회
  const logsResult = await getLogsByRunId(runId);

  if (logsResult.error) {
    return { success: false, error: logsResult.error };
  }

  const logs = logsResult.data;

  if (logs.length === 0) {
    return { success: false, error: '롤백할 변경사항이 없습니다.' };
  }

  // 3. 각 거래를 이전 상태로 복원
  let transactionsRestored = 0;

  for (const log of logs) {
    const { error: updateError } = await supabase
      .from('transactions')
      .update(log.previous_data)
      .eq('id', log.transaction_id);

    if (updateError) {
      console.error('Failed to restore transaction:', updateError);
      continue;
    }

    transactionsRestored++;
  }

  // 4. 실행 상태 업데이트
  await updateRunStatus(runId, 'rolled_back');

  // 5. 로그 삭제 (선택적)
  await deleteLogsByRunId(runId);

  return {
    success: true,
    data: {
      run: { ...run, status: 'rolled_back' as const },
      transactionsRestored,
    },
  };
}
