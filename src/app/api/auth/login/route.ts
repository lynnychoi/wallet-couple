import { NextRequest, NextResponse } from 'next/server';

// 서버 전용 (NEXT_PUBLIC_ 없음 → 브라우저 번들에 절대 포함 안 됨)
const USERNAME_EMAIL_MAP: Record<string, string> = {
  terry: process.env.TERRY_EMAIL ?? '',
  lynn: process.env.LYNN_EMAIL ?? '',
};

export async function POST(request: NextRequest) {
  const { username, password } = await request.json();

  const email = USERNAME_EMAIL_MAP[username?.toLowerCase?.()];
  if (!email) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: supabaseKey!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  const data = await res.json();

  return NextResponse.json({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });
}
