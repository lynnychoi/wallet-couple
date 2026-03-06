/**
 * Claude API 클라이언트
 */

import Anthropic from '@anthropic-ai/sdk';

/**
 * Claude API 클라이언트 생성
 */
export function createClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY 환경변수가 설정되지 않았습니다.');
  }

  return new Anthropic({ apiKey });
}
