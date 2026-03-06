# DATA_LOADER.md - 데이터 로더 명세

> 10개 로더의 파일 형식, 감지 조건, 컬럼 매핑
>
> **코드 위치:** `src/lib/loaders/`

---

## 1. 로더 목록

| # | 로더 | 소스 타입 | 파일 형식 | 거래 유형 |
|---|------|----------|-----------|-----------|
| 1 | `HyundaiParser` | 현대카드 | XLS (HTML), XLSX | 지출 |
| 2 | `SamsungParser` | 삼성카드 | XLSX (암호화) | 지출 |
| 3 | `LotteParser` | 롯데카드 | XLS (HTML) | 지출 |
| 4 | `KBParser` | KB카드 | XLSX | 지출 |
| 5 | `OnnuriParser` | 온누리상품권 | XLSX | 지출 |
| 6 | `SeongnamParser` | 성남사랑상품권 | XLSX | 지출 |
| 7 | `TossBankParser` | 토스뱅크 | XLSX (암호화) | 소득+지출 |
| 8 | `WooriExcelParser` | 우리은행 | XLSX | 소득+지출 |
| 9 | `WooriParser` | 우리은행 | XLS (HTML 테이블) | 소득+지출 |
| 10 | `woori-pdf` | 우리은행 | PDF | 소득+지출 |

### 특수 로더
- `ManualEntryParser`: 직접 입력 파일 (내부용, 우선순위 최고)
- `vestmail`: 우리은행 VestMail 보안메일 감지 (브라우저 복호화 필요)

---

## 2. 감지 순서 (우선순위)

```
ManualEntry -> Hyundai -> Samsung -> Lotte -> KB
-> Onnuri -> Seongnam -> TossBank -> WooriExcel -> Woori
```

별도 처리:
- PDF: `isPdfFile()` -> `isWooriPdf()` 체크
- HTML: `isHtmlFile()` -> VestMail / 카드사 HTML 분기

---

## 3. 암호화 처리

| 방식 | 대상 | 라이브러리 |
|------|------|-----------|
| OLE2 암호화 | 삼성카드 등 | `officecrypto-tool` |
| ZIP 암호화 | 일부 XLSX | `xlsx-populate` |
| VestMail | 우리은행 보안메일 | 브라우저 복호화 (클라이언트) |

---

## 4. 새 로더 추가 체크리스트

1. `src/lib/loaders/[name].ts` 파서 구현
   - `Parser` 인터페이스 구현 (`canParse`, `parse`, `sourceType`)
   - 선택: `extractIdentifiers` (Owner 불일치 감지용)
   - 선택: `extractNames` (이름 기반 Owner 감지용, "회원명"/"성명" 등 라벨 이후 첫 비어있지 않은 셀)
2. `src/lib/loaders/index.ts`에 등록 (우선순위 순서 고려)
3. `src/lib/upload/filePatterns.ts` 패턴 추가
4. `src/types/index.ts`의 `SourceType` 유니온에 추가
5. `src/constants/colors.ts`의 `sourceColors`에 배지 색상 추가
6. 테스트 파일 작성 (`tests/loaders/[name].test.ts`)
7. 이 문서 업데이트

---

*마지막 업데이트: 2026-03-07 (TossBankParser 파일 형식 XLSX 수정, extractNames 체크리스트 추가)*
