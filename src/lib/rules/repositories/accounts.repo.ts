/**
 * 계좌 리포지토리
 *
 * accounts 테이블에 대한 CRUD 작업
 */

import { supabase } from '@/lib/supabase/client';
import type {
  Account,
  CreateAccountDto,
  UpdateAccountDto,
  Owner,
} from '@/types';

/** 리포지토리 응답 타입 */
export interface RepoResult<T> {
  data: T | null;
  error: string | null;
}

/** 계좌 목록 응답 */
export interface AccountsListResult {
  data: Account[];
  error: string | null;
}

/** 캐시 */
let cachedAccounts: Map<string, Account[]> = new Map();
let cacheTime: Map<string, number> = new Map();
const CACHE_TTL = 10 * 60 * 1000; // 10분

/**
 * 캐시 무효화
 */
export function clearAccountsCache(owner?: string): void {
  if (owner) {
    cachedAccounts.delete(owner);
    cacheTime.delete(owner);
  } else {
    cachedAccounts.clear();
    cacheTime.clear();
  }
}

/**
 * owner별 계좌 목록 조회
 */
export async function getAccountsByOwner(
  owner: Owner,
  options?: {
    activeOnly?: boolean;
    internalOnly?: boolean;
  }
): Promise<AccountsListResult> {
  const { activeOnly = true, internalOnly = false } = options || {};
  const cacheKey = `${owner}:${activeOnly}:${internalOnly}`;

  // 캐시 확인
  const cached = cachedAccounts.get(cacheKey);
  const lastCacheTime = cacheTime.get(cacheKey) || 0;

  if (cached && Date.now() - lastCacheTime < CACHE_TTL) {
    return { data: cached, error: null };
  }

  // DB 조회
  let query = supabase
    .from('accounts')
    .select('*')
    .eq('owner', owner)
    .order('bank_name', { ascending: true })
    .order('account_alias', { ascending: true });

  if (activeOnly) {
    query = query.eq('is_active', true);
  }

  if (internalOnly) {
    query = query.eq('is_internal', true);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Failed to fetch accounts:', error);
    return { data: [], error: error.message };
  }

  const accounts = (data || []) as Account[];

  // 캐시 업데이트
  cachedAccounts.set(cacheKey, accounts);
  cacheTime.set(cacheKey, Date.now());

  return { data: accounts, error: null };
}

/**
 * 계좌 단건 조회
 */
export async function getAccountById(id: string): Promise<RepoResult<Account>> {
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Failed to fetch account:', error);
    return { data: null, error: error.message };
  }

  return { data: data as Account, error: null };
}

/**
 * 은행명으로 계좌 조회
 */
export async function getAccountsByBankName(
  owner: Owner,
  bankName: string
): Promise<AccountsListResult> {
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .eq('owner', owner)
    .eq('bank_name', bankName)
    .eq('is_active', true);

  if (error) {
    console.error('Failed to fetch accounts by bank:', error);
    return { data: [], error: error.message };
  }

  return { data: (data || []) as Account[], error: null };
}

/**
 * 계좌 생성
 */
export async function createAccount(
  dto: CreateAccountDto
): Promise<RepoResult<Account>> {
  const { data, error } = await supabase
    .from('accounts')
    .insert({
      ...dto,
      is_internal: dto.is_internal ?? true,
    })
    .select()
    .single();

  if (error) {
    console.error('Failed to create account:', error);
    return { data: null, error: error.message };
  }

  // 캐시 무효화
  clearAccountsCache(dto.owner);

  return { data: data as Account, error: null };
}

/**
 * 계좌 수정
 */
export async function updateAccount(
  id: string,
  dto: UpdateAccountDto
): Promise<RepoResult<Account>> {
  const { data, error } = await supabase
    .from('accounts')
    .update(dto)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Failed to update account:', error);
    return { data: null, error: error.message };
  }

  // 캐시 전체 무효화
  clearAccountsCache();

  return { data: data as Account, error: null };
}

/**
 * 계좌 삭제 (실제로는 비활성화)
 */
export async function deactivateAccount(
  id: string
): Promise<RepoResult<Account>> {
  return updateAccount(id, { is_active: false });
}

/**
 * 계좌 완전 삭제
 */
export async function deleteAccount(
  id: string
): Promise<RepoResult<{ id: string }>> {
  // 먼저 owner 조회
  const { data: existing } = await supabase
    .from('accounts')
    .select('owner')
    .eq('id', id)
    .single();

  const { error } = await supabase
    .from('accounts')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Failed to delete account:', error);
    return { data: null, error: error.message };
  }

  // 캐시 무효화
  if (existing) {
    clearAccountsCache(existing.owner as Owner);
  } else {
    clearAccountsCache();
  }

  return { data: { id }, error: null };
}

/**
 * 내 계좌 목록 조회 (이체 감지용)
 */
export async function getInternalAccounts(
  owner: Owner
): Promise<AccountsListResult> {
  return getAccountsByOwner(owner, { activeOnly: true, internalOnly: true });
}
