# Wallet 리팩토링/확장 제안서
## 통장(은행) 거래 해석 + 룰(패턴) 관리 UI + 히스토리/복구 강화

> 목적: 카드 중심(지출-only) 구조를 **수입/지출/이체/무시**까지 포괄하는 구조로 확장하면서,
> - 통장 로더의 하드코딩을 제거하고
> - 사용자가 UI에서 “통장 패턴(룰)”을 초기 세팅/관리하고
> - 기존 카드의 “패턴 저장/일괄 수정/복구” 경험과 **통일된 방식**으로 운영할 수 있게 만든다.

---

## 1) 문제 정의

### 1.1 기존 카드 구조의 장점
- 카드 로더(카드사별 파서) → 거래 로딩
- 자동 카테고리 분류 + 사용자 수정
- “수정 내용을 패턴으로 저장”하여 과거/미래 유사 거래에 일괄 적용
- 변경 히스토리(Undo/복구) 존재

### 1.2 통장 추가로 생긴 구조적 변화
통장 거래는 다음이 섞여 등장한다.
- **수입**: 급여, 입금, 환급, 배당 등
- **지출**: 출금, 자동이체, 결제대금 출금 등
- **이체/내부거래**: 내 계좌↔내 계좌, 통장간 이동 (가계의 순수입/지출에 포함하면 왜곡)
- **무시**: 중복/정정/테스트/내부정산/세부 내역 등(사용자 기준으로 제외하고 싶은 것)

따라서 통장 해석은 단순 “카테고리/이용처 매핑”이 아니라,
1) **거래 성격(flow type) 판정**(수입/지출/이체/무시)
2) 그 위에 **카테고리/상대방/이용처 정규화**
3) (필요 시) **이체 쌍 매칭**
이 단계적 파이프라인이 필요하다.

### 1.3 현 구조의 병목
- 통장 로더에 하드코딩으로 무시/수입·지출/카테고리 등을 처리하면
  - 다른 사용자가 자기 통장 규칙을 만들기 어렵고
  - 은행/계좌별 예외가 늘수록 코드가 파편화된다.

---

## 2) 목표/비목표

### 목표
- 통장 거래를 **사용자 정의 룰(패턴)**로 안정적으로 해석
- 카드/통장 모두에서 “거래 수정 → 룰 생성 → 과거/미래 적용 → 히스토리로 복구”가 같은 방식으로 동작
- 룰 우선순위/스코프를 명확히 하여 예측 가능한 결과 제공
- 룰 변경 후 **재적용(Re-apply)** 가능(과거 데이터 일괄 반영)

### 비목표(1차)
- 모든 은행/모든 케이스의 100% 자동 이체 매칭
- ML 기반 추천/클러스터링 고도화(2차 이후)

---

## 3) 핵심 설계 원칙

### 원칙 A. 로더는 “파싱”까지만, 의미 부여는 “룰 엔진”에서
- Loader(은행/카드): 파일 파싱 → RawTransaction 생성
- Ingestion: 공통 필드 정규화 → NormalizedTransaction
- Rule Engine(해석 단계): flow type / category / merchant / ignore / transfer 판정

### 원칙 B. 카드 패턴도 통장 패턴도 “룰”의 한 형태로 통합
- 지금은 카드에서 “카테고리 매핑/이용처명 매핑/무시 패턴”이 테이블로 분리되어 있지만,
  장기적으로는 **Rule(Action) 테이블로 통합**하는 것이 확장에 유리하다.

### 원칙 C. 히스토리/복구는 “사용자 편집” + “룰 적용” 모두를 추적
- 룰이 많아질수록 “왜 이렇게 분류됐는지” 설명 가능해야 함
- 룰 변경/삭제/우선순위 변경 시, 과거 거래의 결과가 바뀌므로
  - 적용 로그가 있어야 재적용/롤백/충돌 해결이 가능

---

## 4) 타깃 아키텍처: 거래 해석(Interpretation) 파이프라인

### 4.1 공통 도메인 모델

```ts
type SourceType = 'CARD' | 'BANK' | 'VOUCHER' | 'INVEST';

type FlowType = 'EXPENSE' | 'INCOME' | 'TRANSFER' | 'IGNORE' | 'ADJUSTMENT';

type RawTransaction = {
  sourceType: SourceType;
  sourceId: string;      // 카드사/은행/계좌 식별
  owner: 'husband' | 'wife' | 'solo';
  occurredAt: string;    // ISO date/time
  amount: number;        // 원본 금액(파싱 결과)
  currency: 'KRW' | 'USD' | string;
  rawDescription: string;
  rawCounterparty?: string;
  rawMemo?: string;
  rawBalance?: number;
  // ... 은행별 추가 필드는 raw*로 보존
};

type NormalizedTransaction = RawTransaction & {
  descriptionNorm: string;
  counterpartyNorm?: string;
  amountSigned: number;  // + 입금, - 출금 (가능한 범위에서 표준화)
  accountId?: string;    // BANK일 때 계좌(내 계좌) 식별
};

type InterpretedTransaction = NormalizedTransaction & {
  flowType: FlowType;
  categoryId?: string;
  merchantNormalized?: string;
  isIgnored: boolean;
  transferGroupKey?: string;
  appliedRuleIds: string[];
};
```

### 4.2 룰 엔진

#### Rule 구조
- 조건(when) + 행동(then) + 스코프(scope) + 우선순위(priority)

```ts
type MatchField = 'descriptionNorm' | 'counterpartyNorm' | 'rawDescription' | 'rawCounterparty';

type Matcher =
  | { kind: 'contains'; field: MatchField; value: string }
  | { kind: 'startsWith'; field: MatchField; value: string }
  | { kind: 'regex'; field: MatchField; pattern: string };

type Condition = {
  matchers: Matcher[];            // AND
  minAmountAbs?: number;
  maxAmountAbs?: number;
  sourceType?: SourceType;        // CARD/BANK
  sourceId?: string;              // 특정 은행/카드사
  accountId?: string;             // 특정 계좌
  owner?: 'husband' | 'wife' | 'solo';
};

type Action =
  | { kind: 'setFlowType'; value: FlowType }
  | { kind: 'setCategory'; categoryId: string }
  | { kind: 'normalizeMerchant'; name: string }
  | { kind: 'setIgnore'; value: boolean }
  | { kind: 'setTransfer'; groupKeyStrategy: 'auto' | 'byAmountDate' };

type Rule = {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;               // 큰 숫자 우선 또는 작은 숫자 우선 중 하나로 고정
  condition: Condition;
  actions: Action[];
  createdAt: string;
};
```

#### 룰 적용 순서(권장)
- **1) Ignore 룰** → 2) Transfer 룰(또는 transfer 후보 표기) → 3) FlowType(수입/지출) 룰 → 4) Merchant/Category 룰
- 이유: 제외/이체 판정이 먼저 확정되어야 카테고리/통계가 왜곡되지 않는다.

#### 우선순위/스코프
- 보다 구체적인 스코프가 우선
  1) accountId 지정(특정 계좌) > 2) sourceId 지정(특정 은행/카드사) > 3) sourceType 지정 > 4) 전역
- 같은 스코프 내에서는 priority로 결정

---

## 5) 데이터 모델(스키마) 제안

> 기존에 category/merchant/ignore가 테이블로 분리되어 있으므로, “빅뱅 통합” 대신 **점진적 통합**을 권장.

### 5.1 1단계(최소 변경): 통장 전용 룰 테이블 추가

- `bank_rules` (또는 `transaction_rules`) 신규
  - id, owner, source_id(은행), account_id, enabled, priority
  - match_field, match_type, match_value(또는 regex)
  - action_flow_type, action_category_id, action_ignore, action_merchant_name
  - created_at, updated_at

- `rule_application_log` 신규
  - id, transaction_id, rule_id, applied_at
  - changed_fields(text[])
  - previous_data(jsonb), new_data(jsonb)
  - run_id(재적용 배치 식별)

- `accounts`(내 계좌) 신규(선택이지만 강력 추천)
  - id, owner, bank_name, account_alias, account_no_masked, is_internal(true/false)
  - 이체/내부거래 판정을 위한 기반

### 5.2 2단계(통합): 기존 매핑 테이블을 룰로 마이그레이션

- 기존
  - category_mappings / merchant_name_mappings / ignore_patterns
- 목표
  - 모두 `transaction_rules`로 흡수
- 방법
  - 마이그레이션 스크립트로 기존 패턴을 Rule로 변환
  - 기존 테이블은 read-only로 두고 점진적으로 UI를 룰 UI로 전환 후 폐기

---

## 6) 코드 리팩토링 설계

### 6.1 모듈 분리(권장 디렉토리)

```
src/lib/rules/
  core/
    matcher.ts          # contains/startsWith/regex 매칭 + 스코프 해석
    priority.ts         # 우선순위 규칙(스코프 우선 + priority)
    types.ts
  strategies/
    ignore.ts
    transfer.ts
    flowType.ts
    merchant.ts
    category.ts
  services/
    rules.service.ts    # CRUD
    apply.service.ts    # 룰 적용(단건/일괄/재적용)
    history.service.ts  # rule_application_log + 기존 action_history 연동
  index.ts
```

- 기존 분류/매핑 로직이 한 곳에 혼재되어 있다면(큰 파일), 먼저 “룰 적용”과 “AI 분류”를 분리한다.
  - AI: `classifier/`
  - 룰: `rules/`

### 6.2 업로드 파이프라인 조정

기존 파이프라인을 다음처럼 정리한다.

1) Loader(카드/은행) → RawTransaction[]
2) Ingestion(공통 정규화) → NormalizedTransaction[]
3) (선택) AI 분류(초기 카테고리 제안)
4) Rule Engine 적용(카테고리/이용처/무시/flowType/transfer)
5) DB 저장

중요 포인트
- Rule Engine은 **언제든 재실행 가능**해야 함(재적용 버튼/배치)
- Rule Engine은 **결정론적(deterministic)**이어야 함(동일 입력→동일 출력)

---

## 7) UI/UX 제안

### 7.1 화면(2) – 거래 수정/룰 생성 (기존 흐름 확장)

거래 상세/수정 모달에 다음을 추가한다.
- FlowType 선택: 수입/지출/이체/무시
- “이 수정으로 룰 만들기” 체크
  - 룰 스코프 선택: 이 계좌만 / 이 은행만 / 전체
  - 적용 범위 선택: 과거 N개월 / 전체 과거 / 미래 업로드부터
  - 미리보기: 영향을 받는 거래 수(샘플 10개)

> 카드의 기존 패턴 저장 UX를 그대로 확장하되, 통장에서는 FlowType/Transfer/Ignore까지 포함한다.

### 7.2 화면(1) – 통장 패턴 관리 (신규 메뉴)

메뉴: **통장 패턴 관리**

구성(권장)
1) 내 계좌 관리
   - 계좌 별칭, 은행, “내 계좌” 표시
2) 이체/내부거래 규칙
   - 특정 키워드(예: ‘이체’, ‘내계좌’) 또는 특정 상대방을 Transfer로
   - “이체 쌍 매칭” 설정(동일 금액/인접 날짜/같은 오너)
3) 무시 규칙
   - 통장 수수료/정산/중복 등
4) 입금/출금(FlowType) 규칙
   - 급여/환급/배당 등 입금성 키워드
   - 자동이체/관리비 등 출금성 키워드
5) 카테고리/이용처 규칙
   - 상대방/적요 기반 카테고리 지정
   - 이용처명 정규화

UX 디테일
- 룰 리스트: enabled 토글, priority 드래그 정렬(또는 숫자)
- 룰 편집: 조건(필드/매칭/금액조건/스코프) + 액션(flow/category/merchant/ignore/transfer)
- “재적용” 버튼(이 계좌만 / 전체)

### 7.3 업로드 시 “초기 세팅 위저드”(선택, 하지만 추천)

통장 파일 첫 업로드 시:
- 샘플 N건 미리보기
- 자동 추천(룰 후보)
  - 빈도 높은 적요/상대방 상위 20개
  - 자주 반복되는 금액/패턴(월급/관리비 등)
  - 이체 후보(동일 금액 반대 방향, 근접 시간)
- 사용자가 체크/수정 → 룰로 저장

---

## 8) 히스토리/복구(Undo/Redo) 재정의

### 8.1 요구사항
- 개별 거래 수정 Undo
- 일괄 수정 Undo
- 룰 적용(자동 변경) Undo
- 파일 업로드 단위 Undo(업로드 전체 롤백)

### 8.2 구현 전략
- 사용자 액션은 기존 action_history 유지
- 룰 적용은 `rule_application_log`로 별도 추적
- “업로드 취소”는 upload_run_id(또는 file_upload_id) 기준으로
  - 생성된 transactions 삭제 + 관련 로그 정리

### 8.3 룰 재적용(Re-apply)
- 재적용은 **배치 run_id**를 만들고
  - 대상 거래를 순회하면서 룰 엔진을 실행
  - 변경된 거래는 previous/new를 로그에 남김
- 재적용 결과가 마음에 안 들면 run_id 단위로 롤백 가능

---

## 9) 구현 로드맵(추천)

### Phase 0 — 준비
- transactions에 `flow_type`, `is_ignored`, `transfer_group_key`(또는 transfer_id) 필드 추가
- BANK 거래 정규화(ingestion)에서 amountSigned 기준을 명확히(가능 범위 내)

### Phase 1 — 은행 거래 룰 지원(MVP)
- bank_rules + CRUD API + 최소 UI(리스트/추가/삭제)
- 업로드 시 BANK 거래에 룰 적용
- 거래 수정 화면에서 “룰 만들기”로 bank_rules 생성

### Phase 2 — 이체/무시 정교화
- accounts(내 계좌) 도입
- transfer 후보 탐지(동일 금액/근접 시간/같은 오너)
- transfer 룰/알고리즘 개선

### Phase 3 — 룰 엔진 모듈화(카드까지 포함)
- 기존 card 매핑 로직을 rules 모듈로 이전
- category/merchant/ignore를 rule로 점진 마이그레이션
- 룰 우선순위 및 스코프 규칙 일원화

### Phase 4 — 히스토리/재적용/롤백 강화
- rule_application_log 도입
- 재적용 UI + run_id 롤백

---

## 10) 테스트 전략

- 룰 엔진 단위 테스트
  - 매칭(contains/startsWith/regex)
  - 스코프/우선순위 충돌 케이스
  - Ignore/Transfer/FlowType 순서 보장

- 회귀 테스트
  - 카드 지출 기존 결과가 동일하게 유지되는지(샘플 데이터셋 고정)

- 통장 케이스 테스트(최소)
  - 급여/관리비/이체/수수료/환급/정정

- 재적용 테스트
  - 룰 변경 후 과거 거래가 기대대로 바뀌는지
  - run_id 롤백이 완전한지

---

## 11) 리스크 & 대응

- **이체 판정 오탐** → 기본값은 “TRANSFER 후보 표시(확정 X)”로 시작하고, 사용자가 확정하면 룰 생성
- **룰 폭증(사용자마다 100개+)** → 우선순위/스코프 설계 + 검색/필터 + 추천(2차)
- **성능(재적용 배치)** → 계좌/기간 단위로 제한 + 백그라운드 job(추후)

---

## 12) 결과물(산출물) 정의

- 코드
  - `src/lib/rules/*` 룰 엔진 + 적용 서비스
  - BANK 업로드 경로에서 룰 적용

- DB
  - `bank_rules`(또는 `transaction_rules`) + `rule_application_log` + (선택) `accounts`

- UI
  - 거래 수정: flowType/ignore/transfer + “룰 만들기”
  - 통장 패턴 관리: 룰 CRUD + 재적용

---

## 13) 다음 액션(바로 할 일 체크리스트)

- [ ] transactions에 `flow_type`, `is_ignored`, `transfer_group_key` 추가
- [ ] BANK 거래 ingestion에서 `amountSigned` 기준 확정
- [ ] `bank_rules` 테이블 + CRUD API
- [ ] 거래 수정 화면에 “룰 만들기(스코프/적용범위/미리보기)” 추가
- [ ] 업로드 파이프라인에 BANK 룰 적용 연결
- [ ] 최소 20건 샘플로 룰 엔진 단위 테스트 작성
