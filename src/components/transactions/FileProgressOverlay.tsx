/**
 * 파일 업로드 진행 상황 오버레이
 * FileUploader에서 분리된 프레젠테이션 컴포넌트
 */

'use client';

import { Loader2, CheckCircle2, AlertCircle, FileSpreadsheet, X } from 'lucide-react';

/** 파일 처리 상태 */
export type FileStatus = 'pending' | 'uploading' | 'parsing' | 'classifying' | 'saving' | 'completed' | 'error';

export interface FileProgress {
  name: string;
  displayName: string;
  status: FileStatus;
  classifyProgress?: {
    current: number;
    total: number;
  };
  result?: {
    sourceType: string;
    inserted: number;
    duplicates: number;
    fileId?: string;
  };
  error?: string;
  error_code?: string;
}

interface FileProgressOverlayProps {
  fileProgresses: FileProgress[];
  currentIndex: number;
  isCancelling: boolean;
  isVestmailProcessing: boolean;
  vestmailStage: 'waiting' | 'parsing' | 'classifying' | 'saving';
  onCancel: () => void;
}

/** 상태별 텍스트 */
function getStatusText(
  file: FileProgress,
  isVestmailProcessing: boolean,
  vestmailStage: string
): string {
  // VestMail 처리 중인 경우 단계별 메시지 표시
  if (isVestmailProcessing && file.status === 'uploading' &&
      file.displayName?.includes('보안메일')) {
    switch (vestmailStage) {
      case 'waiting':
        return '새 탭에서 비밀번호 입력 후 "데이터 가져오기" 버튼을 클릭하세요';
      case 'parsing':
        return '데이터 파싱 중...';
      case 'classifying':
        return 'AI 카테고리 분석 중...';
      case 'saving':
        return '저장 중...';
      default:
        return '처리 중...';
    }
  }

  switch (file.status) {
    case 'uploading':
      return '업로드 중...';
    case 'parsing':
      return '파일 분석 중...';
    case 'classifying':
      if (file.classifyProgress) {
        return `AI 분류 중 (${file.classifyProgress.current}/${file.classifyProgress.total})`;
      }
      return 'AI 분류 중...';
    case 'saving':
      return '저장 중...';
    case 'completed':
      return '완료';
    case 'error':
      return '실패';
    default:
      return '대기 중';
  }
}

/** AI 분류 진행률 계산 */
function getClassifyProgress(file: FileProgress): number {
  if (file.status !== 'classifying' || !file.classifyProgress) return 0;
  if (file.classifyProgress.total === 0) return 0;
  return (file.classifyProgress.current / file.classifyProgress.total) * 100;
}

export function FileProgressOverlay({
  fileProgresses,
  currentIndex,
  isCancelling,
  isVestmailProcessing,
  vestmailStage,
  onCancel,
}: FileProgressOverlayProps) {
  const currentFile = fileProgresses[currentIndex];
  const totalFiles = fileProgresses.length;

  if (!currentFile) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-6 w-[320px] shadow-xl">
        {/* 진행률 표시 */}
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-slate-500">파일 처리 중</span>
          <span className="text-sm font-bold text-brand-primary">
            {currentIndex + 1} / {totalFiles}
          </span>
        </div>

        {/* 파일 프로그레스 바 */}
        <div className="h-2 bg-slate-100 rounded-full mb-2 overflow-hidden">
          <div
            className="h-full bg-brand-primary transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / totalFiles) * 100}%` }}
          />
        </div>

        {/* AI 분류 진행률 바 (분류 중일 때만 표시) */}
        {currentFile.status === 'classifying' && currentFile.classifyProgress && (
          <div className="mb-4">
            <div className="h-1.5 bg-amber-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-200"
                style={{ width: `${getClassifyProgress(currentFile)}%` }}
              />
            </div>
          </div>
        )}

        {/* 현재 파일 상태 */}
        <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
          {currentFile.status === 'completed' ? (
            <CheckCircle2 className="w-8 h-8 text-emerald-500 shrink-0" />
          ) : currentFile.status === 'error' ? (
            <AlertCircle className="w-8 h-8 text-red-500 shrink-0" />
          ) : (
            <div className="relative">
              <FileSpreadsheet className="w-8 h-8 text-slate-400 shrink-0" />
              <Loader2 className="w-4 h-4 text-brand-primary animate-spin absolute -bottom-1 -right-1" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900 truncate">
              {currentFile.displayName}
            </p>
            <p className="text-xs text-slate-500">
              {getStatusText(currentFile, isVestmailProcessing, vestmailStage)}
            </p>
          </div>
        </div>

        {/* 완료된 파일 목록 */}
        {currentIndex > 0 && (
          <div className="mt-4 max-h-32 overflow-y-auto">
            {fileProgresses.slice(0, currentIndex).map((fp, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 py-1.5 text-xs text-slate-500"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span className="truncate">{fp.displayName}</span>
                {fp.result && (
                  <span className="ml-auto shrink-0 font-medium text-slate-700">
                    +{fp.result.inserted}건
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 취소 버튼 */}
        <button
          onClick={onCancel}
          disabled={isCancelling}
          className="mt-4 w-full py-2.5 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isCancelling ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              취소 중...
            </>
          ) : (
            <>
              <X className="w-4 h-4" />
              업로드 취소
            </>
          )}
        </button>
      </div>
    </div>
  );
}

interface ResultToastProps {
  show: boolean;
  isError: boolean;
  message: string;
}

export function ResultToast({ show, isError, message }: ResultToastProps) {
  if (!show) return null;

  return (
    <div
      className={`fixed bottom-28 left-1/2 -translate-x-1/2 px-5 py-3 rounded-xl shadow-lg flex items-center gap-2 z-50 ${
        isError ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-5 h-5" />
      ) : (
        <CheckCircle2 className="w-5 h-5" />
      )}
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}
