/**
 * Owner source fingerprints repository
 * 카드번호/계좌번호 식별자를 기반으로 owner 불일치를 감지합니다.
 */

import { supabase } from '@/lib/supabase/client';
import type { Owner, SourceType } from '@/types';

/**
 * 식별자를 SHA-256 해시로 변환 (마지막 4자리 기준)
 */
export async function hashIdentifier(identifier: string): Promise<string> {
  const last4 = identifier.replace(/\D/g, '').slice(-4) || identifier.slice(-4);
  const encoder = new TextEncoder();
  const data = encoder.encode(last4);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 식별자를 마스킹 (****XXXX 형식)
 */
export function maskIdentifier(identifier: string): string {
  const digits = identifier.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `****${digits.slice(-4)}`;
  }
  // 숫자가 4자리 미만이면 원본 뒤 4자
  const last4 = identifier.slice(-4);
  return `****${last4}`;
}

/**
 * 식별자 기반 owner 불일치 체크
 * 이전에 저장된 fingerprint와 현재 owner를 비교
 */
export async function checkOwnerFingerprints(
  identifiers: string[],
  sourceType: SourceType,
  currentOwner: Owner
): Promise<{ mismatchOwner: Owner; identifierDisplay: string } | null> {
  if (identifiers.length === 0) return null;

  // 모든 식별자에 대해 해시 계산
  const hashes = await Promise.all(identifiers.map(id => hashIdentifier(id)));

  const { data, error } = await supabase
    .from('owner_source_fingerprints')
    .select('identifier_hash, identifier_display, owner, upload_count')
    .eq('source_type', sourceType)
    .in('identifier_hash', hashes);

  if (error || !data || data.length === 0) return null;

  // 가장 많이 업로드된 fingerprint 기준으로 판단
  const sorted = [...data].sort((a, b) => b.upload_count - a.upload_count);
  const top = sorted[0];

  if (top.owner !== currentOwner) {
    return {
      mismatchOwner: top.owner as Owner,
      identifierDisplay: top.identifier_display,
    };
  }

  return null;
}

/**
 * source_type 기반 fallback owner 체크
 * 식별자가 없는 소스(삼성카드, 우리은행 등)에 대해
 * uploaded_files 테이블의 최근 업로드 이력으로 판단
 */
export async function checkSourceTypeOwner(
  sourceType: SourceType,
  currentOwner: Owner
): Promise<Owner | null> {
  const { data, error } = await supabase
    .from('uploaded_files')
    .select('owner')
    .eq('source_type', sourceType)
    .order('created_at', { ascending: false })
    .limit(5);

  if (error || !data || data.length === 0) return null;

  // 최근 5건 중 가장 많은 owner
  const ownerCounts = new Map<string, number>();
  for (const row of data) {
    const count = ownerCounts.get(row.owner) || 0;
    ownerCounts.set(row.owner, count + 1);
  }

  let topOwner: string | null = null;
  let topCount = 0;
  for (const [owner, count] of ownerCounts) {
    if (count > topCount) {
      topOwner = owner;
      topCount = count;
    }
  }

  if (topOwner && topOwner !== currentOwner && topCount >= 3) {
    return topOwner as Owner;
  }

  return null;
}

/**
 * 업로드 성공 후 fingerprint 저장 (select → update/insert)
 */
export async function storeOwnerFingerprints(
  identifiers: string[],
  sourceType: SourceType,
  owner: Owner
): Promise<void> {
  if (identifiers.length === 0) return;

  for (const identifier of identifiers) {
    const hash = await hashIdentifier(identifier);
    const display = maskIdentifier(identifier);

    // 기존 레코드 확인
    const { data: existing } = await supabase
      .from('owner_source_fingerprints')
      .select('id, upload_count')
      .eq('identifier_hash', hash)
      .eq('source_type', sourceType)
      .single();

    if (existing) {
      // 기존 레코드 → count 증가 + owner 갱신
      await supabase
        .from('owner_source_fingerprints')
        .update({
          owner,
          upload_count: existing.upload_count + 1,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);
    } else {
      // 새 레코드 삽입
      await supabase
        .from('owner_source_fingerprints')
        .insert({
          identifier_hash: hash,
          identifier_display: display,
          source_type: sourceType,
          owner,
          upload_count: 1,
        });
    }
  }
}
