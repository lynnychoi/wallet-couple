-- 부모님 카테고리 정리 마이그레이션
-- "부모님" → "부모님지출"(지출) / "부모님지원"(소득)으로 분리

-- 1. categories 테이블: 지출 '부모님' → '부모님지출'
UPDATE categories
SET name = '부모님지출'
WHERE name = '부모님' AND transaction_type = 'expense';

-- 2. categories 테이블: 소득 '부모님' → '부모님지원'
UPDATE categories
SET name = '부모님지원'
WHERE name = '부모님' AND transaction_type = 'income';

-- 3. transactions 테이블: 지출 '부모님' → '부모님지출'
UPDATE transactions
SET category = '부모님지출'
WHERE category = '부모님' AND transaction_type = 'expense';

-- 4. transactions 테이블: 소득 '부모님' → '부모님지원'
UPDATE transactions
SET category = '부모님지원'
WHERE category = '부모님' AND transaction_type = 'income';

-- 5. category_mappings 테이블: '부모님' → '부모님지출' (매핑은 보통 지출 카테고리)
UPDATE category_mappings
SET category = '부모님지출'
WHERE category = '부모님';
