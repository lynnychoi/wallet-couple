# QA_CHECKLIST.md - 품질 보증 절차

> 코드 변경 시 확인해야 할 체크리스트

---

## 1. 자동화 검증

```bash
npm run test:run         # 461개 테스트, 43파일
npx tsc --noEmit         # TypeScript 타입 체크
```

---

## 2. 커밋 전 체크리스트

- [ ] `npm run test:run` 통과
- [ ] `npx tsc --noEmit` 에러 없음
- [ ] 새 파일은 250줄 이하, 함수는 50줄 이하
- [ ] `any` 타입 사용 없음
- [ ] 환경 변수나 시크릿이 코드에 하드코딩되지 않음

---

## 3. 색상/라벨 변경 시 추가 확인

- [ ] `colors.ts` 차트 색상 + 배지 클래스 동기화
- [ ] `CATEGORIES.md` 문서 업데이트
- [ ] `npm run dev -- -p 3010` 실행 후 시각 확인:
  - 차트 색상이 올바르게 표시되는지
  - 배지 클래스가 올바르게 적용되는지
  - 다크/라이트 대비가 충분한지

---

## 4. 카테고리 추가/변경 시

- [ ] `src/types/index.ts` 타입 배열 업데이트
- [ ] `src/constants/colors.ts` 차트색상 + 배지 추가
- [ ] `src/lib/classifier/index.ts` AI 분류 설명 추가
- [ ] `docs/CATEGORIES.md` 문서 업데이트
- [ ] `docs/CATEGORY_MANAGEMENT.md` 테이블 업데이트

---

## 5. 로더 추가/변경 시

- [ ] `src/lib/loaders/` 파서 구현
- [ ] `src/lib/loaders/index.ts` 등록
- [ ] `src/lib/upload/filePatterns.ts` 패턴 등록
- [ ] 테스트 파일 작성
- [ ] `docs/DATA_LOADER.md` 문서 업데이트

---

## 6. API 변경 시

- [ ] 기존 클라이언트 호환성 확인
- [ ] 에러 응답 형식 일관성
- [ ] Owner RLS 필터 적용 여부

---

*마지막 업데이트: 2026-03-07*
