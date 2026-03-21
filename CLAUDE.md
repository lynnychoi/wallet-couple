# CLAUDE.md

> Claude Code가 이 프로젝트를 이해하기 위한 핵심 컨텍스트

## 프로젝트 개요

**wallet_card_dashboard** - 금융 거래 내역(카드, 은행, 상품권, 투자)을 통합하여 지출/소득을 분석하는 모바일 웹 앱

- **배포 URL:** https://wallet-terry-lynn.vercel.app
- **계정 모드:** 가입 시 결정, 고정됨 (전환 불가)

## 핵심 문서

| 문서 | 설명 |
|------|------|
| `docs/PRD_wallet.md` | 프로젝트 비전, 리팩토링 로드맵, 향후 계획 |
| `docs/CURRENT_STATUS.md` | 현재 진행 상황 |
| `docs/CATEGORIES.md` | 카테고리 SSOT (색상·배지·AI분류·추가 체크리스트) |
| `docs/DESIGN_SYSTEM.md` | 디자인 시스템 SSOT (색상, 차트, Tailwind 패턴) |
| `docs/TECH_ARCHITECTURE.md` | 기술 아키텍처 (레이어, 파이프라인, 파일 규칙) |
| `docs/DATA_LOADER.md` | 데이터 로더 명세 (10개 로더, 감지 조건, 추가 체크리스트) |
| `docs/QA_CHECKLIST.md` | 품질 보증 절차 (테스트, 타입체크, 커밋 전 확인) |
| `docs/Agents.md` | 코딩 원칙 (리팩토링 아키텍트) |

## 명령어

```bash
npm run dev -- -p 3010   # 개발 서버 (포트 3010-3015 사용)
npm run test:run         # 테스트 실행
npx tsc --noEmit         # 타입 체크
```

> **포트 규칙:** 이 프로젝트는 항상 포트 **3010-3015** 범위를 사용합니다.

## 계정 모드

| 모드 | Owner 값 | UI 특성 |
|------|----------|---------|
| 2인 (couple) | husband, wife | Owner 탭 표시, 계정 전환 가능 |
| 1인 (single) | solo | Owner 탭 숨김, 계정 전환 없음 |

```typescript
// src/types/index.ts
type Owner = 'husband' | 'wife' | 'solo';
type AccountMode = 'single' | 'couple';
```

## DB 스키마 핵심

```sql
transactions(id, transaction_date, merchant_name, amount, category,
             source_type, owner, transaction_type, is_deleted, file_id)
category_mappings(pattern, category, source, match_count, owner)
merchant_name_mappings(original_pattern, preferred_name, match_count, owner)
```

## 환경 변수

```env
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=xxx
ANTHROPIC_API_KEY=xxx
```

## 블로그 재료 기록 (scratch-notes)

작업 세션이 끝나면 `scratch-notes/` 폴더에 기록을 남긴다.
Lynn의 블로그(ai-coding-blog)의 원재료가 됨.

- **파일명:** `YYYY-MM-DDTHH:MM:SS-키워드.md` (예: `2026-03-15T14:30:00-category-refactor.md`)
- **형식:** `scratch-notes/HOW-TO-WRITE.md` 참고
- **언제:** 흥미로운 버그, 새로 배운 것, 설계 결정, 삽질한 것이 있을 때

### 블로그에 올리기 (로컬이 아닐 때)

로컬 `npm run dev` 없이 블로그에서도 불러오려면 업로드 필요:

```bash
# .env에 아래 두 줄 추가 (한 번만)
# BLOG_URL=https://lynn-ai-blog.vercel.app
# BLOG_SECRET=블로그_어드민_비밀번호

npx ts-node scripts/upload-note.ts scratch-notes/2026-03-15T14:30:00-파일명.md
```

또는 Lynn이 "이 노트 블로그에 올려줘"라고 하면 Claude Code가 위 명령 실행.

---

## 개발 규칙

1. TypeScript strict mode — `any` 사용 금지
2. 파일당 250줄 이하, 함수당 50줄 이하
3. TDD: 테스트 → 구현 → 리팩토링
4. 에러 핸들링: try/catch + 의미있는 에러 메시지
5. 리팩토링 원칙: `docs/Agents.md` 참조
