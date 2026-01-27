# Architecture - Wallet Card Dashboard

> 프로젝트 구조 및 아키텍처 레퍼런스

## 시스템 아키텍처

```
UI (Next.js App Router + React Query)
    ↓
API Routes (/api/*)
    ↓
Services (src/lib/services/)
    ↓
Repositories (src/lib/repositories/)
    ↓
Supabase (PostgreSQL + RLS)
```

### 업로드 파이프라인
1. 파일 업로드 → 2. 파싱 (loaders) → 3. 정규화 (ingestion) → 4. AI 분류 (classifier) → 5. DB 저장

## 디렉토리 구조

```
src/
├── app/                    # Next.js App Router
│   ├── api/
│   │   ├── categories/     # 카테고리 관리 API
│   │   ├── rules/          # 룰 관리 API
│   │   ├── accounts/       # 계좌 관리 API
│   │   ├── upload/         # 파일 업로드 + AI 분류
│   │   ├── classify/       # 재분류 API
│   │   ├── mappings/       # 매핑 관리 API
│   │   └── transactions/   # CRUD API
│   ├── expense/            # 지출 내역
│   ├── dashboard/          # 지출 분석 화면
│   ├── income/             # 소득 내역 + 분석
│   ├── household/          # 가계분석 (소득+지출 통합)
│   └── investment/         # 투자 현황 (예정)
├── components/
│   ├── dashboard/          # 차트 컴포넌트 (DashboardPageContent)
│   ├── transactions/       # 거래 컴포넌트 (TransactionPageContent)
│   │   ├── EditModal.tsx   # "+" 버튼 포함
│   │   └── QuickCreateCategoryPopup.tsx
│   ├── layout/             # 공통 레이아웃 (SharedHeader, SharedBottomNav)
│   ├── settings/           # 설정 컴포넌트
│   │   ├── CategoriesManagement.tsx
│   │   ├── CategoryForm.tsx
│   │   ├── CategoryMigrationDialog.tsx
│   │   ├── RulesManagement.tsx
│   │   └── AccountsManagement.tsx
│   ├── Providers.tsx       # 전역 프로바이더
│   ├── DataPrefetcher.tsx  # 앱 레벨 프리페칭
│   └── ui/                 # shadcn/ui
├── constants/
│   ├── colors.ts           # 디자인 시스템 색상 (핵심)
│   └── chart.ts            # 차트 관련 상수
├── hooks/
│   ├── useCategories.ts    # 카테고리 훅
│   ├── useRules.ts         # 룰 훅
│   ├── useAccounts.ts      # 계좌 훅
│   └── useDashboard.ts     # 대시보드 데이터 훅
├── lib/
│   ├── cache/              # stale-while-revalidate 캐시
│   ├── classifier/         # AI 카테고리 분류 (동적 카테고리 지원)
│   ├── loaders/            # 카드사/은행 파서
│   ├── ingestion/          # 데이터 정규화
│   ├── customizations/     # 커스텀 설정 레지스트리
│   ├── prefetch/           # PrefetchManager
│   ├── services/
│   │   └── categories.service.ts
│   ├── repositories/
│   │   └── categories.repo.ts
│   └── rules/              # 룰 엔진
├── types/                  # DynamicCategory 등 타입 정의
└── utils/
    ├── math.ts
    └── date.ts

tests/
├── api/
│   └── categories.test.ts      # API 테스트 (16)
├── services/
│   └── categories.service.test.ts  # 서비스 테스트 (19)
└── utils/
    └── colors.test.ts          # 색상 유틸 테스트 (19)
```

## API 엔드포인트

### 카테고리 관리
```
GET    /api/categories              - 카테고리 목록 조회
POST   /api/categories              - 새 카테고리 생성
GET    /api/categories/[id]         - 단일 카테고리 조회
PATCH  /api/categories/[id]         - 카테고리 수정
DELETE /api/categories/[id]?replacementCategory=xxx - 카테고리 삭제

POST   /api/categories/operations   - 특수 작업
  - operation: 'merge'   - 카테고리 병합
  - operation: 'split'   - 카테고리 분할
  - operation: 'reorder' - 순서 변경
  - operation: 'migrate' - 거래 일괄 이동
```

### 룰/계좌/거래
```
GET/POST/PATCH/DELETE /api/rules        - 은행 거래 룰 관리
GET/POST/PATCH/DELETE /api/accounts     - 내 계좌 관리
GET/POST/PATCH/DELETE /api/transactions - 거래 CRUD
POST /api/upload                        - 파일 업로드 + AI 분류
```

## 데이터베이스 스키마

### 핵심 테이블
```sql
-- 거래 내역
CREATE TABLE transactions (
    id UUID PRIMARY KEY,
    transaction_date DATE NOT NULL,
    merchant_name TEXT NOT NULL,
    amount INTEGER NOT NULL,
    category TEXT NOT NULL,
    source_type TEXT NOT NULL,
    owner TEXT NOT NULL,           -- 'husband' | 'wife' | 'solo'
    transaction_type TEXT NOT NULL, -- 'expense' | 'income'
    is_deleted BOOLEAN DEFAULT FALSE,
    file_id UUID REFERENCES uploaded_files(id)
);

-- 카테고리 (동적)
CREATE TABLE categories (
    id UUID PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    flow_type TEXT NOT NULL,       -- 'expense' | 'income'
    color TEXT,
    icon TEXT,
    display_order INTEGER,
    is_system BOOLEAN DEFAULT FALSE,
    is_deleted BOOLEAN DEFAULT FALSE
);

-- 매핑
CREATE TABLE category_mappings (pattern, category, source, match_count, owner);
CREATE TABLE merchant_name_mappings (original_pattern, preferred_name, match_count, owner);
```

### 마이그레이션 히스토리
| 파일명 | 설명 |
|--------|------|
| `20260117000001_add_flow_type_fields.sql` | flow_type 필드 추가 |
| `20260117000002_create_accounts.sql` | 계좌 테이블 |
| `20260117000003_create_bank_rules.sql` | 룰 테이블 |
| `20260117000004_create_rule_application_log.sql` | 룰 적용 로그 |
| `20260118_create_categories.sql` | 카테고리 테이블 + 초기 데이터 |

## 지원 소스

| 유형 | 소스 |
|------|------|
| 카드 | 현대카드, 롯데카드, 삼성카드, KB국민카드 |
| 은행 | 우리은행 (소득+지출 통합) |
| 상품권 | 온누리상품권, 성남사랑상품권 |
| 투자 | 한국투자증권 (예정) |

## 개발 제약사항

### 코드 품질
- TypeScript strict mode - `any` 사용 금지
- 파일당 250줄 이하, 함수당 50줄 이하
- TDD: 테스트 → 구현 → 리팩토링

### 데이터베이스
- Supabase 스키마 변경 최소화 (마이그레이션 관리)
- RLS 정책 활성화 필요

### 배포
- **환경변수:** `NEXT_PUBLIC_PIN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ANTHROPIC_API_KEY`
- Vercel 자동 배포

## 확장 가이드

| 작업 | 수정 파일 |
|------|----------|
| 새 카드사 로더 | `src/lib/loaders/` + `index.ts` 등록 |
| 새 카테고리 | DB에 INSERT (동적 관리) |
| 새 커스텀 설정 | `customizations/registry.ts`에 등록 |
