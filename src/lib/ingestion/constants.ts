import type { Owner } from '@/types';

/** 카드사/소스 표시 이름 매핑 */
export const SOURCE_TYPE_NAMES: Record<string, string> = {
  '현대카드': '현대카드',
  '롯데카드': '롯데카드',
  '삼성카드': '삼성카드',
  'KB카드': 'KB카드',
  '토스뱅크카드': '토스뱅크카드',
  '온누리': '온누리상품권',
  '성남': '성남상품권',
  '우리은행': '우리은행',
  '직접입력': '직접입력',
  '기타': '기타',
};

/** Owner 표시 이름 */
export const OWNER_NAMES: Record<Owner, string> = {
  husband: 'Terry',
  wife: 'Lynn',
  solo: '나',
};

/** Owner 전체 보기 라벨 */
export const OWNER_ALL_LABEL = 'All';

/** 소스 이름 축약 (TransactionRow 등에서 사용) */
export const SOURCE_SHORT_NAMES: Record<string, string> = {
  현대카드: '현대',
  롯데카드: '롯데',
  삼성카드: '삼성',
  KB카드: 'KB',
  토스뱅크: '토스',
  우리은행: '우리',
  온누리상품권: '온누리',
  성남상품권: '성남',
  한국투자증권: '한투',
};
