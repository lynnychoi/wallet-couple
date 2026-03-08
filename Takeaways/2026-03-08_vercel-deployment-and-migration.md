# Vercel 배포 & 계정 이전 — Takeaways

날짜: 2026-03-08
주제: Vercel CLI 배포, GitHub 계정 이전, env var 디버깅 과정에서 배운 것들

---

## 1. Vercel Hobby 플랜 — GitHub 계정 1개 제한

### 문제
- Hobby(무료) 플랜은 **GitHub contributor 1명만 허용**
- 두 번째 계정으로 push하면 팀 플랜 결제 요구

### 해결 방법 (선택지)
1. 한 계정으로만 push (불편하지만 무료 유지)
2. **다른 Vercel 계정으로 프로젝트 이전** (이번에 선택한 방법)
3. Netlify로 이전 (contributor 제한 없음)

---

## 2. GitHub Repo Transfer 순서

GitHub repo 오너만 transfer 가능:
1. GitHub → 해당 repo → **Settings** → 맨 아래 **Danger Zone**
2. **Transfer repository** → 새 오너 GitHub 아이디 입력
3. 확인 절차 완료

**주의:** Transfer 후 Vercel GitHub 연동이 끊김 → Vercel 재설정 필요

---

## 3. Vercel CLI 배포 전체 순서

```bash
# 1. 로그인
vercel login

# 2. 프로젝트 연결
vercel link --yes

# 3. env var 추가 (파일로 파이핑 — 아래 주의사항 참고)
printf "값" > /tmp/var.txt && vercel env add 변수명 production < /tmp/var.txt

# 4. 배포
vercel --prod

# 5. 배포 후 alias 업데이트 (매번 새 URL 생성되므로)
vercel alias set <새배포URL>.vercel.app <원하는alias>.vercel.app
```

---

## 4. env var 추가 시 실수 — 반드시 주의

### 실수 1: `echo` 사용 → 줄바꿈 포함됨
```bash
# ❌ 잘못된 방법 — 값 뒤에 \n 포함 (길이 1 더 늘어남)
echo "terry@example.com" | vercel env add TERRY_EMAIL production

# ✅ 올바른 방법 — 줄바꿈 없이 파일로
printf "terry@example.com" > /tmp/email.txt
vercel env add TERRY_EMAIL production < /tmp/email.txt
```

### 실수 2: 여러 명령을 한 줄에 연결 → stdin 충돌
```bash
# ❌ 잘못된 방법 — stdin이 겹쳐서 한 쪽만 설정되거나 잘못된 값 들어감
printf "값1" | vercel env add VAR1 production && printf "값2" | vercel env add VAR2 production

# ✅ 올바른 방법 — 하나씩 파일로 분리
printf "값1" > /tmp/v1.txt && vercel env add VAR1 production < /tmp/v1.txt
printf "값2" > /tmp/v2.txt && vercel env add VAR2 production < /tmp/v2.txt
```

### 검증 방법: 길이 체크
값이 제대로 들어갔는지 확인하는 임시 debug 엔드포인트 패턴:
```typescript
// src/app/api/auth/debug/route.ts (테스트 후 반드시 삭제!)
export async function GET() {
  return NextResponse.json({
    terry_email_set: !!process.env.TERRY_EMAIL,
    terry_email_length: process.env.TERRY_EMAIL?.length ?? 0,  // 정상이면 이메일 글자수
  });
}
```
- 이메일 20자인데 length가 21이면 → 줄바꿈 포함된 것
- 134자면 → 완전히 다른 값(JWT 등)이 들어간 것

**테스트 완료 후 반드시 debug 엔드포인트 삭제할 것**

---

## 5. Vercel 배포 시 새 URL이 계속 생성됨

`vercel --prod` 실행할 때마다 새 URL이 생성됨:
```
wallet-couple-abc123-lynnychoii.vercel.app   # 1차 배포
wallet-couple-def456-lynnychoii.vercel.app   # 2차 배포
```

alias는 자동으로 안 바뀌므로 **매번 수동으로 업데이트**해야 함:
```bash
vercel alias set <새URL>.vercel.app <alias>.vercel.app
```

### 해결책: GitHub 연동 설정하면 자동화됨
GitHub repo를 Vercel에 연결하면 push할 때마다 자동 배포 + alias 자동 업데이트.
CLI 수동 배포보다 훨씬 편함.

---

## 6. Vercel 도메인 이전 — 기존 도메인 재사용 불가

```
wallet-terry-lynn.vercel.app  # Terry 계정 프로젝트가 사용 중
```
→ **Terry가 기존 Vercel 프로젝트를 삭제하기 전까지 Lynn 계정에서 사용 불가**

새 계정에서는 사용 가능한 다른 이름으로 alias 설정해야 함:
```bash
vercel alias set <배포URL> wallet-couple.vercel.app   # ✅ 사용 가능한 이름
vercel alias set <배포URL> wallet-terry-lynn.vercel.app  # ❌ 이미 사용 중
```

---

## 7. GitHub → Vercel 자동 연동이 안 될 때

`vercel link --yes`가 GitHub repo 연결에 실패하는 경우:
- Vercel 계정이 해당 GitHub repo에 접근 권한 없음
- GitHub repo가 private이고 다른 계정 소유일 때

**해결책:**
1. GitHub에서 Vercel 앱 권한 설정: GitHub → Settings → Applications → Vercel → repo 접근 허용
2. 또는 `vercel --prod`로 로컬 코드 직접 업로드 (GitHub 연동 없이)

---

## 8. 이번 전체 삽질 요약

| 순서 | 문제 | 원인 | 해결 |
|------|------|------|------|
| 1 | Vercel 팀 플랜 요구 | Lynn 계정으로 push | 계정 이전 |
| 2 | Vercel에 wallet-couple 프로젝트 없음 | Lynn Vercel 계정에 없었음 | `vercel link`로 새 프로젝트 생성 |
| 3 | GitHub repo 접근 불가 | Vercel이 Terry repo 접근 권한 없음 | `vercel --prod`로 직접 배포 |
| 4 | 로그인 "Invalid credentials" | LYNN_EMAIL에 134자 잘못된 값 들어감 | env var 삭제 후 파일로 재추가 |
| 5 | Terry 로그인만 안 됨 | TERRY_EMAIL에 줄바꿈 포함 (21자) | `printf`로 재설정 |
| 6 | 배포마다 alias 깨짐 | 매 배포마다 새 URL 생성됨 | 매번 `vercel alias set` 수동 실행 |

---

## 9. 다음에 더 잘 할 수 있는 것들

- **처음부터 GitHub 연동 설정** → 자동 배포 + alias 자동화
- **env var는 무조건 파일로** → stdin 충돌 없음
- **값 추가 직후 debug 엔드포인트로 검증** → 삽질 줄임
- **계정 이전 전에 새 계정으로 Vercel 미리 설정** → 도메인 선점
