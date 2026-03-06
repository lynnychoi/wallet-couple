# CATEGORY_MANAGEMENT.md - 카테고리 통합 관리

> 24개 카테고리 정의, 차트 색상, 배지 클래스, AI 분류, 추가 체크리스트
>
> **색상 정의:** `src/constants/colors.ts` | **타입 정의:** `src/types/index.ts`

---

## 1. 지출 카테고리 (17개)

### Set A: AI 자동 분류 (11개)

| 카테고리 | 차트 색상 | 배지 클래스 |
|---------|----------|------------|
| 식료품 | `#16A34A` green-600 | `bg-green-50 text-green-700` |
| 외식/커피 | `#22C55E` green-500 | `bg-green-50 text-green-600` |
| 쇼핑 | `#10B981` emerald-500 | `bg-emerald-50 text-emerald-600` |
| 관리비 | `#059669` emerald-600 | `bg-emerald-50 text-emerald-700` |
| 통신/교통 | `#15803D` green-700 | `bg-green-100 text-green-700` |
| 육아 | `#6EE7B7` emerald-300 | `bg-emerald-50 text-emerald-500` |
| 병원/미용 | `#34D399` emerald-400 | `bg-emerald-50 text-emerald-500` |
| 기존할부 | `#065F46` emerald-800 | `bg-emerald-100 text-emerald-800` |
| 대출이자 | `#047857` emerald-700 | `bg-emerald-100 text-emerald-700` |
| 양육비 | `#14B8A6` teal-500 | `bg-teal-50 text-teal-600` |
| 세금/기부 | `#0D9488` teal-600 | `bg-teal-50 text-teal-700` |

### Set B: 수동 변경 전용 (6개)

| 카테고리 | 차트 색상 | 배지 클래스 |
|---------|----------|------------|
| 여행 | `#0F766E` teal-700 | `bg-teal-100 text-teal-700` |
| 부모님지출 | `#0D9488` teal-600 | `bg-teal-50 text-teal-600` |
| 친구/동료 | `#5EEAD4` teal-300 | `bg-teal-50 text-teal-500` |
| 경조사/선물 | `#064E3B` emerald-900 | `bg-emerald-100 text-emerald-800` |
| 가전/가구 | `#115E59` teal-800 | `bg-teal-100 text-teal-800` |
| 기타 | `#94A3B8` slate-400 | `bg-slate-50 text-slate-500` |

---

## 2. 소득 카테고리 (7개)

| 카테고리 | 차트 색상 | 배지 클래스 |
|---------|----------|------------|
| 급여 | `#3B82F6` blue-500 | `bg-blue-100 text-blue-700` |
| 상여 | `#60A5FA` blue-400 | `bg-blue-50 text-blue-600` |
| 정부/환급 | `#93C5FD` blue-300 | `bg-blue-50 text-blue-500` |
| 강연/자문 | `#BFDBFE` blue-200 | `bg-blue-50 text-blue-500` |
| 금융소득 | `#DBEAFE` blue-100 | `bg-blue-50 text-blue-500` |
| 부모님지원 | `#6366F1` indigo-500 | `bg-indigo-50 text-indigo-600` |
| 기타소득 | `#EFF6FF` blue-50 | `bg-blue-50 text-blue-400` |

---

## 3. AI 분류 동작

- **지출 Set A**: Claude API가 이용처명을 분석하여 자동 분류
- **지출 Set B**: AI가 분류하지 않음, 사용자가 수동 변경
- **소득**: Claude API가 적요/상대방 정보를 분석하여 자동 분류
- **매핑 우선**: 기존 패턴 매핑이 있으면 AI 대신 매핑 적용

---

## 4. 동적 카테고리

DB `categories` 테이블에서 사용자 정의 카테고리 관리 가능.
- 차트 색상/배지 클래스를 DB에 저장
- `updateCategoryColorCache()`로 런타임 캐시 업데이트
- `getCategoryColor()` / `getBadgeColorClass()`가 동적 캐시 우선 조회

---

## 5. 카테고리 추가 체크리스트

1. **타입**: `src/types/index.ts` 배열에 추가
2. **색상**: `src/constants/colors.ts`
   - `expenseChartColors` 또는 `incomeChartColors`에 차트 색상
   - `badgeColors`에 배지 클래스
3. **AI 분류**: `src/lib/classifier/index.ts` 설명 추가
4. **문서**: `docs/CATEGORIES.md` + 이 파일 업데이트
5. **테스트**: 관련 테스트 추가/수정
6. **검증**: `npm run test:run` + `npx tsc --noEmit`

---

*마지막 업데이트: 2026-03-07*
