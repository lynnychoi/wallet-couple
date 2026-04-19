/**
 * GET  /api/missing-uploads  - 부족한 내역 목록 조회
 * POST /api/missing-uploads  - 월별 또는 source_type 전체 무시
 */

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import type { Owner } from '@/types';

interface MissingUploadItem {
  owner: Owner;
  source_type: string;
  billing_month: string; // 'YYYY-MM'
}

interface DismissRequest {
  owner: Owner;
  source_type: string;
  billing_month?: string | null; // null이면 전체 source_type 무시
}

/** YYYY-MM 형식으로 변환 */
function toYearMonth(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/** 두 YYYY-MM 사이 모든 달 목록 (포함) */
function monthsBetween(from: string, to: string): string[] {
  const months: string[] = [];
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);

  let y = fy, m = fm;
  while (y < ty || (y === ty && m <= tm)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return months;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const ownerParam = searchParams.get('owner') as Owner | null;

    // 현재 달 (이번 달은 아직 진행 중이므로 제외)
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // 1. owner × source_type별 최소/최대 거래 날짜 조회
    let txQuery = supabase
      .from('transactions')
      .select('owner, source_type, transaction_date')
      .eq('is_deleted', false)
      .not('source_type', 'is', null);

    if (ownerParam) {
      txQuery = txQuery.eq('owner', ownerParam);
    }

    const { data: txData, error: txError } = await txQuery;
    if (txError) throw txError;

    // owner × source_type별 min/max 달 계산
    const rangeMap = new Map<string, { min: string; max: string }>();
    for (const row of txData ?? []) {
      const key = `${row.owner}|${row.source_type}`;
      const month = toYearMonth(row.transaction_date);
      const existing = rangeMap.get(key);
      if (!existing) {
        rangeMap.set(key, { min: month, max: month });
      } else {
        if (month < existing.min) existing.min = month;
        if (month > existing.max) existing.max = month;
      }
    }

    // 2. 실제 업로드된 달 목록
    const uploadedMap = new Map<string, Set<string>>();
    for (const row of txData ?? []) {
      const key = `${row.owner}|${row.source_type}`;
      const month = toYearMonth(row.transaction_date);
      if (!uploadedMap.has(key)) uploadedMap.set(key, new Set());
      uploadedMap.get(key)!.add(month);
    }

    // 3. 무시 목록 조회
    let dismissQuery = supabase
      .from('dismissed_missing_uploads')
      .select('owner, source_type, billing_month');

    if (ownerParam) {
      dismissQuery = dismissQuery.eq('owner', ownerParam);
    }

    const { data: dismissData } = await dismissQuery;

    // source_type 전체 무시된 것 (billing_month IS NULL)
    const dismissedSourceTypes = new Set<string>();
    // 월별 무시된 것
    const dismissedMonths = new Set<string>();

    for (const d of dismissData ?? []) {
      if (!d.billing_month) {
        dismissedSourceTypes.add(`${d.owner}|${d.source_type}`);
      } else {
        dismissedMonths.add(`${d.owner}|${d.source_type}|${d.billing_month}`);
      }
    }

    // 4. 갭 찾기
    const missing: MissingUploadItem[] = [];

    for (const [key, range] of rangeMap) {
      const [owner, source_type] = key.split('|') as [Owner, string];

      // 전체 source_type 무시된 경우 스킵
      if (dismissedSourceTypes.has(key)) continue;

      const uploaded = uploadedMap.get(key) ?? new Set<string>();
      const allMonths = monthsBetween(range.min, range.max);

      for (const month of allMonths) {
        // 현재 달 이상은 제외
        if (month >= currentMonth) continue;
        // 이미 업로드된 달은 제외
        if (uploaded.has(month)) continue;
        // 무시된 달 제외
        if (dismissedMonths.has(`${key}|${month}`)) continue;

        missing.push({ owner, source_type, billing_month: month });
      }
    }

    // owner → source_type → months 정렬 (최신 달 먼저)
    missing.sort((a, b) => {
      if (a.owner !== b.owner) return a.owner.localeCompare(b.owner);
      if (a.source_type !== b.source_type) return a.source_type.localeCompare(b.source_type);
      return b.billing_month.localeCompare(a.billing_month);
    });

    return NextResponse.json({ success: true, data: missing });
  } catch (error) {
    console.error('[missing-uploads] GET 실패:', error);
    return NextResponse.json({ success: false, error: String(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body: DismissRequest = await request.json();
    const { owner, source_type, billing_month } = body;

    if (!owner || !source_type) {
      return NextResponse.json({ success: false, error: 'owner, source_type 필수' }, { status: 400 });
    }

    // NULL billing_month 포함 UNIQUE 충돌 시 무시 (이미 무시된 항목)
    const { error } = await supabase
      .from('dismissed_missing_uploads')
      .insert({
        owner,
        source_type,
        billing_month: billing_month ?? null,
        dismissed_at: new Date().toISOString(),
      });

    // 중복(23505) 오류는 정상 케이스 (이미 무시됨)
    if (error && !error.code?.startsWith('23505') && !error.message?.includes('duplicate')) {
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[missing-uploads] POST 실패:', error);
    return NextResponse.json({ success: false, error: String(error) }, { status: 500 });
  }
}
