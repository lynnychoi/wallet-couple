# DESIGN_SYSTEM.md - 디자인 시스템 SSOT

> 색상, 차트 스타일, Tailwind 패턴의 진실의 원천 (Single Source of Truth)
>
> **코드 정의 파일:** `src/constants/colors.ts`

---

## 1. 색상 팔레트

### Brand (토스 블루)
| 토큰 | 값 | 용도 |
|------|------|------|
| `brand.primary` | `#3182F6` | 메인 브랜드 |
| `brand.primaryHover` | `#1B64DA` | 호버 |
| `brand.primaryPressed` | `#0D4FC0` | 눌림 |
| `brand.primaryLight` | `#E8F3FF` | 밝은 배경 |

### Semantic
| 토큰 | 값 | 용도 |
|------|------|------|
| `semantic.success` | `#00C853` | 성공 |
| `semantic.error` | `#FF5252` | 오류 |
| `semantic.warning` | `#FFB300` | 경고 |
| `semantic.info` | `#2196F3` | 정보 |

### Transaction (핵심 구분)
| 토큰 | 값 | 용도 |
|------|------|------|
| `transaction.expense` | `#F43F5E` | 지출 (로즈) |
| `transaction.income` | `#3182F6` | 소득 (블루) |
| `transaction.balance` | `#FF5252` | 손익선 |

### Owner
| 토큰 | 값 | 용도 |
|------|------|------|
| `owner.husband` | `#3B82F6` | 남편 (블루) |
| `owner.wife` | `#F43F5E` | 아내 (로즈) |
| `owner.solo` | `#6366F1` | 1인 (인디고) |

### Neutral (슬레이트 기반)
| 토큰 | 값 | 용도 |
|------|------|------|
| `neutral.textPrimary` | `#0F172A` | 본문 (slate-900) |
| `neutral.textSecondary` | `#475569` | 보조 (slate-600) |
| `neutral.textTertiary` | `#94A3B8` | 약한 (slate-400) |
| `neutral.border` | `#E2E8F0` | 테두리 (slate-200) |
| `neutral.bg` | `#F8FAFC` | 배경 (slate-50) |

### Chart (차트 공통)
| 토큰 | 값 | 용도 |
|------|------|------|
| `chart.gridStroke` | `#E2E8F0` | 그리드/축 라인 |
| `chart.axisStroke` | `#E2E8F0` | 축 라인 |
| `chart.tickFill` | `#94A3B8` | 축 틱 텍스트 |
| `chart.labelFill` | `#64748B` | 라벨 텍스트 (slate-500) |
| `chart.tooltipBorder` | `#E2E8F0` | 툴팁 테두리 |

---

## 2. 카테고리 색상 스펙트럼

### 지출 (로즈/핑크/레드 계열)
- 고정비용: `rose-600` ~ `pink-700` (딥 로즈/핑크)
- 생활필수: `rose-500` ~ `pink-800` (로즈/핑크)
- 개인/생활: `pink-500` ~ `pink-300` (라이트 핑크)
- 사교/특별: `red-600` ~ `rose-900` (레드/딥 로즈)
- 기타: `slate-400`

### 소득 (블루 계열)
- 급여~금융소득: `blue-500` ~ `blue-50`
- 부모님지원: `indigo-500`

---

## 3. Tailwind 클래스 패턴

### ownerTw
Owner별 Tailwind 클래스 그룹. 사용법: `ownerTw[owner].badge`

### ui.income / ui.expense
거래 유형별 UI 클래스. 사용법: `ui.income.text`, `ui.expense.bg`

- **동일 유형 내 태그는 모두 같은 색** (예: EditModal 카테고리 선택기, 가계분석 카테고리 필터)
- 선택 상태: `bgStrong + text-white`, 미선택: `bg + text`

### badgeColors
카테고리별 배지 클래스. 사용법: `getBadgeColorClass(category, transactionType)`

- 차트 범례 등 카테고리를 **색으로 구분해야 할 때** 사용 (예: 파이/바 차트 레이블)

---

## 4. 색상 프리셋 (새 카테고리용)

- `EXPENSE_COLOR_PRESETS`: 16개 (에메랄드~그린~틸, 카테고리 관리 UI용 옵션 팔레트)
- `INCOME_COLOR_PRESETS`: 14개 (블루~스카이~인디고)
- 새 카테고리 생성 시 프리셋에서 선택

---

## 5. 변경 시 확인 포인트

1. `colors.ts`의 해당 색상 수정
2. 배지 클래스 (`badgeColors`) 동기화
3. 차트 색상 (`expenseChartColors` / `incomeChartColors`) 동기화
4. `npm run test:run` 실행 (색상 테스트 포함)
5. 브라우저에서 차트/배지 시각 확인

---

*마지막 업데이트: 2026-03-07 (지출/아내 색상 에메랄드 → 로즈, EditModal 카테고리 태그 유형별 통일)*
