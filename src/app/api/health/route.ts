import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';

/**
 * Supabase keep-alive 엔드포인트
 * Vercel cron이 매일 호출 → 무료 플랜 자동 일시정지 방지
 */
export async function GET() {
  const { error } = await supabase.from('categories').select('count').limit(1);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
