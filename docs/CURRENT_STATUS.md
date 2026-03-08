# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-03-08 | 마지막 수정자: Claude (Lynn 요청)

## 1. Project Snapshot

- **목적:** 금융 거래 내역 통합 분석 모바일 웹 앱
- **현재 단계:** 버그 수정 + 초기화 로직 리팩토링 (lynn-2 브랜치)
- **안정성:** TypeScript 타입 체크 통과 (에러 0건), 461개 테스트 통과
- **배포:** https://wallet-terry-lynn.vercel.app
- **데이터:** 전체 초기화 완료 (2026-03-03)

## 2. What Is DONE

### 핵심 기능
- ✅ 파일 업로드 + AI 분류 (Claude API)
- ✅ 거래 CRUD + 일괄 수정
- ✅ 5탭 네비게이션 (지출/소득/분석/가계/투자)
- ✅ 대시보드 + 가계분석 통합
- ✅ 매핑 관리 (카테고리/이용처 매핑, 복구)
- ✅ 아이디/비밀번호 로그인 (Supabase Auth, 서버 API 경유 — 이메일 클라이언트 미노출)
- ✅ 1인/2인 계정 지원 (solo/couple)
- ✅ PWA (홈 화면 설치, 오프라인 캐싱)
- ✅ 은행 거래 룰 엔진 (패턴 매칭, 우선순위, 재적용/롤백)
- ✅ 내 계좌 관리 (이체 자동 탐지용)
- ✅ 동적 카테고리 관리 시스템
- ✅ 삭제/수정 모달 UI 통합
- ✅ 서버 사이드 정렬
- ✅ 월별 청구금액 카드 UI 개선
- ✅ 우리은행 PDF/엑셀 로더
- ✅ Owner 분리 리팩토링 (2026-02-26)
- ✅ 변경이력 누락 해결 (2026-02-26)
- ✅ Owner 불일치 감지 & 방지 시스템 (2026-03-03)
- ✅ SeongnamParser extractNames 버그 수정 — 빈 칸 건너뛰기 (2026-03-07)
- ✅ 지출/아내 색상 에메랄드 → 로즈 (코랄+블루 조합) (2026-03-07)
- ✅ 헤더 이니셜 버튼 UI — 필터 버튼과 높이 통일 (2026-03-07)
- ✅ 상세내역 카테고리 태그 색상 — 카테고리별 다색 → 유형별 통일 (지출=로즈, 소득=블루) (2026-03-08)
- ✅ 초기화 대상 테이블 중앙 관리 — `reset-config.ts` 신설, `resetAllData` 리팩토링 (2026-03-07)

### 기술 구조
- ✅ 디자인 시스템 (토스 스타일 블루, `colors/palette.ts` + 모듈 분할)
- ✅ 컴포넌트 모듈화 (250줄 이하)
- ✅ 앱 레벨 프리페칭 (DataPrefetcher)
- ✅ 클린 아키텍처 (Services → Repositories → Supabase)
- ✅ **코드 품질 리팩토링** (2026-03-07)

## 3. What Is ACTIVE (지금 작업 중)

### 최근 완료 (2026-03-08, lynn-26-3-7-21 브랜치)

#### PIN 인증 → 아이디/비밀번호 로그인 전환

- ✅ PIN 인증 제거 (`PinScreen`, `PinInput`, `session.ts`, `validation.ts` 삭제)
- ✅ Supabase Auth 기반 `signInWithPassword` 로그인
- ✅ 서버 API `/api/auth/login` — username→email 매핑 서버에서만 처리 (보안)
- ✅ `TERRY_EMAIL`, `LYNN_EMAIL` env var 서버 전용 분리 (NEXT_PUBLIC_ 제거)
- ✅ owner 정보 Supabase `user_metadata.owner`에서 읽음 (코드에 이메일/이름 없음)
- ✅ 로그인 후 defaultOwner 기반 currentUser/selectedOwner 자동 설정
- ✅ SettingsDropdown 로그아웃 버튼 추가

### 이전 완료 (2026-03-07, lynn-2 브랜치)

#### 초기화 로직 중앙 관리 리팩토링

- ✅ `src/lib/supabase/reset-config.ts` 신설 — 초기화 대상 테이블 목록 SSOT
  - `data`: transactions, uploaded_files, ignore_patterns
  - `system`: action_history
  - `customization`: category_mappings, merchant_name_mappings, owner_source_fingerprints
- ✅ `resetAllData` — RESET_TABLE_CONFIGS 루프 기반으로 리팩토링 (테이블별 하드코딩 제거)
- ✅ stale `uploaded_files` 레코드 DB 직접 삭제 (transaction_count=0 잔여 레코드)

### 이전 완료 (2026-03-08)

#### 상세내역 카테고리 태그 색상 통일

- ✅ `EditModal.tsx` — 카테고리 태그: getCategoryColor(카테고리별 다색) → ui[type](유형별 통일색)
- ✅ 지출 태그: 로즈 계열 / 소득 태그: 블루 계열
- ✅ DESIGN_SYSTEM.md — ui.income/ui.expense vs badgeColors 용도 구분 명시

#### 코드 품질 리팩토링 (모듈 분할 + DRY + 하드코딩 제거)

**Phase 1: 하드코딩 수정 & export 누락**
- ✅ `IncomeExpenseMainChart.tsx` — `#CBD5E1` → `neutral.textDisabled`
- ✅ `StackedBarChart.tsx` — `#1e293b` → `neutral.textPrimary`
- ✅ `classifier/index.ts` — `clearIncomeCategoryCache` export 추가

**Phase 2: Classifier DRY 리팩토링 (~238줄 중복 제거)**
- ✅ `classifier/shared.ts` 신규 — 캐시/프롬프트/파싱/배치 공통 유틸
- ✅ `expense-classifier.ts` 간소화 (337→213줄)
- ✅ `income-classifier.ts` 간소화 (225→111줄)
- ✅ `tests/classifier/shared.test.ts` 신규 (캐시, 프롬프트, 파싱, 배치 테스트)

**Phase 3: Queries 헬퍼 추출**
- ✅ `queries/helpers.ts` 신규 — `getMonthDateRange`, `transactionKey`, `buildDuplicateKeySet`
- ✅ transaction/file/manual-queries.ts에 헬퍼 적용
- ✅ `tests/queries/helpers.test.ts` 신규 (윤년, 키 생성, 중복감지 테스트)

**Phase 4: 하드코딩 전수 조사**
- ✅ 컴포넌트 내 JSX inline style hex 0건 확인 (Tailwind arbitrary value는 정상)

### 수정 파일 목록

**신규 (5개)**
```
src/lib/supabase/reset-config.ts       # 초기화 테이블 중앙 관리 (신규)
src/lib/classifier/shared.ts           # 분류기 공통 유틸리티
src/lib/supabase/queries/helpers.ts    # 쿼리 공통 헬퍼
tests/classifier/shared.test.ts        # shared.ts 테스트
tests/queries/helpers.test.ts          # helpers.ts 테스트
```

**수정 (10개)**
```
src/lib/supabase/queries/file-queries.ts             # resetAllData 리팩토링
src/components/dashboard/IncomeExpenseMainChart.tsx  # 하드코딩 hex 제거
src/components/dashboard/StackedBarChart.tsx          # 하드코딩 hex 제거
src/lib/classifier/index.ts                          # export 추가
src/lib/classifier/expense-classifier.ts             # shared.ts 사용으로 간소화
src/lib/classifier/income-classifier.ts              # shared.ts 사용으로 간소화
src/lib/supabase/queries/transaction-queries.ts      # 헬퍼 사용
src/lib/supabase/queries/manual-queries.ts           # 헬퍼 사용
src/lib/supabase/queries/index.ts                    # helpers re-export
```

## 4. 테스트 현황

```
Test Files  43 passed (43)
Tests       461 passed (461)
Duration    ~18s
```

## 5. Next Steps

### 후속 (개선)
- 카테고리 분할/병합 UI 추가
- AI 재분류 API 및 UI 구현
- 투자 탭 구현

## 6. 빠른 참조

### 핵심 문서
| 문서 | 설명 |
|------|------|
| `CLAUDE.md` | AI 에이전트용 프로젝트 개요 |
| `docs/PRD_wallet.md` | 전체 제품 명세 |
| `docs/CATEGORIES.md` | 카테고리 정의 (지출 17 + 소득 7) |
| `docs/TECH_ARCHITECTURE.md` | 기술 아키텍처 (레이어, 파이프라인) |
| `docs/DESIGN_SYSTEM.md` | 디자인 시스템 SSOT |

---

> **세션 재개 시:** Next Steps의 "후속" 작업 수행 또는 사용자 요청에 따라 진행
