/**
 * 은행 거래 룰 관리 컴포넌트
 * 통장 거래 패턴(룰)을 확인, 생성, 수정, 삭제
 */

'use client';

import { useState, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Loader2,
  Zap,
  Ban,
  Tag,
  Store,
  ChevronDown,
  ChevronUp,
  ToggleLeft,
  ToggleRight,
  Edit2,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  useRules,
  useCreateRule,
  useUpdateRule,
  useDeleteRule,
  useToggleRule,
} from '@/hooks/useRules';
import type {
  BankRule,
  CreateBankRuleDto,
  Owner,
  RuleMatchField,
  RuleMatchType,
  FlowType,
  Category,
  ALL_EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from '@/types';

/** 매칭 필드 라벨 */
const MATCH_FIELD_LABELS: Record<RuleMatchField, string> = {
  descriptionNorm: '적요 (정규화)',
  rawDescription: '적요 (원본)',
  counterpartyNorm: '거래상대방 (정규화)',
  rawCounterparty: '거래상대방 (원본)',
  merchant: '이용처명',
};

/** 매칭 타입 라벨 */
const MATCH_TYPE_LABELS: Record<RuleMatchType, string> = {
  contains: '포함',
  startsWith: '시작',
  endsWith: '끝',
  equals: '일치',
  regex: '정규식',
};

/** FlowType 라벨 */
const FLOW_TYPE_LABELS: Record<FlowType, string> = {
  EXPENSE: '지출',
  INCOME: '소득',
  TRANSFER: '이체',
  IGNORE: '무시',
  ADJUSTMENT: '조정',
};

/** 액션 타입 */
type ActionType = 'flowType' | 'category' | 'merchant' | 'ignore';

interface RulesManagementProps {
  owner: Owner;
}

export function RulesManagement({ owner }: RulesManagementProps) {
  const { data: rules = [], isLoading, error, refetch } = useRules(owner);
  const { mutate: createRule, isPending: isCreating } = useCreateRule();
  const { mutate: updateRule, isPending: isUpdating } = useUpdateRule();
  const { mutate: deleteRule, isPending: isDeleting } = useDeleteRule();
  const { mutate: toggleRule, isPending: isToggling } = useToggleRule();

  const [isAddMode, setIsAddMode] = useState(false);
  const [editingRule, setEditingRule] = useState<BankRule | null>(null);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // 필터 상태
  const [actionFilter, setActionFilter] = useState<ActionType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // 새 룰 폼 상태
  const [formData, setFormData] = useState<CreateBankRuleDto>({
    owner,
    name: '',
    match_field: 'descriptionNorm',
    match_type: 'contains',
    match_value: '',
    priority: 100,
    enabled: true,
  });

  const resetForm = useCallback(() => {
    setFormData({
      owner,
      name: '',
      match_field: 'descriptionNorm',
      match_type: 'contains',
      match_value: '',
      priority: 100,
      enabled: true,
    });
    setIsAddMode(false);
    setEditingRule(null);
  }, [owner]);

  const handleSubmit = () => {
    if (!formData.name || !formData.match_value) return;

    if (editingRule) {
      updateRule(
        { id: editingRule.id, data: formData },
        {
          onSuccess: () => {
            resetForm();
            refetch();
          },
        }
      );
    } else {
      createRule(formData, {
        onSuccess: () => {
          resetForm();
          refetch();
        },
      });
    }
  };

  const handleDelete = (id: string) => {
    if (!confirm('룰을 삭제하시겠습니까?')) return;
    setDeletingId(id);
    deleteRule(id, {
      onSettled: () => {
        setDeletingId(null);
        refetch();
      },
    });
  };

  const handleToggle = (rule: BankRule) => {
    toggleRule({ id: rule.id, enabled: !rule.enabled });
  };

  const handleEdit = (rule: BankRule) => {
    setEditingRule(rule);
    setFormData({
      owner: rule.owner,
      name: rule.name,
      match_field: rule.match_field,
      match_type: rule.match_type,
      match_value: rule.match_value,
      min_amount: rule.min_amount,
      max_amount: rule.max_amount,
      source_type: rule.source_type,
      account_id: rule.account_id,
      priority: rule.priority,
      enabled: rule.enabled,
      action_flow_type: rule.action_flow_type,
      action_category: rule.action_category,
      action_merchant_name: rule.action_merchant_name,
      action_ignore: rule.action_ignore,
    });
    setIsAddMode(true);
  };

  // 필터링된 룰 목록
  const filteredRules = rules.filter((rule) => {
    // 액션 필터
    if (actionFilter !== 'all') {
      if (actionFilter === 'flowType' && !rule.action_flow_type) return false;
      if (actionFilter === 'category' && !rule.action_category) return false;
      if (actionFilter === 'merchant' && !rule.action_merchant_name) return false;
      if (actionFilter === 'ignore' && !rule.action_ignore) return false;
    }

    // 검색 필터
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        rule.name.toLowerCase().includes(query) ||
        rule.match_value.toLowerCase().includes(query)
      );
    }

    return true;
  });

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
        <p>룰을 불러오는데 실패했습니다.</p>
        <button onClick={() => refetch()} className="mt-2 text-sm text-brand-primary hover:underline">
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <div className="py-2">
      {/* 필터 + 추가 버튼 */}
      <div className="flex flex-col gap-3 mb-4">
        <div className="flex items-center gap-2">
          {/* 액션 필터 */}
          <div className="flex gap-1 flex-1 overflow-x-auto">
            {(['all', 'flowType', 'category', 'merchant', 'ignore'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setActionFilter(type)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  actionFilter === type
                    ? 'bg-brand-primary text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {type === 'all' && '전체'}
                {type === 'flowType' && <><Zap className="w-3 h-3 inline mr-1" />흐름</>}
                {type === 'category' && <><Tag className="w-3 h-3 inline mr-1" />카테고리</>}
                {type === 'merchant' && <><Store className="w-3 h-3 inline mr-1" />이용처</>}
                {type === 'ignore' && <><Ban className="w-3 h-3 inline mr-1" />무시</>}
              </button>
            ))}
          </div>
          {/* 추가 버튼 */}
          <button
            onClick={() => setIsAddMode(true)}
            className="p-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primary-hover"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* 검색 */}
        <Input
          placeholder="룰 이름 또는 패턴 검색..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="rounded-xl"
        />
      </div>

      {/* 룰 추가/수정 폼 */}
      {isAddMode && (
        <div className="mb-4 p-4 bg-slate-50 rounded-xl space-y-3">
          <h3 className="font-medium text-slate-900">
            {editingRule ? '룰 수정' : '새 룰 추가'}
          </h3>

          {/* 이름 */}
          <div>
            <label className="block text-xs text-slate-500 mb-1">룰 이름</label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="예: 급여 입금"
              className="rounded-xl"
            />
          </div>

          {/* 조건 */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-slate-500 mb-1">매칭 필드</label>
              <select
                value={formData.match_field}
                onChange={(e) =>
                  setFormData({ ...formData, match_field: e.target.value as RuleMatchField })
                }
                className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
              >
                {Object.entries(MATCH_FIELD_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">매칭 방식</label>
              <select
                value={formData.match_type}
                onChange={(e) =>
                  setFormData({ ...formData, match_type: e.target.value as RuleMatchType })
                }
                className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
              >
                {Object.entries(MATCH_TYPE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* 매칭 값 */}
          <div>
            <label className="block text-xs text-slate-500 mb-1">패턴</label>
            <Input
              value={formData.match_value}
              onChange={(e) => setFormData({ ...formData, match_value: e.target.value })}
              placeholder="예: 급여, 월급, PAYROLL"
              className="rounded-xl"
            />
          </div>

          {/* 액션 선택 */}
          <div className="pt-2 border-t">
            <label className="block text-xs text-slate-500 mb-2">액션 (하나 이상 선택)</label>

            {/* FlowType */}
            <div className="flex items-center gap-2 mb-2">
              <input
                type="checkbox"
                id="action-flow"
                checked={!!formData.action_flow_type}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    action_flow_type: e.target.checked ? 'INCOME' : null,
                  })
                }
                className="rounded"
              />
              <label htmlFor="action-flow" className="text-sm">흐름 유형 변경</label>
              {formData.action_flow_type && (
                <select
                  value={formData.action_flow_type}
                  onChange={(e) =>
                    setFormData({ ...formData, action_flow_type: e.target.value as FlowType })
                  }
                  className="flex-1 px-2 py-1 text-sm border rounded-lg bg-white"
                >
                  {Object.entries(FLOW_TYPE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Category */}
            <div className="flex items-center gap-2 mb-2">
              <input
                type="checkbox"
                id="action-category"
                checked={!!formData.action_category}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    action_category: e.target.checked ? '기타' : null,
                  })
                }
                className="rounded"
              />
              <label htmlFor="action-category" className="text-sm">카테고리 지정</label>
              {formData.action_category && (
                <Input
                  value={formData.action_category}
                  onChange={(e) =>
                    setFormData({ ...formData, action_category: e.target.value as Category })
                  }
                  placeholder="카테고리"
                  className="flex-1 rounded-lg h-8"
                />
              )}
            </div>

            {/* Merchant */}
            <div className="flex items-center gap-2 mb-2">
              <input
                type="checkbox"
                id="action-merchant"
                checked={!!formData.action_merchant_name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    action_merchant_name: e.target.checked ? '' : null,
                  })
                }
                className="rounded"
              />
              <label htmlFor="action-merchant" className="text-sm">이용처명 변경</label>
              {formData.action_merchant_name !== null && formData.action_merchant_name !== undefined && (
                <Input
                  value={formData.action_merchant_name}
                  onChange={(e) =>
                    setFormData({ ...formData, action_merchant_name: e.target.value })
                  }
                  placeholder="새 이용처명"
                  className="flex-1 rounded-lg h-8"
                />
              )}
            </div>

            {/* Ignore */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="action-ignore"
                checked={!!formData.action_ignore}
                onChange={(e) =>
                  setFormData({ ...formData, action_ignore: e.target.checked || null })
                }
                className="rounded"
              />
              <label htmlFor="action-ignore" className="text-sm">무시 (집계 제외)</label>
            </div>
          </div>

          {/* 우선순위 */}
          <div>
            <label className="block text-xs text-slate-500 mb-1">우선순위 (낮을수록 먼저)</label>
            <Input
              type="number"
              value={formData.priority}
              onChange={(e) => setFormData({ ...formData, priority: Number(e.target.value) })}
              className="rounded-xl w-24"
            />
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
              disabled={!formData.name || !formData.match_value || isCreating || isUpdating}
              className="flex-1 py-2 text-sm font-medium text-white bg-brand-primary rounded-xl hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {isCreating || isUpdating ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : editingRule ? (
                '수정'
              ) : (
                '추가'
              )}
            </button>
          </div>
        </div>
      )}

      {/* 룰 목록 */}
      {filteredRules.length === 0 ? (
        <div className="py-12 text-center text-slate-400">
          <Zap className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">저장된 룰이 없습니다</p>
          <button
            onClick={() => setIsAddMode(true)}
            className="mt-2 text-sm text-brand-primary hover:underline"
          >
            새 룰 추가하기
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRules.map((rule) => (
            <div
              key={rule.id}
              className={`p-3 rounded-xl transition-colors ${
                rule.enabled ? 'bg-slate-50' : 'bg-slate-100 opacity-60'
              }`}
            >
              <div className="flex items-center gap-2">
                {/* 토글 */}
                <button
                  onClick={() => handleToggle(rule)}
                  disabled={isToggling}
                  className="text-slate-400 hover:text-brand-primary"
                >
                  {rule.enabled ? (
                    <ToggleRight className="w-6 h-6 text-brand-primary" />
                  ) : (
                    <ToggleLeft className="w-6 h-6" />
                  )}
                </button>

                {/* 내용 */}
                <div
                  className="flex-1 cursor-pointer"
                  onClick={() => setExpandedRuleId(expandedRuleId === rule.id ? null : rule.id)}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900 text-sm">{rule.name}</span>
                    <span className="text-xs text-slate-400">#{rule.priority}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {MATCH_FIELD_LABELS[rule.match_field]} {MATCH_TYPE_LABELS[rule.match_type]} "{rule.match_value}"
                  </p>
                  {/* 액션 뱃지 */}
                  <div className="flex gap-1 mt-1.5">
                    {rule.action_flow_type && (
                      <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700">
                        {FLOW_TYPE_LABELS[rule.action_flow_type]}
                      </Badge>
                    )}
                    {rule.action_category && (
                      <Badge variant="secondary" className="text-xs bg-green-100 text-green-700">
                        {rule.action_category}
                      </Badge>
                    )}
                    {rule.action_merchant_name && (
                      <Badge variant="secondary" className="text-xs bg-purple-100 text-purple-700">
                        → {rule.action_merchant_name}
                      </Badge>
                    )}
                    {rule.action_ignore && (
                      <Badge variant="secondary" className="text-xs bg-red-100 text-red-700">
                        무시
                      </Badge>
                    )}
                  </div>
                </div>

                {/* 확장/축소 */}
                <button
                  onClick={() => setExpandedRuleId(expandedRuleId === rule.id ? null : rule.id)}
                  className="p-1 text-slate-400"
                >
                  {expandedRuleId === rule.id ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* 확장된 상세 정보 */}
              {expandedRuleId === rule.id && (
                <div className="mt-3 pt-3 border-t border-slate-200">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400">매칭 횟수:</span>
                      <span className="ml-1 text-slate-700">{rule.match_count}회</span>
                    </div>
                    {rule.min_amount && (
                      <div>
                        <span className="text-slate-400">최소 금액:</span>
                        <span className="ml-1 text-slate-700">{rule.min_amount.toLocaleString()}원</span>
                      </div>
                    )}
                    {rule.max_amount && (
                      <div>
                        <span className="text-slate-400">최대 금액:</span>
                        <span className="ml-1 text-slate-700">{rule.max_amount.toLocaleString()}원</span>
                      </div>
                    )}
                    {rule.source_type && (
                      <div>
                        <span className="text-slate-400">소스:</span>
                        <span className="ml-1 text-slate-700">{rule.source_type}</span>
                      </div>
                    )}
                  </div>

                  {/* 액션 버튼 */}
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => handleEdit(rule)}
                      className="flex-1 py-2 text-sm font-medium text-slate-600 bg-white border rounded-lg hover:bg-slate-50 flex items-center justify-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      수정
                    </button>
                    <button
                      onClick={() => handleDelete(rule.id)}
                      disabled={isDeleting && deletingId === rule.id}
                      className="py-2 px-4 text-sm font-medium text-red-500 bg-white border border-red-200 rounded-lg hover:bg-red-50 flex items-center justify-center gap-1"
                    >
                      {isDeleting && deletingId === rule.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 안내 문구 */}
      <p className="mt-4 text-xs text-slate-400 text-center">
        룰은 우선순위가 낮은 것부터 먼저 적용됩니다
      </p>
    </div>
  );
}
