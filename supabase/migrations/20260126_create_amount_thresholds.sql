-- 금액 임계값 설정 테이블
-- 소득/지출 최소금액 설정으로 임계값 미만 거래 무시

-- 1. 임계값 설정 테이블 생성
CREATE TABLE IF NOT EXISTS amount_thresholds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner TEXT NOT NULL,                  -- 'husband' | 'wife' | 'solo'
    income_threshold INTEGER DEFAULT 0,   -- 소득 임계값 (미만 무시)
    expense_threshold INTEGER DEFAULT 0,  -- 지출 임계값 (미만 무시)
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(owner),
    CONSTRAINT amount_thresholds_owner_check CHECK (owner = ANY (ARRAY['husband'::text, 'wife'::text, 'solo'::text]))
);

-- 인덱스
CREATE INDEX idx_amount_thresholds_owner ON amount_thresholds(owner);

-- RLS 정책
ALTER TABLE amount_thresholds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all operations for authenticated users"
ON amount_thresholds FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- 2. transactions 테이블에 삭제 사유 컬럼 추가 (복원용)
-- 'threshold' = 임계값으로 삭제됨 (복원 대상)
-- 'manual' = 사용자가 직접 삭제함 (복원 대상 아님)
ALTER TABLE transactions
ADD COLUMN IF NOT EXISTS deleted_reason TEXT;

-- 삭제 사유 체크 제약
ALTER TABLE transactions
ADD CONSTRAINT transactions_deleted_reason_check
CHECK (deleted_reason IS NULL OR deleted_reason = ANY (ARRAY['threshold'::text, 'manual'::text]));

-- 기존 삭제된 거래는 수동 삭제로 간주
UPDATE transactions
SET deleted_reason = 'manual'
WHERE is_deleted = true AND deleted_reason IS NULL;

-- 삭제 사유 인덱스 (복원 쿼리 최적화)
CREATE INDEX idx_transactions_deleted_reason ON transactions(deleted_reason) WHERE deleted_reason IS NOT NULL;
