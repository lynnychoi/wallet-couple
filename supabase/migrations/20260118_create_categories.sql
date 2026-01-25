-- 카테고리 관리 테이블 생성
-- 동적 카테고리 시스템 지원

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('expense', 'income')),
  classification_type TEXT DEFAULT 'manual' CHECK (classification_type IN ('ai', 'manual')),
  chart_color TEXT NOT NULL,
  badge_class TEXT NOT NULL,
  is_system BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  display_order INTEGER DEFAULT 0,
  owner TEXT CHECK (owner IS NULL OR owner IN ('husband', 'wife', 'solo')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (name, owner)
);

-- 인덱스 생성
CREATE INDEX idx_categories_transaction_type ON categories(transaction_type);
CREATE INDEX idx_categories_is_active ON categories(is_active);
CREATE INDEX idx_categories_owner ON categories(owner);
CREATE INDEX idx_categories_display_order ON categories(display_order);

-- updated_at 자동 갱신 트리거
CREATE OR REPLACE FUNCTION update_categories_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_categories_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW
  EXECUTE FUNCTION update_categories_updated_at();

-- 기존 23개 카테고리 마이그레이션 (is_system=TRUE)
-- 지출 카테고리 Set A (AI 분류 대상)
INSERT INTO categories (name, description, transaction_type, classification_type, chart_color, badge_class, is_system, display_order, owner) VALUES
('식료품', '마트, 슈퍼, 편의점에서 구매한 식재료, 생필품', 'expense', 'ai', '#0EA5E9', 'bg-sky-50 text-sky-700', TRUE, 1, NULL),
('외식/커피', '음식점, 카페, 배달음식, 커피, 음료', 'expense', 'ai', '#38BDF8', 'bg-sky-50 text-sky-600', TRUE, 2, NULL),
('쇼핑', '의류, 잡화, 온라인쇼핑, 백화점', 'expense', 'ai', '#8B5CF6', 'bg-violet-50 text-violet-600', TRUE, 3, NULL),
('관리비', '아파트 관리비, 공과금, 가스비, 전기요금', 'expense', 'ai', '#3B82F6', 'bg-blue-50 text-blue-700', TRUE, 4, NULL),
('통신/교통', '휴대폰요금, 인터넷, 교통비, 주유, 주차, 택시, 기차, SRT, KTX', 'expense', 'ai', '#7C3AED', 'bg-violet-50 text-violet-700', TRUE, 5, NULL),
('육아', '어린이집, 유치원, 학원, 아이용품, 장난감, 아이 병원비', 'expense', 'ai', '#C084FC', 'bg-purple-50 text-purple-600', TRUE, 6, NULL),
('병원/미용', '병원, 약국, 의료비, 미용실, 피부관리, 네일, 화장품', 'expense', 'ai', '#A855F7', 'bg-purple-50 text-purple-700', TRUE, 7, NULL),
('기존할부', '할부 결제 (자동차, 가전제품 등)', 'expense', 'ai', '#1D4ED8', 'bg-blue-100 text-blue-800', TRUE, 8, NULL),
('대출이자', '대출이자, 카드이자, 금융비용, 토스뱅크 이자', 'expense', 'ai', '#2563EB', 'bg-blue-100 text-blue-700', TRUE, 9, NULL),
('양육비', '양육비 이체, 양육 관련 고정 지출', 'expense', 'ai', '#6366F1', 'bg-indigo-50 text-indigo-600', TRUE, 10, NULL),
('세금', '국세, 지방세, 자동차세, 재산세, 주민세, 경찰청, 교통범칙금', 'expense', 'ai', '#4F46E5', 'bg-indigo-50 text-indigo-700', TRUE, 11, NULL);

-- 지출 카테고리 Set B (수동 분류)
INSERT INTO categories (name, description, transaction_type, classification_type, chart_color, badge_class, is_system, display_order, owner) VALUES
('여행', '여행 관련 지출', 'expense', 'manual', '#EC4899', 'bg-pink-50 text-pink-700', TRUE, 12, NULL),
('부모님', '부모님 관련 지출', 'expense', 'manual', '#F472B6', 'bg-pink-50 text-pink-600', TRUE, 13, NULL),
('친구/동료', '친구, 동료와의 모임 관련 지출', 'expense', 'manual', '#FB7185', 'bg-rose-50 text-rose-600', TRUE, 14, NULL),
('경조사/선물', '경조사비, 선물 관련 지출', 'expense', 'manual', '#F97316', 'bg-orange-50 text-orange-700', TRUE, 15, NULL),
('가전/가구', '가전제품, 가구 구매', 'expense', 'manual', '#FB923C', 'bg-orange-50 text-orange-600', TRUE, 16, NULL),
('기타', '기타 지출', 'expense', 'manual', '#94A3B8', 'bg-slate-50 text-slate-500', TRUE, 17, NULL);

-- 소득 카테고리
INSERT INTO categories (name, description, transaction_type, classification_type, chart_color, badge_class, is_system, display_order, owner) VALUES
('급여', '월급, 정기 급여, 회사에서 받는 급여', 'income', 'ai', '#059669', 'bg-emerald-100 text-emerald-700', TRUE, 1, NULL),
('상여', '보너스, 인센티브, 추석/명절 상여금', 'income', 'ai', '#10B981', 'bg-emerald-50 text-emerald-600', TRUE, 2, NULL),
('정부/환급', '정부 지원금, 세금 환급, 연말정산 환급, 육아수당', 'income', 'ai', '#34D399', 'bg-emerald-50 text-emerald-500', TRUE, 3, NULL),
('강연/자문', '강연료, 원고료, 인세, 컨설팅비, 부업 수입', 'income', 'ai', '#6EE7B7', 'bg-emerald-50 text-emerald-500', TRUE, 4, NULL),
('금융소득', '이자, 배당금, 투자 수익, 예금 이자', 'income', 'ai', '#A7F3D0', 'bg-emerald-50 text-emerald-500', TRUE, 5, NULL),
('기타소득', '중고 판매, 경품, 기타 수입', 'income', 'ai', '#D1FAE5', 'bg-emerald-50 text-emerald-400', TRUE, 6, NULL);

-- 댓글: RLS 정책은 필요에 따라 추가할 수 있습니다
