/**
 * 부족한 업로드 내역 안내 패널
 * 각 (owner × source_type)별로 누락된 달을 목록으로 보여주고
 * 월별 무시 또는 source_type 전체 무시 처리 가능
 */

'use client';

import { useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, Upload, EyeOff, X } from 'lucide-react';
import { useMissingUploads, type MissingUploadGroup } from '@/hooks/useMissingUploads';
import { useAppContext } from '@/contexts/AppContext';
import type { Owner } from '@/types';

const OWNER_LABEL: Record<Owner, string> = {
  husband: '남편',
  wife: '아내',
  solo: '',
};

function formatMonth(ym: string): string {
  const [y, m] = ym.split('-');
  return `${y}년 ${parseInt(m)}월`;
}

interface GroupCardProps {
  group: MissingUploadGroup;
  accountMode: 'couple' | 'single';
  onDismissMonth: (owner: Owner, source_type: string, month: string) => void;
  onDismissAll: (owner: Owner, source_type: string) => void;
  onUpload: () => void;
}

function GroupCard({ group, accountMode, onDismissMonth, onDismissAll, onUpload }: GroupCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [confirmDismissAll, setConfirmDismissAll] = useState(false);

  const label = accountMode === 'couple'
    ? `${OWNER_LABEL[group.owner]} · ${group.source_type}`
    : group.source_type;

  return (
    <div className="bg-white rounded-2xl border border-amber-100 overflow-hidden">
      {/* 헤더 */}
      <button
        className="w-full flex items-center gap-2 px-4 py-3 text-left"
        onClick={() => setExpanded(v => !v)}
      >
        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
        <span className="flex-1 text-sm font-medium text-slate-800">{label}</span>
        <span className="text-xs text-slate-400 mr-1">{group.months.length}개월 누락</span>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-slate-100">
          {/* 월별 목록 */}
          <div className="px-4 py-2 space-y-1.5 max-h-48 overflow-y-auto">
            {group.months.map(month => (
              <div key={month} className="flex items-center gap-2">
                <span className="flex-1 text-sm text-slate-600">{formatMonth(month)}</span>
                <button
                  onClick={onUpload}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-brand-primary rounded-lg hover:bg-brand-primary-hover transition-colors"
                >
                  <Upload className="w-3 h-3" />
                  업로드
                </button>
                <button
                  onClick={() => onDismissMonth(group.owner, group.source_type, month)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-500 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  <EyeOff className="w-3 h-3" />
                  무시
                </button>
              </div>
            ))}
          </div>

          {/* 전체 무시 */}
          <div className="px-4 pb-3">
            {confirmDismissAll ? (
              <div className="flex items-center gap-2 mt-1">
                <span className="flex-1 text-xs text-slate-500">
                  {group.source_type} 내역을 앞으로 표시하지 않을까요?
                </span>
                <button
                  onClick={() => setConfirmDismissAll(false)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-500 bg-slate-100 rounded-lg"
                >
                  취소
                </button>
                <button
                  onClick={() => {
                    onDismissAll(group.owner, group.source_type);
                    setConfirmDismissAll(false);
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-red-500 rounded-lg"
                >
                  전체 무시
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDismissAll(true)}
                className="text-xs text-slate-400 hover:text-slate-600 transition-colors mt-1"
              >
                {group.source_type} 더 이상 안 씀 → 전체 무시
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface MissingUploadsPanelProps {
  onUploadClick: () => void;
}

export function MissingUploadsPanel({ onUploadClick }: MissingUploadsPanelProps) {
  const { currentUser, accountMode } = useAppContext();
  const { groups, isLoading, dismiss, dismissAll } = useMissingUploads(
    accountMode === 'single' ? currentUser : null
  );
  const [collapsed, setCollapsed] = useState(false);

  if (isLoading || groups.length === 0) return null;

  const totalMissing = groups.reduce((s, g) => s + g.months.length, 0);

  return (
    <div className="px-5 pb-3">
      <div className="max-w-lg mx-auto">
        {/* 패널 헤더 */}
        <button
          className="w-full flex items-center gap-2 mb-2"
          onClick={() => setCollapsed(v => !v)}
        >
          <AlertCircle className="w-4 h-4 text-amber-500" />
          <span className="flex-1 text-sm font-semibold text-amber-700 text-left">
            누락된 내역 {totalMissing}건 발견
          </span>
          <X
            className="w-4 h-4 text-slate-400 hover:text-slate-600"
            onClick={e => {
              e.stopPropagation();
              setCollapsed(true);
            }}
          />
        </button>

        {!collapsed && (
          <div className="space-y-2">
            {groups.map(group => (
              <GroupCard
                key={`${group.owner}|${group.source_type}`}
                group={group}
                accountMode={accountMode}
                onDismissMonth={(owner, source_type, month) =>
                  dismiss({ owner, source_type, billing_month: month })
                }
                onDismissAll={(owner, source_type) => dismissAll(owner, source_type)}
                onUpload={onUploadClick}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
