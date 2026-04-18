/**
 * 거래 내역 편집/삭제/추가 모달 컴포넌트
 */

'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ALL_EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category, type Transaction, type Owner, type SourceType, type MappingScope } from '@/types';
import {
  useUpdateTransaction,
  useDeleteTransaction,
  useCreateTransaction,
} from '@/hooks/useTransactions';
import { useCreateRule } from '@/hooks/useRules';
import { useAppContext } from '@/contexts/AppContext';
import { OWNER_NAMES } from '@/lib/ingestion/constants';
import { useModalBackHandler } from '@/hooks/useModalBackHandler';
import { useCategories } from '@/hooks/useCategories';
import { QuickCreateCategoryPopup } from './QuickCreateCategoryPopup';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { ui } from '@/constants/colors';

/** 은행 소스 타입 여부 */
const BANK_SOURCE_TYPES: SourceType[] = ['우리은행', '토스뱅크'];

/** 룰 스코프 타입 */
type RuleScope = 'source' | 'global';

interface EditModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: Transaction | null;
  modalId?: string;
  /** 새 거래 추가 시 사용할 owner (transaction이 null일 때 필요) */
  owner?: Owner;
  /** 새 거래 추가 시 사용할 transaction_type (transaction이 null일 때 사용) */
  defaultTransactionType?: 'expense' | 'income';
  /** 이용처 또는 카테고리 변경 시 콜백 (둘 다 변경되면 함께 전달) */
  onFieldsChanged?: (
    transaction: Transaction,
    changes: {
      merchant?: { old: string; new: string };
      category?: { old: Category; new: Category };
    },
    saveMapping: boolean
  ) => void;
}

export function EditModal({
  open,
  onOpenChange,
  transaction,
  modalId = 'edit-modal',
  owner,
  defaultTransactionType = 'expense',
  onFieldsChanged,
}: EditModalProps) {
  // 뒤로가기 버튼 처리
  const handleClose = useCallback(() => onOpenChange(false), [onOpenChange]);
  useModalBackHandler({
    isOpen: open,
    onClose: handleClose,
    modalId,
  });

  // 생성 모드 여부
  const isCreateMode = !transaction;

  const [formData, setFormData] = useState({
    transaction_date: '',
    merchant_name: '',
    amount: '',
    category: '기타' as Category,
    memo: '',
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // 패턴 매핑 저장 범위 상태
  const [mappingScope, setMappingScope] = useState<MappingScope>('personal');
  const [ruleScope] = useState<RuleScope>('source');

  // 빠른 카테고리 생성 상태
  const [showQuickCreate, setShowQuickCreate] = useState(false);

  const { mutate: updateTransaction, isPending: isUpdating } =
    useUpdateTransaction();
  const { mutate: deleteTransaction, isPending: isDeleting } =
    useDeleteTransaction();
  const { mutate: createTransaction, isPending: isCreating } =
    useCreateTransaction();
  const { mutate: createRule, isPending: isCreatingRule } = useCreateRule();

  const isPending = isUpdating || isDeleting || isCreating || isCreatingRule;

  // 다른 owner의 거래인지 확인
  const { currentUser, accountMode } = useAppContext();
  const isOtherOwnerTx = accountMode === 'couple' && transaction && transaction.owner !== currentUser;

  // 은행 거래 여부
  const isBankTransaction = transaction && BANK_SOURCE_TYPES.includes(transaction.source_type);

  // 동적 카테고리 조회 (owner도 전달하여 해당 owner의 카테고리 포함)
  const transactionType = transaction?.transaction_type || defaultTransactionType;
  const effectiveOwner = transaction?.owner || owner;
  const { data: dynamicCategories = [] } = useCategories({ transactionType, owner: effectiveOwner });

  // 카테고리 목록 (동적 + 하드코딩 병합)
  const categoryList = useMemo(() => {
    if (dynamicCategories.length > 0) {
      // 동적 카테고리가 있으면 우선 사용
      return dynamicCategories.map(c => c.name);
    }
    // 폴백: 하드코딩 카테고리
    return transactionType === 'income'
      ? [...INCOME_CATEGORIES]
      : [...ALL_EXPENSE_CATEGORIES];
  }, [dynamicCategories, transactionType]);

  // iOS tap-through 방지: 모달 열릴 때 잠시 폼 비활성화
  const [isInteractive, setIsInteractive] = useState(false);
  useEffect(() => {
    if (open) {
      setIsInteractive(false);
      const timer = setTimeout(() => setIsInteractive(true), 300);
      return () => clearTimeout(timer);
    }
    setIsInteractive(false);
  }, [open]);

  // transaction이 변경될 때 폼 데이터 초기화
  useEffect(() => {
    if (transaction) {
      // 편집 모드: 기존 데이터로 초기화
      setFormData({
        transaction_date: transaction.transaction_date,
        merchant_name: transaction.merchant_name,
        amount: String(transaction.amount),
        category: transaction.category,
        memo: transaction.memo || '',
      });
    } else {
      // 생성 모드: 빈 폼으로 초기화 (오늘 날짜 기본값)
      const today = new Date().toISOString().split('T')[0];
      // 소득 모드면 기타소득, 지출 모드면 기타를 기본 카테고리로
      const defaultCategory = defaultTransactionType === 'income' ? '기타소득' : '기타';
      setFormData({
        transaction_date: today,
        merchant_name: '',
        amount: '',
        category: defaultCategory as Category,
        memo: '',
      });
    }
    setShowDeleteConfirm(false);
    setMappingScope('personal');
  }, [transaction, open, defaultTransactionType]);

  // 변경사항 확인 (편집 모드에서만 의미 있음)
  const hasChanges =
    transaction &&
    (formData.transaction_date !== transaction.transaction_date ||
      formData.merchant_name !== transaction.merchant_name ||
      formData.amount !== String(transaction.amount) ||
      formData.category !== transaction.category ||
      formData.memo !== (transaction.memo || ''));

  // 생성 모드에서 필수 필드 입력 확인
  const canCreate =
    isCreateMode &&
    formData.transaction_date &&
    formData.merchant_name &&
    formData.amount &&
    Number(formData.amount) > 0;

  // 이용처 변경 여부
  const hasMerchantChanged =
    transaction && formData.merchant_name !== transaction.merchant_name;

  // 카테고리 변경 여부
  const hasCategoryChanged =
    transaction && formData.category !== transaction.category;

  // 룰 생성 가능 여부 (은행 거래 + 카테고리 또는 이용처 변경)
  const canCreateRule = isBankTransaction && (hasMerchantChanged || hasCategoryChanged);

  // 룰 생성
  const handleCreateRule = useCallback(() => {
    if (!transaction || !canCreateRule) return;

    const rawData = transaction.raw_data as Record<string, string> | null;
    const matchValue = rawData?.rawDescription || rawData?.rawCounterparty || transaction.merchant_name;

    createRule(
      {
        owner: transaction.owner,
        name: `${formData.merchant_name} 룰`,
        match_field: 'descriptionNorm',
        match_type: 'contains',
        match_value: matchValue,
        source_type: ruleScope === 'source' ? transaction.source_type : undefined,
        action_category: hasCategoryChanged ? formData.category : undefined,
        action_merchant_name: hasMerchantChanged ? formData.merchant_name : undefined,
      },
      {
        onSuccess: () => {
          // 룰 생성 성공 알림
          console.log('Rule created successfully');
        },
      }
    );
  }, [transaction, canCreateRule, formData, hasCategoryChanged, hasMerchantChanged, ruleScope, createRule]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isCreateMode) {
      // 생성 모드
      if (!canCreate || !owner) return;

      createTransaction(
        {
          transaction_date: formData.transaction_date,
          merchant_name: formData.merchant_name,
          amount: Number(formData.amount),
          category: formData.category,
          memo: formData.memo || undefined,
          source_type: '기타',
          owner: owner,
          transaction_type: defaultTransactionType,
        },
        {
          onSuccess: () => {
            onOpenChange(false);
          },
        }
      );
    } else {
      // 편집 모드
      if (!transaction || !hasChanges) return;

      const oldMerchantName = transaction.merchant_name;
      const newMerchantName = formData.merchant_name;
      const oldCategory = transaction.category;
      const newCategory = formData.category;
      const txCopy = { ...transaction }; // 트랜잭션 복사본

      updateTransaction(
        {
          id: transaction.id,
          data: {
            transaction_date: formData.transaction_date,
            merchant_name: formData.merchant_name,
            amount: Number(formData.amount),
            category: formData.category,
            memo: formData.memo || undefined,
            mapping_scope: mappingScope,
          },
        },
        {
          onSuccess: () => {
            // 유사 패턴이 없는 경우에만 여기서 룰 생성 (유사 패턴이 있으면 팝업에서 처리)
            // 룰 생성은 mappingScope가 none이 아니고 canCreateRule일 때만
            const willShowSimilarModal = (hasMerchantChanged || hasCategoryChanged) && onFieldsChanged;
            if (mappingScope !== 'none' && canCreateRule && !willShowSimilarModal) {
              handleCreateRule();
            }

            onOpenChange(false);

            // 이용처 또는 카테고리 변경 시 콜백 호출 (둘 다 가능)
            if ((hasMerchantChanged || hasCategoryChanged) && onFieldsChanged) {
              const changes: {
                merchant?: { old: string; new: string };
                category?: { old: Category; new: Category };
              } = {};

              if (hasMerchantChanged) {
                changes.merchant = { old: oldMerchantName, new: newMerchantName };
              }
              if (hasCategoryChanged) {
                changes.category = { old: oldCategory, new: newCategory };
              }

              onFieldsChanged(txCopy, changes, mappingScope !== 'none');
            }
          },
        }
      );
    }
  };

  const handleDelete = () => {
    if (!transaction) return;

    deleteTransaction(transaction.id, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md mx-auto rounded-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
            {isCreateMode ? '내역 추가' : '상세 내역'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            거래 내역을 추가하거나 수정 및 삭제합니다.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" style={isInteractive ? undefined : { pointerEvents: 'none' }}>
          {/* 다른 owner 거래 경고 배너 */}
          {isOtherOwnerTx && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
              <span className="shrink-0 mt-0.5">&#9888;</span>
              <span>
                이 거래는 <b>{OWNER_NAMES[transaction.owner]}</b>의 거래입니다.
                현재 <b>{OWNER_NAMES[currentUser]}</b> 계정으로 수정합니다.
              </span>
            </div>
          )}

          {/* 날짜 */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              날짜
            </label>
            <Input
              type="date"
              value={formData.transaction_date}
              onChange={(e) =>
                setFormData({ ...formData, transaction_date: e.target.value })
              }
              disabled={isPending}
              className="rounded-xl"
            />
          </div>

          {/* 이용처 */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              이용처
            </label>
            <Input
              value={formData.merchant_name}
              onChange={(e) =>
                setFormData({ ...formData, merchant_name: e.target.value })
              }
              disabled={isPending}
              className="rounded-xl"
            />
          </div>

          {/* 금액 */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              금액
            </label>
            <Input
              type="number"
              value={formData.amount}
              onChange={(e) =>
                setFormData({ ...formData, amount: e.target.value })
              }
              disabled={isPending}
              className="rounded-xl"
            />
          </div>

          {/* 카테고리 */}
          <div className="relative">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              카테고리
              {transactionType === 'income' && (
                <span className="ml-2 text-xs text-blue-500 font-normal">(소득)</span>
              )}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {categoryList.map((category) => {
                const typeUi = ui[transactionType];
                const isSelected = formData.category === category;

                return (
                  <Badge
                    key={category}
                    variant="secondary"
                    className={`cursor-pointer text-xs border-0 ${
                      isSelected
                        ? `${typeUi.bgStrong} text-white`
                        : `${typeUi.bg} ${typeUi.text} hover:${typeUi.bgActive}`
                    } ${isPending ? 'opacity-50 pointer-events-none' : ''}`}
                    onClick={() =>
                      setFormData({ ...formData, category: category as Category })
                    }
                  >
                    {category}
                  </Badge>
                );
              })}
              {/* 새 카테고리 추가 버튼 */}
              <button
                type="button"
                onClick={() => setShowQuickCreate(true)}
                disabled={isPending}
                className="w-6 h-6 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition-colors disabled:opacity-50"
                title="새 카테고리 추가"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 빠른 카테고리 생성 팝업 */}
            {showQuickCreate && (
              <QuickCreateCategoryPopup
                transactionType={transactionType}
                owner={transaction?.owner || owner}
                merchantName={transaction?.merchant_name || formData.merchant_name}
                onCreated={(categoryName) => {
                  setFormData({ ...formData, category: categoryName as Category });
                  setShowQuickCreate(false);
                }}
                onCancel={() => setShowQuickCreate(false)}
              />
            )}
          </div>

          {/* 메모 */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              메모
            </label>
            <Input
              value={formData.memo}
              onChange={(e) =>
                setFormData({ ...formData, memo: e.target.value })
              }
              placeholder="메모 입력..."
              disabled={isPending}
              className="rounded-xl"
            />
          </div>

          {/* 매핑 저장 범위 선택 (이용처/카테고리 변경 시에만 표시) */}
          {!isCreateMode && (hasMerchantChanged || hasCategoryChanged) && (
            <div className="pt-3 border-t">
              <p className="text-xs text-slate-500 mb-2">앞으로도 이 패턴 자동 수정</p>
              <div className="flex gap-1.5">
                {(
                  [
                    { value: 'personal', label: '나만' },
                    { value: 'shared', label: '공통' },
                  ] as { value: MappingScope; label: string }[]
                ).map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    disabled={isPending}
                    onClick={() => setMappingScope(prev => prev === value ? 'none' : value)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      mappingScope === value
                        ? 'bg-brand-primary text-white border-brand-primary'
                        : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
                    } disabled:opacity-50`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 버튼 그룹 */}
          <div className="flex gap-2 pt-4">
            {isCreateMode ? (
              // 생성 모드: 추가 버튼만 표시
              <button
                type="submit"
                disabled={!canCreate || isPending}
                className="flex-1 py-2.5 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreating ? '추가 중...' : '추가하기'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-red-500 rounded-xl hover:bg-red-600 disabled:opacity-50"
                  disabled={isPending}
                >
                  삭제하기
                </button>
                <button
                  type="submit"
                  disabled={!hasChanges || isPending}
                  className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-colors ${
                    !hasChanges || isPending
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-brand-primary text-white hover:bg-brand-primary-hover'
                  }`}
                >
                  {isUpdating ? '수정 중...' : '수정 완료'}
                </button>
              </>
            )}
          </div>
        </form>

        {/* 삭제 확인 모달 */}
        <DeleteConfirmModal
          open={showDeleteConfirm}
          onOpenChange={setShowDeleteConfirm}
          transaction={transaction}
          modalId="delete-confirm-from-edit"
          onDeleted={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
