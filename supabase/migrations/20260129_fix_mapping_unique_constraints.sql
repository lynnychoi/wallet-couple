-- merchant_name_mappings 및 category_mappings 테이블의 UNIQUE 제약조건 수정
-- owner별로 동일한 패턴을 가질 수 있도록 복합 UNIQUE 제약 추가

-- 1. merchant_name_mappings: 기존 original_pattern UNIQUE 제약 삭제 후 복합 UNIQUE 추가
ALTER TABLE merchant_name_mappings
DROP CONSTRAINT IF EXISTS merchant_name_mappings_original_pattern_key;

-- NULL 값 처리를 위해 COALESCE 사용하는 유니크 인덱스 생성
CREATE UNIQUE INDEX IF NOT EXISTS merchant_name_mappings_pattern_owner_unique
ON merchant_name_mappings (original_pattern, COALESCE(owner, '__shared__'));

-- 2. category_mappings: 복합 UNIQUE 인덱스 추가
-- 기존에 pattern만으로 unique하지 않으므로 새 인덱스 추가
CREATE UNIQUE INDEX IF NOT EXISTS category_mappings_pattern_owner_unique
ON category_mappings (pattern, COALESCE(owner, '__shared__'));
