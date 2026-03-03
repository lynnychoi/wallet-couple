-- 레거시 매핑의 owner 역추적 마이그레이션
-- 문제: 20260102_add_owner_to_mappings에서 owner 컬럼만 추가하고 기존 데이터는 마이그레이션하지 않음
-- 결과: 남편이 설정한 매핑이 owner=NULL(공유)로 남아서 아내 거래에도 적용됨

-- 0단계: owner-specific 버전이 이미 존재하는 NULL-owner 중복 매핑 삭제
-- (owner-specific 매핑이 더 정확하므로 NULL 버전은 불필요)
DELETE FROM category_mappings cm_null
WHERE cm_null.owner IS NULL
  AND EXISTS (
    SELECT 1 FROM category_mappings cm_owned
    WHERE cm_owned.pattern = cm_null.pattern
      AND cm_owned.owner IS NOT NULL
  );

-- 1단계: action_history의 new_data에서 owner 역추적 (수동 매핑 생성 시 기록된 owner)
UPDATE category_mappings cm
SET owner = (ah.new_data->>'owner')
FROM action_history ah
WHERE ah.entity_id = cm.id
  AND ah.entity_type = 'mapping'
  AND ah.action_type = 'create'
  AND ah.new_data->>'owner' IS NOT NULL
  AND cm.owner IS NULL;

-- 2단계: 트랜잭션 기반 owner 추론 (1단계에서 못 잡은 것)
-- 해당 패턴을 사용하는 트랜잭션들의 owner가 하나뿐이면 그 owner로 설정
UPDATE category_mappings cm
SET owner = sub.inferred_owner
FROM (
  SELECT cm2.id, MIN(t.owner) AS inferred_owner
  FROM category_mappings cm2
  JOIN transactions t ON t.merchant_name ILIKE '%' || cm2.pattern || '%'
  WHERE cm2.owner IS NULL
    AND t.is_deleted = false
  GROUP BY cm2.id
  HAVING COUNT(DISTINCT t.owner) = 1
) sub
WHERE cm.id = sub.id AND cm.owner IS NULL;

-- 3단계: merchant_name_mappings도 동일하게 (현재 NULL owner 없지만 향후 방지)
DELETE FROM merchant_name_mappings mnm_null
WHERE mnm_null.owner IS NULL
  AND EXISTS (
    SELECT 1 FROM merchant_name_mappings mnm_owned
    WHERE mnm_owned.original_pattern = mnm_null.original_pattern
      AND mnm_owned.owner IS NOT NULL
  );

UPDATE merchant_name_mappings mnm
SET owner = (ah.new_data->>'owner')
FROM action_history ah
WHERE ah.entity_id = mnm.id
  AND ah.entity_type = 'mapping'
  AND ah.action_type = 'create'
  AND ah.new_data->>'owner' IS NOT NULL
  AND mnm.owner IS NULL;

UPDATE merchant_name_mappings mnm
SET owner = sub.inferred_owner
FROM (
  SELECT mnm2.id, MIN(t.owner) AS inferred_owner
  FROM merchant_name_mappings mnm2
  JOIN transactions t ON t.merchant_name ILIKE '%' || mnm2.original_pattern || '%'
  WHERE mnm2.owner IS NULL
    AND t.is_deleted = false
  GROUP BY mnm2.id
  HAVING COUNT(DISTINCT t.owner) = 1
) sub
WHERE mnm.id = sub.id AND mnm.owner IS NULL;
