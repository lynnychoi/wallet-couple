-- 무시 패턴 테이블 생성
-- 통장/카드 업로드 시 특정 패턴의 거래를 자동으로 필터링

CREATE TABLE IF NOT EXISTS ignore_patterns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pattern TEXT NOT NULL,                -- 무시할 패턴 (예: '*계좌이체*', '<5000')
    description TEXT,                     -- 설명 (예: '계좌 이체 제외')
    pattern_type TEXT NOT NULL,           -- 'text' | 'amount' | 'merchant'
    owner TEXT,                           -- 'husband' | 'wife' | NULL (2인 계정 지원)
    match_count INTEGER DEFAULT 0,        -- 적용 횟수
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT ignore_patterns_owner_check CHECK (owner = ANY (ARRAY['husband'::text, 'wife'::text, NULL]))
);

-- 인덱스
CREATE INDEX idx_ignore_patterns_owner ON ignore_patterns(owner);
CREATE INDEX idx_ignore_patterns_pattern ON ignore_patterns(pattern);

-- RLS 정책 (기본적으로 모든 사용자 접근 가능)
ALTER TABLE ignore_patterns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable all operations for authenticated users"
ON ignore_patterns FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- 기존 우리은행 로더의 SKIP_PATTERNS를 ignore_patterns로 마이그레이션

-- 입금 제외 패턴
INSERT INTO ignore_patterns (pattern, description, pattern_type, owner) VALUES
('1002798840223', '본인 다른 계좌 이체', 'merchant', NULL),
('*엄태웅*', '본인 이름 자동 입금', 'text', NULL),
('*최유경*', '배우자 계좌 이체', 'text', NULL),
('*예금결산이자*', '예금 이자', 'text', NULL);

-- 출금 제외 패턴
INSERT INTO ignore_patterns (pattern, description, pattern_type, owner) VALUES
('*최유경*', '배우자 이름', 'text', NULL),
('엄태웅', '본인 이름', 'text', NULL),
('한국엄태웅', '본인 이름 변형', 'text', NULL),
('온누리충전', '상품권 충전', 'text', NULL),
('온누리자동충전', '상품권 자동충전', 'text', NULL),
('성남사랑상품권', '성남 상품권', 'text', NULL),
('*카드*', '카드 결제', 'text', NULL),
('AMA 입금스윙', '투자 이체', 'text', NULL),
('엄태웅청약*', '청약', 'text', NULL);

-- 최소 금액 필터 (기존 5000원 이하 제외)
INSERT INTO ignore_patterns (pattern, description, pattern_type, owner) VALUES
('<5000', '5000원 이하 거래', 'amount', NULL);
