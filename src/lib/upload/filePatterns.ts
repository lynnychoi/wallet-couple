/**
 * 업로드 파일 이름에서 표시용 소스명 추출
 */
export function getSourceDisplayName(fileName: string): string {
  const name = fileName.normalize('NFC').toLowerCase();

  // 카드사
  if (name.includes('hyundai') || name.includes('현대')) {
    return '현대카드 명세서';
  } else if (name.includes('samsung') || name.includes('삼성')) {
    return '삼성카드 명세서';
  } else if (name.includes('lotte') || name.includes('롯데') || name.includes('이용대금명세서')) {
    return '롯데카드 명세서';
  } else if (name.includes('kb') || name.includes('국민') || name.includes('usage')) {
    return 'KB카드 명세서';
  }
  // 은행 (토스뱅크를 '거래내역' catch-all보다 먼저 체크)
  else if (name.includes('토스뱅크') || name.includes('tossbank') || name.includes('toss bank')) {
    return '토스뱅크 거래내역';
  }
  else if (name.includes('거래내역') || name.includes('woori') || name.includes('우리')) {
    return '우리은행 거래내역';
  }
  // 우리은행 보안메일 (VestMail)
  else if (name.includes('attach') && name.endsWith('.html')) {
    return '우리은행 보안메일';
  }
  // 상품권/지역화폐
  else if (name.includes('온누리') || name.includes('onnuri')) {
    return '온누리상품권';
  } else if (
    name.includes('성남') ||
    name.includes('seongnam') ||
    name.includes('chak') ||
    name.includes('차크')
  ) {
    return '성남상품권';
  }

  return '파일';
}

/** 패턴별 비밀번호 힌트 (getPasswordPattern 반환값 기준) */
export const PASSWORD_HINTS: Record<string, string> = {
  chak: '생년월일 8자리 (YYYYMMDD)',
  attach: '생년월일 6자리 (YYMMDD)',
  '토스뱅크': '생년월일 6자리 (YYMMDD)',
  tossbank: '생년월일 6자리 (YYMMDD)',
};

/**
 * 파일명에서 비밀번호 패턴 찾기 (저장/로드용)
 */
export function getPasswordPattern(fileName: string): string | null {
  const lowerName = fileName.normalize('NFC').toLowerCase();
  const patterns = ['chak', 'attach', '토스뱅크', 'tossbank'];
  for (const pattern of patterns) {
    if (lowerName.includes(pattern)) {
      return pattern;
    }
  }
  return null;
}
