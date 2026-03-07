# CATEGORIES.md - 카테고리 전체 관리 SSOT

> 24개 카테고리 정의, 차트 색상, 배지 클래스, AI 분류, 추가 체크리스트
>
> **색상 정의:** `src/constants/colors.ts` | **타입 정의:** `src/types/index.ts`

---

## 1. 지출 카테고리 (17개)

### Set A: AI 자동 분류 (11개)

| 카테고리 | 설명 | 예시 | 차트 색상 | 배지 클래스 |
|---------|------|------|----------|------------|
| 식료품 | 마트, 슈퍼, 편의점에서 구매한 식재료, 생필품 | 이마트, GS25, 하나로마트 | `#16A34A` green-600 | `bg-green-50 text-green-700` |
| 외식/커피 | 음식점, 카페, 배달음식, 커피, 음료 | 스타벅스, 맥도날드, 배달의민족 | `#22C55E` green-500 | `bg-green-50 text-green-600` |
| 쇼핑 | 의류, 잡화, 온라인쇼핑, 백화점 | 쿠팡, 무신사, 현대백화점 | `#10B981` emerald-500 | `bg-emerald-50 text-emerald-600` |
| 관리비 | 아파트 관리비, 공과금, 가스비, 전기요금 | 관리비, 한국전력, 서울도시가스 | `#059669` emerald-600 | `bg-emerald-50 text-emerald-700` |
| 통신/교통 | 휴대폰요금, 인터넷, 교통비, 주유, 택시, KTX | SK텔레콤, 코레일, GS칼텍스 | `#15803D` green-700 | `bg-green-100 text-green-700` |
| 육아 | 어린이집, 유치원, 학원, 아이용품, 장난감, 아이 병원비 | 키즈카페, 토이저러스, 소아과 | `#6EE7B7` emerald-300 | `bg-emerald-50 text-emerald-500` |
| 병원/미용 | 병원, 약국, 의료비, 미용실, 피부관리, 네일, 화장품 | 올리브영, 이비인후과, 헤어샵 | `#34D399` emerald-400 | `bg-emerald-50 text-emerald-500` |
| 기존할부 | 할부 결제 (자동차, 가전제품 등 기존 할부금) | 자동차할부, 가전할부 | `#065F46` emerald-800 | `bg-emerald-100 text-emerald-800` |
| 대출이자 | 대출이자, 카드이자, 금융비용 | 주택담보대출이자, 토스뱅크이자 | `#047857` emerald-700 | `bg-emerald-100 text-emerald-700` |
| 양육비 | 양육비 이체, 양육 관련 고정 지출 | 양육비 | `#14B8A6` teal-500 | `bg-teal-50 text-teal-600` |
| 세금/기부 | 국세, 지방세, 자동차세, 기부, 후원 | 경찰청, 인천서구, 적십자, 유니세프 | `#0D9488` teal-600 | `bg-teal-50 text-teal-700` |

### Set B: 수동 변경 전용 (6개)

AI가 자동 분류하지 않으며, 사용자가 직접 변경해야 하는 카테고리입니다.

| 카테고리 | 설명 | 예시 | 차트 색상 | 배지 클래스 |
|---------|------|------|----------|------------|
| 여행 | 여행 관련 숙박, 항공, 관광 | 호텔, 에어비앤비, 대한항공 | `#0F766E` teal-700 | `bg-teal-100 text-teal-700` |
| 부모님지출 | 부모님 용돈, 부모님 관련 지출 | 부모님용돈 | `#0D9488` teal-600 | `bg-teal-50 text-teal-600` |
| 친구/동료 | 친구나 동료와의 모임, 회식 | 회식, 동창회 | `#5EEAD4` teal-300 | `bg-teal-50 text-teal-500` |
| 경조사/선물 | 축의금, 조의금, 선물 구입 | 결혼식, 장례식, 생일선물 | `#064E3B` emerald-900 | `bg-emerald-100 text-emerald-800` |
| 가전/가구 | 가전제품, 가구 구입 | 삼성전자, 이케아, LG전자 | `#115E59` teal-800 | `bg-teal-100 text-teal-800` |
| 기타 | 위 카테고리에 속하지 않는 기타 지출 | - | `#94A3B8` slate-400 | `bg-slate-50 text-slate-500` |

---

## 2. 소득 카테고리 (7개)

소득은 모두 AI가 자동 분류합니다.

| 카테고리 | 설명 | 예시 | 차트 색상 | 배지 클래스 |
|---------|------|------|----------|------------|
| 급여 | 월급, 정기 급여, 회사에서 받는 급여 | 월급여, 코스맥스(주) | `#3B82F6` blue-500 | `bg-blue-100 text-blue-700` |
| 상여 | 보너스, 인센티브, 추석/명절 상여금 | 상여금, 명절보너스 | `#60A5FA` blue-400 | `bg-blue-50 text-blue-600` |
| 정부/환급 | 정부 지원금, 세금 환급, 연말정산 환급, 육아수당 | 국세환급, 아동수당 | `#93C5FD` blue-300 | `bg-blue-50 text-blue-500` |
| 강연/자문 | 강연료, 원고료, 인세, 컨설팅비, 부업 수입 | 강연료, 원고료 | `#BFDBFE` blue-200 | `bg-blue-50 text-blue-500` |
| 금융소득 | 이자, 배당금, 투자 수익, 예금 이자 | 예금이자, 배당금 | `#DBEAFE` blue-100 | `bg-blue-50 text-blue-500` |
| 부모님지원 | 부모님으로부터 받은 지원금, 용돈 | 부모님지원, 부모님용돈 | `#6366F1` indigo-500 | `bg-indigo-50 text-indigo-600` |
| 기타소득 | 중고 판매, 경품, 기타 수입 | 당근마켓, 경품 | `#EFF6FF` blue-50 | `bg-blue-50 text-blue-400` |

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

1. **이 파일 (CATEGORIES.md)** — 카테고리 정의 + 색상/배지 추가
2. **`src/types/index.ts`** — `EXPENSE_CATEGORY_SET_A`, `EXPENSE_CATEGORY_SET_B`, `INCOME_CATEGORIES` 배열에 추가
3. **`src/constants/colors.ts`** — `expenseChartColors` 또는 `incomeChartColors`에 차트 색상, `badgeColors`에 배지 클래스
4. **`src/lib/classifier/index.ts`** — `CATEGORY_DESCRIPTIONS` 또는 `INCOME_CATEGORY_DESCRIPTIONS`에 AI 분류 설명 추가
5. **테스트 추가/수정**
6. **검증:** `npm run test:run` + `npx tsc --noEmit`

---

## 6. 현재 통계

| 구분 | 개수 |
|------|------|
| 지출 카테고리 (Set A) | 11개 |
| 지출 카테고리 (Set B) | 6개 |
| **지출 전체** | **17개** |
| 소득 카테고리 | 7개 |
| **전체 카테고리** | **24개** |

---

*마지막 업데이트: 2026-03-08*
