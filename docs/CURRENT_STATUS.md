# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-01-28

## 1. Project Snapshot

- **목적:** 금융 거래 내역 통합 분석 모바일 웹 앱
- **현재 단계:** 우리은행 PDF 로더 추가
- **안정성:** TypeScript 타입 체크 통과, 357개 테스트 통과
- **배포:** https://wallet-terry-lynn.vercel.app

## 2. What Is DONE

### 핵심 기능
- ✅ 파일 업로드 + AI 분류 (Claude API)
- ✅ 거래 CRUD + 일괄 수정
- ✅ 5탭 네비게이션 (지출/소득/분석/가계/투자)
- ✅ 대시보드 + 가계분석 통합
- ✅ 매핑 관리 (카테고리/이용처 매핑, 복구)
- ✅ PIN 인증 시스템 (4자리 PIN + 5분 세션)
- ✅ 1인/2인 계정 지원 (solo/couple)
- ✅ PWA (홈 화면 설치, 오프라인 캐싱)
- ✅ 은행 거래 룰 엔진 (패턴 매칭, 우선순위, 재적용/롤백)
- ✅ 내 계좌 관리 (이체 자동 탐지용)
- ✅ 동적 카테고리 관리 시스템
- ✅ 삭제/수정 모달 UI 통합
- ✅ **서버 사이드 정렬** ✔️ 완료 (2026-01-27)
- ✅ **월별 청구금액 카드 UI 개선** ✔️ 완료 (2026-01-27)
- ✅ **우리은행 PDF 로더** ✔️ 완료 (2026-01-28)

### 기술 구조
- ✅ 디자인 시스템 (토스 스타일 블루, `colors.ts`)
- ✅ 컴포넌트 모듈화 (250줄 이하)
- ✅ 앱 레벨 프리페칭 (DataPrefetcher)
- ✅ 클린 아키텍처 (Services → Repositories → Supabase)

## 3. What Is ACTIVE (지금 작업 중)

### 최근 완료 (2026-01-28)

#### 패턴 매핑 관리 재설계
- ✅ **문제**: 카테고리 변경 매핑 0건 표시, 이용처명 변경 일부만 저장, owner 구분 실패
- ✅ **근본 원인**:
  - DB 스키마: `original_pattern` UNIQUE 제약에 owner 미포함
  - API: PATCH/DELETE 요청 시 owner 미전달
- ✅ **해결**:
  1. `20260129_fix_mapping_unique_constraints.sql`: 복합 UNIQUE 인덱스 추가
     - `merchant_name_mappings`: (original_pattern, COALESCE(owner, '__shared__'))
     - `category_mappings`: (pattern, COALESCE(owner, '__shared__'))
  2. `transactions/[id]/route.ts`: onConflict 복합키 수정
  3. `MappingDetailView.tsx`: owner prop 추가, PATCH 요청 시 owner 전달
  4. `MappingsManagement.tsx`: DELETE 요청 시 owner 전달, owner prop 전달
  5. `mappings/route.ts`: UpdateMappingRequest에 owner 추가
- ⚠️ **마이그레이션 필요**: `supabase db push` 또는 Supabase 대시보드에서 SQL 실행 필요

#### 우리은행 PDF 거래내역 로더 추가
- ✅ pdf-parse 라이브러리 추가 (pdfjs-dist 기반)
- ✅ `woori-pdf.ts`: PDF 텍스트에서 거래 내역 파싱
- ✅ `index.ts`: PDF 파일 감지 및 라우팅 로직 추가
- ✅ 소득/지출 자동 구분 (입금/출금 금액 기반)
- ✅ 테스트: 168건 파싱 성공 (35건 소득, 133건 지출)

### 최근 완료 (2026-01-27 저녁)

#### 패턴 매핑 저장 문제 수정
- ✅ **문제**: 매핑 카테고리/이용처명 변경이 DB에 저장되지 않음
- ✅ **원인**: Supabase `.update()`가 0행 영향받아도 에러 반환 안 함
- ✅ **해결**: `mappings.repo.ts`에서 `.select().single()` 추가
  - 존재하지 않는 ID 업데이트 시 명확한 에러 반환 (PGRST116)
  - Service에 `updated` 플래그 추가 (같은 값 변경 시 생략)
  - `EntityType`에 `'mapping'` 추가
- ✅ 테스트 7개 추가 (성공/실패/엣지 케이스)

#### 카테고리 변경
- ✅ "세금" → "세금/기부"로 변경 (기부/후원/성금 포함)

### 최근 완료 (2026-01-27 오후)

#### 서버 사이드 정렬 구현
- ✅ **문제**: 거래 내역 정렬 시 로드된 30건만 정렬 (전체 152건 중)
- ✅ **해결**: 서버에서 전체 데이터 정렬 후 반환
  - `useTransactions.ts`: `useInfiniteTransactions` 훅에 `sort` 옵션 추가
  - `TransactionPageContent.tsx`: 정렬 상태 관리, API 정렬 포맷 변환
  - `TransactionList.tsx`: 클라이언트 사이드 정렬 제거, 서버 데이터 사용
- ✅ 지원 정렬: 날짜(date), 금액(amount) / 오름차순, 내림차순

#### 소득/지출 추세 그래프 과거 월 탐색 버그 수정
- ✅ **문제**: 10월 선택 + 3개월 보기 → 9월, 10월만 표시 (8월 누락)
- ✅ **원인**: `monthCountForPeriod` 값 부족 (5개월로는 과거 월 커버 불가)
- ✅ **해결**: `HouseholdDashboardContent.tsx`에서 데이터 로드량 증가
  - 3개월: 5 → 8개월
  - 6개월: 8 → 14개월
  - 12개월: 14 → 26개월

#### 월별 청구금액 카드 UI 개선
- ✅ 청구/이용 칼럼 → "이용(청구)" 형식으로 통합
- ✅ 손익 칼럼 추가 (소득 - 이용, +초록/-파랑)
- ✅ 소득 칼럼 색상: 초록 → 회색 통일
- ✅ 반응형 레이아웃: 고정 너비 → flex 비례 너비 (PC/모바일 균등 표시)

### 이전 완료 (2026-01-27 오전)

#### HTML 기반 카드 명세서 파싱 지원
- ✅ **근본 원인 발견**: 현대카드/롯데카드 `.xls` 파일이 실제로는 HTML 테이블
- ✅ **loaders/index.ts**: HTML 테이블 파싱 기능 추가
  - `parseHtmlTables()`: `<table>` 태그에서 데이터 추출
  - `isCardCompanyHtml()`: 파일명/내용으로 카드사 HTML 감지

#### 카드사 로더 버그 수정
- ✅ **현대카드 로더**: `findColumnIndices()` 컬럼 동적 탐지
- ✅ **롯데카드 로더**: "YYYY.MM.DD" 날짜 형식 파싱 지원

## 4. 테스트 현황

```
Test Files  33 passed (33)
Tests       357 passed (357)
Duration    ~11s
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
| `docs/architecture_wallet.md` | 디렉토리 구조, API, 스키마 |
| `docs/CATEGORIES.md` | 카테고리 정의 (지출 17 + 소득 6) |
| `docs/Agents.md` | 코딩 원칙 |

### 명령어
```bash
npm run dev -- -p 3010   # 개발 서버 (포트 3010)
npm run test:run         # 테스트 실행
npx tsc --noEmit         # 타입 체크
```

### 주요 신규/수정 파일 (2026-01-28)
```
supabase/migrations/20260129_fix_mapping_unique_constraints.sql  # 신규 - 복합 UNIQUE 인덱스
src/app/api/transactions/[id]/route.ts     # onConflict 복합키 수정
src/components/settings/MappingDetailView.tsx   # owner prop 추가
src/components/settings/MappingsManagement.tsx  # DELETE/상세뷰에 owner 추가
src/app/api/mappings/route.ts              # owner 지원 추가
src/lib/loaders/woori-pdf.ts   # 신규 - 우리은행 PDF 파서
src/lib/loaders/index.ts       # PDF 처리 로직 추가
```

---

> **세션 재개 시:** Next Steps의 "후속" 작업 수행 또는 사용자 요청에 따라 진행
