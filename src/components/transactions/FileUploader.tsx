/**
 * 파일 업로드 컴포넌트
 * Design System: Apple/Clean Style
 * 비밀번호 보호 파일 지원
 * 스트리밍 진행 상황 표시 및 취소 기능
 */

'use client';

import { useRef, useState, forwardRef, useImperativeHandle, useCallback, useEffect } from 'react';
import { Upload, Loader2, CheckCircle2, AlertCircle, FileSpreadsheet, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import type { Owner, OwnerMismatchWarning } from '@/types';
import { PasswordDialog } from './PasswordDialog';
import { UploadResultPopup } from './UploadResultPopup';
import { OwnerMismatchDialog, type OwnerMismatchDecision } from './OwnerMismatchDialog';
import { useAppContext } from '@/contexts/AppContext';
import { setLastUploadTimestamp } from './TransactionRow';
import { getPasswordPattern, getSourceDisplayName } from '@/lib/upload/filePatterns';
import { readUploadStream } from '@/lib/upload/streaming';
import { clearTrendCache } from '@/lib/cache';
import { isVestmail, injectCallbackScript, parseWooriHtmlTable } from '@/lib/loaders/vestmail';

interface FileUploaderProps {
  owner: Owner;
  onSuccess?: () => void;
  hidden?: boolean;
}

export interface FileUploaderRef {
  trigger: () => void;
  handleFiles: (files: FileList | File[]) => Promise<void>;
}

/** 파일 처리 상태 */
type FileStatus = 'pending' | 'uploading' | 'parsing' | 'classifying' | 'saving' | 'completed' | 'error';

interface FileProgress {
  name: string;
  displayName: string;
  status: FileStatus;
  /** AI 분류 진행 상황 */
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

/** 비밀번호 저장 키 prefix */
const PASSWORD_STORAGE_KEY = 'wallet_card_passwords';

/** 저장된 비밀번호 가져오기 */
function getSavedPasswords(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const stored = localStorage.getItem(PASSWORD_STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

/** 비밀번호 저장하기 */
function savePassword(pattern: string, password: string): void {
  if (typeof window === 'undefined') return;
  try {
    const passwords = getSavedPasswords();
    passwords[pattern] = password;
    localStorage.setItem(PASSWORD_STORAGE_KEY, JSON.stringify(passwords));
  } catch {
    // 저장 실패 무시
  }
}

/** 파일에 대해 저장된 비밀번호 가져오기 */
function getSavedPasswordForFile(fileName: string): string | null {
  const pattern = getPasswordPattern(fileName);
  if (!pattern) return null;
  const passwords = getSavedPasswords();
  return passwords[pattern] || null;
}

export const FileUploader = forwardRef<FileUploaderRef, FileUploaderProps>(
  function FileUploader({ owner, onSuccess, hidden }, ref) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  // 취소를 위한 상태
  const [isCancelling, setIsCancelling] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const createdFileIdsRef = useRef<string[]>([]);

  const fileInfoRef = useRef<Record<string, { displayName?: string; sourceType?: string }>>({});

  // 업로드 결과 팝업 상태
  const [showResultPopup, setShowResultPopup] = useState(false);
  const [resultFileId, setResultFileId] = useState<string | null>(null);
  const [resultDisplayName, setResultDisplayName] = useState<string>('');
  const [resultSourceType, setResultSourceType] = useState<string>('');
  const [popupQueue, setPopupQueue] = useState<string[]>([]);
  const [popupIndex, setPopupIndex] = useState(0);

  const openResultPopupForFile = useCallback((fileId: string) => {
    const info = fileInfoRef.current[fileId];
    setResultFileId(fileId);
    setResultDisplayName(info?.displayName || '업로드 내역');
    setResultSourceType(info?.sourceType || '');
    setShowResultPopup(true);
  }, []);

  // VestMail 브라우저 복호화 상태
  const [isVestmailProcessing, setIsVestmailProcessing] = useState(false);
  const [vestmailStage, setVestmailStage] = useState<'waiting' | 'parsing' | 'classifying' | 'saving'>('waiting');
  const vestmailResolveRef = useRef<((result: { success: boolean; inserted?: number; duplicates?: number; fileId?: string; displayName?: string }) => void) | null>(null);
  const vestmailBlobUrlRef = useRef<string | null>(null);

  // VestMail 메시지 핸들러 ref (팝업 열 때 등록)
  const vestmailMessageHandlerRef = useRef<((event: MessageEvent) => void) | null>(null);

  // Owner 불일치 감지 상태
  const { accountMode, setCurrentUser } = useAppContext();
  const [ownerMismatchWarning, setOwnerMismatchWarning] = useState<OwnerMismatchWarning | null>(null);
  const [showOwnerMismatch, setShowOwnerMismatch] = useState(false);
  const ownerMismatchResolveRef = useRef<((decision: OwnerMismatchDecision) => void) | null>(null);

  /** VestMail 파일 브라우저 복호화 처리 */
  const processVestmailFile = useCallback(async (file: File): Promise<{
    success: boolean;
    inserted?: number;
    duplicates?: number;
    fileId?: string;
    displayName?: string;
  }> => {
    const html = await file.text();

    // 콜백 스크립트 주입
    const origin = window.location.origin;
    console.log('[VestMail] origin:', origin);
    const modifiedHtml = injectCallbackScript(html, origin);

    // Blob URL 생성
    const blob = new Blob([modifiedHtml], { type: 'text/html' });
    const blobUrl = URL.createObjectURL(blob);
    vestmailBlobUrlRef.current = blobUrl;

    return new Promise((resolve) => {
      let resolved = false;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      let checkClosedIntervalId: ReturnType<typeof setInterval> | null = null;

      const cleanup = () => {
        if (timeoutId) clearTimeout(timeoutId);
        if (checkClosedIntervalId) clearInterval(checkClosedIntervalId);
        if (vestmailBlobUrlRef.current) {
          URL.revokeObjectURL(vestmailBlobUrlRef.current);
          vestmailBlobUrlRef.current = null;
        }
        // 메시지 리스너 제거
        if (vestmailMessageHandlerRef.current) {
          window.removeEventListener('message', vestmailMessageHandlerRef.current);
          vestmailMessageHandlerRef.current = null;
        }
        vestmailResolveRef.current = null;
        setIsVestmailProcessing(false);
        setVestmailStage('waiting');
      };

      const finishWithResult = (result: { success: boolean; inserted?: number; duplicates?: number; fileId?: string; displayName?: string }) => {
        if (resolved) return;
        resolved = true;
        cleanup();
        resolve(result);
      };

      vestmailResolveRef.current = finishWithResult;

      // 메시지 핸들러 - 팝업 열기 직전에 등록
      const handleMessage = async (event: MessageEvent) => {
        console.log('[VestMail] 메시지 수신:', event.data?.type);

        if (event.data?.type !== 'VESTMAIL_DECRYPTED') return;
        if (resolved) return;

        // 메시지를 받았으므로 팝업 닫힘 체크 중단
        if (checkClosedIntervalId) {
          clearInterval(checkClosedIntervalId);
          checkClosedIntervalId = null;
        }

        console.log('[VestMail] VESTMAIL_DECRYPTED 수신됨');

        const decryptedHtml = event.data.html;
        if (!decryptedHtml || typeof decryptedHtml !== 'string') {
          console.error('[VestMail] HTML 데이터 없음');
          finishWithResult({ success: false });
          return;
        }

        console.log('[VestMail] HTML 길이:', decryptedHtml.length);

        try {
          // 복호화된 HTML 파싱
          setVestmailStage('parsing');
          console.log('[VestMail] 파싱 시작...');
          const { transactions, totalAmount } = parseWooriHtmlTable(decryptedHtml);
          console.log('[VestMail] 파싱 결과: 거래', transactions.length, '건, 총액', totalAmount);

          if (transactions.length === 0) {
            console.error('[VestMail] 거래 내역 0건 - 파싱 실패');
            finishWithResult({ success: false });
            return;
          }

          // 서버로 전송 (AI 분류 포함)
          setVestmailStage('classifying');
          console.log('[VestMail] AI 분류 및 저장 시작...');
          const response = await fetch('/api/upload-vestmail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              transactions,
              owner,
              fileName: file.name,
              totalAmount,
            }),
          });

          const result = await response.json();
          console.log('[VestMail] 서버 응답:', result);

          if (result.success) {
            if (result.fileId) {
              createdFileIdsRef.current.push(result.fileId);
              fileInfoRef.current[result.fileId] = {
                displayName: result.displayName,
                sourceType: result.sourceType,
              };
            }
            finishWithResult({
              success: true,
              inserted: result.inserted,
              duplicates: result.duplicates,
              fileId: result.fileId,
              displayName: result.displayName,
            });
          } else {
            console.error('[VestMail] 서버 오류:', result.error);
            finishWithResult({ success: false });
          }
        } catch (error) {
          console.error('[VestMail] 처리 오류:', error);
          finishWithResult({ success: false });
        }
      };

      // 메시지 리스너 등록
      vestmailMessageHandlerRef.current = handleMessage;
      window.addEventListener('message', handleMessage);
      console.log('[VestMail] 메시지 리스너 등록됨');

      // 새 창에서 열기
      const popup = window.open(blobUrl, '_blank');
      console.log('[VestMail] 팝업 열림:', !!popup);

      if (!popup) {
        // 팝업 차단
        finishWithResult({ success: false });
        return;
      }

      setIsVestmailProcessing(true);

      // 팝업 창이 닫혔는지 주기적으로 확인
      checkClosedIntervalId = setInterval(() => {
        if (popup.closed && !resolved) {
          console.log('[VestMail] 팝업 닫힘 감지');
          finishWithResult({ success: false });
        }
      }, 1000);

      // 타임아웃 (5분)
      timeoutId = setTimeout(() => {
        if (!resolved) {
          console.log('[VestMail] 타임아웃');
          finishWithResult({ success: false });
        }
      }, 5 * 60 * 1000);
    });
  }, [owner]);

  /** HTML 파일이 VestMail인지 확인 */
  const checkIsVestmail = useCallback(async (file: File): Promise<boolean> => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.html') && !ext.endsWith('.htm')) {
      return false;
    }
    const text = await file.text();
    return isVestmail(text);
  }, []);

  /** 업로드 취소 및 롤백 */
  const handleCancel = async () => {
    setIsCancelling(true);

    // 스트리밍 연결 중단
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // VestMail 처리 중단
    if (vestmailResolveRef.current) {
      vestmailResolveRef.current({ success: false });
    }
    if (vestmailBlobUrlRef.current) {
      URL.revokeObjectURL(vestmailBlobUrlRef.current);
      vestmailBlobUrlRef.current = null;
    }
    setIsVestmailProcessing(false);

    // 생성된 파일들 롤백
    if (createdFileIdsRef.current.length > 0) {
      try {
        await fetch('/api/upload-stream', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileIds: createdFileIdsRef.current }),
        });
      } catch (error) {
        console.error('롤백 실패:', error);
      }
    }

    // 상태 초기화
    setIsProcessing(false);
    setIsCancelling(false);
    setFileProgresses([]);
    createdFileIdsRef.current = [];
    abortControllerRef.current = null;

    // 결과 메시지
    setIsError(true);
    setResultMessage('업로드가 취소되었습니다.');
    setShowResult(true);
    setTimeout(() => {
      setShowResult(false);
    }, 3000);
  };

  /** Owner 불일치 체크 (couple 모드에서만) */
  const checkOwnerMismatch = useCallback(
    async (file: File, password?: string): Promise<OwnerMismatchDecision | null> => {
      if (accountMode !== 'couple') return null;

      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('owner', owner);
        if (password) formData.append('password', password);

        const res = await fetch('/api/upload/check-owner', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();

        if (!data.success || !data.warning) return null;

        // 경고 다이얼로그 표시
        return new Promise<OwnerMismatchDecision>((resolve) => {
          setOwnerMismatchWarning(data.warning);
          ownerMismatchResolveRef.current = resolve;
          setShowOwnerMismatch(true);
        });
      } catch {
        return null; // 체크 실패 시 무시
      }
    },
    [accountMode, owner]
  );

  /** Owner 불일치 다이얼로그 결정 핸들러 */
  const handleOwnerMismatchDecision = useCallback((decision: OwnerMismatchDecision) => {
    setShowOwnerMismatch(false);
    if (ownerMismatchResolveRef.current) {
      ownerMismatchResolveRef.current(decision);
      ownerMismatchResolveRef.current = null;
    }
  }, []);

  /** 단일 파일 스트리밍 처리 */
  const processSingleFileWithStreaming = async (
    file: File,
    fileIndex: number,
    totalFiles: number,
    password?: string
  ): Promise<{
    success?: boolean;
    needPassword?: boolean;
    error_code?: string;
    inserted?: number;
    duplicates?: number;
    fileId?: string;
  }> => {
    const formData = new FormData();
    formData.append('files', file);
    formData.append('owner', owner);
    if (password) {
      formData.append('password', password);
    }

    try {
      const response = await fetch('/api/upload-stream', {
        method: 'POST',
        body: formData,
        signal: abortControllerRef.current?.signal,
      });

      if (!response.ok) {
        throw new Error('업로드 실패');
      }

      let inserted = 0;
      let duplicates = 0;
      let fileId: string | undefined;
      let streamFailure = false;
      let passwordErrorCode: string | null = null;

      const handleStreamEvent = (eventType: string, data: any) => {
        switch (eventType) {
          case 'file_start':
            setCurrentIndex(fileIndex);
            setFileProgresses((prev) =>
              prev.map((p, idx) =>
                idx === fileIndex ? { ...p, status: 'uploading' } : p
              )
            );
            return;

          case 'parsing':
            setFileProgresses((prev) =>
              prev.map((p, idx) =>
                idx === fileIndex ? { ...p, status: 'parsing' } : p
              )
            );
            return;

          case 'classifying_start':
            setFileProgresses((prev) =>
              prev.map((p, idx) =>
                idx === fileIndex
                  ? { ...p, status: 'classifying', classifyProgress: { current: 0, total: data.total } }
                  : p
              )
            );
            return;

          case 'classifying_progress':
            setFileProgresses((prev) =>
              prev.map((p, idx) =>
                idx === fileIndex
                  ? { ...p, classifyProgress: { current: data.current, total: data.total } }
                  : p
              )
            );
            return;

          case 'classifying_complete':
            return;

          case 'saving':
            setFileProgresses((prev) =>
              prev.map((p, idx) =>
                idx === fileIndex ? { ...p, status: 'saving' } : p
              )
            );
            return;

          case 'file_complete':
            if (data.fileId) {
              createdFileIdsRef.current.push(data.fileId);
              fileInfoRef.current[data.fileId] = {
                displayName: data.displayName,
                sourceType: data.sourceType,
              };
              fileId = data.fileId;
            }
            inserted = data.inserted || 0;
            duplicates = data.duplicates || 0;
            setFileProgresses((prev) =>
              prev.map((p, idx) =>
                idx === fileIndex
                  ? {
                      ...p,
                      status: 'completed',
                      displayName: data.displayName || p.displayName,
                      result: {
                        sourceType: data.sourceType,
                        inserted: data.inserted,
                        duplicates: data.duplicates,
                        fileId: data.fileId,
                      },
                    }
                  : p
              )
            );
            return;

          case 'file_error':
            if (data.error_code === 'PASSWORD_REQUIRED' || data.error_code === 'WRONG_PASSWORD') {
              passwordErrorCode = data.error_code;
              throw new Error('password_required');
            }
            // VestMail 브라우저 복호화 필요 에러 - 더 친절한 메시지 표시
            if (data.error_code === 'VESTMAIL_BROWSER_REQUIRED') {
              setFileProgresses((prev) =>
                prev.map((p, idx) =>
                  idx === fileIndex
                    ? { ...p, status: 'error', error: '우리은행 보안메일은 브라우저에서 복호화가 필요합니다. HTML 파일을 다시 업로드해주세요.', error_code: data.error_code }
                    : p
                )
              );
              streamFailure = true;
              throw new Error('stream_error');
            }
            setFileProgresses((prev) =>
              prev.map((p, idx) =>
                idx === fileIndex
                  ? { ...p, status: 'error', error: data.error, error_code: data.error_code }
                  : p
              )
            );
            streamFailure = true;
            throw new Error('stream_error');

          case 'error':
            streamFailure = true;
            throw new Error('stream_error');

          default:
            return;
        }
      };

      try {
        await readUploadStream(response, ({ type, data }) => {
          handleStreamEvent(type, data);
        });
      } catch (streamError) {
        if (passwordErrorCode) {
          return { needPassword: true, error_code: passwordErrorCode };
        }
        if (streamFailure) {
          return { success: false };
        }
        if ((streamError as Error).message === 'password_required') {
          return { needPassword: true, error_code: passwordErrorCode || undefined };
        }
        throw streamError;
      }

      return { success: true, inserted, duplicates, fileId };
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        return { success: false };
      }
      throw error;
    }
  };

  /** 파일 배열 처리 (공통 로직) - 파일별 개별 처리 */
  const processFiles = async (fileArray: File[]) => {
    if (fileArray.length === 0) return;

    // 새 업로드 시작 시 timestamp 저장 (이전 업로드 항목들의 하이라이트 해제)
    setLastUploadTimestamp(Date.now());

    // 초기 상태 설정 (카드사만 표시, 월 정보는 서버 응답 후)
    const initialProgresses: FileProgress[] = fileArray.map((file) => ({
      name: file.name,
      displayName: getSourceDisplayName(file.name),
      status: 'pending',
    }));

    setFileProgresses(initialProgresses);
    setCurrentIndex(0);
    setIsProcessing(true);

    // AbortController 생성
    abortControllerRef.current = new AbortController();
    createdFileIdsRef.current = [];
    fileInfoRef.current = {};

    let totalInserted = 0;
    let totalDuplicates = 0;
    let successFileCount = 0;    // 성공적으로 업로드된 파일 수
    let duplicateFileCount = 0;  // 중복 파일 수 (0건 삽입)
    let hasError = false;
    let cancelled = false;

    // 파일별 비밀번호 저장
    const filePasswords: Map<string, string> = new Map();

    // 파일별 개별 처리
    for (let fileIndex = 0; fileIndex < fileArray.length; fileIndex++) {
      if (cancelled || abortControllerRef.current?.signal.aborted) {
        break;
      }

      const file = fileArray[fileIndex];
      setCurrentIndex(fileIndex);

      // VestMail HTML 파일인지 확인
      const isVestmailFile = await checkIsVestmail(file);

      if (isVestmailFile) {
        // VestMail 브라우저 복호화 플로우
        setFileProgresses((prev) =>
          prev.map((p, idx) =>
            idx === fileIndex
              ? { ...p, displayName: '우리은행 보안메일', status: 'uploading' }
              : p
          )
        );

        const vestmailResult = await processVestmailFile(file);

        if (vestmailResult.success) {
          const inserted = vestmailResult.inserted || 0;
          const duplicates = vestmailResult.duplicates || 0;
          totalInserted += inserted;
          totalDuplicates += duplicates;

          if (inserted > 0) {
            successFileCount++;
          } else {
            duplicateFileCount++;
          }

          setFileProgresses((prev) =>
            prev.map((p, idx) =>
              idx === fileIndex
                ? {
                    ...p,
                    status: 'completed',
                    displayName: vestmailResult.displayName || '우리은행 보안메일',
                    result: {
                      sourceType: '우리은행',
                      inserted,
                      duplicates,
                      fileId: vestmailResult.fileId,
                    },
                  }
                : p
            )
          );
        } else {
          hasError = true;
          setFileProgresses((prev) =>
            prev.map((p, idx) =>
              idx === fileIndex
                ? { ...p, status: 'error', error: '복호화가 취소되었거나 팝업이 차단되었습니다.' }
                : p
            )
          );
        }
        continue; // 다음 파일로
      }

      // 일반 파일 처리
      // 저장된 비밀번호 확인
      let password = getSavedPasswordForFile(file.name);
      const filePattern = getPasswordPattern(file.name);
      if (filePattern && filePasswords.has(filePattern)) {
        password = filePasswords.get(filePattern) || password;
      }

      // Owner 불일치 체크 (couple 모드에서만)
      const ownerDecision = await checkOwnerMismatch(file, password || undefined);
      if (ownerDecision === 'cancel') {
        setFileProgresses((prev) =>
          prev.map((p, idx) =>
            idx === fileIndex ? { ...p, status: 'error', error: '건너뜀' } : p
          )
        );
        continue;
      }
      if (ownerDecision === 'switch' && ownerMismatchWarning) {
        // 감지된 owner로 전환
        setCurrentUser(ownerMismatchWarning.detectedOwner);
      }

      // 첫 시도
      let result = await processSingleFileWithStreaming(
        file,
        fileIndex,
        fileArray.length,
        password || undefined
      );

      // 비밀번호가 필요한 경우 처리 (건너뛰기 전까지 무한 재시도)
      let lastEnteredPassword: string | null = null;

      while (result?.needPassword) {
        // 에러 메시지 설정 (틀린 비밀번호인 경우)
        if (result.error_code === 'WRONG_PASSWORD') {
          setPasswordError('비밀번호가 올바르지 않습니다.');
        } else {
          setPasswordError('');
        }

        // 올바른 파일 정보로 비밀번호 요청
        const passwordResult = await requestPasswordWithSkip(file, fileIndex);

        if (passwordResult === null) {
          // 사용자가 취소함 - 전체 중단
          cancelled = true;
          hasError = true;
          setFileProgresses((prev) =>
            prev.map((p, idx) =>
              idx === fileIndex
                ? { ...p, status: 'error', error: '업로드가 취소되었습니다.' }
                : p
            )
          );
          break;
        }

        if (passwordResult === 'SKIP') {
          // 건너뛰기 선택
          setFileProgresses((prev) =>
            prev.map((p, idx) =>
              idx === fileIndex
                ? { ...p, status: 'error', error: '건너뜀' }
                : p
            )
          );
          break;
        }

        // 입력한 비밀번호 임시 저장
        lastEnteredPassword = passwordResult;

        // 비밀번호로 재시도
        result = await processSingleFileWithStreaming(
          file,
          fileIndex,
          fileArray.length,
          passwordResult
        );

        // 성공하면 비밀번호 저장
        if (result?.success && lastEnteredPassword) {
          // 세션 내 재사용을 위해 저장
          if (filePattern) {
            filePasswords.set(filePattern, lastEnteredPassword);
          }
          // localStorage에 저장 (사용자가 체크한 경우만)
          if (savePasswordFlagRef.current && filePattern) {
            savePassword(filePattern, lastEnteredPassword);
          }
        }
      }

      // 결과 집계
      if (result?.success) {
        const inserted = result.inserted || 0;
        const duplicates = result.duplicates || 0;
        totalInserted += inserted;
        totalDuplicates += duplicates;

        if (inserted > 0) {
          successFileCount++;
        } else {
          duplicateFileCount++;  // 0건 삽입 = 중복 파일
        }
      } else if (!result?.needPassword) {
        hasError = true;
      }
    }

    if (cancelled) {
      // 취소된 경우 - 이미 처리됨
    }

    // 모든 파일 처리 완료
    await new Promise((r) => setTimeout(r, 500));
    setIsProcessing(false);
    abortControllerRef.current = null;

    // 결과 캐시 갱신
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['uploaded_files'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['billing-comparison'] });
    clearTrendCache(); // 추세 로컬 캐시 무효화

    // 결과 메시지 생성
    const totalProcessedFiles = successFileCount + duplicateFileCount;
    let message = '';

    if (totalInserted > 0) {
      message = `${totalProcessedFiles}개 파일에서 ${totalInserted}건 업로드`;
      const extras: string[] = [];
      if (duplicateFileCount > 0) {
        extras.push(`중복파일 ${duplicateFileCount}개`);
      }
      if (totalDuplicates > 0) {
        extras.push(`중복내역 ${totalDuplicates}건`);
      }
      if (extras.length > 0) {
        message += ` (${extras.join(', ')})`;
      }
    } else if (totalProcessedFiles > 0) {
      message = `${totalProcessedFiles}개 파일 모두 중복 (추가된 항목 없음)`;
    } else {
      message = '추가된 항목이 없습니다.';
    }

    setIsError(hasError && totalInserted === 0);
    setResultMessage(message);
    setShowResult(true);

    // 성공 시 업로드 결과 팝업 표시 준비 - ref를 사용하여 최신 상태 참조
    setTimeout(() => {
      setShowResult(false);
      setFileProgresses([]);

      // 성공적으로 업로드된 파일이 있으면 팝업 표시
            const uniqueFileIds = Array.from(new Set(createdFileIdsRef.current));
      setPopupQueue(uniqueFileIds);
      setPopupIndex(0);
      if (uniqueFileIds.length > 0) {
        openResultPopupForFile(uniqueFileIds[0]);
      }

      createdFileIdsRef.current = [];
    }, 2000);

    onSuccess?.();
  };

  // 외부에서 트리거할 수 있도록 노출
  useImperativeHandle(ref, () => ({
    trigger: () => {
      fileInputRef.current?.click();
    },
    handleFiles: async (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      await processFiles(fileArray);
    },
  }));

  const [isProcessing, setIsProcessing] = useState(false);
  const [fileProgresses, setFileProgresses] = useState<FileProgress[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [resultMessage, setResultMessage] = useState('');
  const [isError, setIsError] = useState(false);

  // 비밀번호 다이얼로그 상태
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [passwordFileName, setPasswordFileName] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const pendingFileRef = useRef<{ file: File; index: number } | null>(null);
  const passwordResolveRef = useRef<((password: string | null) => void) | null>(null);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  // 비밀번호 저장 여부 임시 저장
  const savePasswordFlagRef = useRef(true);

  /** 비밀번호 다이얼로그에서 비밀번호 제출 */
  const handlePasswordSubmit = useCallback(
    (password: string, shouldSave: boolean) => {
      if (!pendingFileRef.current) return;

      // 비밀번호 저장 플래그만 저장 (실제 저장은 성공 후에)
      savePasswordFlagRef.current = shouldSave;

      // 다이얼로그 닫기 (에러는 유지 - 틀리면 다시 표시됨)
      setPasswordDialogOpen(false);

      // resolve로 비밀번호 전달
      if (passwordResolveRef.current) {
        passwordResolveRef.current(password);
        passwordResolveRef.current = null;
      }
      pendingFileRef.current = null;
    },
    []
  );

  /** 비밀번호 다이얼로그 취소 */
  const handlePasswordCancel = useCallback(() => {
    setPasswordDialogOpen(false);
    setPasswordError('');
    if (passwordResolveRef.current) {
      passwordResolveRef.current(null);
      passwordResolveRef.current = null;
    }
    pendingFileRef.current = null;
  }, []);

  /** 비밀번호 입력을 기다리는 Promise 반환 (건너뛰기 지원) */
  const requestPasswordWithSkip = useCallback(
    (file: File, index: number): Promise<string | null | 'SKIP'> => {
      return new Promise((resolve) => {
        pendingFileRef.current = { file, index };
        passwordResolveRef.current = resolve as (value: string | null) => void;
        setPasswordFileName(file.name);
        setPasswordDialogOpen(true);
      });
    },
    []
  );

  /** 비밀번호 다이얼로그에서 건너뛰기 */
  const handlePasswordSkip = useCallback(() => {
    setPasswordDialogOpen(false);
    setPasswordError('');
    if (passwordResolveRef.current) {
      (passwordResolveRef.current as (value: string | null | 'SKIP') => void)('SKIP');
      passwordResolveRef.current = null;
    }
    pendingFileRef.current = null;
  }, []);

  /** 단일 파일 업로드 결과 타입 */
  interface UploadResult {
    sourceType: string;
    inserted: number;
    duplicates: number;
    displayName?: string;
    error?: string;
    error_code?: string;
  }

  /** 단일 파일 업로드 */
  const uploadSingleFile = async (
    file: File,
    password?: string
  ): Promise<UploadResult | null> => {
    const formData = new FormData();
    formData.append('files', file);
    formData.append('owner', owner);
    if (password) {
      formData.append('password', password);
    }

    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      throw new Error('업로드 실패');
    }

    const data = await res.json();
    if (data.results && data.results[0]) {
      const result = data.results[0];
      // 에러가 있는 경우도 반환
      if (result.error) {
        return {
          sourceType: result.sourceType,
          inserted: 0,
          duplicates: 0,
          displayName: result.displayName,
          error: result.error,
          error_code: result.error_code,
        };
      }
      return {
        sourceType: result.sourceType,
        inserted: result.inserted,
        duplicates: result.duplicates,
        displayName: result.displayName,
      };
    }
    return null;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    await processFiles(fileArray);

    // 같은 파일 재선택 가능하도록 초기화
    e.target.value = '';
  };

  /** 현재 처리 중인 파일 정보 */
  const currentFile = fileProgresses[currentIndex];
  const totalFiles = fileProgresses.length;

  /** 상태별 텍스트 */
  const getStatusText = (file: FileProgress) => {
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
  };

  /** AI 분류 진행률 계산 */
  const getClassifyProgress = (file: FileProgress): number => {
    if (file.status !== 'classifying' || !file.classifyProgress) return 0;
    if (file.classifyProgress.total === 0) return 0;
    return (file.classifyProgress.current / file.classifyProgress.total) * 100;
  };

  return (
    <>
      {/* 숨겨진 파일 입력 */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xls,.xlsx,.csv,.html,.htm"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* 업로드 버튼 (hidden일 때는 렌더링하지 않음) */}
      {!hidden && (
        <button
          onClick={handleClick}
          disabled={isProcessing}
          className="flex items-center gap-2 h-10 px-4 bg-brand-primary text-white text-sm font-medium rounded-xl hover:bg-brand-primary-hover active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>처리 중...</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              <span>업로드</span>
            </>
          )}
        </button>
      )}

      {/* 상세 진행 상태 오버레이 */}
      {isProcessing && currentFile && (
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
                  {getStatusText(currentFile)}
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
              onClick={handleCancel}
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
      )}

      {/* 결과 토스트 */}
      {showResult && (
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
          <span className="text-sm font-medium">{resultMessage}</span>
        </div>
      )}

      {/* Owner 불일치 경고 다이얼로그 */}
      {ownerMismatchWarning && (
        <OwnerMismatchDialog
          open={showOwnerMismatch}
          warning={ownerMismatchWarning}
          onDecision={handleOwnerMismatchDecision}
        />
      )}

      {/* 비밀번호 입력 다이얼로그 */}
      <PasswordDialog
        open={passwordDialogOpen}
        fileName={passwordFileName}
        onSubmit={handlePasswordSubmit}
        onCancel={handlePasswordCancel}
        onSkip={handlePasswordSkip}
        error={passwordError}
      />

      {/* 업로드 결과 팝업 */}
      <UploadResultPopup
        open={showResultPopup}
        onOpenChange={(open) => {
          if (open) {
            setShowResultPopup(true);
            return;
          }
          const nextIndex = popupIndex + 1;
          if (nextIndex < popupQueue.length) {
            setPopupIndex(nextIndex);
            openResultPopupForFile(popupQueue[nextIndex]);
          } else {
            setShowResultPopup(false);
            setPopupQueue([]);
            setPopupIndex(0);
            fileInfoRef.current = {};
          }
        }}
        fileId={resultFileId}
        displayName={resultDisplayName}
        sourceType={resultSourceType}
      />
    </>
  );
});
