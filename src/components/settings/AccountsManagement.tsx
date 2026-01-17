/**
 * 계좌 관리 컴포넌트
 * 내 계좌 목록을 관리하고, 이체 거래 탐지에 활용
 */

'use client';

import { useState, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Loader2,
  Building2,
  CreditCard,
  Check,
  X,
  Edit2,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  useAccounts,
  useCreateAccount,
  useUpdateAccount,
  useDeleteAccount,
} from '@/hooks/useAccounts';
import type { Account, CreateAccountDto, Owner } from '@/types';

/** 주요 은행 목록 */
const BANK_OPTIONS = [
  '우리은행',
  'KB국민은행',
  '신한은행',
  '하나은행',
  '토스뱅크',
  'NH농협은행',
  'IBK기업은행',
  '카카오뱅크',
  '기타',
];

interface AccountsManagementProps {
  owner: Owner;
}

export function AccountsManagement({ owner }: AccountsManagementProps) {
  const { data: accounts = [], isLoading, error, refetch } = useAccounts(owner);
  const { mutate: createAccount, isPending: isCreating } = useCreateAccount();
  const { mutate: updateAccount, isPending: isUpdating } = useUpdateAccount();
  const { mutate: deleteAccount, isPending: isDeleting } = useDeleteAccount();

  const [isAddMode, setIsAddMode] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // 폼 상태
  const [formData, setFormData] = useState<CreateAccountDto>({
    owner,
    bank_name: '',
    account_alias: '',
    account_no_masked: '',
    is_internal: true,
  });

  const resetForm = useCallback(() => {
    setFormData({
      owner,
      bank_name: '',
      account_alias: '',
      account_no_masked: '',
      is_internal: true,
    });
    setIsAddMode(false);
    setEditingAccount(null);
  }, [owner]);

  const handleSubmit = () => {
    if (!formData.bank_name || !formData.account_alias) return;

    if (editingAccount) {
      updateAccount(
        {
          id: editingAccount.id,
          data: {
            bank_name: formData.bank_name,
            account_alias: formData.account_alias,
            account_no_masked: formData.account_no_masked,
            is_internal: formData.is_internal,
          },
        },
        {
          onSuccess: () => {
            resetForm();
            refetch();
          },
        }
      );
    } else {
      createAccount(formData, {
        onSuccess: () => {
          resetForm();
          refetch();
        },
      });
    }
  };

  const handleDelete = (id: string) => {
    if (!confirm('계좌를 삭제하시겠습니까?')) return;
    setDeletingId(id);
    deleteAccount(id, {
      onSettled: () => {
        setDeletingId(null);
        refetch();
      },
    });
  };

  const handleEdit = (account: Account) => {
    setEditingAccount(account);
    setFormData({
      owner: account.owner,
      bank_name: account.bank_name,
      account_alias: account.account_alias,
      account_no_masked: account.account_no_masked || '',
      is_internal: account.is_internal,
    });
    setIsAddMode(true);
  };

  // 로딩 상태
  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  // 에러 상태
  if (error) {
    return (
      <div className="py-8 text-center text-red-500">
        <p>계좌를 불러오는데 실패했습니다.</p>
        <button onClick={() => refetch()} className="mt-2 text-sm text-brand-primary hover:underline">
          다시 시도
        </button>
      </div>
    );
  }

  // 내부/외부 계좌 분리
  const internalAccounts = accounts.filter((a) => a.is_internal && a.is_active);
  const externalAccounts = accounts.filter((a) => !a.is_internal && a.is_active);

  return (
    <div className="py-2">
      {/* 헤더 + 추가 버튼 */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-medium text-slate-900">내 계좌 관리</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            이체 거래 자동 탐지에 활용됩니다
          </p>
        </div>
        <button
          onClick={() => setIsAddMode(true)}
          className="p-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primary-hover"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* 계좌 추가/수정 폼 */}
      {isAddMode && (
        <div className="mb-4 p-4 bg-slate-50 rounded-xl space-y-3">
          <h3 className="font-medium text-slate-900">
            {editingAccount ? '계좌 수정' : '새 계좌 추가'}
          </h3>

          {/* 은행 선택 */}
          <div>
            <label className="block text-xs text-slate-500 mb-1">은행</label>
            <select
              value={formData.bank_name}
              onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
            >
              <option value="">선택하세요</option>
              {BANK_OPTIONS.map((bank) => (
                <option key={bank} value={bank}>{bank}</option>
              ))}
            </select>
          </div>

          {/* 별칭 */}
          <div>
            <label className="block text-xs text-slate-500 mb-1">계좌 별칭</label>
            <Input
              value={formData.account_alias}
              onChange={(e) => setFormData({ ...formData, account_alias: e.target.value })}
              placeholder="예: 급여통장, 생활비통장"
              className="rounded-xl"
            />
          </div>

          {/* 계좌번호 (마스킹) */}
          <div>
            <label className="block text-xs text-slate-500 mb-1">계좌번호 (선택)</label>
            <Input
              value={formData.account_no_masked || ''}
              onChange={(e) => setFormData({ ...formData, account_no_masked: e.target.value })}
              placeholder="예: ****-***-123456"
              className="rounded-xl"
            />
          </div>

          {/* 내부/외부 계좌 */}
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="accountType"
                checked={formData.is_internal}
                onChange={() => setFormData({ ...formData, is_internal: true })}
                className="w-4 h-4 text-brand-primary"
              />
              <span className="text-sm">내 계좌</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="accountType"
                checked={!formData.is_internal}
                onChange={() => setFormData({ ...formData, is_internal: false })}
                className="w-4 h-4 text-brand-primary"
              />
              <span className="text-sm">외부 계좌 (타인)</span>
            </label>
          </div>

          {/* 버튼 */}
          <div className="flex gap-2 pt-2">
            <button
              onClick={resetForm}
              className="flex-1 py-2 text-sm font-medium text-slate-600 bg-white border rounded-xl hover:bg-slate-50"
            >
              취소
            </button>
            <button
              onClick={handleSubmit}
              disabled={!formData.bank_name || !formData.account_alias || isCreating || isUpdating}
              className="flex-1 py-2 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {isCreating || isUpdating ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : editingAccount ? (
                '수정'
              ) : (
                '추가'
              )}
            </button>
          </div>
        </div>
      )}

      {/* 계좌 목록 - 내 계좌 */}
      {internalAccounts.length > 0 && (
        <div className="mb-4">
          <h4 className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5" />
            내 계좌 ({internalAccounts.length})
          </h4>
          <div className="space-y-2">
            {internalAccounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl"
              >
                <div className="w-10 h-10 bg-brand-primary/10 rounded-full flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-brand-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900 text-sm">{account.account_alias}</span>
                    <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700">
                      {account.bank_name}
                    </Badge>
                  </div>
                  {account.account_no_masked && (
                    <p className="text-xs text-slate-400 mt-0.5">{account.account_no_masked}</p>
                  )}
                </div>
                <button
                  onClick={() => handleEdit(account)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(account.id)}
                  disabled={isDeleting && deletingId === account.id}
                  className="p-2 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-lg disabled:opacity-50"
                >
                  {isDeleting && deletingId === account.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 계좌 목록 - 외부 계좌 */}
      {externalAccounts.length > 0 && (
        <div className="mb-4">
          <h4 className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5" />
            외부 계좌 ({externalAccounts.length})
          </h4>
          <div className="space-y-2">
            {externalAccounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl opacity-75"
              >
                <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-slate-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-700 text-sm">{account.account_alias}</span>
                    <Badge variant="secondary" className="text-xs bg-slate-100 text-slate-600">
                      {account.bank_name}
                    </Badge>
                  </div>
                  {account.account_no_masked && (
                    <p className="text-xs text-slate-400 mt-0.5">{account.account_no_masked}</p>
                  )}
                </div>
                <button
                  onClick={() => handleEdit(account)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(account.id)}
                  disabled={isDeleting && deletingId === account.id}
                  className="p-2 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-lg disabled:opacity-50"
                >
                  {isDeleting && deletingId === account.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 빈 상태 */}
      {accounts.length === 0 && !isAddMode && (
        <div className="py-12 text-center text-slate-400">
          <Building2 className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">등록된 계좌가 없습니다</p>
          <button
            onClick={() => setIsAddMode(true)}
            className="mt-2 text-sm text-brand-primary hover:underline"
          >
            계좌 추가하기
          </button>
        </div>
      )}

      {/* 안내 문구 */}
      <p className="mt-4 text-xs text-slate-400 text-center">
        등록된 계좌 간 이체는 자동으로 이체 거래로 분류됩니다
      </p>
    </div>
  );
}
