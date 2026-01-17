/**
 * POST /api/rules/preview - 룰 적용 미리보기
 *
 * 거래 목록에 룰을 적용했을 때의 결과를 미리 확인
 * DB에는 아무 변경도 하지 않음
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  previewRuleApplication,
  previewSingleRule,
  getRules,
} from '@/lib/rules';
import type { BankRule, Owner, ParsedTransaction, SourceType } from '@/types';

interface PreviewRequest {
  /** 미리보기 대상 거래 목록 */
  transactions: ParsedTransaction[];
  /** 소유자 */
  owner: Owner;
  /** 소스 타입 (선택) */
  sourceType?: SourceType;
  /** 특정 룰만 미리보기 (선택) - 없으면 모든 활성 룰 적용 */
  rule?: BankRule;
  /** 기존 룰 ID로 미리보기 (선택) */
  ruleId?: string;
}

/**
 * POST /api/rules/preview
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json() as PreviewRequest;

    const { transactions, owner, sourceType, rule, ruleId } = body;

    if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
      return NextResponse.json(
        { success: false, error: '거래 목록이 필요합니다.' },
        { status: 400 }
      );
    }

    if (!owner) {
      return NextResponse.json(
        { success: false, error: 'owner가 필요합니다.' },
        { status: 400 }
      );
    }

    // 특정 룰 미리보기
    if (rule) {
      const result = await previewSingleRule(transactions, rule, sourceType);

      return NextResponse.json({
        success: true,
        data: {
          matchedCount: result.matched.length,
          notMatchedCount: result.notMatched.length,
          matched: result.matched,
          notMatched: result.notMatched,
        },
      });
    }

    // 모든 활성 룰 적용 미리보기
    const rulesResult = await getRules(owner, {
      enabledOnly: true,
      sourceType,
    });

    if (!rulesResult.success) {
      return NextResponse.json(
        { success: false, error: rulesResult.error },
        { status: 500 }
      );
    }

    const previewResults = await previewRuleApplication(
      transactions,
      rulesResult.data || [],
      sourceType
    );

    // 통계 계산
    const stats = {
      totalTransactions: previewResults.length,
      ignoredCount: previewResults.filter(r => r.isIgnored).length,
      ruleAppliedCount: previewResults.filter(r => r.appliedRules.length > 0).length,
      changedFields: {
        flow_type: previewResults.filter(r => r.changedFields.includes('flow_type')).length,
        category: previewResults.filter(r => r.changedFields.includes('category')).length,
        merchant_name: previewResults.filter(r => r.changedFields.includes('merchant_name')).length,
        is_ignored: previewResults.filter(r => r.changedFields.includes('is_ignored')).length,
      },
    };

    return NextResponse.json({
      success: true,
      data: {
        results: previewResults.map((r) => ({
          transaction: r.transaction,
          appliedRules: r.appliedRules.map((rule) => ({
            id: rule.id,
            name: rule.name,
          })),
          isIgnored: r.isIgnored,
          finalFlowType: r.finalFlowType,
          finalCategory: r.finalCategory,
          finalMerchantName: r.finalMerchantName,
          changedFields: r.changedFields,
        })),
        stats,
      },
    });
  } catch (error) {
    console.error('POST /api/rules/preview error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
