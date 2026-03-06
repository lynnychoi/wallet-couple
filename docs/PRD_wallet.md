# PRD: Wallet Card Dashboard

> 금융 거래 내역 통합 분석 플랫폼 - 소득과 지출의 완전한 가시성

---

## 1. 프로젝트 비전

### 목적
**개인 및 가정의 재무 흐름을 완벽히 파악하고, AI 기반 인사이트를 통해 더 나은 재정 의사결정을 지원하는 통합 금융 분석 플랫폼**

### 핵심 가치
- **통합성**: 카드, 은행, 상품권, 투자를 하나의 화면에서 관리
- **자동화**: 파일 업로드만으로 AI가 자동 분류 및 분석
- **맞춤화**: 사용자별 패턴 학습 및 커스터마이징
- **투명성**: 모든 거래와 분류 로직의 추적 가능성
- **접근성**: 모바일 중심 PWA로 언제 어디서나 확인

---

## 2. 현재 구현 상태

### 2.1 완성된 기능

#### A. 거래 관리
- ✅ 파일 업로드 (카드/은행/상품권 명세서)
- ✅ AI 자동 분류 (Claude API)
- ✅ 거래 CRUD (조회/수정/삭제/수동 추가)
- ✅ 일괄 수정 (유사 거래 패턴 인식)
- ✅ 드래그 앤 드롭 업로드

#### B. 분석 기능
- ✅ 5탭 네비게이션 (지출/소득/분석/가계/투자)
- ✅ 월별 지출/소득 대시보드
- ✅ 가계분석 통합 뷰 (소득+지출 추세)
- ✅ AI 인사이트 (차트별 요약)
- ✅ 카테고리별 상세 분석
- ✅ 기간별 비교 (3/6/12개월)

#### C. 매핑 시스템 (1차)
- ✅ 카테고리 매핑 (패턴 → 카테고리)
- ✅ 이용처명 매핑 (패턴 → 정규화된 이름)
- ✅ 무시 패턴 (필터링)
- ✅ 매핑 히스토리 추적
- ✅ 매핑 삭제 시 자동 복구

#### D. 사용자 경험
- ✅ PIN 인증 시스템 (4자리 + 5분 세션)
- ✅ 1인/2인 계정 지원 (solo/couple)
- ✅ PWA (홈 화면 설치, 오프라인 캐싱)
- ✅ 앱 레벨 프리페칭 (초기 로딩 최적화)
- ✅ 추세 캐싱 (stale-while-revalidate)

#### E. Owner 관리
- ✅ Owner 불일치 감지 (카드번호/계좌번호 기반)
- ✅ Owner 불일치 방지 시스템
- ✅ 은행 거래 룰 엔진 (패턴 기반 분류)

### 2.2 지원 소스
| 유형 | 지원 현황 |
|------|----------|
| **카드** | 현대, 롯데, 삼성, KB국민 |
| **은행** | 우리은행, 토스뱅크 (소득+지출 통합) |
| **상품권** | 온누리, 성남사랑 |
| **투자** | 한국투자증권 (예정) |

---

## 3. 아키텍처 및 파일 구조

### 3.1 기술 스택
```
Frontend: Next.js 16 (App Router) + TypeScript (strict)
State: TanStack Query + React Context
Styling: Tailwind CSS + shadcn/ui
Charts: Recharts
Database: Supabase (PostgreSQL + RLS)
AI: Anthropic Claude API
Testing: Vitest (419 tests, 39 files)
```

### 3.2 레이어 아키텍처
```
┌─────────────────────────────────────────┐
│  UI Layer (Components + Pages)          │
├─────────────────────────────────────────┤
│  API Routes (/app/api/*)                │
├─────────────────────────────────────────┤
│  Services (Business Logic)              │
├─────────────────────────────────────────┤
│  Repositories (DB Abstraction)          │
├─────────────────────────────────────────┤
│  Supabase (PostgreSQL + RLS)            │
└─────────────────────────────────────────┘
```

### 3.3 핵심 디렉토리
```
src/
├── app/
│   ├── api/                    # API 엔드포인트
│   │   ├── upload/             # 파일 업로드 + AI 분류
│   │   ├── classify/           # 재분류
│   │   ├── mappings/           # 매핑 관리
│   │   └── transactions/       # CRUD
│   ├── expense/                # 지출 내역
│   ├── income/                 # 소득 내역
│   ├── dashboard/              # 분석 화면
│   ├── household/              # 가계분석
│   └── investment/             # 투자 (예정)
├── components/
│   ├── dashboard/              # 차트 컴포넌트
│   ├── transactions/           # 거래 컴포넌트
│   ├── layout/                 # 공통 레이아웃
│   └── common/                 # 재사용 컴포넌트
├── lib/
│   ├── loaders/                # 파일 파서 (카드사별)
│   ├── ingestion/              # 데이터 정규화
│   ├── classifier/             # AI 분류
│   ├── services/               # 비즈니스 로직
│   ├── repositories/           # DB 접근
│   └── cache/                  # 로컬 캐싱
└── types/                      # TypeScript 타입
```

---

## 4. 데이터 흐름

### 4.1 업로드 파이프라인
```
1. 파일 업로드 (Excel/CSV)
        ↓
2. 파일 타입 감지 (source_type)
        ↓
3. Loader 선택 및 파싱
        ↓
4. 데이터 정규화 (Ingestion)
        ↓
5. AI 카테고리 분류 (Claude API)
        ↓
6. 매핑 적용 (기존 패턴 활용)
        ↓
7. DB 저장 (transactions 테이블)
        ↓
8. 캐시 무효화 → UI 업데이트
```

### 4.2 매핑 시스템 (현재 구조)

#### 카테고리 매핑
```sql
CREATE TABLE category_mappings (
    id UUID PRIMARY KEY,
    pattern TEXT NOT NULL,          -- 검색 패턴 (예: "스타벅스")
    category TEXT NOT NULL,         -- 매핑된 카테고리 (예: "외식/커피")
    source TEXT,                    -- 소스 타입 (선택적)
    owner TEXT NOT NULL,            -- 'husband' | 'wife' | 'solo'
    match_count INTEGER DEFAULT 0,  -- 적용 횟수
    created_at TIMESTAMPTZ
);
```

#### 이용처명 매핑
```sql
CREATE TABLE merchant_name_mappings (
    id UUID PRIMARY KEY,
    original_pattern TEXT NOT NULL,  -- 원본 패턴 (예: "스타벅스*")
    preferred_name TEXT NOT NULL,    -- 정규화된 이름 (예: "스타벅스")
    owner TEXT NOT NULL,
    match_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ
);
```

#### 무시 패턴
```sql
CREATE TABLE ignore_patterns (
    id UUID PRIMARY KEY,
    pattern TEXT NOT NULL,           -- 무시할 패턴 (예: "포인트 적립")
    owner TEXT NOT NULL,
    created_at TIMESTAMPTZ
);
```

#### 변경 히스토리
```sql
CREATE TABLE action_history (
    id UUID PRIMARY KEY,
    transaction_id UUID REFERENCES transactions(id),
    mapping_id UUID,                 -- 매핑 ID (복구용)
    action_type TEXT NOT NULL,       -- 'edit' | 'bulk_edit' | 'mapping_apply'
    changed_field TEXT,
    previous_data JSONB,
    new_data JSONB,
    created_at TIMESTAMPTZ
);
```

---

## 5. 한계점 및 리팩토링 필요 사항

### 5.1 현재 매핑 시스템의 한계

#### 문제점 1: 은행 거래 미지원
- **현상**: 은행 명세서는 업로드되지만 매핑 시스템이 작동하지 않음
- **원인**: 카드 거래 중심으로 설계됨
- **영향**: 은행 거래는 매번 수동 분류 필요

#### 문제점 2: 복잡한 매핑 UI
- **현상**: 매핑 관리 화면이 3개 탭으로 분산 (카테고리/이용처/무시)
- **원인**: 기능별로 독립적으로 개발됨
- **영향**: 사용자가 전체 매핑 상태를 파악하기 어려움

#### 문제점 3: 매핑 우선순위 불명확
- **현상**: 여러 매핑이 동시에 적용 가능할 때 우선순위가 불명확
- **원인**: 패턴 매칭 로직이 파편화됨
- **영향**: 예상치 못한 분류 결과

#### 문제점 4: 소스별 매핑 불가
- **현상**: 같은 이용처명이라도 소스(카드/은행)에 따라 다르게 분류하고 싶을 때 제한적
- **원인**: source 필드가 선택적(optional)으로 설계됨
- **영향**: 유연성 부족

### 5.2 파일 구조 개선 필요

#### 현재 구조의 문제
```
src/lib/classifier/index.ts          # 분류 + 매핑 로직 혼재 (500줄+)
src/lib/services/mappings.service.ts # 매핑 CRUD만 담당
src/app/api/mappings/route.ts        # API 레이어
```

#### 이상적인 구조
```
src/lib/mappings/
├── core/
│   ├── matcher.ts              # 패턴 매칭 엔진
│   ├── priority.ts             # 우선순위 관리
│   └── types.ts                # 매핑 관련 타입
├── strategies/
│   ├── category.ts             # 카테고리 매핑 전략
│   ├── merchant.ts             # 이용처명 매핑 전략
│   └── ignore.ts               # 무시 패턴 전략
├── services/
│   ├── mapping.service.ts      # 매핑 CRUD
│   └── history.service.ts      # 히스토리 관리
└── index.ts                    # 통합 export
```

### 5.3 데이터 일관성 문제

#### 문제점: 매핑 수정 시 기존 거래 미반영
- **현상**: 매핑을 수정해도 이미 업로드된 거래는 변경되지 않음
- **원인**: 매핑은 업로드 시점에만 적용됨
- **해결 방안**: "매핑 재적용" 기능 필요

#### 문제점: 매핑 삭제 시 부분 복구
- **현상**: 매핑 삭제 시 히스토리 기반 복구가 완벽하지 않음
- **원인**: 여러 매핑이 순차적으로 적용된 경우 추적 어려움
- **해결 방안**: 거래별 매핑 적용 이력 강화

---

## 6. 리팩토링 로드맵

### Phase 1: 은행 거래 매핑 지원 (필수)
- [ ] 은행 거래에 패턴 매핑 적용
- [ ] 입/출금 구분 로직 강화
- [ ] 은행 특화 무시 패턴 (ATM 수수료, 이체 수수료 등)

### Phase 2: 매핑 시스템 리팩토링
- [ ] 매핑 우선순위 명확화 (소스별 > 소유자별 > 전역)
- [ ] 패턴 매칭 엔진 분리 (`matcher.ts`)
- [ ] 매핑 전략 패턴 적용 (전략별 독립 모듈)
- [ ] 통합 매핑 관리 UI (단일 화면에서 전체 매핑 조회/편집)

### Phase 3: 변경 이력 강화
- [ ] 거래별 매핑 적용 이력 테이블 추가
- [ ] "매핑 재적용" 기능 구현
- [ ] 매핑 삭제 시 완벽한 롤백 지원
- [ ] 매핑 변경 시뮬레이션 (적용 전 영향 확인)

### Phase 4: 사용자 경험 개선
- [ ] 매핑 추천 시스템 (ML 기반 패턴 학습)
- [ ] 드래그 앤 드롭으로 매핑 순서 조정
- [ ] 매핑 템플릿 공유 (사용자 간)
- [ ] 매핑 충돌 감지 및 해결 UI

---

## 7. 향후 개발 계획

### 7.1 투자 탭 (단기 - Q1 2026)

#### 목표
주식, 펀드, ETF 등 투자 자산의 실시간 손익 추적 및 포트폴리오 분석

#### 기능
- **확정 수익**: 배당금, 매도차익 (거래 기반)
- **잠재 수익**: 미실현 손익 (현재가 기반)
- **포트폴리오 현황**: 종목별 비중, 수익률
- **투자 추세**: 월별 매수/매도/손익 변화

#### 데이터 소스
1. **수동 입력**: 초기 버전 (CSV 업로드)
2. **증권사 명세서**: 한국투자증권 거래내역 파일
3. **API 연동**: 한국투자증권 Open API (실시간 시세)

#### 스키마 (예정)
```sql
CREATE TABLE portfolio (
    id UUID PRIMARY KEY,
    owner TEXT NOT NULL,
    stock_code TEXT NOT NULL,        -- 종목코드
    stock_name TEXT NOT NULL,        -- 종목명
    quantity INTEGER NOT NULL,       -- 보유 수량
    avg_price INTEGER NOT NULL,      -- 평균 매수가
    current_price INTEGER,           -- 현재가 (캐싱)
    last_updated TIMESTAMPTZ,
    source TEXT DEFAULT 'manual'     -- 'manual' | 'kis_api'
);

CREATE TABLE investment_transactions (
    id UUID PRIMARY KEY,
    transaction_date DATE NOT NULL,
    stock_code TEXT NOT NULL,
    transaction_type TEXT NOT NULL,  -- 'buy' | 'sell' | 'dividend'
    quantity INTEGER,
    price INTEGER,
    amount INTEGER NOT NULL,
    owner TEXT NOT NULL
);
```

### 7.2 마이데이터 연동 (장기 - Q3 2026)

#### 비전
**수동 파일 업로드를 넘어, 자동화된 금융 데이터 수집으로 진화**

#### 목표
- 여러 카드사/은행의 명세서를 API로 자동 수집
- 실시간 거래 반영 (1일 지연 최소화)
- 사용자 동의 기반 안전한 데이터 연동

#### 기술 스택 (예정)
- **오픈뱅킹 API**: 은행 계좌 조회/거래내역
- **카드사 API**: 카드 사용 내역 (개별 제휴 또는 마이데이터 사업자 경유)
- **마이데이터 플랫폼**: Finda, Banksalad 등 API 연동
- **스케줄러**: Vercel Cron Jobs (일 1회 자동 동기화)

#### 데이터 흐름 (자동화)
```
1. 사용자: 카드사/은행 연동 동의
        ↓
2. 플랫폼: OAuth 인증 및 토큰 저장
        ↓
3. Cron Job: 매일 오전 6시 API 호출
        ↓
4. 데이터 수집 → 정규화 → AI 분류 → DB 저장
        ↓
5. 사용자: 앱 오픈 시 최신 데이터 확인
```

#### 구현 단계
1. **Phase 1**: 한 개 카드사 API 연동 (PoC)
2. **Phase 2**: 3개 카드사 + 1개 은행 지원
3. **Phase 3**: 마이데이터 플랫폼 통합 (10개+ 기관)
4. **Phase 4**: 실시간 푸시 알림 (거래 발생 시)

#### 보안 고려사항
- **토큰 암호화**: Supabase Vault 활용
- **최소 권한**: 읽기 전용 API만 사용
- **동의 철회**: 언제든지 연동 해제 가능
- **데이터 보관**: 최소 30일, 최대 2년

---

## 8. 성능 및 제약사항

### 8.1 현재 성능 지표
- **탭 전환 속도**: 0.4-0.5초 (캐싱 덕분)
- **파일 업로드**: 100건 기준 2-3초
- **AI 분류**: 거래당 평균 0.5초
- **테스트 커버리지**: 419개 테스트, 39파일 (핵심 로직 100%)

### 8.2 알려진 제약사항
- **Vercel 무료 티어**: 함수 실행 시간 10초 제한
- **Supabase 무료 티어**: 월 500MB 저장소
- **Claude API**: 월 100만 토큰 (약 2000건 분류)
- **브라우저 캐시**: localStorage 최대 10MB

---

## 9. 팀 및 역할

### 개발자
- **Terry & Lynn**: Full-stack 개발, 제품 설계

### AI 에이전트 협업
- **Claude (Sonnet 4.5)**: 리팩토링, 아키텍처 설계, 코드 리뷰
- **Task Agents**: 전문 작업 수행 (컴포넌트 분할, 테스트 작성 등)

---

## 10. 참고 문서

| 문서 | 위치 | 설명 |
|------|------|------|
| **CLAUDE.md** | 루트 | AI 에이전트용 프로젝트 개요 |
| **Agents.md** | docs/ | 코딩 원칙 및 가이드라인 |
| **CATEGORIES.md** | docs/ | 카테고리 정의 (지출 17개 + 소득 7개) |
| **CURRENT_STATUS.md** | docs/ | 현재 진행 상황 (주간 업데이트) |
| **STATUS_ARCHIVE/** | docs/ | 과거 작업 히스토리 |

---

## 11. 결론

**Wallet Card Dashboard**는 단순한 가계부를 넘어, **금융 데이터의 완전한 가시성과 AI 기반 인사이트**를 제공하는 플랫폼으로 진화하고 있습니다.

현재의 리팩토링 과제는 **매핑 시스템의 완성도 향상**과 **은행 거래 지원**이며, 장기적으로는 **투자 분석**과 **마이데이터 자동 연동**을 통해 진정한 통합 금융 플랫폼을 완성하는 것이 목표입니다.

이 문서는 향후 AI 에이전트 및 개발자 간 협업의 기준점이 되며, 지속적으로 업데이트됩니다.

---

**Last Updated**: 2026-01-17
**Version**: 2.0
**Status**: Active Development
