# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-01-27

## 1. Project Snapshot

- **목적:** 금융 거래 내역 통합 분석 모바일 웹 앱
- **현재 단계:** HTML 기반 카드 명세서 파싱 지원 완료
- **안정성:** TypeScript 타입 체크 통과, 318개 테스트 통과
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
- ✅ **Owner 분리 시스템** ✔️ 완료 (2026-01-25)
- ✅ **업로드 하이라이트 개선** ✔️ 완료 (2026-01-25)
- ✅ **계정별 선택적 초기화** ✔️ 완료 (2026-01-26)
- ✅ **카드사 로더 버그 수정** ✔️ 완료 (2026-01-27)

### 기술 구조
- ✅ 디자인 시스템 (토스 스타일 블루, `colors.ts`)
- ✅ 컴포넌트 모듈화 (250줄 이하)
- ✅ 앱 레벨 프리페칭 (DataPrefetcher)
- ✅ 클린 아키텍처 (Services → Repositories → Supabase)

## 3. What Is ACTIVE (지금 작업 중)

### 최근 완료 (2026-01-27)

#### HTML 기반 카드 명세서 파싱 지원
- ✅ **근본 원인 발견**: 현대카드/롯데카드 `.xls` 파일이 실제로는 HTML 테이블
- ✅ **loaders/index.ts**: HTML 테이블 파싱 기능 추가
  - `parseHtmlTables()`: `<table>` 태그에서 데이터 추출
  - `isCardCompanyHtml()`: 파일명/내용으로 카드사 HTML 감지
  - 파싱된 데이터를 기존 파서(HyundaiParser, LotteParser)로 전달

#### 카드사 로더 버그 수정
- ✅ **현대카드 로더**: `defval: ''` XLSX 옵션 사용 시 컬럼 인덱스 오류 수정
  - `findColumnIndices()`: 헤더에서 "예상적립/할인", "결제원금" 컬럼 동적 탐지
  - 데이터 행: "예상적립/할인" 우선, 0이면 "결제원금" 사용
- ✅ **롯데카드 로더**: "YYYY.MM.DD" 날짜 형식 파싱 지원 추가

#### 업로드 팝업 상태 동기화 수정
- ✅ `UploadResultPopup.tsx`: `onEditClose`에서 `fetchTransactions()` 제거
  - 경쟁 조건(Race Condition) 해결: API 응답이 Optimistic Update를 덮어쓰는 문제 수정
  - `onFieldsChanged`의 로컬 상태 업데이트에만 의존

### 이전 완료 (2026-01-26)

#### 계정별 선택적 초기화 기능
- ✅ `service.ts`: `deleteCustomizationsByOwner(preserveOwner)` 함수 추가
- ✅ `queries.ts`: `resetAllData`에 `preserveOwner` 파라미터 추가
- ✅ `/api/reset`: `preserveOwner` 쿼리 파라미터 지원

### 이전 완료 (2026-01-25)

#### Owner 분리 시스템 구현
- ✅ `classifier/index.ts`: 매핑 조회/저장 시 owner 필터링
- ✅ `mappings.repo.ts`: owner 필터 쿼리 추가

## 4. 테스트 현황

```
Test Files  32 passed (32)
Tests       318 passed (318)
Duration    ~11s
```

## 5. Next Steps

### 후속 (개선)
- 카테고리 분할/병합 UI 추가
- AI 재분류 API 및 UI 구현
- Vercel 배포 및 프로덕션 테스트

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
npm run dev          # 개발 서버
npm run test:run     # 테스트 실행
npx tsc --noEmit     # 타입 체크
```

### 주요 신규/수정 파일
```
src/lib/loaders/index.ts                       # HTML 테이블 파싱 (parseHtmlTables, isCardCompanyHtml)
src/lib/loaders/hyundai.ts                     # findColumnIndices, extractAmountWithSign 수정
src/lib/loaders/lotte.ts                       # parseLotteDate YYYY.MM.DD 형식 추가
src/components/transactions/UploadResultPopup.tsx # onEditClose 경쟁 조건 수정
```

---

> **세션 재개 시:** Next Steps의 "브라우저 UI 테스트" 항목부터 진행하거나, 사용자 요청에 따라 "후속" 작업 수행
