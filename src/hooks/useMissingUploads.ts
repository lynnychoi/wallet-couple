/**
 * 부족한 업로드 내역 조회 및 무시 처리 훅
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Owner } from '@/types';

export interface MissingUploadItem {
  owner: Owner;
  source_type: string;
  billing_month: string; // 'YYYY-MM'
}

export interface MissingUploadGroup {
  owner: Owner;
  source_type: string;
  months: string[]; // 최신 순 정렬
}

async function fetchMissingUploads(owner?: Owner | null): Promise<MissingUploadItem[]> {
  const params = owner ? `?owner=${owner}` : '';
  const res = await fetch(`/api/missing-uploads${params}`);
  if (!res.ok) throw new Error('부족한 내역 조회 실패');
  const json = await res.json();
  return json.data ?? [];
}

async function dismissMissingUpload(params: {
  owner: Owner;
  source_type: string;
  billing_month?: string | null;
}): Promise<void> {
  const res = await fetch('/api/missing-uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('무시 처리 실패');
}

/** MissingUploadItem[] → MissingUploadGroup[]으로 그룹핑 */
export function groupMissingUploads(items: MissingUploadItem[]): MissingUploadGroup[] {
  const map = new Map<string, MissingUploadGroup>();

  for (const item of items) {
    const key = `${item.owner}|${item.source_type}`;
    if (!map.has(key)) {
      map.set(key, { owner: item.owner, source_type: item.source_type, months: [] });
    }
    map.get(key)!.months.push(item.billing_month);
  }

  return Array.from(map.values());
}

export function useMissingUploads(owner?: Owner | null) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['missingUploads', owner ?? 'all'],
    queryFn: () => fetchMissingUploads(owner),
    staleTime: 5 * 60 * 1000, // 5분
  });

  const dismissMutation = useMutation({
    mutationFn: dismissMissingUpload,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['missingUploads'] });
    },
  });

  return {
    items: query.data ?? [],
    groups: groupMissingUploads(query.data ?? []),
    isLoading: query.isLoading,
    dismiss: dismissMutation.mutate,
    dismissAll: (owner: Owner, source_type: string) =>
      dismissMutation.mutate({ owner, source_type, billing_month: null }),
  };
}
