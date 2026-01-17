# Product Requirement Document (PRD): Authentication & Multi-User Architecture

## 1. 개요 (Overview)
* **목적:** 기존의 단일 그룹(남편/아내) 전용 하드코딩 방식을 벗어나, 누구나 가입하여 독립된 가계부를 생성하거나 가족(2인)과 공유할 수 있는 **멀티 유저 시스템**을 구축한다.
* **핵심 변경점:**
    1.  **SaaS 구조:** `Household` 개념 도입으로 데이터 격리.
    2.  **소셜 로그인:** 카카오, 구글, 애플 지원.
    3.  **온보딩:** 닉네임 설정 및 그룹(가계) 생성/합류 프로세스.

## 2. 사용자 시나리오 (User Flow)

### 2.1. 진입 및 로그인
1.  **랜딩 페이지 (비로그인 상태):**
    * 접속 시 로그인 버튼(카카오/구글/애플)이 있는 소개 페이지 노출.
    * 기존의 대시보드 화면은 감춤.
2.  **로그인/회원가입:**
    * OAuth Provider를 통해 인증.
    * **신규 유저:** '온보딩 페이지'로 이동.
    * **기존 유저:** '대시보드(가계부 메인)'로 즉시 이동.

### 2.2. 온보딩 (Onboarding) - 신규 유저용
1.  **닉네임 설정:**
    * "어떻게 불러드릴까요?" (기존 '남편/아내' 구분 제거).
    * 입력받은 값을 `profiles` 테이블에 저장.
2.  **그룹 선택 (가계부 시작하기):**
    * **Option A: 새 가계부 만들기**
        * 새로운 `household` 생성 -> 본인이 '방장(Owner)'이 됨.
        * 대시보드로 진입.
    * **Option B: 초대 코드로 입장하기**
        * 배우자에게 받은 6자리 초대 코드 입력.
        * 유효한 코드면 해당 `household` 멤버로 등록.
        * 대시보드로 진입.

### 2.3. 멤버 초대 및 관리 (Settings)
1.  **초대하기:**
    * 설정 메뉴 > [멤버 초대] 클릭.
    * **기능 1:** 현재 유효한 초대 코드(6자리)를 화면에 크게 표시 (직접 보여주기용).
    * **기능 2:** [이메일로 초대장 보내기] 버튼 -> 상대방 이메일 입력 시 초대 코드 발송.
    * **기능 3:** [초대 코드 재생성] 버튼 -> 기존 코드 만료 및 새 코드 발급.
2.  **닉네임 변경:**
    * 설정에서 본인의 닉네임 수정 가능.

### 2.4. 로그아웃 및 탈퇴
1.  **로그아웃:** 세션 종료 후 랜딩 페이지로 리다이렉트.
2.  **회원 탈퇴:**
    * **일반 멤버:** 그룹에서 나가기 처리 (데이터 유지).
    * **마지막 멤버:** 경고 문구("모든 가계부 데이터가 삭제됩니다") 노출 후, `households` 및 관련 `transactions` 데이터 영구 삭제(Cascade).

## 3. 기능 요구사항 (Functional Requirements)

### 3.1. 인증 (Authentication)
* **Provider:** 카카오(Kakao) > 구글(Google) > 애플(Apple) 순서로 버튼 배치.
* **Session:** Supabase Auth를 사용하여 로그인 상태 유지 (Persist Session).
* **Duplicate Check:** 이메일 기준 중복 가입 방지 (Supabase 기본 기능 활용).

### 3.2. 데이터 격리 및 관리
* **Multi-tenancy:** 모든 데이터(`transactions`, `patterns` 등)는 `user_id`가 아닌 `household_id`를 기준으로 조회/저장되어야 한다.
* **패턴 매핑 분리:** A가계의 "스타벅스=커피" 규칙이 B가계에 영향을 주면 안 된다. 패턴 매핑 테이블도 `household_id` 컬럼을 가져야 한다.

### 3.3. UI 리팩토링
* **하드코딩 제거:** 소스코드 내 "남편", "아내" 텍스트를 모두 제거하고, DB의 `profiles.nickname`을 불러와 표시하도록 수정.
* **Protected Route:** 로그인하지 않은 유저가 `/dashboard` 등 내부 페이지 접근 시 `/login`으로 강제 리다이렉트.

## 4. 데이터베이스 설계 (Database Schema Update)

기존 테이블 구조를 멀티 유저 환경에 맞게 변경해야 함.

### 4.1. `profiles` (유저 정보)
* `id`: UUID (Primary Key, references `auth.users`)
* `email`: Text
* `nickname`: Text (필수)
* `avatar_url`: Text
* `household_id`: UUID (Foreign Key to `households`, Nullable - 온보딩 전)

### 4.2. `households` (가계 그룹)
* `id`: UUID (Primary Key)
* `invite_code`: Text (Unique, 6자리 난수)
* `created_at`: Timestamp

### 4.3. `transactions` & `spending_patterns` (데이터)
* 기존 테이블에 **`household_id`** 컬럼 추가 (Foreign Key, Not Null).
* 기존 데이터 마이그레이션 전략: (개발 단계이므로 초기화 후 재생성 권장).

## 5. 보안 요구사항 (RLS Policies)
*Supabase Row Level Security를 철저히 적용할 것.*

1.  **Profiles:** 본인의 프로필만 수정 가능. 같은 `household_id`를 가진 멤버의 프로필은 조회 가능.
2.  **Households:** 소속된 멤버만 조회/수정 가능.
3.  **Transactions/Patterns:**
    * `auth.uid()`가 속한 `household_id`와 데이터의 `household_id`가 일치하는 경우에만 SELECT, INSERT, UPDATE, DELETE 허용.
    * **절대 타인의 가계부 데이터가 노출되어서는 안 됨.**

## 6. 개발 우선순위 (Milestones)
1.  **Step 1:** Supabase Auth 연동 (카카오/구글) & `profiles` 테이블 생성.
2.  **Step 2:** 온보딩 로직 (가계 생성/닉네임 설정) 구현.
3.  **Step 3:** RLS 정책 적용 및 기존 `transactions` 로직에 `household_id` 주입.
4.  **Step 4:** 초대 코드 로직 (생성 및 입력) 구현.
5.  **Step 5:** 설정 페이지 (탈퇴, 닉네임 변경) 구현.