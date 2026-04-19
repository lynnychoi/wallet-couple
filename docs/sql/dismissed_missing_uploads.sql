-- dismissed_missing_uploads 테이블
-- 부족한 업로드 내역 무시 기록
--
-- billing_month IS NULL → 해당 source_type 전체 영구 무시
-- billing_month = 'YYYY-MM' → 해당 달만 무시

CREATE TABLE IF NOT EXISTS dismissed_missing_uploads (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner         text NOT NULL,           -- 'husband' | 'wife' | 'solo'
  source_type   text NOT NULL,           -- '삼성카드', '토스뱅크' 등
  billing_month text,                    -- 'YYYY-MM' or NULL (전체 무시)
  dismissed_at  timestamptz NOT NULL DEFAULT now(),

  -- 함수형 유니크 인덱스: NULL billing_month도 구분 가능
  CONSTRAINT dismissed_missing_uploads_unique
    UNIQUE (owner, source_type, billing_month)
);

-- 조회 성능용 인덱스
CREATE INDEX IF NOT EXISTS dismissed_missing_uploads_owner_idx
  ON dismissed_missing_uploads (owner, source_type);
