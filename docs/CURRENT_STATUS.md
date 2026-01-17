# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-01-18

## 1. Project Snapshot
- **목적:** 금융 거래 내역(카드/은행/상품권/투자) 통합 분석 모바일 웹 앱
- **현재 단계:** 카테고리 관리 시스템 구현 완료, 테스트/검증 대기
- **안정성:** TypeScript 타입 체크 통과 (테스트 미실행)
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
- ✅ **동적 카테고리 관리 시스템** (NEW!)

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

### 테스트 및 검증 대기
새로 구현된 카테고리 관리 시스템에 대한 테스트 및 디버깅 필요:
- [ ] DB 마이그레이션 적용 (`20260118_create_categories.sql`)
- [ ] 카테고리 CRUD 기능 테스트
- [ ] 거래 상세에서 "+" 버튼으로 빠른 카테고리 생성 테스트
- [ ] 카테고리 삭제 시 거래 마이그레이션 검증
- [ ] AI 분류기 동적 카테고리 연동 확인

### 최근 완료 (2026-01-18)
- ✅ **카테고리 관리 시스템 구현 완료**
  - Phase 1: `categories` 테이블 생성 + 기존 23개 카테고리 마이그레이션
  - Phase 2: 카테고리 CRUD API (`/api/categories/*`)
  - Phase 3: React Query 훅 (`useCategories.ts`)
  - Phase 4: 타입 시스템 확장 (`DynamicCategory`, `CategoryName`)
  - Phase 5: UI 컴포넌트 구현
  - Phase 6: SettingsSheet 통합 (카테고리 관리 메뉴)
  - Phase 7: AI 분류기 동적 카테고리 지원

## 4. 신규 구현 상세 (카테고리 관리 시스템)

### 데이터베이스
**새 마이그레이션:** `supabase/migrations/20260118_create_categories.sql`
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

### 새 파일 목록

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
- `src/components/settings/CategoriesManagement.tsx` - 카테고리 목록/관리 메인
- `src/components/settings/CategoryForm.tsx` - 생성/수정 폼
- `src/components/settings/CategoryMigrationDialog.tsx` - 삭제 시 마이그레이션 다이얼로그
- `src/components/transactions/QuickCreateCategoryPopup.tsx` - 거래 상세에서 빠른 생성

**수정된 파일:**
- `src/types/index.ts` - `DynamicCategory` 인터페이스, `CategoryName` 타입 추가
- `src/lib/utils/validation.ts` - `isValidCategory()` 동적 지원
- `src/constants/colors.ts` - 색상 프리셋 추가, 동적 색상 캐시
- `src/components/transactions/EditModal.tsx` - "+" 버튼 추가
- `src/components/settings/SettingsSheet.tsx` - 카테고리 관리 메뉴 추가
- `src/lib/classifier/index.ts` - 동적 카테고리 설명 조회 지원

### 핵심 기능

1. **카테고리 CRUD**
   - 이름, 설명, 색상, 배지 스타일 설정
   - AI 분류 / 수동 분류 선택
   - 순서 드래그 변경

2. **색상 프리셋**
   - 지출용 8개 (블루~오렌지 스펙트럼)
   - 소득용 4개 (에메랄드 스펙트럼)

3. **카테고리 삭제**
   - 삭제 시 해당 거래 대체 카테고리로 자동 이동
   - 영향받는 거래 수 미리 표시

4. **빠른 카테고리 생성**
   - 거래 상세 팝업에서 "+" 버튼
   - 이름과 색상만 입력하여 즉시 생성

5. **AI 분류기 연동**
   - DB에서 `classification_type='ai'` 카테고리 조회
   - 동적 카테고리 설명을 AI 프롬프트에 반영
   - 새 카테고리도 AI 분류 지원

## 5. Next Steps

### 즉시 (테스트/검증)
1. **Supabase 마이그레이션 실행**
   ```bash
   # 로컬 DB 또는 Supabase 대시보드에서 실행
   20260118_create_categories.sql
   ```
2. **개발 서버에서 기능 테스트**
   - 설정 > 카테고리 관리 진입
   - 새 카테고리 생성 → 거래에서 선택 가능 확인
   - 카테고리 삭제 → 거래 마이그레이션 확인

### 후속 (개선)
- 카테고리 분할/병합 UI 추가
- AI 재분류 API 및 UI 구현

## 6. Known Constraints

### 데이터베이스
- **categories 테이블 마이그레이션 필요:** 실행 전까지 동적 카테고리 비활성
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
npm run test:run     # 테스트 실행
npx tsc --noEmit     # 타입 체크
```

### 주요 디렉토리
```
src/
├── app/
│   └── api/
│       ├── categories/     # 카테고리 관리 API (NEW!)
│       ├── rules/          # 룰 관리 API
│       └── accounts/       # 계좌 관리 API
├── components/
│   ├── settings/
│   │   ├── CategoriesManagement.tsx  # (NEW!)
│   │   ├── CategoryForm.tsx          # (NEW!)
│   │   ├── CategoryMigrationDialog.tsx # (NEW!)
│   │   ├── RulesManagement.tsx
│   │   └── AccountsManagement.tsx
│   └── transactions/
│       ├── EditModal.tsx             # (수정됨 - "+" 버튼)
│       └── QuickCreateCategoryPopup.tsx # (NEW!)
├── constants/              # colors.ts (프리셋 추가)
├── hooks/
│   ├── useCategories.ts    # (NEW!)
│   ├── useRules.ts
│   └── useAccounts.ts
├── lib/
│   ├── repositories/
│   │   └── categories.repo.ts  # (NEW!)
│   ├── services/
│   │   └── categories.service.ts # (NEW!)
│   ├── classifier/         # index.ts (동적 카테고리 지원)
│   └── rules/
└── types/                  # DynamicCategory 타입 추가
```
