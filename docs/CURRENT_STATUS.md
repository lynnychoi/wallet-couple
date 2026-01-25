# CURRENT STATUS (DO NOT APPEND)

마지막 업데이트: 2026-01-25

## 1. Project Snapshot

- **목적:** 금융 거래 내역 통합 분석 모바일 웹 앱
- **현재 단계:** Owner 분리 시스템 및 업로드 하이라이트 개선 완료
- **안정성:** TypeScript 타입 체크 통과, 305개 테스트 통과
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

### 기술 구조
- ✅ 디자인 시스템 (토스 스타일 블루, `colors.ts`)
- ✅ 컴포넌트 모듈화 (250줄 이하)
- ✅ 앱 레벨 프리페칭 (DataPrefetcher)
- ✅ 클린 아키텍처 (Services → Repositories → Supabase)

## 3. What Is ACTIVE (지금 작업 중)

### 최근 완료 (2026-01-25)

#### Owner 분리 시스템 구현
- ✅ `classifier/index.ts`: 매핑 조회/저장 시 owner 필터링
  - `lookupCachedMappings()` owner 파라미터 추가
  - `saveMappings()` onConflict: 'pattern,owner' 복합 키
  - `classifyTransactions()` owner 파라미터 추가
  - `lookupMerchantNameMappings()` owner 필터 적용
- ✅ `mappings.repo.ts`: owner 필터 쿼리 추가
- ✅ `mappings.service.ts`: owner 전달
- ✅ `/api/mappings`, `/api/upload`, `/api/classify`: owner 검증 추가
- ✅ Owner 분리 테스트 13개 작성 (tests/classifier/owner-separation.test.ts)

**효과:** 남편이 만든 매핑이 아내 거래에 적용되지 않음

#### 업로드 하이라이트 개선
- ✅ 새 파일 업로드 시 이전 업로드 항목의 노란색 배경 해제
- ✅ `lastUploadTimestamp` localStorage에 저장
- ✅ 최신 업로드 배치만 하이라이트 (24시간 이내)

#### 카테고리 명칭 수정
- ✅ "강연/도서" → "강연/자문"으로 변경
- 수정 파일: CLAUDE.md, docs/CATEGORIES.md, tests/*.test.ts, migration SQL

## 4. 테스트 현황

```
Test Files  31 passed (31)
Tests       305 passed (305)
Duration    ~10s
```

## 5. Next Steps

### 브라우저 UI 테스트
- [ ] 남편으로 업로드 → 매핑 생성 확인
- [ ] 아내로 동일 이용처 업로드 → 남편 매핑 미적용 확인
- [ ] 새 파일 업로드 → 이전 파일 항목 노란색 해제 확인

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
src/lib/classifier/index.ts                    # owner 필터 추가
src/lib/repositories/mappings.repo.ts          # owner 쿼리 추가
src/lib/services/mappings.service.ts           # owner 전달
src/components/transactions/TransactionRow.tsx # 하이라이트 로직 개선
src/components/transactions/FileUploader.tsx   # lastUploadTimestamp 저장
tests/classifier/owner-separation.test.ts      # 신규 테스트
```

---

> **세션 재개 시:** Next Steps의 "브라우저 UI 테스트" 항목부터 진행하거나, 사용자 요청에 따라 "후속" 작업 수행
