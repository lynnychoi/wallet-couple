/**
 * 룰 적용 히스토리 리포지토리
 *
 * rule_application_log 및 rule_application_runs 테이블 접근
 */

import { supabase } from '@/lib/supabase/client';
import type {
  RuleApplicationRun,
  RuleApplicationLog,
  RuleRunType,
  RuleRunStatus,
  Owner,
} from '@/types';

/** 리포지토리 응답 타입 */
export interface RepoResult<T> {
  data: T | null;
  error: string | null;
}

/** 실행 목록 응답 */
export interface RunsListResult {
  data: RuleApplicationRun[];
  error: string | null;
}

/** 로그 목록 응답 */
export interface LogsListResult {
  data: RuleApplicationLog[];
  error: string | null;
}

/**
 * 새 실행 생성
 */
export async function createRun(params: {
  owner: Owner;
  runType: RuleRunType;
  startDate?: string;
  endDate?: string;
  sourceType?: string;
}): Promise<RepoResult<RuleApplicationRun>> {
  const { data, error } = await supabase
    .from('rule_application_runs')
    .insert({
      owner: params.owner,
      run_type: params.runType,
      start_date: params.startDate || null,
      end_date: params.endDate || null,
      source_type: params.sourceType || null,
      status: 'running',
    })
    .select()
    .single();

  if (error) {
    console.error('Failed to create run:', error);
    return { data: null, error: error.message };
  }

  return { data: data as RuleApplicationRun, error: null };
}

/**
 * 실행 완료 업데이트
 */
export async function completeRun(
  runId: string,
  stats: {
    totalTransactions: number;
    rulesApplied: number;
    transactionsChanged: number;
    transactionsIgnored: number;
  }
): Promise<RepoResult<RuleApplicationRun>> {
  const { data, error } = await supabase
    .from('rule_application_runs')
    .update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      total_transactions: stats.totalTransactions,
      rules_applied: stats.rulesApplied,
      transactions_changed: stats.transactionsChanged,
      transactions_ignored: stats.transactionsIgnored,
    })
    .eq('id', runId)
    .select()
    .single();

  if (error) {
    console.error('Failed to complete run:', error);
    return { data: null, error: error.message };
  }

  return { data: data as RuleApplicationRun, error: null };
}

/**
 * 실행 실패 업데이트
 */
export async function failRun(
  runId: string,
  errorMessage: string
): Promise<RepoResult<RuleApplicationRun>> {
  const { data, error } = await supabase
    .from('rule_application_runs')
    .update({
      status: 'failed',
      completed_at: new Date().toISOString(),
      error_message: errorMessage,
    })
    .eq('id', runId)
    .select()
    .single();

  if (error) {
    console.error('Failed to fail run:', error);
    return { data: null, error: error.message };
  }

  return { data: data as RuleApplicationRun, error: null };
}

/**
 * 실행 상태 업데이트
 */
export async function updateRunStatus(
  runId: string,
  status: RuleRunStatus
): Promise<RepoResult<RuleApplicationRun>> {
  const { data, error } = await supabase
    .from('rule_application_runs')
    .update({ status })
    .eq('id', runId)
    .select()
    .single();

  if (error) {
    console.error('Failed to update run status:', error);
    return { data: null, error: error.message };
  }

  return { data: data as RuleApplicationRun, error: null };
}

/**
 * 실행 조회
 */
export async function getRun(runId: string): Promise<RepoResult<RuleApplicationRun>> {
  const { data, error } = await supabase
    .from('rule_application_runs')
    .select('*')
    .eq('id', runId)
    .single();

  if (error) {
    console.error('Failed to get run:', error);
    return { data: null, error: error.message };
  }

  return { data: data as RuleApplicationRun, error: null };
}

/**
 * owner별 실행 목록 조회
 */
export async function getRunsByOwner(
  owner: Owner,
  options?: {
    limit?: number;
    offset?: number;
    status?: RuleRunStatus;
  }
): Promise<RunsListResult> {
  const { limit = 50, offset = 0, status } = options || {};

  let query = supabase
    .from('rule_application_runs')
    .select('*')
    .eq('owner', owner)
    .order('started_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Failed to get runs:', error);
    return { data: [], error: error.message };
  }

  return { data: (data || []) as RuleApplicationRun[], error: null };
}

/**
 * 적용 로그 생성 (일괄)
 */
export async function createLogs(
  logs: Array<{
    transactionId: string;
    ruleId?: string | null;
    runId: string;
    changedFields: string[];
    previousData: Record<string, unknown>;
    newData: Record<string, unknown>;
  }>
): Promise<RepoResult<{ count: number }>> {
  if (logs.length === 0) {
    return { data: { count: 0 }, error: null };
  }

  const insertData = logs.map((log) => ({
    transaction_id: log.transactionId,
    rule_id: log.ruleId || null,
    run_id: log.runId,
    changed_fields: log.changedFields,
    previous_data: log.previousData,
    new_data: log.newData,
  }));

  const { error } = await supabase
    .from('rule_application_log')
    .insert(insertData);

  if (error) {
    console.error('Failed to create logs:', error);
    return { data: null, error: error.message };
  }

  return { data: { count: logs.length }, error: null };
}

/**
 * run_id로 로그 조회
 */
export async function getLogsByRunId(
  runId: string
): Promise<LogsListResult> {
  const { data, error } = await supabase
    .from('rule_application_log')
    .select('*')
    .eq('run_id', runId)
    .order('applied_at', { ascending: true });

  if (error) {
    console.error('Failed to get logs:', error);
    return { data: [], error: error.message };
  }

  return { data: (data || []) as RuleApplicationLog[], error: null };
}

/**
 * transaction_id로 로그 조회
 */
export async function getLogsByTransactionId(
  transactionId: string
): Promise<LogsListResult> {
  const { data, error } = await supabase
    .from('rule_application_log')
    .select('*')
    .eq('transaction_id', transactionId)
    .order('applied_at', { ascending: false });

  if (error) {
    console.error('Failed to get logs:', error);
    return { data: [], error: error.message };
  }

  return { data: (data || []) as RuleApplicationLog[], error: null };
}

/**
 * run_id로 로그 삭제
 */
export async function deleteLogsByRunId(
  runId: string
): Promise<RepoResult<{ count: number }>> {
  const { data, error } = await supabase
    .from('rule_application_log')
    .delete()
    .eq('run_id', runId)
    .select('id');

  if (error) {
    console.error('Failed to delete logs:', error);
    return { data: null, error: error.message };
  }

  return { data: { count: data?.length || 0 }, error: null };
}
