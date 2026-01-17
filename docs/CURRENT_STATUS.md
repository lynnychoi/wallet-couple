# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-01-17

## 1. Project Snapshot
- **목적:** 금융 거래 내역(카드/은행/상품권/투자) 통합 분석 모바일 웹 앱
- **현재 단계:** 핵심 기능 완료, 리팩토링 완료, 투자 기능 준비 중
- **안정성:** Stable (192개 테스트 통과)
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

### 성능
- 탭별 API 응답: 0.4-0.5초 (이전 2-6초에서 85% 개선)
- billing-comparison: 1.5초 (이전 5.4초에서 72% 개선)
- 추세 그래프: 캐시로 즉시 표시 (빈 화면 0초)

## 3. What Is ACTIVE (지금 작업 중)

_(현재 진행 중인 작업 없음)_

### 최근 완료 (2026-01-17)
- ✅ **코드 품질 개선 리팩토링**
  - 하드코딩 색상 → Tailwind 클래스 (19개 파일, 99개 교체)
  - tailwind.config.ts 생성 (커스텀 색상 시스템)
  - StackedBarCard 분할 (743줄 → 5개 파일, 250줄 이하)
  - IncomeExpenseBarCard 분할 (722줄 → 7개 파일, 250줄 이하)
  - FloatingActionButtons 공통화 (3개 파일 중복 제거)
- ✅ **프로젝트 문서 재구성**
  - docs/ 폴더 구조화 (Agents, CATEGORIES, CURRENT_STATUS, STATUS_ARCHIVE)
  - PRD_wallet.md v2.0 작성 (리팩토링 로드맵, 매핑 시스템 한계점 문서화)
  - 투자 기능 및 마이데이터 연동 계획 추가
- ✅ **검증 완료**
  - TypeScript 타입 체크 통과
  - 192개 테스트 모두 통과 (25개 파일)

## 4. Next 1–2 Steps

### 투자 기능 구현 (우선순위)
1. **투자 UI (더미데이터)**
   - 확정 수익 (배당, 매도차익)
   - 잠재 수익 (미실현 손익)
   - 포트폴리오 현황
2. **portfolio 테이블 구현**
   - Supabase에 테이블 생성
   - 보유 종목 관리
3. **KIS API 연동**
   - 한국투자증권 Open API
   - 실시간 포트폴리오 동기화

### 매핑 시스템 리팩토링 (필요 시)
- 은행 거래 매핑 지원
- 매핑 우선순위 명확화
- 통합 매핑 관리 UI
- 변경 이력 강화

## 5. Known Constraints

### 데이터베이스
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

### 계정 모드
- **고정된 계정 유형:** 가입 시 결정되고 전환 불가 (couple/single)
- **Owner 타입:** 'husband' | 'wife' | 'solo'

### 테스트
- **192개 테스트 통과:** 기능 추가/수정 시 테스트 업데이트 필수
- **실행 명령:** `npm run test:run`
- **타입 체크:** `npx tsc --noEmit`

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
├── app/                # Next.js App Router + API Routes
├── components/         # UI 컴포넌트 (dashboard, transactions, layout)
├── constants/          # 색상, 카테고리, 차트 상수
├── hooks/              # React Query 훅
├── lib/                # 비즈니스 로직 (services, repositories, classifier)
└── types/              # TypeScript 타입 정의
```
