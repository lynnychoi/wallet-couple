/**
 * scratch-notes 파일을 블로그 repo에 업로드
 *
 * 사용법:
 *   npx ts-node scripts/upload-note.ts scratch-notes/2026-03-15T14:30:00-bug-fix.md
 *
 * 필요 환경변수 (.env):
 *   BLOG_URL=https://lynn-ai-blog.vercel.app   (또는 http://localhost:3000)
 *   BLOG_SECRET=블로그_어드민_비밀번호
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";

async function computeToken(secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode("admin"));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("사용법: npx ts-node scripts/upload-note.ts scratch-notes/파일명.md");
    process.exit(1);
  }

  const absPath = path.resolve(filePath);
  if (!fs.existsSync(absPath)) {
    console.error(`파일 없음: ${absPath}`);
    process.exit(1);
  }

  const content = fs.readFileSync(absPath, "utf-8");
  const filename = path.basename(absPath);

  // 프로젝트 이름 = 현재 디렉토리 이름
  const project = path.basename(process.cwd());

  const blogUrl = process.env.BLOG_URL || "http://localhost:3000";
  const blogSecret = process.env.BLOG_SECRET;
  if (!blogSecret) {
    console.error("BLOG_SECRET 환경변수 없음. .env에 추가해줘.");
    process.exit(1);
  }

  const token = await computeToken(blogSecret);
  const url = `${blogUrl}/api/admin/scratch-notes?secret=${token}`;

  console.log(`업로드 중: ${project}/${filename} → ${blogUrl}`);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ project, filename, content }),
  });

  const data = await res.json() as { ok?: boolean; path?: string; error?: string };
  if (!res.ok || !data.ok) {
    console.error("업로드 실패:", data.error);
    process.exit(1);
  }

  console.log(`✅ 완료: scratch-notes/${data.path}`);
  console.log(`   블로그 /cooking/write 에서 불러올 수 있어.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
