# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-01-18

## 1. Project Snapshot
- **목적:** 금융 거래 내역(카드/은행/상품권/투자) 통합 분석 모바일 웹 앱
- **현재 단계:** 카테고리 관리 시스템 구현 및 테스트 완료
- **안정성:** TypeScript 타입 체크 통과, 291개 테스트 통과
- **배포:** https://wallet-terry-lynn.vercel.app

## 2. What Is DONE

### 핵심 기능
- ✅ 파일 업로드 + AI 분류 (Claude API)
- ✅ 거래 CRUD + 일괄 수정
- ✅ 5탭 네비게이션 (지출/소득/분석/가계/투자)
- ✅ 대시보드 (월별 지출/소득 분석, 차트)
- ✅ 가계분석 통합 (소득+지출 추세, AI 인사이트)
- ✅ 매핑 관리 (카테고리/이용처 매핑, 복구)
- ✅ PIN 인증 시스템 (4자리 PIN + 5분 세션)
- ✅ 1인/2인 계정 지원 (solo/couple)
- ✅ PWA (홈 화면 설치, 오프라인 캐싱)
- ✅ 은행 거래 룰 엔진 (패턴 매칭, 우선순위, 재적용/롤백)
- ✅ 룰 관리 UI (생성/수정/삭제/토글)
- ✅ 내 계좌 관리 (이체 자동 탐지용)
- ✅ 거래 수정 시 룰 자동 생성 옵션
- ✅ **동적 카테고리 관리 시스템** ✔️ 테스트 완료

### 기술 구조
- ✅ 디자인 시스템 (토스 스타일 블루, `colors.ts` 중앙 관리)
- ✅ Tailwind 커스텀 색상 시스템 (tailwind.config.ts)
- ✅ 공통 컴포넌트 (TransactionPageContent, DashboardPageContent, FloatingActionButtons)
- ✅ 컴포넌트 모듈화 (250줄 이하 가이드라인 준수)
- ✅ 앱 레벨 프리페칭 (DataPrefetcher, 초기 로딩 최적화)
- ✅ 추세 캐싱 (stale-while-revalidate)
- ✅ 유틸리티 모듈화 (math.ts, date.ts, queryKeys.ts)
- ✅ 클린 아키텍처 (Services → Repositories → Supabase)

### 지원 소스
- **카드:** 현대, 롯데, 삼성, KB국민
- **은행:** 우리은행 (소득+지출 통합)
- **상품권:** 온누리, 성남사랑
- **투자:** 한국투자증권 (예정)

## 3. What Is ACTIVE (지금 작업 중)

### 브라우저 UI 테스트 대기
자동화 테스트 완료. 브라우저에서 수동 UI 테스트 필요:
- [ ] 설정 > 카테고리 관리 UI 확인
- [ ] 거래 상세에서 "+" 버튼으로 빠른 카테고리 생성 테스트
- [ ] 카테고리 삭제 시 마이그레이션 다이얼로그 확인

### 최근 완료 (2026-01-18)

#### 카테고리 관리 시스템 구현 및 테스트 완료
- ✅ Supabase 마이그레이션 적용 (5개 마이그레이션)
  - `20260117000001_add_flow_type_fields.sql`
  - `20260117000002_create_accounts.sql`
  - `20260117000003_create_bank_rules.sql`
  - `20260117000004_create_rule_application_log.sql`
  - `20260118_create_categories.sql`
- ✅ 카테고리 API 테스트 완료 (GET/POST/PATCH/DELETE)
- ✅ 테스트 코드 작성 및 검증 (54개 신규 테스트)

## 4. 테스트 현황

### 전체 테스트 결과
```
Test Files  30 passed (30)
Tests       291 passed (291)
Duration    9.14s
```

### 신규 테스트 파일 (54개)
| 파일 | 테스트 수 | 커버리지 |
|------|----------|----------|
| `tests/services/categories.service.test.ts` | 19 | 서비스 레이어 전체 |
| `tests/api/categories.test.ts` | 16 | API 라우트 전체 |
| `tests/utils/colors.test.ts` | 19 | 색상 유틸리티 전체 |

### 테스트된 기능
- ✅ `getCategories`, `getExpenseCategories`, `getIncomeCategories`
- ✅ `createNewCategory` (생성 + 중복 체크)
- ✅ `updateExistingCategory` (수정 + 이름 중복 체크)
- ✅ `softDeleteCategory`, `hardDeleteCategory` (삭제 + 거래 마이그레이션)
- ✅ `mergeCategories`, `splitCategory`
- ✅ 색상 유틸리티 (동적 캐시, 프리셋)

## 5. 카테고리 관리 시스템 상세

### 데이터베이스
**마이그레이션 적용 완료:** `20260118_create_categories.sql`
- `categories` 테이블 생성
- 기존 23개 하드코딩 카테고리를 `is_system=TRUE`로 DB에 삽입
- 지출 17개 + 소득 6개 카테고리 초기 데이터 포함

### API 엔드포인트
```
GET /api/categories - 카테고리 목록 조회
POST /api/categories - 새 카테고리 생성
GET /api/categories/[id] - 단일 카테고리 조회
PATCH /api/categories/[id] - 카테고리 수정
DELETE /api/categories/[id]?replacementCategory=xxx - 카테고리 삭제

POST /api/categories/operations - 특수 작업
  - operation: 'merge' - 카테고리 병합
  - operation: 'split' - 카테고리 분할
  - operation: 'reorder' - 순서 변경
  - operation: 'migrate' - 거래 일괄 이동
```

### 파일 목록

**리포지토리/서비스:**
- `src/lib/repositories/categories.repo.ts`
- `src/lib/services/categories.service.ts`

**API Routes:**
- `src/app/api/categories/route.ts`
- `src/app/api/categories/[id]/route.ts`
- `src/app/api/categories/operations/route.ts`

**React Query 훅:**
- `src/hooks/useCategories.ts`

**UI 컴포넌트:**
- `src/components/settings/CategoriesManagement.tsx`
- `src/components/settings/CategoryForm.tsx`
- `src/components/settings/CategoryMigrationDialog.tsx`
- `src/components/transactions/QuickCreateCategoryPopup.tsx`

**테스트:**
- `tests/services/categories.service.test.ts`
- `tests/api/categories.test.ts`
- `tests/utils/colors.test.ts`

## 6. Next Steps

### 즉시 (UI 테스트)
1. 브라우저에서 http://localhost:3000 접속
2. 설정 > 카테고리 관리 메뉴 확인
3. 새 카테고리 생성/수정/삭제 테스트
4. 거래 상세에서 "+" 버튼 테스트

### 후속 (개선)
- 카테고리 분할/병합 UI 추가
- AI 재분류 API 및 UI 구현
- Vercel 배포 및 프로덕션 테스트

## 7. Known Constraints

### 데이터베이스
- **마이그레이션 적용 완료:** 원격 DB에 categories 테이블 생성됨
- **Supabase 스키마 변경 최소화:** 마이그레이션 관리 복잡도
- **RLS 정책:** Row Level Security 활성화 필요

### 아키텍처
- **파일당 250줄 이하:** 가이드라인 준수 (초과 시 분할)
- **함수당 50줄 이하:** 복잡도 관리
- **TypeScript strict mode:** `any` 사용 금지

### 배포
- **환경변수 필수:**
  - `NEXT_PUBLIC_PIN=0222`
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`
  - `ANTHROPIC_API_KEY`
- **Vercel 배포:** 환경변수 설정 후 자동 배포

---

## 빠른 참조

### 핵심 문서
- `../CLAUDE.md` - AI 에이전트용 프로젝트 개요
- `../PRD_wallet.md` - 전체 제품 명세 (리팩토링 로드맵 포함)
- `CATEGORIES.md` - 카테고리 정의 (지출 17개 + 소득 6개)
- `Agents.md` - 코딩 원칙 (리팩토링 아키텍트)
- `STATUS_ARCHIVE/` - 과거 작업 히스토리
- `backup/` - 이전 PRD 문서 백업

### 명령어
```bash
npm run dev          # 개발 서버
npm run test:run     # 테스트 실행 (291개)
npx tsc --noEmit     # 타입 체크
```

### 주요 디렉토리
```
src/
├── app/
│   └── api/
│       ├── categories/     # 카테고리 관리 API
│       ├── rules/          # 룰 관리 API
│       └── accounts/       # 계좌 관리 API
├── components/
│   ├── settings/
│   │   ├── CategoriesManagement.tsx
│   │   ├── CategoryForm.tsx
│   │   ├── CategoryMigrationDialog.tsx
│   │   ├── RulesManagement.tsx
│   │   └── AccountsManagement.tsx
│   └── transactions/
│       ├── EditModal.tsx             # "+" 버튼 포함
│       └── QuickCreateCategoryPopup.tsx
├── constants/              # colors.ts (프리셋 + 동적 캐시)
├── hooks/
│   ├── useCategories.ts
│   ├── useRules.ts
│   └── useAccounts.ts
├── lib/
│   ├── repositories/
│   │   └── categories.repo.ts
│   ├── services/
│   │   └── categories.service.ts
│   ├── classifier/         # 동적 카테고리 지원
│   └── rules/
├── types/                  # DynamicCategory 타입
tests/
├── api/
│   └── categories.test.ts      # API 테스트 (16)
├── services/
│   └── categories.service.test.ts  # 서비스 테스트 (19)
└── utils/
    └── colors.test.ts          # 색상 유틸 테스트 (19)
```
