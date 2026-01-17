/**
 * 계좌 관리 서비스
 *
 * 계좌 CRUD 및 조회 기능 제공
 */

import type {
  Account,
  CreateAccountDto,
  UpdateAccountDto,
  Owner,
} from '@/types';
import {
  getAccountsByOwner,
  getAccountById,
  getAccountsByBankName,
  createAccount,
  updateAccount,
  deactivateAccount,
  deleteAccount,
  getInternalAccounts,
  clearAccountsCache,
} from '../repositories/accounts.repo';

/** 서비스 응답 타입 */
export interface ServiceResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * owner별 계좌 목록 조회
 */
export async function getAccounts(
  owner: Owner,
  options?: {
    activeOnly?: boolean;
    internalOnly?: boolean;
  }
): Promise<ServiceResult<Account[]>> {
  const result = await getAccountsByOwner(owner, options);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data };
}

/**
 * 계좌 단건 조회
 */
export async function getAccount(id: string): Promise<ServiceResult<Account>> {
  const result = await getAccountById(id);

  if (result.error) {
    return { success: false, error: result.error };
  }

  if (!result.data) {
    return { success: false, error: '계좌를 찾을 수 없습니다.' };
  }

  return { success: true, data: result.data };
}

/**
 * 은행명으로 계좌 조회
 */
export async function getAccountsForBank(
  owner: Owner,
  bankName: string
): Promise<ServiceResult<Account[]>> {
  const result = await getAccountsByBankName(owner, bankName);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data };
}

/**
 * 계좌 생성
 */
export async function createNewAccount(
  dto: CreateAccountDto
): Promise<ServiceResult<Account>> {
  // 유효성 검사
  if (!dto.bank_name || dto.bank_name.trim().length === 0) {
    return { success: false, error: '은행명은 필수입니다.' };
  }

  if (!dto.account_alias || dto.account_alias.trim().length === 0) {
    return { success: false, error: '계좌 별칭은 필수입니다.' };
  }

  const result = await createAccount({
    ...dto,
    bank_name: dto.bank_name.trim(),
    account_alias: dto.account_alias.trim(),
    account_no_masked: dto.account_no_masked?.trim() || null,
  });

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 계좌 수정
 */
export async function updateExistingAccount(
  id: string,
  dto: UpdateAccountDto
): Promise<ServiceResult<Account>> {
  // 기존 계좌 확인
  const existing = await getAccountById(id);
  if (!existing.data) {
    return { success: false, error: '계좌를 찾을 수 없습니다.' };
  }

  const result = await updateAccount(id, {
    ...dto,
    bank_name: dto.bank_name?.trim(),
    account_alias: dto.account_alias?.trim(),
    account_no_masked: dto.account_no_masked?.trim() || null,
  });

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 계좌 비활성화 (soft delete)
 */
export async function disableAccount(
  id: string
): Promise<ServiceResult<Account>> {
  const result = await deactivateAccount(id);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 계좌 삭제 (hard delete)
 */
export async function removeAccount(
  id: string
): Promise<ServiceResult<{ id: string }>> {
  const result = await deleteAccount(id);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data! };
}

/**
 * 내 계좌 목록 조회 (이체 감지용)
 */
export async function getMyAccounts(
  owner: Owner
): Promise<ServiceResult<Account[]>> {
  const result = await getInternalAccounts(owner);

  if (result.error) {
    return { success: false, error: result.error };
  }

  return { success: true, data: result.data };
}

/**
 * 캐시 무효화
 */
export function invalidateAccountsCache(owner?: Owner): void {
  clearAccountsCache(owner);
}

/**
 * 은행 목록 조회 (중복 제거)
 */
export async function getBankList(
  owner: Owner
): Promise<ServiceResult<string[]>> {
  const result = await getAccountsByOwner(owner, { activeOnly: true });

  if (result.error) {
    return { success: false, error: result.error };
  }

  const banks = [...new Set(result.data.map((a) => a.bank_name))].sort();

  return { success: true, data: banks };
}
