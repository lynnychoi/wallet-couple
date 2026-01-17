# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-01-17

## 1. Project Snapshot
- **목적:** 금융 거래 내역(카드/은행/상품권/투자) 통합 분석 모바일 웹 앱
- **현재 단계:** 은행 거래 룰 엔진 구현 완료, UI 컴포넌트 완료
- **안정성:** Stable (237개 테스트 통과)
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
- ✅ **은행 거래 룰 엔진 구현 (Phase 0-4 완료)**
  - Phase 0: 타입 확장 (FlowType, BankRule, Account)
  - Phase 1: 룰 엔진 코어 (matcher, priority, apply.service)
  - Phase 2: 이체/계좌 관리 (transfer strategy, accounts API)
  - Phase 3: 기존 매핑 마이그레이션 서비스
  - Phase 4: 히스토리/재적용/롤백 (history.service, reapply/rollback API)
- ✅ **UI 컴포넌트 구현**
  - `RulesManagement.tsx` - 룰 목록/생성/수정/삭제/토글
  - `AccountsManagement.tsx` - 내 계좌/외부 계좌 관리
  - `EditModal.tsx` 확장 - "이 수정으로 룰 만들기" 기능
  - `SettingsSheet.tsx` - 룰 관리/계좌 관리 메뉴 추가
- ✅ **React Query 훅**
  - `useRules.ts` - 룰 CRUD, 미리보기, 재적용, 롤백
  - `useAccounts.ts` - 계좌 CRUD
- ✅ **검증 완료**
  - TypeScript 타입 체크 통과
  - 237개 테스트 모두 통과 (27개 파일)

## 4. Next 1–2 Steps

### DB 마이그레이션 적용 (우선순위)
1. **Supabase 마이그레이션 실행**
   - `20260117_add_flow_type_fields.sql` - transactions 테이블 확장
   - `20260117_create_bank_rules.sql` - bank_rules 테이블 생성
   - `20260117_create_accounts.sql` - accounts 테이블 생성
   - `20260117_create_rule_application_log.sql` - 히스토리 테이블 생성
2. **실제 데이터로 테스트**
   - 우리은행 거래 업로드 → 룰 적용 확인
   - 룰 생성 → 재적용 → 롤백 플로우 검증

### 투자 기능 구현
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
- **237개 테스트 통과:** 기능 추가/수정 시 테스트 업데이트 필수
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
│   └── api/rules/      # 룰 관리 API (CRUD, preview, reapply, rollback)
├── components/         # UI 컴포넌트
│   └── settings/       # RulesManagement, AccountsManagement
├── constants/          # 색상, 카테고리, 차트 상수
├── hooks/              # React Query 훅 (useRules, useAccounts)
├── lib/
│   └── rules/          # 룰 엔진 (core, services, repositories, strategies)
└── types/              # TypeScript 타입 정의
```
