/**
 * 패턴 매핑 관리 컴포넌트
 * 카테고리 및 이용처명 매핑을 확인하고 수정/삭제
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { Trash2, Loader2, Tag, Store, FileUp, AlertTriangle, Ban, ArrowLeft, Clock, Zap } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useQueryClient } from '@tanstack/react-query';
import { formatDate, formatDateTime, formatNumber } from '@/lib/utils/format';
import {
  type CategoryMapping,
  type MerchantNameMapping,
  type MappingHistoryData,
  type TabType,
} from './MappingDetailPopup';
import { MappingDetailView } from './MappingDetailView';
import { MappingListItem } from './MappingListItem';
import { MappingFilters, type OwnerFilter } from './MappingFilters';
import { useIgnorePatterns, useDeleteIgnorePattern } from '@/hooks/useIgnorePatterns';
import { useToggleRule, useDeleteRule } from '@/hooks/useRules';
import { useAppContext } from '@/contexts/AppContext';
import { ownerTw } from '@/constants/colors';
import { OWNER_NAMES } from '@/lib/ingestion/constants';
import {
  useAmountThreshold,
  useUpdateAmountThreshold,
  useThresholdActionPreview,
  useThresholdAction,
} from '@/hooks/useAmountThresholds';
import { ThresholdConfirmDialog } from './ThresholdConfirmDialog';
import type { BankRule, Owner, ThresholdActionPreview, IgnorePattern } from '@/types';

/** 업로드된 파일 타입 */
interface UploadedFile {
  id: string;
  display_name: string;
  source_type: string;
  owner: string;
  billing_month: string | null;
  transaction_count: number;
  created_at: string;
}

export function MappingsManagement() {
  const queryClient = useQueryClient();
  const { currentUser, accountMode } = useAppContext();
  const [activeTab, setActiveTab] = useState<TabType>('category');
  const [categoryMappings, setCategoryMappings] = useState<CategoryMapping[]>([]);
  const [merchantMappings, setMerchantMappings] = useState<MerchantNameMapping[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 매핑별 히스토리 데이터 캐시
  const [historyDataCache, setHistoryDataCache] = useState<Record<string, MappingHistoryData>>({});
  const [loadingHistoryIds, setLoadingHistoryIds] = useState<Set<string>>(new Set());

  // 무시패턴 훅
  const { data: ignorePatterns = [], isLoading: isLoadingIgnorePatterns } = useIgnorePatterns();
  const { mutate: deleteIgnorePatternMutation } = useDeleteIgnorePattern();

  // 필터 상태
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // 삭제 중 상태
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // bank_rules 상태
  const [bankRules, setBankRules] = useState<BankRule[]>([]);
  const { mutate: toggleRuleMutate } = useToggleRule();
  const { mutate: deleteRuleMutate } = useDeleteRule();

  // 뷰 모드 상태 (리스트 <-> 상세)
  const [viewMode, setViewMode] = useState<'list' | 'detail'>('list');

  // 상세 뷰 상태
  const [selectedMapping, setSelectedMapping] = useState<CategoryMapping | MerchantNameMapping | null>(null);
  const [selectedMappingType, setSelectedMappingType] = useState<TabType>('category');
  const [relatedCategoryMapping, setRelatedCategoryMapping] = useState<CategoryMapping | null>(null);
  const [relatedMerchantMapping, setRelatedMerchantMapping] = useState<MerchantNameMapping | null>(null);
  const [selectedHistoryData, setSelectedHistoryData] = useState<MappingHistoryData | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [selectedIgnorePattern, setSelectedIgnorePattern] = useState<IgnorePattern | null>(null);

  // 삭제 확인 팝업 상태
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<UploadedFile | null>(null);

  // 임계값 관련 상태
  const currentOwner: Owner = ownerFilter === 'all' ? 'husband' : ownerFilter as Owner;
  const { data: thresholdData, isLoading: isLoadingThreshold } = useAmountThreshold(currentOwner);
  const updateThresholdMutation = useUpdateAmountThreshold();
  const previewMutation = useThresholdActionPreview();
  const actionMutation = useThresholdAction();

  const [incomeThresholdInput, setIncomeThresholdInput] = useState('');
  const [expenseThresholdInput, setExpenseThresholdInput] = useState('');
  const [showThresholdConfirm, setShowThresholdConfirm] = useState(false);
  const [thresholdPreview, setThresholdPreview] = useState<ThresholdActionPreview | null>(null);
  const [thresholdActionMode, setThresholdActionMode] = useState<'delete' | 'restore'>('delete');
  const [pendingThresholdUpdate, setPendingThresholdUpdate] = useState<{
    income: number;
    expense: number;
  } | null>(null);

  // 임계값 데이터 로드 시 입력값 초기화
  useEffect(() => {
    if (thresholdData) {
      setIncomeThresholdInput(thresholdData.income_threshold > 0 ? String(thresholdData.income_threshold) : '');
      setExpenseThresholdInput(thresholdData.expense_threshold > 0 ? String(thresholdData.expense_threshold) : '');
    }
  }, [thresholdData]);

  // 임계값 저장 핸들러
  const handleSaveThreshold = async () => {
    const newIncome = parseInt(incomeThresholdInput) || 0;
    const newExpense = parseInt(expenseThresholdInput) || 0;
    const oldIncome = thresholdData?.income_threshold || 0;
    const oldExpense = thresholdData?.expense_threshold || 0;

    // 변경 없으면 무시
    if (newIncome === oldIncome && newExpense === oldExpense) {
      return;
    }

    // 증가/감소 여부 체크
    const incomeIncreased = newIncome > oldIncome;
    const incomeDecreased = newIncome < oldIncome;
    const expenseIncreased = newExpense > oldExpense;
    const expenseDecreased = newExpense < oldExpense;

    const needsDelete = incomeIncreased || expenseIncreased;
    const needsRestore = incomeDecreased || expenseDecreased;

    // 삭제/복원이 필요한 경우 미리보기 조회
    if (needsDelete || needsRestore) {
      try {
        const preview = await previewMutation.mutateAsync({
          action: 'preview',
          owner: currentOwner,
          oldIncomeThreshold: oldIncome,
          oldExpenseThreshold: oldExpense,
          newIncomeThreshold: newIncome,
          newExpenseThreshold: newExpense,
        });

        if (preview.totalCount > 0) {
          setThresholdPreview(preview);
          setThresholdActionMode(needsDelete ? 'delete' : 'restore');
          setPendingThresholdUpdate({ income: newIncome, expense: newExpense });
          setShowThresholdConfirm(true);
          return;
        }
      } catch (err) {
        console.error('미리보기 조회 실패:', err);
      }
    }

    // 영향받는 거래 없으면 바로 저장
    await saveThresholdDirectly(newIncome, newExpense);
  };

  // 임계값 직접 저장 (확인 없이)
  const saveThresholdDirectly = async (income: number, expense: number) => {
    try {
      await updateThresholdMutation.mutateAsync({
        owner: currentOwner,
        income_threshold: income,
        expense_threshold: expense,
      });
    } catch (err) {
      console.error('임계값 저장 실패:', err);
      alert('임계값 저장에 실패했습니다.');
    }
  };

  // 임계값 변경 확인 후 처리
  const handleThresholdConfirm = async () => {
    if (!pendingThresholdUpdate || !thresholdPreview) return;

    const oldIncome = thresholdData?.income_threshold || 0;
    const oldExpense = thresholdData?.expense_threshold || 0;
    const { income: newIncome, expense: newExpense } = pendingThresholdUpdate;

    try {
      // 삭제 또는 복원 실행
      await actionMutation.mutateAsync({
        action: thresholdActionMode,
        owner: currentOwner,
        oldIncomeThreshold: oldIncome,
        oldExpenseThreshold: oldExpense,
        newIncomeThreshold: newIncome,
        newExpenseThreshold: newExpense,
      });

      // 임계값 저장
      await saveThresholdDirectly(newIncome, newExpense);

      // 상태 초기화
      setShowThresholdConfirm(false);
      setThresholdPreview(null);
      setPendingThresholdUpdate(null);
    } catch (err) {
      console.error('임계값 처리 실패:', err);
      alert('임계값 처리에 실패했습니다.');
    }
  };

  // 임계값 변경 취소
  const handleThresholdCancel = () => {
    setShowThresholdConfirm(false);
    setThresholdPreview(null);
    setPendingThresholdUpdate(null);
    // 입력값을 원래 값으로 되돌림
    if (thresholdData) {
      setIncomeThresholdInput(thresholdData.income_threshold > 0 ? String(thresholdData.income_threshold) : '');
      setExpenseThresholdInput(thresholdData.expense_threshold > 0 ? String(thresholdData.expense_threshold) : '');
    }
  };

  // 매핑 조회 (currentUser 기반 필터링)
  const fetchMappings = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch('/api/mappings');
      const data = await res.json();
      if (data.success) {
        setCategoryMappings(data.data.categoryMappings || []);
        setMerchantMappings(data.data.merchantMappings || []);
      } else {
        setError(data.error || '매핑을 불러오는데 실패했습니다.');
      }
    } catch {
      setError('네트워크 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 업로드된 파일 조회 (전체)
  const fetchUploadedFiles = useCallback(async () => {
    try {
      const res = await fetch('/api/files');
      const data = await res.json();
      if (data.success) {
        setUploadedFiles(data.data || []);
      }
    } catch (err) {
      console.error('파일 목록 조회 실패:', err);
    }
  }, []);

  // 은행 룰 조회 (모든 owner)
  const fetchBankRules = useCallback(async () => {
    try {
      const owners: Owner[] = accountMode === 'couple' ? ['husband', 'wife'] : ['solo'];
      const results = await Promise.all(
        owners.map(o => fetch(`/api/rules?owner=${o}&enabledOnly=false`).then(r => r.json()))
      );
      setBankRules(results.flatMap(r => r.success ? r.data : []));
    } catch (err) {
      console.error('bank rules 조회 실패:', err);
    }
  }, [accountMode]);

  // 개별 매핑의 히스토리 조회
  const fetchMappingHistory = useCallback(async (mappingId: string, mappingType: TabType): Promise<MappingHistoryData | null> => {
    // 캐시에 있으면 반환
    if (historyDataCache[mappingId]) {
      return historyDataCache[mappingId];
    }

    // 이미 로딩 중이면 null 반환
    if (loadingHistoryIds.has(mappingId)) {
      return null;
    }

    try {
      setLoadingHistoryIds(prev => new Set(prev).add(mappingId));
      const res = await fetch(`/api/mappings/history?mappingId=${mappingId}&type=${mappingType}`);
      const data = await res.json();

      if (data.success && data.data) {
        const historyData = data.data as MappingHistoryData;
        setHistoryDataCache(prev => ({ ...prev, [mappingId]: historyData }));
        return historyData;
      }
      return null;
    } catch {
      return null;
    } finally {
      setLoadingHistoryIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(mappingId);
        return newSet;
      });
    }
  }, [historyDataCache, loadingHistoryIds]);

  // 목록에 표시할 매핑들의 히스토리 데이터 사전 로드
  const preloadHistoryData = useCallback(async (mappings: (CategoryMapping | MerchantNameMapping)[], type: TabType) => {
    const mappingsToLoad = mappings.filter(m => !historyDataCache[m.id]);

    // 병렬로 로드 (최대 5개씩)
    const batchSize = 5;
    for (let i = 0; i < mappingsToLoad.length; i += batchSize) {
      const batch = mappingsToLoad.slice(i, i + batchSize);
      await Promise.all(batch.map(m => fetchMappingHistory(m.id, type)));
    }
  }, [fetchMappingHistory, historyDataCache]);

  // 파일 삭제 (롤백)
  const handleDeleteFile = async (file: UploadedFile) => {
    try {
      setDeletingId(file.id);
      const res = await fetch(`/api/files/${file.id}?owner=${currentUser}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setConfirmDeleteFile(null);
        await fetchUploadedFiles();
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['uploaded_files'] });
      } else {
        alert(`삭제 실패: ${data.error || '알 수 없는 오류'}`);
        setConfirmDeleteFile(null);
      }
    } catch {
      alert('네트워크 오류가 발생했습니다.');
      setConfirmDeleteFile(null);
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    fetchMappings();
    fetchUploadedFiles(); // 마운트 시 파일 목록도 조회
    fetchBankRules();
  }, [fetchMappings, fetchUploadedFiles, fetchBankRules]);

  useEffect(() => {
    if (activeTab === 'upload') {
      fetchUploadedFiles();
    } else if (activeTab === 'bank_rule') {
      fetchBankRules();
    }
  }, [activeTab, fetchUploadedFiles, fetchBankRules]);

  // 탭 변경 시 히스토리 데이터 사전 로드
  useEffect(() => {
    if (activeTab === 'category' && categoryMappings.length > 0) {
      const manualMappings = categoryMappings.filter(m => m.source === 'manual');
      preloadHistoryData(manualMappings.slice(0, 10), 'category');
    } else if (activeTab === 'merchant' && merchantMappings.length > 0) {
      preloadHistoryData(merchantMappings.slice(0, 10), 'merchant');
    }
  }, [activeTab, categoryMappings, merchantMappings, preloadHistoryData]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchMappings();
        // 캐시 초기화
        setHistoryDataCache({});
      }
    };
    const handleMappingChange = () => {
      fetchMappings();
      setHistoryDataCache({});
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('mapping-changed', handleMappingChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('mapping-changed', handleMappingChange);
    };
  }, [fetchMappings]);

  // 매핑 삭제
  const handleDelete = async (type: TabType, id: string) => {
    if (!confirm('매핑을 삭제하시겠습니까?\n\n이 매핑으로 변경된 거래들이 원래 값으로 복구됩니다.')) {
      return;
    }
    try {
      setDeletingId(id);
      const res = await fetch(`/api/mappings?type=${type}&id=${id}&owner=${currentUser}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        if (type === 'category') {
          setCategoryMappings((prev) => prev.filter((m) => m.id !== id));
        } else {
          setMerchantMappings((prev) => prev.filter((m) => m.id !== id));
        }
        // 상세 뷰에서 삭제 시 리스트로 복귀
        handleBackToList();
        // 캐시에서 제거
        setHistoryDataCache(prev => {
          const newCache = { ...prev };
          delete newCache[id];
          return newCache;
        });
        if (data.restored > 0) {
          alert(`${data.restored}건의 거래가 복구되었습니다.`);
        }
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      } else {
        alert(`삭제 실패: ${data.error}`);
      }
    } catch {
      alert('삭제 중 오류가 발생했습니다.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleMappingClick = async (mapping: CategoryMapping | MerchantNameMapping, type: TabType) => {
    setSelectedMapping(mapping);
    setSelectedMappingType(type);
    setViewMode('detail');
    setIsLoadingHistory(true);

    // 패턴 기준 관련 매핑 조회
    if (type === 'category') {
      const catMapping = mapping as CategoryMapping;
      setRelatedCategoryMapping(catMapping);
      const relatedMerchant = merchantMappings.find(
        m => m.original_pattern === catMapping.pattern || m.preferred_name === catMapping.pattern
      );
      setRelatedMerchantMapping(relatedMerchant || null);
    } else if (type === 'merchant') {
      const merchMapping = mapping as MerchantNameMapping;
      setRelatedMerchantMapping(merchMapping);
      const relatedCategory = categoryMappings.find(
        m => m.pattern === merchMapping.original_pattern || m.pattern === merchMapping.preferred_name
      );
      setRelatedCategoryMapping(relatedCategory || null);
    }

    // 히스토리 데이터 로드
    const historyData = await fetchMappingHistory(mapping.id, type);
    setSelectedHistoryData(historyData);
    setIsLoadingHistory(false);
  };

  const handleRestore = async (historyId: string) => {
    try {
      const res = await fetch('/api/mappings/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historyId }),
      });
      const data = await res.json();
      if (data.success) {
        // 히스토리 데이터 새로고침
        if (selectedMapping) {
          setHistoryDataCache(prev => {
            const newCache = { ...prev };
            delete newCache[selectedMapping.id];
            return newCache;
          });
          const newHistoryData = await fetchMappingHistory(selectedMapping.id, selectedMappingType);
          setSelectedHistoryData(newHistoryData);
        }
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        window.dispatchEvent(new CustomEvent('mapping-changed'));
      }
    } catch (err) {
      console.error('복구 실패:', err);
    }
  };

  const handleBackToList = () => {
    setViewMode('list');
    setSelectedMapping(null);
    setSelectedMappingType('category');
    setRelatedCategoryMapping(null);
    setRelatedMerchantMapping(null);
    setSelectedHistoryData(null);
    setSelectedIgnorePattern(null);
  };

  // 무시패턴 클릭 → 상세 뷰
  const handleIgnorePatternClick = async (pattern: IgnorePattern) => {
    setSelectedIgnorePattern(pattern);
    setSelectedMappingType('ignore');
    setViewMode('detail');
    setIsLoadingHistory(true);
    setRelatedCategoryMapping(null);
    setRelatedMerchantMapping(null);

    const historyData = await fetchMappingHistory(pattern.id, 'ignore');
    setSelectedHistoryData(historyData);
    setIsLoadingHistory(false);
  };

  // 무시패턴 삭제
  const handleDeleteIgnorePattern = (id: string) => {
    if (!confirm('무시패턴을 삭제하시겠습니까?')) return;
    deleteIgnorePatternMutation(id, {
      onSuccess: () => {
        handleBackToList();
        setHistoryDataCache(prev => {
          const newCache = { ...prev };
          delete newCache[id];
          return newCache;
        });
      },
    });
  };

  // 로딩 상태
  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
            <Skeleton className="w-20 h-5 rounded" />
            <Skeleton className="flex-1 h-5 rounded" />
            <Skeleton className="w-8 h-8 rounded" />
          </div>
        ))}
      </div>
    );
  }

  // 에러 상태
  if (error) {
    return (
      <div className="py-8 text-center text-red-500">
        <p>{error}</p>
        <button onClick={fetchMappings} className="mt-2 text-sm text-brand-primary hover:underline">
          다시 시도
        </button>
      </div>
    );
  }

  // 필터링 로직 (ownerFilter 적용)
  const manualCategoryMappings = categoryMappings
    .filter((m) => {
      if (m.source !== 'manual') return false;
      if (ownerFilter !== 'all' && m.owner !== ownerFilter) return false;
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return m.pattern.toLowerCase().includes(query) || m.category.toLowerCase().includes(query);
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const filteredMerchantMappings = merchantMappings
    .filter((m) => {
      if (ownerFilter !== 'all' && m.owner !== ownerFilter) return false;
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return m.original_pattern.toLowerCase().includes(query) || m.preferred_name.toLowerCase().includes(query);
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  // 무시패턴 필터링
  const filteredIgnorePatterns = ignorePatterns
    .filter((p) => {
      if (ownerFilter !== 'all' && p.owner !== ownerFilter) return false;
      if (!searchQuery) return true;
      return p.pattern.toLowerCase().includes(searchQuery.toLowerCase());
    });

  // 업로드 파일 필터링
  const filteredUploadedFiles = uploadedFiles
    .filter((f) => {
      if (ownerFilter !== 'all' && f.owner !== ownerFilter) return false;
      if (!searchQuery) return true;
      return f.display_name.toLowerCase().includes(searchQuery.toLowerCase());
    });

  // 은행 룰 필터링
  const filteredBankRules = bankRules
    .filter((r) => {
      if (ownerFilter !== 'all' && r.owner !== ownerFilter) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return r.name.toLowerCase().includes(q) || r.match_value.toLowerCase().includes(q);
    })
    .sort((a, b) => b.priority - a.priority);

  // 카테고리 변경 핸들러
  const handleCategoryChange = (mappingId: string, newCategory: string) => {
    setCategoryMappings((prev) =>
      prev.map((m) => (m.id === mappingId ? { ...m, category: newCategory } : m))
    );
    if (relatedCategoryMapping?.id === mappingId) {
      setRelatedCategoryMapping({ ...relatedCategoryMapping, category: newCategory });
    }
  };

  // 이용처명 변경 핸들러
  const handleMerchantNameChange = (mappingId: string, newName: string) => {
    setMerchantMappings((prev) =>
      prev.map((m) => (m.id === mappingId ? { ...m, preferred_name: newName } : m))
    );
    if (relatedMerchantMapping?.id === mappingId) {
      setRelatedMerchantMapping({ ...relatedMerchantMapping, preferred_name: newName });
    }
  };

  // Owner 변경 핸들러
  const handleOwnerChange = (type: 'category' | 'merchant', mappingId: string, newOwner: Owner | null) => {
    const mappingOwner = newOwner as 'husband' | 'wife' | null;
    if (type === 'category') {
      setCategoryMappings((prev) =>
        prev.map((m) => (m.id === mappingId ? { ...m, owner: mappingOwner } : m))
      );
      if (relatedCategoryMapping?.id === mappingId) {
        setRelatedCategoryMapping({ ...relatedCategoryMapping, owner: mappingOwner });
      }
    } else {
      setMerchantMappings((prev) =>
        prev.map((m) => (m.id === mappingId ? { ...m, owner: mappingOwner } : m))
      );
      if (relatedMerchantMapping?.id === mappingId) {
        setRelatedMerchantMapping({ ...relatedMerchantMapping, owner: mappingOwner });
      }
    }
  };

  // 상세 뷰 모드일 때
  if (viewMode === 'detail') {
    // 무시패턴 상세 뷰
    if (selectedMappingType === 'ignore' && selectedIgnorePattern) {
      const affectedTxs = selectedHistoryData?.affectedTransactions || [];
      return (
        <div className="flex flex-col h-full">
          <div className="flex-shrink-0 px-4 py-3 flex items-center gap-2 border-b border-slate-100">
            <button onClick={handleBackToList} className="p-1.5 -ml-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-slate-900">무시패턴 상세</h3>
          </div>
          <div className="flex-shrink-0 p-4 border-b border-slate-100">
            <div className="p-3 bg-slate-50 rounded-xl space-y-2">
              <div className="flex items-center gap-2">
                <Ban className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-sm font-medium text-slate-900">{selectedIgnorePattern.pattern}</span>
              </div>
              {selectedIgnorePattern.description && (
                <p className="text-xs text-slate-500 pl-6">{selectedIgnorePattern.description}</p>
              )}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-2">
              <span>{selectedIgnorePattern.match_count}건 삭제됨</span>
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{formatDateTime(selectedIgnorePattern.created_at)}</span>
              </div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto min-h-0">
            {isLoadingHistory ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 rounded-lg" />)}
              </div>
            ) : affectedTxs.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">삭제된 거래 내역이 없습니다</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {affectedTxs.map((tx) => (
                  <div key={tx.historyId} className="flex items-center gap-2 px-4 py-2.5">
                    <span className="text-xs text-slate-400 shrink-0 w-[72px]">{formatDate(tx.transactionDate)}</span>
                    <span className="flex-1 text-sm text-slate-700 truncate">{tx.originalMerchantName}</span>
                    <span className="text-sm text-slate-600 shrink-0 tabular-nums">{formatNumber(tx.amount)}원</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex-shrink-0 p-4 border-t border-slate-100">
            <button
              onClick={() => handleDeleteIgnorePattern(selectedIgnorePattern.id)}
              className="w-full py-2.5 text-sm font-medium text-red-500 bg-red-50 rounded-xl hover:bg-red-100"
            >
              무시패턴 삭제
            </button>
          </div>
        </div>
      );
    }

    // 카테고리/이용처 매핑 상세 뷰
    return (
      <MappingDetailView
        onBack={handleBackToList}
        categoryMapping={relatedCategoryMapping}
        merchantMapping={relatedMerchantMapping}
        historyData={selectedHistoryData}
        isLoadingHistory={isLoadingHistory}
        onRestore={handleRestore}
        onDelete={() => selectedMapping && handleDelete(selectedMappingType, selectedMapping.id)}
        onCategoryChange={handleCategoryChange}
        onMerchantNameChange={handleMerchantNameChange}
        onOwnerChange={handleOwnerChange}
        owner={currentUser}
      />
    );
  }

  // 리스트 뷰 모드일 때
  return (
    <div className="flex flex-col h-full min-h-0">
      {/* 탭 + 필터 - 고정 영역 */}
      <div className="flex-shrink-0 flex flex-col gap-3 pb-3">
        {/* 탭 버튼 */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('category')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'category' ? 'bg-brand-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            <Tag className="w-4 h-4 shrink-0" />
            카테고리 ({manualCategoryMappings.length})
          </button>
          <button
            onClick={() => setActiveTab('merchant')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'merchant' ? 'bg-brand-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            <Store className="w-4 h-4 shrink-0" />
            이용처명 ({filteredMerchantMappings.length})
          </button>
          <button
            onClick={() => setActiveTab('ignore')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'ignore' ? 'bg-brand-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            <Ban className="w-4 h-4 shrink-0" />
            무시패턴 ({filteredIgnorePatterns.length})
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'upload' ? 'bg-brand-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            <FileUp className="w-4 h-4 shrink-0" />
            업로드 ({filteredUploadedFiles.length})
          </button>
          <button
            onClick={() => setActiveTab('bank_rule')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'bank_rule' ? 'bg-brand-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" />
            은행룰 ({filteredBankRules.length})
          </button>
        </div>

        {/* 필터 + 검색 (모든 탭) */}
        <MappingFilters
          ownerFilter={ownerFilter}
          onOwnerFilterChange={setOwnerFilter}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
        />
      </div>

      {/* 탭 콘텐츠 - 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto min-h-0 -mx-6 px-6">
      {activeTab === 'upload' ? (
        filteredUploadedFiles.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <FileUp className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">업로드된 파일이 없습니다</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredUploadedFiles.map((file) => (
              <div key={file.id} className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl">
                <FileUp className="w-5 h-5 text-slate-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{file.display_name}</p>
                  <p className="text-xs text-slate-400 flex items-center gap-1 flex-wrap">
                    <span>{file.source_type}</span>
                    {ownerFilter === 'all' && (
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        ownerTw[file.owner as keyof typeof ownerTw]?.badge ?? ownerTw.husband.badge
                      }`}>
                        {OWNER_NAMES[file.owner as keyof typeof OWNER_NAMES] ?? file.owner}
                      </span>
                    )}
                    <span>· {file.transaction_count}건 · {formatDateTime(file.created_at)}</span>
                  </p>
                </div>
                <button
                  onClick={() => setConfirmDeleteFile(file)}
                  disabled={deletingId === file.id}
                  className="p-2 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-lg disabled:opacity-50"
                >
                  {deletingId === file.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            ))}
          </div>
        )
      ) : activeTab === 'ignore' ? (
        <div className="space-y-3">
          {/* 금액 임계값 설정 UI */}
          <div className="p-3 bg-slate-50 rounded-xl">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-600 whitespace-nowrap">소득</span>
              <input
                type="number"
                min="0"
                step="1000"
                value={incomeThresholdInput}
                onChange={(e) => setIncomeThresholdInput(e.target.value)}
                placeholder="0"
                className="w-24 px-2 py-1.5 text-right text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
              />
              <span className="text-slate-600">원,</span>
              <span className="text-slate-600 whitespace-nowrap">지출</span>
              <input
                type="number"
                min="0"
                step="1000"
                value={expenseThresholdInput}
                onChange={(e) => setExpenseThresholdInput(e.target.value)}
                placeholder="0"
                className="w-24 px-2 py-1.5 text-right text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
              />
              <span className="text-slate-600 whitespace-nowrap">원 미만 무시</span>
              <button
                onClick={handleSaveThreshold}
                disabled={updateThresholdMutation.isPending || previewMutation.isPending || isLoadingThreshold}
                className="ml-auto px-3 py-1.5 text-sm font-medium text-white bg-brand-primary rounded-lg hover:bg-brand-primary/90 disabled:opacity-50 flex items-center gap-1"
              >
                {(updateThresholdMutation.isPending || previewMutation.isPending) ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : null}
                저장
              </button>
            </div>
            {thresholdData && (thresholdData.income_threshold > 0 || thresholdData.expense_threshold > 0) && (
              <p className="mt-2 text-xs text-slate-400">
                현재 설정: 소득 {formatNumber(thresholdData.income_threshold)}원, 지출 {formatNumber(thresholdData.expense_threshold)}원 미만 자동 무시
              </p>
            )}
          </div>

          {/* 무시패턴 목록 */}
          {isLoadingIgnorePatterns ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredIgnorePatterns.length === 0 ? (
            <div className="py-8 text-center text-slate-400">
              <Ban className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">저장된 무시패턴이 없습니다</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredIgnorePatterns.map((pattern) => (
                <div
                  key={pattern.id}
                  className="flex items-center gap-2 p-3 bg-white border border-slate-100 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors"
                  onClick={() => handleIgnorePatternClick(pattern)}
                >
                  <Ban className="w-5 h-5 text-slate-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">{pattern.pattern}</p>
                    <p className="text-xs text-slate-400 flex items-center gap-1 flex-wrap">
                      <span>{pattern.pattern_type === 'text' ? '텍스트' : pattern.pattern_type === 'amount' ? '금액' : '이용처'}</span>
                      {ownerFilter === 'all' && pattern.owner && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          ownerTw[pattern.owner as keyof typeof ownerTw]?.badge ?? ownerTw.husband.badge
                        }`}>
                          {OWNER_NAMES[pattern.owner as keyof typeof OWNER_NAMES] ?? pattern.owner}
                        </span>
                      )}
                      {pattern.description && <span>· {pattern.description}</span>}
                      <span>· {pattern.match_count}건 삭제</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'category' && manualCategoryMappings.length === 0 ? (
        <div className="py-12 text-center text-slate-400">
          <p className="text-sm">저장된 매핑이 없습니다</p>
        </div>
      ) : activeTab === 'merchant' && filteredMerchantMappings.length === 0 ? (
        <div className="py-12 text-center text-slate-400">
          <p className="text-sm">저장된 매핑이 없습니다</p>
        </div>
      ) : (
        <div className="space-y-2">
          {activeTab === 'category'
            ? manualCategoryMappings.map((mapping) => {
                // 같은 owner의 관련 이용처 매핑 찾기
                const relatedMerchant = merchantMappings.find(
                  m => (m.original_pattern === mapping.pattern || m.preferred_name === mapping.pattern)
                    && m.owner === mapping.owner
                );
                const historyData = historyDataCache[mapping.id];
                return (
                  <MappingListItem
                    key={mapping.id}
                    categoryMapping={mapping}
                    merchantMapping={relatedMerchant}
                    historyData={historyData}
                    isDeleting={deletingId === mapping.id}
                    onClick={() => handleMappingClick(mapping, 'category')}
                    onDelete={() => handleDelete('category', mapping.id)}
                    showOwnerBadge={ownerFilter === 'all'}
                    tabType="category"
                  />
                );
              })
            : filteredMerchantMappings.map((mapping) => {
                // 같은 owner의 관련 카테고리 매핑 찾기
                const relatedCategory = categoryMappings.find(
                  m => (m.pattern === mapping.original_pattern || m.pattern === mapping.preferred_name)
                    && m.owner === mapping.owner
                );
                const historyData = historyDataCache[mapping.id];
                return (
                  <MappingListItem
                    key={mapping.id}
                    categoryMapping={relatedCategory}
                    merchantMapping={mapping}
                    historyData={historyData}
                    isDeleting={deletingId === mapping.id}
                    onClick={() => handleMappingClick(mapping, 'merchant')}
                    onDelete={() => handleDelete('merchant', mapping.id)}
                    showOwnerBadge={ownerFilter === 'all'}
                    tabType="merchant"
                  />
                );
              })}
        </div>
      )}

      {/* 은행 룰 탭 */}
      {activeTab === 'bank_rule' && (
        <div className="space-y-2 py-2">
          {filteredBankRules.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <Zap className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-sm">은행 룰이 없습니다</p>
            </div>
          ) : filteredBankRules.map((rule) => {
            const matchTypeLabel: Record<string, string> = { contains: '포함', equals: '일치', startsWith: '시작', endsWith: '끝', regex: '정규식' };
            const matchFieldLabel: Record<string, string> = { descriptionNorm: '이용처', counterpartyNorm: '상대방', amount: '금액' };
            const actionParts: string[] = [];
            if (rule.action_category) actionParts.push(`카테고리→${rule.action_category}`);
            if (rule.action_merchant_name) actionParts.push(`이용처→${rule.action_merchant_name}`);
            if (rule.action_ignore) actionParts.push('무시');
            return (
              <div key={rule.id} className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${rule.enabled ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-100 opacity-60'}`}>
                {/* 토글 */}
                <button
                  onClick={() => toggleRuleMutate({ id: rule.id, enabled: !rule.enabled }, { onSuccess: fetchBankRules })}
                  className={`mt-0.5 w-9 h-5 rounded-full transition-colors shrink-0 ${rule.enabled ? 'bg-brand-primary' : 'bg-slate-300'}`}
                >
                  <span className={`block w-4 h-4 bg-white rounded-full shadow transition-transform mx-0.5 ${rule.enabled ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
                {/* 내용 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-slate-900 truncate">{rule.name}</span>
                    {ownerFilter === 'all' && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${ownerTw[rule.owner]?.badge || 'bg-slate-100 text-slate-500'}`}>
                        {OWNER_NAMES[rule.owner]}
                      </span>
                    )}
                    {rule.source_type && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">{rule.source_type}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {matchFieldLabel[rule.match_field] ?? rule.match_field} {matchTypeLabel[rule.match_type] ?? rule.match_type}: <span className="font-mono">{rule.match_value}</span>
                  </p>
                  {actionParts.length > 0 && (
                    <p className="text-xs text-slate-400 mt-0.5">{actionParts.join(' · ')}</p>
                  )}
                  {rule.match_count > 0 && (
                    <p className="text-[10px] text-slate-300 mt-0.5">{rule.match_count}건 적용됨</p>
                  )}
                </div>
                {/* 삭제 */}
                <button
                  onClick={async () => {
                    if (!confirm(`"${rule.name}" 룰을 삭제할까요?`)) return;
                    setDeletingId(rule.id);
                    deleteRuleMutate(rule.id, { onSuccess: () => { fetchBankRules(); setDeletingId(null); }, onError: () => setDeletingId(null) });
                  }}
                  disabled={deletingId === rule.id}
                  className="text-slate-300 hover:text-red-400 transition-colors shrink-0 disabled:opacity-50"
                >
                  {deletingId === rule.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* 안내 문구 - 고정 영역 */}
      <p className="flex-shrink-0 pt-3 text-xs text-slate-400 text-center">
        {activeTab === 'category'
          ? '패턴이 포함된 이용처는 자동으로 해당 카테고리로 분류됩니다'
          : activeTab === 'merchant'
          ? '패턴이 포함된 이용처명은 자동으로 변환됩니다'
          : activeTab === 'ignore'
          ? '패턴이 일치하는 거래는 업로드 시 자동으로 제외됩니다'
          : activeTab === 'bank_rule'
          ? '거래 업로드 시 조건에 맞는 거래를 자동으로 분류합니다'
          : '파일을 삭제하면 해당 파일의 모든 거래 내역이 함께 삭제됩니다'}
      </p>

      {/* 파일 삭제 확인 팝업 */}
      {confirmDeleteFile && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setConfirmDeleteFile(null)}>
          <div className="bg-white rounded-2xl w-[85%] max-w-sm p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">파일 삭제</h3>
                <p className="text-xs text-slate-500">이 작업은 되돌릴 수 없습니다</p>
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl mb-4">
              <p className="text-sm font-medium text-slate-900 truncate">{confirmDeleteFile.display_name}</p>
              <p className="text-xs text-slate-500 mt-1">{confirmDeleteFile.transaction_count}건의 거래 내역이 함께 삭제됩니다</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDeleteFile(null)} className="flex-1 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200">
                취소
              </button>
              <button
                onClick={() => handleDeleteFile(confirmDeleteFile)}
                disabled={deletingId === confirmDeleteFile.id}
                className="flex-1 py-2.5 text-sm font-medium text-white bg-red-500 rounded-xl hover:bg-red-600 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {deletingId === confirmDeleteFile.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    삭제 중...
                  </>
                ) : (
                  '삭제'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 임계값 변경 확인 팝업 */}
      {showThresholdConfirm && thresholdPreview && pendingThresholdUpdate && (
        <ThresholdConfirmDialog
          open={showThresholdConfirm}
          onClose={handleThresholdCancel}
          onConfirm={handleThresholdConfirm}
          isLoading={actionMutation.isPending || updateThresholdMutation.isPending}
          mode={thresholdActionMode}
          preview={thresholdPreview}
          newIncomeThreshold={pendingThresholdUpdate.income}
          newExpenseThreshold={pendingThresholdUpdate.expense}
        />
      )}
    </div>
  );
}
