/**
 * PATCH /api/transactions/bulk
 * 여러 거래의 카테고리 또는 이용처명 일괄 수정
 */

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import { extractPattern } from '@/lib/classifier';
import type { Category, Owner } from '@/types';

interface BulkUpdateRequest {
  ids: string[];
  category?: Category;
  merchant_name?: string;
  is_deleted?: boolean;
  owner?: Owner; // 매핑 저장 시 owner 포함
  // 이용처명 매핑 저장 관련
  save_mapping?: boolean;
  save_category_mapping?: boolean;
  original_merchant?: string;
}

interface BulkUpdateResponse {
  success: boolean;
  updated: number;
  mappingId?: string;
  error?: string;
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const body: BulkUpdateRequest = await request.json();
    const {
      ids,
      category,
      merchant_name,
      is_deleted,
      owner,
      original_merchant,
    } = body;

    if (!ids || ids.length === 0) {
      return NextResponse.json(
        { success: false, error: 'ids 배열이 필요합니다.', updated: 0 },
        { status: 400 }
      );
    }

    if (!category && !merchant_name && is_deleted === undefined) {
      return NextResponse.json(
        { success: false, error: 'category, merchant_name 또는 is_deleted가 필요합니다.', updated: 0 },
        { status: 400 }
      );
    }

    // 1. 업데이트 전 이전 값 조회 (히스토리용) — owner 필터 추가
    let previousQuery = supabase
      .from('transactions')
      .select('id, category, merchant_name, owner')
      .in('id', ids);

    if (owner) {
      previousQuery = previousQuery.eq('owner', owner);
    }

    const { data: previousData } = await previousQuery;

    // 업데이트할 필드 구성
    const updateData: Record<string, string | boolean | null> = {};
    if (category) {
      updateData.category = category;
    }
    if (merchant_name) {
      updateData.merchant_name = merchant_name;
    }
    if (is_deleted !== undefined) {
      updateData.is_deleted = is_deleted;
      // 삭제 시 deleted_reason='manual' 설정, 복원 시 null로 초기화
      updateData.deleted_reason = is_deleted ? 'manual' : null;
    }

    // 2. 일괄 업데이트 — owner 필터 추가
    let updateQuery = supabase
      .from('transactions')
      .update(updateData)
      .in('id', ids);

    if (owner) {
      updateQuery = updateQuery.eq('owner', owner);
    }

    const { data, error } = await updateQuery.select('id');

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message, updated: 0 },
        { status: 500 }
      );
    }

    // 3. 기존 매핑 조회 + 영향받은 거래 히스토리 연결
    // (매핑 저장은 단건 수정 API에서 이미 처리됨, 여기서는 히스토리만 기록)
    let categoryMappingId: string | undefined;
    let merchantMappingId: string | undefined;

    if (original_merchant) {
      const pattern = extractPattern(original_merchant);

      // 기존 카테고리 매핑 조회 (source_category별 그룹핑)
      if (category && previousData && previousData.length > 0) {
        // 원래 카테고리별로 그룹핑하여 각 매핑의 match_count 증가
        const categoryGroups = new Map<string, number>();
        for (const prev of previousData) {
          const prevCat = prev.category as string;
          categoryGroups.set(prevCat, (categoryGroups.get(prevCat) || 0) + 1);
        }

        for (const [sourceCat, count] of categoryGroups) {
          try {
            let catQuery = supabase
              .from('category_mappings')
              .select('id, match_count')
              .eq('pattern', pattern)
              .eq('source_category', sourceCat);
            catQuery = owner ? catQuery.eq('owner', owner) : catQuery.is('owner', null);

            const { data: existingCat } = await catQuery.maybeSingle();
            if (existingCat) {
              if (!categoryMappingId) categoryMappingId = existingCat.id;
              await supabase
                .from('category_mappings')
                .update({ match_count: existingCat.match_count + count })
                .eq('id', existingCat.id);
            }
          } catch {
            // 매핑 미존재 시 무시
          }
        }
      }

      // 기존 이용처명 매핑 조회
      if (merchant_name) {
        try {
          let merchQuery = supabase
            .from('merchant_name_mappings')
            .select('id, match_count')
            .eq('original_pattern', pattern);
          merchQuery = owner ? merchQuery.eq('owner', owner) : merchQuery.is('owner', null);

          const { data: existingMerch } = await merchQuery.single();
          if (existingMerch) {
            merchantMappingId = existingMerch.id;
            // match_count 증가
            await supabase
              .from('merchant_name_mappings')
              .update({ match_count: existingMerch.match_count + (data?.length || 0) })
              .eq('id', existingMerch.id);
          }
        } catch {
          // 매핑 미존재 시 무시
        }
      }
    }

    // 4. 히스토리에 영향받은 트랜잭션 기록 (매핑별로 mapping_apply)
    const hasMappingLink = categoryMappingId || merchantMappingId;
    if (hasMappingLink && previousData && previousData.length > 0) {
      try {
        const historyRecords: Record<string, unknown>[] = [];

        for (const prev of previousData) {
          // 카테고리 매핑 히스토리
          if (categoryMappingId) {
            historyRecords.push({
              action_type: 'mapping_apply',
              entity_type: 'transaction',
              entity_id: prev.id,
              description: `카테고리 변경: ${prev.category} → ${category}`,
              previous_data: { category: prev.category, merchant_name: prev.merchant_name },
              new_data: { category: category || prev.category, merchant_name: merchant_name || prev.merchant_name },
              mapping_id: categoryMappingId,
              owner: prev.owner || owner || null,
            });
          }
          // 이용처명 매핑 히스토리
          if (merchantMappingId) {
            historyRecords.push({
              action_type: 'mapping_apply',
              entity_type: 'transaction',
              entity_id: prev.id,
              description: `이용처명 변경: ${prev.merchant_name} → ${merchant_name}`,
              previous_data: { category: prev.category, merchant_name: prev.merchant_name },
              new_data: { category: category || prev.category, merchant_name: merchant_name || prev.merchant_name },
              mapping_id: merchantMappingId,
              owner: prev.owner || owner || null,
            });
          }
        }

        if (historyRecords.length > 0) {
          const { error: historyError } = await supabase.from('action_history').insert(historyRecords);
          if (historyError) {
            console.error('[히스토리 저장 실패]', historyError.message, historyError.details);
          } else {
            console.log(`[히스토리 저장] ${historyRecords.length}건의 변경 기록 저장`);
          }
        }
      } catch (historyError) {
        console.error('히스토리 저장 예외:', historyError);
      }
    }

    // 5. mappingId 없는 일반 bulk 변경 시에도 히스토리 기록
    if (!hasMappingLink && previousData && previousData.length > 0) {
      try {
        const actionType = is_deleted === true ? 'bulk_delete' : 'bulk_update';
        const description = is_deleted === true
          ? `${previousData.length}건 일괄 삭제`
          : category
            ? `${previousData.length}건 카테고리 → ${category}`
            : merchant_name
              ? `${previousData.length}건 이용처명 → ${merchant_name}`
              : `${previousData.length}건 일괄 수정`;

        await supabase.from('action_history').insert({
          action_type: actionType,
          entity_type: 'transactions',
          description,
          previous_data: previousData,
          new_data: updateData,
          affected_ids: previousData.map((p) => p.id),
          owner: owner || previousData[0]?.owner || null,
        });
      } catch (historyError) {
        console.error('일반 bulk 히스토리 저장 예외:', historyError);
      }
    }

    const response: BulkUpdateResponse = {
      success: true,
      updated: data?.length || 0,
      mappingId: categoryMappingId || merchantMappingId,
    };

    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json(
      { success: false, error: String(err), updated: 0 },
      { status: 500 }
    );
  }
}
