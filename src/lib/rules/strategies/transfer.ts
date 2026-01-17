/**
 * 이체 감지 전략
 *
 * 동일 금액 + 근접 시간의 입출금 거래를 이체 쌍으로 연결
 * transfer_group_key로 쌍을 연결하고 TRANSFER 플로우 타입으로 표시
 */

import { supabase } from '@/lib/supabase/client';
import type { Transaction, TransferCandidate, Owner } from '@/types';

/** 이체 감지 설정 */
export interface TransferDetectionConfig {
  /** 시간 허용 범위 (밀리초, 기본: 24시간) */
  maxTimeDiffMs: number;
  /** 최소 금액 (이하는 무시, 기본: 10000) */
  minAmount: number;
  /** 최소 신뢰도 점수 (이하는 무시, 기본: 50) */
  minConfidence: number;
}

const DEFAULT_CONFIG: TransferDetectionConfig = {
  maxTimeDiffMs: 24 * 60 * 60 * 1000, // 24시간
  minAmount: 10000,
  minConfidence: 50,
};

/**
 * 이체 후보 신뢰도 계산
 *
 * 기준:
 * - 동일 금액: 필수 (불일치 시 0점)
 * - 시간 차이: 1시간 이내 100점, 24시간까지 선형 감소
 * - 동일 owner: +20점
 * - 은행 이름 매칭: +10점
 */
function calculateConfidence(
  withdrawal: Transaction,
  deposit: Transaction,
  timeDiffMs: number,
  config: TransferDetectionConfig
): number {
  // 금액 불일치 시 0점
  if (withdrawal.amount !== deposit.amount) {
    return 0;
  }

  // 시간 차이 점수 (1시간 이내 100점, 24시간 0점)
  const oneHour = 60 * 60 * 1000;
  let timeScore: number;

  if (timeDiffMs <= oneHour) {
    timeScore = 100;
  } else {
    timeScore = Math.max(
      0,
      100 - ((timeDiffMs - oneHour) / (config.maxTimeDiffMs - oneHour)) * 100
    );
  }

  // 보너스 점수
  let bonus = 0;

  // 동일 owner
  if (withdrawal.owner === deposit.owner) {
    bonus += 20;
  }

  // 총 점수 (최대 100)
  return Math.min(100, Math.round(timeScore * 0.8 + bonus));
}

/**
 * 거래 목록에서 이체 후보 탐지
 */
export function detectTransferCandidates(
  transactions: Transaction[],
  config: Partial<TransferDetectionConfig> = {}
): TransferCandidate[] {
  const mergedConfig = { ...DEFAULT_CONFIG, ...config };
  const candidates: TransferCandidate[] = [];

  // 출금(지출)과 입금(소득) 분리
  const withdrawals = transactions.filter(
    (t) =>
      t.transaction_type === 'expense' &&
      t.amount >= mergedConfig.minAmount &&
      !t.is_ignored &&
      t.flow_type !== 'TRANSFER'
  );

  const deposits = transactions.filter(
    (t) =>
      t.transaction_type === 'income' &&
      t.amount >= mergedConfig.minAmount &&
      !t.is_ignored &&
      t.flow_type !== 'TRANSFER'
  );

  // 각 출금에 대해 매칭되는 입금 찾기
  for (const withdrawal of withdrawals) {
    const withdrawalTime = new Date(withdrawal.transaction_date).getTime();

    for (const deposit of deposits) {
      // 금액 일치 확인
      if (withdrawal.amount !== deposit.amount) {
        continue;
      }

      // 시간 차이 확인
      const depositTime = new Date(deposit.transaction_date).getTime();
      const timeDiffMs = Math.abs(depositTime - withdrawalTime);

      if (timeDiffMs > mergedConfig.maxTimeDiffMs) {
        continue;
      }

      // 신뢰도 계산
      const confidence = calculateConfidence(
        withdrawal,
        deposit,
        timeDiffMs,
        mergedConfig
      );

      if (confidence >= mergedConfig.minConfidence) {
        candidates.push({
          withdrawal,
          deposit,
          timeDiffMs,
          confidence,
        });
      }
    }
  }

  // 신뢰도 높은 순으로 정렬
  candidates.sort((a, b) => b.confidence - a.confidence);

  return candidates;
}

/**
 * 이체 쌍으로 거래 연결 (DB 업데이트)
 */
export async function linkTransferPair(
  withdrawalId: string,
  depositId: string
): Promise<{ success: boolean; transferGroupKey?: string; error?: string }> {
  // 새 transfer_group_key 생성
  const transferGroupKey = crypto.randomUUID();

  // 두 거래를 같은 그룹으로 연결
  const { error } = await supabase
    .from('transactions')
    .update({
      flow_type: 'TRANSFER',
      is_ignored: true,
      transfer_group_key: transferGroupKey,
    })
    .in('id', [withdrawalId, depositId]);

  if (error) {
    console.error('Failed to link transfer pair:', error);
    return { success: false, error: error.message };
  }

  return { success: true, transferGroupKey };
}

/**
 * 이체 연결 해제 (개별 거래로 복원)
 */
export async function unlinkTransferPair(
  transferGroupKey: string
): Promise<{ success: boolean; error?: string }> {
  // 먼저 해당 그룹의 거래 조회
  const { data: transactions, error: fetchError } = await supabase
    .from('transactions')
    .select('id, transaction_type')
    .eq('transfer_group_key', transferGroupKey);

  if (fetchError) {
    console.error('Failed to fetch transfer pair:', fetchError);
    return { success: false, error: fetchError.message };
  }

  if (!transactions || transactions.length === 0) {
    return { success: false, error: '이체 쌍을 찾을 수 없습니다.' };
  }

  // 각 거래를 원래 flow_type으로 복원
  for (const tx of transactions) {
    const originalFlowType =
      tx.transaction_type === 'expense' ? 'EXPENSE' : 'INCOME';

    const { error } = await supabase
      .from('transactions')
      .update({
        flow_type: originalFlowType,
        is_ignored: false,
        transfer_group_key: null,
      })
      .eq('id', tx.id);

    if (error) {
      console.error('Failed to unlink transaction:', error);
      return { success: false, error: error.message };
    }
  }

  return { success: true };
}

/**
 * 특정 기간의 거래에서 이체 후보 조회
 */
export async function findTransferCandidatesInPeriod(
  owner: Owner,
  startDate: string,
  endDate: string,
  config: Partial<TransferDetectionConfig> = {}
): Promise<{ success: boolean; candidates?: TransferCandidate[]; error?: string }> {
  // 해당 기간의 거래 조회
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('owner', owner)
    .eq('is_deleted', false)
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate)
    .is('transfer_group_key', null);

  if (error) {
    console.error('Failed to fetch transactions:', error);
    return { success: false, error: error.message };
  }

  const candidates = detectTransferCandidates(
    (data || []) as Transaction[],
    config
  );

  return { success: true, candidates };
}

/**
 * 자동 이체 감지 및 연결
 */
export async function autoLinkTransfers(
  owner: Owner,
  startDate: string,
  endDate: string,
  config: Partial<TransferDetectionConfig> = {}
): Promise<{
  success: boolean;
  linkedCount: number;
  candidates?: TransferCandidate[];
  error?: string;
}> {
  const result = await findTransferCandidatesInPeriod(
    owner,
    startDate,
    endDate,
    config
  );

  if (!result.success || !result.candidates) {
    return { success: false, linkedCount: 0, error: result.error };
  }

  // 이미 사용된 거래 ID 추적 (중복 연결 방지)
  const usedIds = new Set<string>();
  let linkedCount = 0;
  const linkedCandidates: TransferCandidate[] = [];

  for (const candidate of result.candidates) {
    // 이미 사용된 거래는 스킵
    if (
      usedIds.has(candidate.withdrawal.id) ||
      usedIds.has(candidate.deposit.id)
    ) {
      continue;
    }

    // 높은 신뢰도 (80 이상)만 자동 연결
    if (candidate.confidence >= 80) {
      const linkResult = await linkTransferPair(
        candidate.withdrawal.id,
        candidate.deposit.id
      );

      if (linkResult.success) {
        usedIds.add(candidate.withdrawal.id);
        usedIds.add(candidate.deposit.id);
        linkedCandidates.push(candidate);
        linkedCount++;
      }
    }
  }

  return {
    success: true,
    linkedCount,
    candidates: linkedCandidates,
  };
}
