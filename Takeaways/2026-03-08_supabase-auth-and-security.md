# Supabase 인증 전환 & 보안 설계 — Takeaways

날짜: 2026-03-08
주제: PIN 인증 → Supabase 아이디/비밀번호 로그인 전환 과정에서 배운 것들

---

## 1. 보안 — NEXT_PUBLIC_ 환경변수 주의사항

### 핵심 규칙
- `NEXT_PUBLIC_` prefix가 붙은 env var는 **브라우저 번들에 포함**됨
- DevTools → Network/Sources 탭에서 누구나 볼 수 있음
- **절대 NEXT_PUBLIC_에 넣으면 안 되는 것들:**
  - 비밀번호 (`NEXT_PUBLIC_PASSWORD=xxx` → 위험)
  - 시크릿 키 (service role key, API secret 등)
  - 민감한 식별자 (숨기고 싶은 이메일, 내부 URL 등)

### 안전한 분류 기준
```
# 브라우저 노출 OK (공개 정보)
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...   # anon key는 공개용

# 서버 전용 (절대 NEXT_PUBLIC_ 붙이지 말 것)
SUPABASE_SERVICE_ROLE_KEY=eyJ...       # 관리자 권한
TERRY_EMAIL=user@example.com           # 로그인 이메일 매핑
LYNN_EMAIL=user2@example.com
```

### 이번 실수
- 초기에 `NEXT_PUBLIC_LYNN_PASSWORD=xxxx`를 env에 넣었다가 제거
- `NEXT_PUBLIC_PIN=xxxx`도 더 이상 불필요 (Supabase Auth로 대체)

---

## 2. 보안 — 인증 관련 코드에서 하드코딩 금지

### 나쁜 예 (코드에 이메일 하드코딩)
```typescript
// src/lib/auth/constants.ts — 깃헙 코드 보면 이메일 다 보임
const USERNAME_EMAIL_MAP = {
  terry: 'terry@example.com',   // ❌ 노출
  lynn: 'lynn@example.com',     // ❌ 노출
};
```

### 좋은 예 (서버 API에서 env var로 처리)
```typescript
// src/app/api/auth/login/route.ts — 서버에서만 실행, 번들 미포함
const USERNAME_EMAIL_MAP = {
  terry: process.env.TERRY_EMAIL ?? '',   // ✅ 서버 전용
  lynn: process.env.LYNN_EMAIL ?? '',     // ✅ 서버 전용
};
```

### 핵심: 클라이언트가 알 필요 없는 정보는 서버 API에 숨기기
- 로그인 처리: 클라이언트 → `/api/auth/login` → 서버가 이메일 매핑 → Supabase 호출
- 클라이언트는 username + password만 보내고, 이메일은 절대 모름

---

## 3. Supabase Auth — 계정 생성 방법 (Admin API)

### 대시보드 없이 curl로 계정 생성
```bash
curl -X POST 'https://<project-ref>.supabase.co/auth/v1/admin/users' \
  -H 'apikey: <SERVICE_ROLE_KEY>' \
  -H 'Authorization: Bearer <SERVICE_ROLE_KEY>' \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "email_confirm": true,
    "user_metadata": { "owner": "husband" }
  }'
```

**중요: `email_confirm: true` 반드시 포함** → 이메일 확인 없이 즉시 활성화

### 계정 목록 조회
```bash
curl 'https://<ref>.supabase.co/auth/v1/admin/users' \
  -H 'apikey: <SERVICE_ROLE_KEY>' \
  -H 'Authorization: Bearer <SERVICE_ROLE_KEY>'
```

### 계정 수정 (비밀번호, 메타데이터)
```bash
curl -X PUT 'https://<ref>.supabase.co/auth/v1/admin/users/<user-id>' \
  -H 'apikey: <SERVICE_ROLE_KEY>' \
  -H 'Authorization: Bearer <SERVICE_ROLE_KEY>' \
  -H 'Content-Type: application/json' \
  -d '{ "password": "newpassword", "user_metadata": { "owner": "wife" } }'
```

### 계정 삭제
```bash
curl -X DELETE 'https://<ref>.supabase.co/auth/v1/admin/users/<user-id>' \
  -H 'apikey: <SERVICE_ROLE_KEY>' \
  -H 'Authorization: Bearer <SERVICE_ROLE_KEY>'
```

---

## 4. Supabase 비밀번호 최소 길이 이슈

### 문제
- 계정 **생성** 시: 4자리 비밀번호 통과됨
- 계정 **수정** 시: 기본 설정에서 6자 미만 거부됨
  ```json
  { "error_code": "weak_password", "msg": "Password should be at least 6 characters." }
  ```

### 해결 방법
1. **삭제 후 재생성** (이번에 사용한 방법) — 짧은 비번도 생성 시에는 통과
2. Supabase Dashboard → Authentication → Password Settings → 최소 길이 조정
3. Management API로 설정 변경: `PATCH https://api.supabase.com/v1/projects/<ref>/config/auth`
   - Access Token 권한이 충분해야 동작

---

## 5. user_metadata 활용 — 코드를 단순하게 유지하는 패턴

### 이메일로 owner를 추론하면 코드에 이메일이 남음 (나쁜 패턴)
```typescript
const EMAIL_OWNER_MAP = {
  'user@example.com': 'husband',   // ❌ 이메일 노출
};
const owner = EMAIL_OWNER_MAP[session.user.email];
```

### user_metadata에 저장하면 깔끔 (좋은 패턴)
```typescript
// 계정 생성 시 한 번만: user_metadata: { owner: 'husband' }
// 이후 코드는 단순히:
const owner = session.user.user_metadata?.owner;   // ✅ 이메일 불필요
```

---

## 6. Next.js 서버 API Route — 인증 중개 패턴

```
[클라이언트]          [서버 /api/auth/login]      [Supabase]
username + pw   →    email 매핑 (서버 전용)   →   signInWithPassword
                ←    access_token + refresh_token  ←
setSession(tokens)
```

```typescript
// 클라이언트: AuthContext.tsx
const login = async (username, password) => {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  const { access_token, refresh_token } = await res.json();
  await supabase.auth.setSession({ access_token, refresh_token });
};
```

---

## 7. 실수 & 교훈 — 이번에 한 삽질들

| 순서 | 실수 | 원인 | 교훈 |
|------|------|------|------|
| 1 | Google OAuth 계획했다가 취소 | 설정 복잡도 과소평가 | 간단한 요구에는 간단한 방법 먼저 |
| 2 | 가짜 이메일 (`user@wallet.app`) 사용 제안 | 실제 이메일과 다를 필요 없음 | 처음부터 실제 이메일 쓰는 게 낫다 |
| 3 | env var에 공백 (`URL= https://...`) | 복사할 때 실수 | env var는 `=` 뒤에 공백 없어야 함 |
| 4 | `NEXT_PUBLIC_LYNN_PASSWORD` 노출 | NEXT_PUBLIC_ 의미 간과 | 민감 정보는 절대 NEXT_PUBLIC_ 금지 |
| 5 | constants.ts에 이메일 하드코딩 | 빠른 구현 우선 | 처음부터 서버/클라이언트 분리 설계 |
| 6 | Terry 비번 업데이트 실패 (4자리) | 최소 길이 정책 모름 | Admin API로 수정 시 길이 제한 확인 |

---

## 8. 배포 순서 — 인증 시스템 변경 시

```
1. 로컬 코드 작성
2. npx tsc --noEmit          # 타입 에러 없는지 확인
3. npm run test:run           # 테스트 통과 확인
4. Supabase 계정/설정 변경    # 외부 서비스 먼저 준비
5. .env.local 업데이트        # 로컬 환경변수 정리
6. 로컬 dev 서버에서 실제 로그인 테스트
7. git commit & push
8. Vercel env var 업데이트    # 프로덕션 환경변수 (TERRY_EMAIL, LYNN_EMAIL 등)
9. master 머지 & 배포 확인
```

**중요:** Vercel에도 서버 전용 env var (`TERRY_EMAIL`, `LYNN_EMAIL`) 추가해야 프로덕션 로그인 동작함

---

## 9. env var 체크리스트 (인증 관련)

로컬 `.env.local`:
- [ ] `NEXT_PUBLIC_SUPABASE_URL` (공백 없이)
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY` (공백 없이)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` (관리자 작업용, NEXT_PUBLIC_ 절대 금지)
- [ ] `TERRY_EMAIL` (서버 전용)
- [ ] `LYNN_EMAIL` (서버 전용)

Vercel 대시보드 (프로덕션):
- [ ] 위 항목 중 `SUPABASE_SERVICE_ROLE_KEY` 제외하고 동일하게 설정
  - `TERRY_EMAIL`, `LYNN_EMAIL`은 반드시 추가해야 로그인 동작
