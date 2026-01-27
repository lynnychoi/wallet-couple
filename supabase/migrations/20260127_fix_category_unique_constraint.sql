-- 카테고리 유니크 제약 조건 수정
-- 기존: UNIQUE (name, owner) -> 지출/소득에 동일한 이름의 카테고리 생성 불가
-- 변경: UNIQUE (name, owner, transaction_type) -> 각 transaction_type별로 동일한 이름 허용

-- 기존 유니크 제약 삭제
ALTER TABLE categories DROP CONSTRAINT IF EXISTS categories_name_owner_key;

-- 새 유니크 제약 추가 (transaction_type 포함)
ALTER TABLE categories
ADD CONSTRAINT categories_unique_name_owner_type
UNIQUE (name, owner, transaction_type);
