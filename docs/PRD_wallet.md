# PRD: Wallet Card Dashboard

> 금융 거래 내역 통합 분석 플랫폼 - 소득과 지출의 완전한 가시성

---

## 1. 프로젝트 비전

**개인 및 가정의 재무 흐름을 완벽히 파악하고, AI 기반 인사이트를 통해 더 나은 재정 의사결정을 지원하는 통합 금융 분석 플랫폼**

### 핵심 가치
- **통합성**: 카드, 은행, 상품권, 투자를 하나의 화면에서 관리
- **자동화**: 파일 업로드만으로 AI가 자동 분류 및 분석
- **맞춤화**: 사용자별 패턴 학습 및 커스터마이징
- **투명성**: 모든 거래와 분류 로직의 추적 가능성
- **접근성**: 모바일 중심 PWA로 언제 어디서나 확인

---

## 2. 한계점 및 리팩토링 필요 사항

### 2.1 현재 매핑 시스템의 한계

- **은행 거래 미지원**: 은행 명세서는 업로드되지만 매핑 시스템이 작동하지 않음 (카드 거래 중심 설계)
- **복잡한 매핑 UI**: 매핑 관리 화면이 3개 탭으로 분산 (카테고리/이용처/무시) — 전체 매핑 상태 파악 어려움
- **매핑 우선순위 불명확**: 여러 매핑이 동시에 적용 가능할 때 패턴 매칭 로직이 파편화됨
- **소스별 매핑 제한**: source 필드가 optional이라 카드/은행 소스별 분류 유연성 부족

### 2.2 파일 구조 개선 필요

현재 `src/lib/classifier/index.ts`에 분류 + 매핑 로직 혼재 (500줄+). 이상적인 구조:

```
src/lib/mappings/
├── core/matcher.ts         # 패턴 매칭 엔진
├── core/priority.ts        # 우선순위 관리
├── strategies/category.ts  # 카테고리 매핑 전략
├── strategies/merchant.ts  # 이용처명 매핑 전략
├── strategies/ignore.ts    # 무시 패턴 전략
├── services/mapping.service.ts
└── index.ts
```

### 2.3 데이터 일관성 문제

- **매핑 수정 시 기존 거래 미반영**: 매핑은 업로드 시점에만 적용 → "매핑 재적용" 기능 필요
- **매핑 삭제 시 부분 복구**: 여러 매핑이 순차적으로 적용된 경우 롤백 불완전

---

## 3. 리팩토링 로드맵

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
- [ ] 매핑 충돌 감지 및 해결 UI

---

## 4. 향후 개발 계획

### 4.1 투자 탭 (단기 - Q1 2026)

주식, 펀드, ETF 등 투자 자산의 실시간 손익 추적 및 포트폴리오 분석

**기능:** 확정 수익(배당금/매도차익), 잠재 수익(미실현 손익), 포트폴리오 현황, 월별 추세

**데이터 소스:**
1. 수동 입력 (초기 버전 — CSV 업로드)
2. 한국투자증권 거래내역 파일
3. 한국투자증권 Open API (실시간 시세, 장기 목표)

**스키마 (예정):**
```sql
CREATE TABLE portfolio (
    id UUID PRIMARY KEY,
    owner TEXT NOT NULL,
    stock_code TEXT NOT NULL,
    stock_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    avg_price INTEGER NOT NULL,
    current_price INTEGER,
    last_updated TIMESTAMPTZ,
    source TEXT DEFAULT 'manual'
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

### 4.2 마이데이터 연동 (장기 - Q3 2026)

수동 파일 업로드를 넘어, 자동화된 금융 데이터 수집으로 진화.

- **오픈뱅킹 API**: 은행 계좌 조회/거래내역
- **카드사 API**: 카드 사용 내역
- **스케줄러**: Vercel Cron Jobs (일 1회 자동 동기화)
- **보안**: Supabase Vault 토큰 암호화, 읽기 전용 API

---

## 5. 알려진 제약사항

- **Vercel 무료 티어**: 함수 실행 시간 10초 제한
- **Supabase 무료 티어**: 월 500MB 저장소
- **Claude API**: 월 100만 토큰 (약 2000건 분류)
- **브라우저 캐시**: localStorage 최대 10MB

---

**Last Updated**: 2026-03-08
