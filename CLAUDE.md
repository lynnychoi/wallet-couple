# CLAUDE.md

> Claude Code가 이 프로젝트를 이해하기 위한 핵심 컨텍스트

## 프로젝트 개요

**wallet_card_dashboard** - 금융 거래 내역(카드, 은행, 상품권, 투자)을 통합하여 지출/소득을 분석하는 모바일 웹 앱

- **배포 URL:** https://wallet-terry-lynn.vercel.app
- **계정 유형:** 2인 계정 (Terry & Lynn) / 1인 계정 (테스트)
- **계정 모드:** 가입 시 결정, 고정됨 (전환 불가)

## 핵심 문서

| 문서 | 설명 |
|------|------|
| `docs/PRD_wallet.md` | 전체 제품 명세 (프로젝트 비전, 리팩토링 로드맵) |
| `docs/CURRENT_STATUS.md` | 현재 진행 상황 |
| `docs/CATEGORIES.md` | 카테고리 정의 (지출 17개 + 소득 7개) |
| `docs/CATEGORY_MANAGEMENT.md` | 카테고리 통합 관리 (색상, 배지, AI분류, 추가 체크리스트) |
| `docs/DESIGN_SYSTEM.md` | 디자인 시스템 SSOT (색상, 차트, Tailwind 패턴) |
| `docs/TECH_ARCHITECTURE.md` | 기술 아키텍처 (레이어, 파이프라인, 파일 규칙) |
| `docs/DATA_LOADER.md` | 데이터 로더 명세 (10개 로더, 감지 조건, 추가 체크리스트) |
| `docs/QA_CHECKLIST.md` | 품질 보증 절차 (테스트, 타입체크, 커밋 전 확인) |
| `docs/Agents.md` | 코딩 원칙 (리팩토링 아키텍트) |

## 기술 스택

| 영역 | 기술 |
|------|------|
| Framework | Next.js 16+ (App Router) |
| Language | TypeScript (strict mode) |
| Database | Supabase (PostgreSQL + RLS) |
| State | TanStack Query |
| Styling | Tailwind CSS, shadcn/ui |
| Charts | Recharts |
| AI | Anthropic Claude API |
| Testing | Vitest (419개 테스트, 39파일) |
| Design System | 토스 스타일 블루 기반 (`colors.ts`) |

## 명령어

```bash
npm run dev -- -p 3010   # 개발 서버 (포트 3010-3015 사용)
npm run test:run         # 테스트 실행
npx tsc --noEmit         # 타입 체크
```

> **포트 규칙:** 이 프로젝트는 항상 포트 **3010-3015** 범위를 사용합니다. 기본 포트는 3010입니다.

## 아키텍처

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
│   ├── api/                # API Routes
│   │   ├── upload/         # 파일 업로드 + AI 분류
│   │   ├── classify/       # 재분류 API
│   │   ├── mappings/       # 매핑 관리 API
│   │   └── transactions/   # CRUD API
│   ├── expense/            # 지출 내역
│   ├── dashboard/          # 지출 분석 화면
│   ├── income/             # 소득 내역 + 분석
│   ├── household/          # 가계분석 (소득+지출 통합)
│   ├── investment/         # 투자 현황 (예정)
│   └── page.tsx            # 랜딩 페이지 (계정 선택 / 리다이렉트)
├── components/
│   ├── dashboard/          # 차트 컴포넌트 (DashboardPageContent)
│   ├── transactions/       # 거래 컴포넌트 (TransactionPageContent)
│   ├── layout/             # 공통 레이아웃 (SharedHeader, SharedBottomNav)
│   ├── landing/            # 계정 선택 화면 (ModeSelector)
│   ├── Providers.tsx       # 전역 프로바이더 (QueryClient, AppContext)
│   ├── DataPrefetcher.tsx  # 앱 레벨 프리페칭 (성능 최적화)
│   ├── settings/           # 설정 컴포넌트
│   └── ui/                 # shadcn/ui
├── constants/              # 상수 정의
│   ├── colors.ts           # 디자인 시스템 색상 (핵심)
│   └── chart.ts            # 차트 관련 상수
├── hooks/                  # React Query 훅
│   └── useDashboard.ts     # 대시보드 데이터 훅 + 프리페칭
├── lib/
│   ├── cache/              # 로컬 캐시 (stale-while-revalidate)
│   ├── classifier/         # AI 카테고리 분류
│   ├── loaders/            # 카드사/은행 파서
│   ├── ingestion/          # 데이터 정규화
│   ├── customizations/     # 커스텀 설정 레지스트리
│   ├── prefetch/           # 프리페칭 관리 (PrefetchManager)
│   ├── services/           # 비즈니스 로직
│   └── repositories/       # DB 접근 래퍼
└── types/                  # 타입 정의
```

## 지원 소스 타입

| 유형 | 소스 |
|------|------|
| 카드 | 현대카드, 롯데카드, 삼성카드, KB카드 |
| 은행 | 우리은행, 토스뱅크 (소득+지출 통합) |
| 상품권 | 온누리상품권, 성남사랑상품권 |
| 투자 | 한국투자증권 (예정) |

## 데이터베이스 스키마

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

-- 매핑
CREATE TABLE category_mappings (pattern, category, source, match_count, owner);
CREATE TABLE merchant_name_mappings (original_pattern, preferred_name, match_count, owner);
```

## 계정 모드

| 모드 | Owner 값 | UI 특성 |
|------|----------|---------|
| 2인 (couple) | husband, wife | Owner 탭 표시, 계정 전환 가능 |
| 1인 (single) | solo | Owner 탭 숨김, 계정 전환 없음 |

```typescript
// src/types/index.ts
type Owner = 'husband' | 'wife' | 'solo';
type AccountMode = 'single' | 'couple';
```

## 카테고리 (24개)

### 지출 (17개)
- **Set A (AI 분류):** 식료품, 외식/커피, 쇼핑, 관리비, 통신/교통, 육아, 병원/미용, 기존할부, 대출이자, 양육비, 세금/기부
- **Set B (수동):** 여행, 부모님지출, 친구/동료, 경조사/선물, 가전/가구, 기타

### 소득 (7개)
급여, 상여, 정부/환급, 강연/자문, 금융소득, 부모님지원, 기타소득

## 확장 가이드

| 작업 | 수정 파일 |
|------|----------|
| 새 카드사 로더 | `src/lib/loaders/` + `index.ts` 등록 |
| 새 카테고리 | `types/index.ts` + `classifier/index.ts` + `CATEGORIES.md` |
| 새 커스텀 설정 | `customizations/registry.ts`에 등록 |

## 환경 변수

```env
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=xxx
ANTHROPIC_API_KEY=xxx
```

## 개발 규칙

1. TypeScript strict mode - `any` 사용 금지
2. 파일당 250줄 이하, 함수당 50줄 이하
3. TDD: 테스트 → 구현 → 리팩토링
4. 에러 핸들링: try/catch + 의미있는 에러 메시지
5. 리팩토링 원칙: `Agents.md` 참조
