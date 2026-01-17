# Product Requirement Document (PRD): Account & Connection System

## 1. 개요 (Overview)
* **문서명:** PRD_account.md
* **목적:** 기존의 강결합된 가계(Household) 모델을 **"개인 중심의 유연한 연결 모델"**로 전환한다.
* **핵심 철학:**
    1.  기본은 **1인 가계부**다.
    2.  언제든 파트너와 연결하여 **2인 가계부(커플 모드)**로 전환할 수 있다.
    3.  연결을 해제하면 즉시 **독립된 1인 가계부**로 돌아간다 (데이터 유실 없음).
    4.  동일 이메일을 사용하는 소셜 계정은 **하나의 유저**로 통합된다.

## 2. 핵심 기능 명세 (Core Features)

### 2.1. 인증 및 계정 통합 (Auth & Linking)
* **중복 가입 방지 (Account Linking):**
    * **시나리오:** 사용자가 `abc@gmail.com`으로 구글 로그인을 사용 중, 같은 이메일인 `abc@gmail.com`으로 카카오 로그인을 시도함.
    * **로직:** 시스템은 새로운 계정을 생성하지 않고, 기존 구글 계정에 카카오 인증 수단(Identity)을 **연동(Merge)**시킨다.
    * **결과:** 구글로 로그인하든 카카오로 로그인하든 **동일한 User ID와 데이터**를 바라본다.
* **자동 로그인 (Auto Login):**
    * 로그인 화면에 `[v] 자동 로그인` 체크박스 제공.
    * 체크 시 세션 만료 기간을 길게 설정하거나, 로컬 스토리지에 토큰 갱신 로직을 영구적으로 유지한다.

### 2.2. 대시보드 뷰 모드 (View Modes)
* **1인 모드:** 필터 탭 없이 본인의 데이터만 표시.
* **2인 모드 (커플 연결 시):** 대시보드 상단에 3개의 탭(필터)이 생성된다.
    1.  **함께 (Together):** 두 유저의 합산 데이터 (Default).
    2.  **[닉네임 A]:** 본인의 데이터만 필터링.
    3.  **[닉네임 B]:** 파트너의 데이터만 필터링.
    * *제약 사항:* 탭에 표시될 닉네임은 **최대 6바이트(한글 2~3자, 영문 6자)**로 제한하여 UI 깨짐 방지.

### 2.3. 커플 연결 프로세스 (Coupling Flow)
**A. 연결 요청 (Sender):**
* [설정] > [커플 연결] 메뉴 진입.
* 상대방의 **이메일 주소** 입력 후 요청 발송.
* 상태: '연결 대기 중' 표시.

**B. 연결 수락 (Receiver):**
* **Case 1: 이미 가입된 유저**
    * 앱 접속 시 "OOO님이 커플 연결을 요청했습니다" **팝업 노출** 또는 [설정] 메뉴에 **알림 뱃지**.
    * [수락] 클릭 시 즉시 2인 모드로 전환.
* **Case 2: 미가입 유저**
    * 초대 메일 발송.
    * 메일 내 링크를 통해 회원가입 완료 시, 자동으로 연결 팝업 노출 및 수락 절차 진행.

### 2.4. 계정 관리 (Management)
* **커플 연결 해제 (Disconnect):**
    * [설정] > [계정 관리] > [커플 연결 해제] 버튼.
    * 클릭 시 경고 팝업: "연결을 해제하면 1인 가계부로 돌아갑니다. 내 데이터는 유지되지만, 상대방 데이터는 더 이상 볼 수 없습니다."
    * 실행 시: `profiles` 테이블의 `partner_id` 연결 고리만 삭제 (데이터 삭제 없음).
* **데이터 초기화 (Reset Data):**
    * 기존 기능 유지 (내역만 전체 삭제).
* **회원 탈퇴 (Withdraw):**
    * [설정] > [계정 관리] > [회원 탈퇴] 버튼 (가장 하단, 붉은색).
    * 클릭 시:
        1.  커플 상태라면 자동 연결 해제.
        2.  `transactions`, `assets` 등 해당 유저 소유의 모든 데이터 삭제 (Hard Delete).
        3.  `auth.users`에서 계정 삭제.
        4.  로그아웃 처리.

## 3. 데이터베이스 구조 변경 (Database Schema Change)

기존 `household_id` 기반의 단일 테이블 공유 방식에서, **`user_id` 소유 기반 + 조회 권한 공유** 방식으로 변경한다.

### 3.1. `profiles` 테이블 (수정)
| Column | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | PK (auth.users) |
| `email` | Text | 이메일 (계정 통합 키) |
| `nickname` | Varchar(6) | 화면 표시용 이름 (6바이트 제한) |
| `partner_id` | UUID | **[New]** 연결된 파트너의 User ID (Nullable) |
| `connection_status`| Enum | 'none', 'pending', 'connected' |

### 3.2. `connection_requests` 테이블 (신규)
커플 연결 요청을 관리하기 위한 임시 테이블.
| Column | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | PK |
| `sender_email` | Text | 요청자 이메일 |
| `receiver_email` | Text | 수신자 이메일 |
| `status` | Enum | 'sent', 'accepted', 'rejected' |
| `created_at` | Timestamp | |

### 3.3. `transactions` 테이블 (수정)
* **`household_id` 컬럼 삭제 (또는 Deprecated).**
* **`user_id` 컬럼 필수화:** 모든 거래 내역은 생성한 유저(`auth.uid()`)에게 귀속된다.
* **RLS (Row Level Security) 정책 변경:**
    * **SELECT:** `auth.uid() == user_id` **OR** `auth.uid() == profiles.partner_id` (내꺼거나, 내 파트너꺼면 보여줌).
    * **INSERT/UPDATE/DELETE:** `auth.uid() == user_id` (내꺼만 수정 가능).

## 4. UI/UX 가이드 (Frontend)

### 4.1. 로그인 화면
* 디자인: 카카오(노랑), 구글(흰색), 애플(검정) 버튼 수직 배치.
* 하단: `[ ] 자동 로그인` 체크박스.

### 4.2. 설정 페이지 (Settings)
* **프로필 영역:** 닉네임 수정 (input maxByte=6).
* **커플 관리 영역:**
    * (미연결 시) `[ + 파트너 연결하기 ]` 버튼.
    * (연결 시) `[ ♥ 테리 & Lynn ]` 표시 및 우측에 `[연결 해제]` 작은 버튼.
* **계정 영역:**
    * `[데이터 초기화]`
    * `[로그아웃]`
    * `[회원 탈퇴]` (Text link style, Danger color).

## 5. 개발 우선순위
1.  **DB 마이그레이션:** `household_id` 의존성 제거 및 `partner_id` 기반 RLS 정책 수립.
2.  **Auth:** Supabase 소셜 로그인 병합(Identity Linking) 설정.
3.  **UI:** 대시보드 탭(함께/나/너) 구현 및 필터링 로직 적용.
4.  **Flow:** 초대 -> 수락 -> 연결 -> 해제 시나리오 구현.
