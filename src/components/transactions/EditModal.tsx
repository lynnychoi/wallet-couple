/**
 * 거래 내역 편집/삭제/추가 모달 컴포넌트
 */

'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Zap, ChevronDown, ChevronUp, Loader2, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ALL_EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category, type Transaction, type Owner, type SourceType } from '@/types';
import { CATEGORY_COLORS } from './TransactionRow';
import {
  useUpdateTransaction,
  useDeleteTransaction,
  useCreateTransaction,
} from '@/hooks/useTransactions';
import { useCreateRule, usePreviewRule } from '@/hooks/useRules';
import { useModalBackHandler } from '@/hooks/useModalBackHandler';
import { useCategories } from '@/hooks/useCategories';
import { QuickCreateCategoryPopup } from './QuickCreateCategoryPopup';
import { getBadgeColorClass } from '@/constants/colors';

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
  /** 이용처 또는 카테고리 변경 시 콜백 (둘 다 변경되면 함께 전달) */
  onFieldsChanged?: (
    transaction: Transaction,
    changes: {
      merchant?: { old: string; new: string };
      category?: { old: Category; new: Category };
    }
  ) => void;
}

export function EditModal({
  open,
  onOpenChange,
  transaction,
  modalId = 'edit-modal',
  owner,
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

  // 룰 생성 관련 상태
  const [showRuleOptions, setShowRuleOptions] = useState(false);
  const [createRuleChecked, setCreateRuleChecked] = useState(false);
  const [ruleScope, setRuleScope] = useState<RuleScope>('source');
  const [previewCount, setPreviewCount] = useState<number | null>(null);

  // 빠른 카테고리 생성 상태
  const [showQuickCreate, setShowQuickCreate] = useState(false);

  const { mutate: updateTransaction, isPending: isUpdating } =
    useUpdateTransaction();
  const { mutate: deleteTransaction, isPending: isDeleting } =
    useDeleteTransaction();
  const { mutate: createTransaction, isPending: isCreating } =
    useCreateTransaction();
  const { mutate: createRule, isPending: isCreatingRule } = useCreateRule();
  const { mutate: previewRule, isPending: isPreviewing } = usePreviewRule();

  const isPending = isUpdating || isDeleting || isCreating || isCreatingRule;

  // 은행 거래 여부
  const isBankTransaction = transaction && BANK_SOURCE_TYPES.includes(transaction.source_type);

  // 동적 카테고리 조회
  const transactionType = transaction?.transaction_type || (isCreateMode ? 'expense' : 'expense');
  const { data: dynamicCategories = [] } = useCategories({ transactionType });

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
      setFormData({
        transaction_date: today,
        merchant_name: '',
        amount: '',
        category: '기타',
        memo: '',
      });
    }
    setShowDeleteConfirm(false);
    setShowRuleOptions(false);
    setCreateRuleChecked(false);
    setRuleScope('source');
    setPreviewCount(null);
  }, [transaction, open]);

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

  // 룰 미리보기 실행
  const handlePreviewRule = useCallback(() => {
    if (!transaction || !canCreateRule) return;

    const rawData = transaction.raw_data as Record<string, string> | null;
    const matchValue = rawData?.rawDescription || rawData?.rawCounterparty || transaction.merchant_name;

    previewRule(
      {
        owner: transaction.owner,
        startDate: '2020-01-01',
        endDate: new Date().toISOString().split('T')[0],
        ruleData: {
          owner: transaction.owner,
          name: `${formData.merchant_name} 룰`,
          match_field: 'descriptionNorm',
          match_type: 'contains',
          match_value: matchValue,
          source_type: ruleScope === 'source' ? transaction.source_type : undefined,
          action_category: hasCategoryChanged ? formData.category : undefined,
          action_merchant_name: hasMerchantChanged ? formData.merchant_name : undefined,
        },
      },
      {
        onSuccess: (data) => {
          setPreviewCount(data.matchedTransactions);
        },
      }
    );
  }, [transaction, canCreateRule, formData, hasCategoryChanged, hasMerchantChanged, ruleScope, previewRule]);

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
          },
        },
        {
          onSuccess: () => {
            // 룰 생성이 체크되어 있으면 룰도 생성
            if (createRuleChecked && canCreateRule) {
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

              onFieldsChanged(txCopy, changes);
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

        <form onSubmit={handleSubmit} className="space-y-4">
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
              {transaction?.transaction_type === 'income' && (
                <span className="ml-2 text-xs text-blue-500 font-normal">(소득)</span>
              )}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {categoryList.map((category) => {
                const colorClass = getBadgeColorClass(category);
                const isSelected = formData.category === category;

                return (
                  <Badge
                    key={category}
                    variant="secondary"
                    className={`cursor-pointer text-xs ${colorClass} ${
                      isSelected ? 'ring-2 ring-brand-primary' : ''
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

          {/* 룰 생성 옵션 (은행 거래 + 변경사항이 있을 때만 표시) */}
          {canCreateRule && !isCreateMode && (
            <div className="pt-2 border-t">
              <button
                type="button"
                onClick={() => setShowRuleOptions(!showRuleOptions)}
                className="w-full flex items-center gap-2 p-3 bg-amber-50 rounded-xl hover:bg-amber-100 transition-colors"
              >
                <Zap className="w-4 h-4 text-amber-600" />
                <span className="flex-1 text-left text-sm font-medium text-amber-800">
                  이 수정으로 룰 만들기
                </span>
                {showRuleOptions ? (
                  <ChevronUp className="w-4 h-4 text-amber-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-amber-600" />
                )}
              </button>

              {showRuleOptions && (
                <div className="mt-3 p-3 bg-slate-50 rounded-xl space-y-3">
                  {/* 룰 생성 체크박스 */}
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createRuleChecked}
                      onChange={(e) => {
                        setCreateRuleChecked(e.target.checked);
                        if (e.target.checked) {
                          handlePreviewRule();
                        } else {
                          setPreviewCount(null);
                        }
                      }}
                      className="w-4 h-4 rounded text-brand-primary"
                      disabled={isPending}
                    />
                    <span className="text-sm text-slate-700">
                      수정 완료 시 룰 자동 생성
                    </span>
                  </label>

                  {createRuleChecked && (
                    <>
                      {/* 스코프 선택 */}
                      <div>
                        <p className="text-xs text-slate-500 mb-2">적용 범위</p>
                        <div className="flex gap-2">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="radio"
                              name="ruleScope"
                              checked={ruleScope === 'source'}
                              onChange={() => {
                                setRuleScope('source');
                                handlePreviewRule();
                              }}
                              className="w-3.5 h-3.5 text-brand-primary"
                              disabled={isPending}
                            />
                            <span className="text-xs text-slate-600">
                              {transaction?.source_type}만
                            </span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="radio"
                              name="ruleScope"
                              checked={ruleScope === 'global'}
                              onChange={() => {
                                setRuleScope('global');
                                handlePreviewRule();
                              }}
                              className="w-3.5 h-3.5 text-brand-primary"
                              disabled={isPending}
                            />
                            <span className="text-xs text-slate-600">전체</span>
                          </label>
                        </div>
                      </div>

                      {/* 영향받는 거래 수 */}
                      <div className="flex items-center gap-2 p-2 bg-white rounded-lg border">
                        {isPreviewing ? (
                          <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                        ) : (
                          <span className="text-xs text-slate-500">
                            이 룰이 적용될 거래:
                            <span className="ml-1 font-medium text-brand-primary">
                              {previewCount !== null ? `${previewCount}건` : '-'}
                            </span>
                          </span>
                        )}
                      </div>

                      {/* 적용 내용 요약 */}
                      <div className="text-xs text-slate-500">
                        <p className="font-medium text-slate-600 mb-1">적용 내용:</p>
                        <ul className="space-y-0.5 pl-3">
                          {hasCategoryChanged && (
                            <li>• 카테고리: {transaction?.category} → {formData.category}</li>
                          )}
                          {hasMerchantChanged && (
                            <li>• 이용처명: {transaction?.merchant_name} → {formData.merchant_name}</li>
                          )}
                        </ul>
                      </div>
                    </>
                  )}
                </div>
              )}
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
            ) : showDeleteConfirm ? (
              <div className="w-full bg-red-50 rounded-xl p-4">
                <p className="text-sm font-medium text-red-700 text-center mb-3">
                  정말 삭제하시겠습니까?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="flex-1 py-2.5 text-sm font-medium text-slate-700 bg-white rounded-xl hover:bg-slate-100 border border-slate-200"
                    disabled={isPending}
                  >
                    아니오
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="flex-1 py-2.5 text-sm font-medium text-white bg-red-500 rounded-xl hover:bg-red-600 disabled:opacity-50"
                    disabled={isPending}
                  >
                    {isDeleting ? '삭제 중...' : '예'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="px-4 py-2.5 text-sm font-medium text-red-500 hover:text-red-600"
                  disabled={isPending}
                >
                  삭제하기
                </button>
                <button
                  type="submit"
                  disabled={!hasChanges || isPending}
                  className="flex-1 py-2.5 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUpdating ? '수정 중...' : '수정 완료'}
                </button>
              </>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
