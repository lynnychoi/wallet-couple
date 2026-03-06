/**
 * 업로드된 파일 관리 훅
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UploadedFile } from '@/lib/supabase/queries';
import type { Owner } from '@/types';

/** 초기화 옵션 */
export interface ResetOptions {
  /** 사용자 커스텀 설정 유지 여부 */
  preserveCustomizations: boolean;
  /** 지정 시 해당 owner의 데이터/설정은 유지 */
  preserveOwner?: Owner;
}

interface FilesResponse {
  success: boolean;
  data?: UploadedFile[];
  error?: string;
}

interface DeleteResponse {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * 업로드된 파일 목록 조회
 * @param owner - 지정 시 해당 owner의 파일만 조회
 */
export function useUploadedFiles(owner?: Owner) {
  return useQuery<UploadedFile[]>({
    queryKey: ['uploadedFiles', owner],
    queryFn: async () => {
      const url = owner ? `/api/files?owner=${owner}` : '/api/files';
      const res = await fetch(url);
      const data: FilesResponse = await res.json();
      if (!data.success) {
        throw new Error(data.error || '파일 목록 조회 실패');
      }
      return data.data || [];
    },
  });
}

/**
 * 개별 파일 삭제
 * @param owner - 지정 시 해당 owner의 파일만 삭제 가능
 */
export function useDeleteFile(owner?: Owner) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (fileId: string) => {
      const url = owner
        ? `/api/files/${fileId}?owner=${owner}`
        : `/api/files/${fileId}`;
      const res = await fetch(url, {
        method: 'DELETE',
      });
      const data: DeleteResponse = await res.json();
      if (!data.success) {
        throw new Error(data.error || '파일 삭제 실패');
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['uploadedFiles'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['billing-comparison'] });
    },
  });
}

/**
 * 모든 파일 삭제 (전체 초기화)
 * @param preserveMappings - true인 경우 이름/카테고리 매핑 유지
 */
export function useDeleteAllFiles() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (preserveMappings: boolean = false) => {
      const url = preserveMappings
        ? '/api/files?preserveMappings=true'
        : '/api/files';
      const res = await fetch(url, {
        method: 'DELETE',
      });
      const data: DeleteResponse = await res.json();
      if (!data.success) {
        throw new Error(data.error || '전체 삭제 실패');
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['uploadedFiles'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['billing-comparison'] });
    },
  });
}

/**
 * 전체 초기화 (모든 데이터 삭제)
 * @param options - 초기화 옵션
 *   - preserveCustomizations: true인 경우 사용자 커스텀 설정 유지
 *   - preserveOwner: 지정 시 해당 owner의 데이터/설정은 유지
 */
export function useResetAllData() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (options: ResetOptions) => {
      const params = new URLSearchParams();
      if (options.preserveCustomizations) {
        params.set('preserveCustomizations', 'true');
      }
      if (options.preserveOwner) {
        params.set('preserveOwner', options.preserveOwner);
      }
      const queryString = params.toString();
      const url = queryString ? `/api/reset?${queryString}` : '/api/reset';

      // 30초 타임아웃 설정
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      try {
        const res = await fetch(url, {
          method: 'DELETE',
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!res.ok) {
          throw new Error(`서버 오류: ${res.status}`);
        }

        const data: DeleteResponse = await res.json();
        if (!data.success) {
          throw new Error(data.error || '초기화 실패');
        }
        return data;
      } catch (err) {
        clearTimeout(timeoutId);
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error('요청 시간이 초과되었습니다. 다시 시도해주세요.');
        }
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['uploadedFiles'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['billing-comparison'] });
      queryClient.invalidateQueries({ queryKey: ['amount-threshold'] });
      queryClient.invalidateQueries({ queryKey: ['ignore-patterns'] });
    },
  });
}

interface ManualEntryCountResponse {
  success: boolean;
  data?: { husband: number; wife: number };
  error?: string;
}

/**
 * 직접입력 내역 수 조회
 */
export function useManualEntryCounts() {
  return useQuery<{ husband: number; wife: number }>({
    queryKey: ['manualEntryCounts'],
    queryFn: async () => {
      const res = await fetch('/api/manual-entries/counts');
      const data: ManualEntryCountResponse = await res.json();
      if (!data.success) {
        throw new Error(data.error || '직접입력 내역 수 조회 실패');
      }
      return data.data || { husband: 0, wife: 0 };
    },
  });
}
