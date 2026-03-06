# TECH_ARCHITECTURE.md - 기술 아키텍처

> 시스템 레이어, 데이터 흐름, 파일 조직 규칙

---

## 1. 레이어 아키텍처

```
UI (Next.js App Router + React Query)
    |
API Routes (/app/api/*)
    |
Services (src/lib/services/)
    |
Repositories (src/lib/repositories/)
    |
Supabase (PostgreSQL + RLS)
```

### 레이어별 역할
| 레이어 | 역할 | 예시 |
|--------|------|------|
| UI | 사용자 인터랙션, 상태 표시 | `DashboardPageContent`, `TransactionList` |
| API Routes | HTTP 엔드포인트, 요청/응답 변환 | `/api/upload`, `/api/transactions` |
| Services | 비즈니스 로직, 트랜잭션 조합 | `mappings.service.ts`, `files.service.ts` |
| Repositories | DB 접근 래퍼, 쿼리 캡슐화 | `queries.ts` |
| Supabase | 데이터 저장, RLS 보안 | PostgreSQL + Row Level Security |

---

## 2. 업로드 파이프라인

```
1. 파일 업로드 (Excel/CSV/PDF/HTML)
       |
2. 파일 타입 감지 (확장자 + 시그니처)
       |
3. Loader 선택 및 파싱 (src/lib/loaders/)
       |
4. 데이터 정규화 (src/lib/ingestion/)
       |
5. AI 카테고리 분류 (src/lib/classifier/ + Claude API)
       |
6. 매핑 적용 (기존 패턴 활용)
       |
7. DB 저장 (transactions 테이블)
       |
8. 캐시 무효화 -> UI 업데이트
```

---

## 3. 상태 관리

### TanStack Query
- 서버 상태: 거래 목록, 대시보드 집계, 매핑 목록
- 캐시 전략: `staleTime: 5min`, 탭 전환 시 `stale-while-revalidate`
- 프리페칭: `DataPrefetcher.tsx`에서 앱 로드 시 핵심 데이터 선행 로드

### React Context
- 클라이언트 상태: 현재 Owner, 계정 모드, UI 토글
- `Providers.tsx`에서 전역 제공

---

## 4. 파일 조직 규칙

| 규칙 | 제한 |
|------|------|
| 파일 크기 | 250줄 이하 |
| 함수 크기 | 50줄 이하 |
| TypeScript | strict mode, `any` 금지 |
| 테스트 | TDD: 테스트 -> 구현 -> 리팩토링 |

### 대형 파일 분할 기준
- 250줄 초과 시 기능 단위로 분할
- barrel export (`index.ts`)로 기존 import 호환성 유지
- 순환 의존 방지를 위해 의존 방향은 단방향으로

---

## 5. 주요 디렉토리

```
src/
  app/                    # Next.js App Router (페이지 + API)
  components/             # React 컴포넌트
    dashboard/            # 차트 컴포넌트
    transactions/         # 거래 관리 컴포넌트
    layout/               # 공통 레이아웃
    settings/             # 설정 컴포넌트
    ui/                   # shadcn/ui
  constants/              # 상수 (colors, chart)
  hooks/                  # React Query 커스텀 훅
  lib/
    loaders/              # 카드사/은행 파서 (10개)
    ingestion/            # 데이터 정규화
    classifier/           # AI 분류
    services/             # 비즈니스 로직
    repositories/         # DB 접근
    cache/                # 로컬 캐시
    customizations/       # 커스텀 설정 레지스트리
    prefetch/             # PrefetchManager
  types/                  # TypeScript 타입 정의
```

---

*마지막 업데이트: 2026-03-07*
