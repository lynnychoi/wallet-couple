/**
 * Supabase 쿼리 공통 헬퍼
 */

/**
 * 월 문자열('YYYY-MM')에서 시작일/종료일 계산
 */
export function getMonthDateRange(month: string): { startDate: string; endDate: string } {
  const startDate = `${month}-01`;
  const [year, monthNum] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNum, 0).getDate();
  const endDate = `${month}-${String(lastDay).padStart(2, '0')}`;
  return { startDate, endDate };
}

/**
 * 거래 내역의 중복 감지용 키 생성
 */
export function transactionKey(t: { transaction_date: string; merchant_name: string; amount: number }): string {
  return `${t.transaction_date}|${t.merchant_name}|${t.amount}`;
}

/**
 * 기존 거래 목록에서 중복 감지용 Set 생성
 */
export function buildDuplicateKeySet(
  transactions: { transaction_date: string; merchant_name: string; amount: number }[]
): Set<string> {
  return new Set(transactions.map(transactionKey));
}
