# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-02-26

## 1. Project Snapshot

- **목적:** 금융 거래 내역 통합 분석 모바일 웹 앱
- **현재 단계:** Owner 분리 리팩토링 및 변경이력 누락 해결
- **안정성:** TypeScript 타입 체크 통과, 383개 테스트 통과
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
- ✅ 서버 사이드 정렬
- ✅ 월별 청구금액 카드 UI 개선
- ✅ 우리은행 PDF 로더
- ✅ **Owner 분리 리팩토링** ✔️ 완료 (2026-02-26)
- ✅ **변경이력 누락 해결** ✔️ 완료 (2026-02-26)

### 기술 구조
- ✅ 디자인 시스템 (토스 스타일 블루, `colors.ts`)
- ✅ 컴포넌트 모듈화 (250줄 이하)
- ✅ 앱 레벨 프리페칭 (DataPrefetcher)
- ✅ 클린 아키텍처 (Services → Repositories → Supabase)

## 3. What Is ACTIVE (지금 작업 중)

### 최근 완료 (2026-02-26)

#### Owner 분리 리팩토링 및 변경이력 누락 해결
- ✅ **문제**: husband/wife 2인 계정이 별도 DB처럼 동작해야 하나, 여러 쿼리에서 owner 필터 누락으로 데이터 혼재
  - 파일 목록, 단건 조회/수정/삭제, 변경이력에서 owner 검증 없음
  - 매핑 생성/삭제 시 변경이력 누락 또는 삭제됨
- ✅ **해결 (5 Phase)**:
  1. **타입 & Query 계층**: `ActionHistory`에 `mapping_id` 추가, 7개 쿼리 함수에 `owner?` 파라미터 추가
  2. **API Route 계층**: files/transactions/history API에 owner 필터 적용
  3. **변경이력 보존**: 매핑 삭제 시 히스토리 보존 (삭제→기록), 매핑 생성 시 히스토리 기록, 이용처명 매핑 upsert 히스토리, bulk 변경(매핑 없음) 히스토리 추가
  4. **프론트엔드 훅**: `useFiles`, `useHistory` 훅에 owner 전달, HistoryModal/MappingsManagement 컴포넌트 수정
  5. **테스트 26개 추가**: owner-separation 3개 파일 (queries, action-history, change-history)
- ✅ **원칙**: "전체" 뷰에서만 husband+wife 합산, 그 외 모든 조작은 owner별 완전 격리

### 수정 파일 목록 (13개 + 테스트 3개)
```
src/types/index.ts                             # mapping_id 추가
src/lib/supabase/queries.ts                    # 7개 함수 owner 파라미터
src/lib/repositories/action-history.repo.ts    # owner 필터 + 되돌리기 차단
src/lib/services/files.service.ts              # owner 전파
src/lib/services/mappings.service.ts           # 히스토리 보존/기록
src/app/api/files/route.ts                     # GET owner 필터
src/app/api/files/[id]/route.ts                # DELETE owner 검증
src/app/api/transactions/[id]/route.ts         # PATCH/DELETE owner 격리
src/app/api/transactions/bulk/route.ts         # owner 필터 + 히스토리
src/app/api/history/route.ts                   # GET owner 필터
src/app/api/history/[id]/route.ts              # POST owner 검증
src/hooks/useFiles.ts                          # owner 파라미터
src/hooks/useHistory.ts                        # owner 파라미터
src/components/settings/HistoryModal.tsx        # currentUser 전달
src/components/settings/MappingsManagement.tsx  # owner 전달
tests/owner-separation/queries.test.ts          # 신규 7개
tests/owner-separation/action-history.test.ts   # 신규 9개
tests/owner-separation/change-history.test.ts   # 신규 10개
```

## 4. 테스트 현황

```
Test Files  36 passed (36)
Tests       383 passed (383)
Duration    ~13s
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

---

> **세션 재개 시:** Next Steps의 "후속" 작업 수행 또는 사용자 요청에 따라 진행
