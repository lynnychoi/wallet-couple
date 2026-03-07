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

## 개발 규칙

1. TypeScript strict mode — `any` 사용 금지
2. 파일당 250줄 이하, 함수당 50줄 이하
3. TDD: 테스트 → 구현 → 리팩토링
4. 에러 핸들링: try/catch + 의미있는 에러 메시지
5. 리팩토링 원칙: `docs/Agents.md` 참조
