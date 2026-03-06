/**
 * 파일 관리 + 연관 트랜잭션 쿼리
 */

import { supabase } from '../client';
import type {
  Transaction,
  CreateTransactionDto,
  Owner,
} from '@/types';
import type { QueryResult, UploadedFile, CreateFileDto } from './types';
import { buildDuplicateKeySet, transactionKey } from './helpers';

/**
 * 업로드된 파일 정보 저장
 */
export async function createUploadedFile(
  fileData: CreateFileDto
): Promise<QueryResult<UploadedFile>> {
  try {
    const { data, error } = await supabase
      .from('uploaded_files')
      .insert(fileData)
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as UploadedFile, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 업로드된 파일 목록 조회
 */
export async function getUploadedFiles(owner?: Owner): Promise<QueryResult<UploadedFile[]>> {
  try {
    let query = supabase
      .from('uploaded_files')
      .select('*')
      .order('created_at', { ascending: false });

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as UploadedFile[], error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 단일 파일 조회 (다운로드용)
 */
export async function getUploadedFileById(
  fileId: string
): Promise<QueryResult<UploadedFile>> {
  try {
    const { data, error } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('id', fileId)
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as UploadedFile, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 특정 파일에 속한 거래 내역 모두 삭제
 */
export async function deleteTransactionsByFileId(
  fileId: string,
  owner?: Owner
): Promise<QueryResult<number>> {
  try {
    if (owner) {
      const { data: file } = await supabase
        .from('uploaded_files')
        .select('owner')
        .eq('id', fileId)
        .single();

      if (file && file.owner !== owner) {
        return { data: null, error: '다른 owner의 파일 거래를 삭제할 수 없습니다.' };
      }
    }

    const { data: transactions } = await supabase
      .from('transactions')
      .select('id')
      .eq('file_id', fileId);

    const count = transactions?.length || 0;

    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('file_id', fileId);

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: count, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 특정 파일에 속한 거래 내역 조회
 */
export async function getTransactionsByFileId(
  fileId: string,
  owner?: Owner
): Promise<QueryResult<Transaction[]>> {
  try {
    let query = supabase
      .from('transactions')
      .select('*')
      .eq('file_id', fileId)
      .eq('is_deleted', false)
      .order('transaction_date', { ascending: false });

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as Transaction[], error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 파일 삭제
 */
export async function deleteUploadedFile(
  fileId: string,
  owner?: Owner
): Promise<QueryResult<boolean>> {
  try {
    let query = supabase
      .from('uploaded_files')
      .delete()
      .eq('id', fileId);

    if (owner) {
      query = query.eq('owner', owner);
    }

    const { error } = await query;

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: true, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 모든 파일 삭제 (전체 초기화)
 */
export async function deleteAllFiles(
  preserveMappings: boolean = false
): Promise<QueryResult<number>> {
  try {
    const { data: files } = await supabase
      .from('uploaded_files')
      .select('id');

    const count = files?.length || 0;

    const { error } = await supabase
      .from('uploaded_files')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (error) {
      return { data: null, error: error.message };
    }

    if (!preserveMappings) {
      await supabase
        .from('category_mappings')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

      await supabase
        .from('merchant_name_mappings')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
    }

    return { data: count, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 거래 내역 일괄 생성 (파일 ID 포함)
 */
export async function createTransactionsWithFileId(
  transactions: (CreateTransactionDto & { file_id: string })[]
): Promise<QueryResult<{ inserted: number; duplicates: number }>> {
  try {
    if (transactions.length === 0) {
      return { data: { inserted: 0, duplicates: 0 }, error: null };
    }

    const dates = transactions.map(t => t.transaction_date).sort();
    const minDate = dates[0];
    const maxDate = dates[dates.length - 1];
    const fileId = transactions[0].file_id;
    const owner = transactions[0].owner;
    const sourceType = transactions[0].source_type;

    const { data: existingTransactions } = await supabase
      .from('transactions')
      .select('transaction_date, merchant_name, amount')
      .eq('is_deleted', false)
      .eq('owner', owner)
      .eq('source_type', sourceType)
      .neq('file_id', fileId)
      .gte('transaction_date', minDate)
      .lte('transaction_date', maxDate);

    const existingSet = buildDuplicateKeySet(existingTransactions || []);

    const newTransactions: (CreateTransactionDto & { file_id: string })[] = [];
    let duplicates = 0;

    for (const t of transactions) {
      const key = transactionKey(t);
      if (existingSet.has(key)) {
        duplicates++;
      } else {
        newTransactions.push(t);
      }
    }

    if (newTransactions.length > 0) {
      const { error: insertError } = await supabase
        .from('transactions')
        .insert(newTransactions.map(t => ({ ...t, is_deleted: false })));

      if (insertError) {
        console.error('Bulk insert error:', insertError.message);
        return { data: null, error: insertError.message };
      }
    }

    return { data: { inserted: newTransactions.length, duplicates }, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 파일의 거래 건수 업데이트
 */
export async function updateFileTransactionCount(
  fileId: string,
  count: number
): Promise<QueryResult<boolean>> {
  try {
    const { error } = await supabase
      .from('uploaded_files')
      .update({ transaction_count: count })
      .eq('id', fileId);

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: true, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}

/**
 * 전체 초기화 - 모든 데이터 삭제
 */
export async function resetAllData(
  preserveCustomizations: boolean = false,
  preserveOwner?: Owner
): Promise<QueryResult<{ deleted: Record<string, number> }>> {
  const { deleteAllCustomizations, deleteCustomizationsByOwner, CUSTOMIZATION_CONFIGS } = await import(
    '@/lib/customizations'
  );

  try {
    const deleted: Record<string, number> = {};

    if (preserveOwner) {
      const { data: txData } = await supabase
        .from('transactions')
        .select('id')
        .neq('owner', preserveOwner);
      deleted.transactions = txData?.length || 0;

      const { error: txError } = await supabase
        .from('transactions')
        .delete()
        .neq('owner', preserveOwner);
      if (txError) throw new Error(`transactions 삭제 실패: ${txError.message}`);
    } else {
      const { data: txData } = await supabase.from('transactions').select('id');
      deleted.transactions = txData?.length || 0;

      const { error: txError } = await supabase
        .from('transactions')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      if (txError) throw new Error(`transactions 삭제 실패: ${txError.message}`);
    }

    if (preserveOwner) {
      const { data: filesData } = await supabase
        .from('uploaded_files')
        .select('id')
        .neq('owner', preserveOwner);
      deleted.uploaded_files = filesData?.length || 0;

      const { error: filesError } = await supabase
        .from('uploaded_files')
        .delete()
        .neq('owner', preserveOwner);
      if (filesError) throw new Error(`uploaded_files 삭제 실패: ${filesError.message}`);
    } else {
      const { data: filesData } = await supabase.from('uploaded_files').select('id');
      deleted.uploaded_files = filesData?.length || 0;

      const { error: filesError } = await supabase
        .from('uploaded_files')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      if (filesError) throw new Error(`uploaded_files 삭제 실패: ${filesError.message}`);
    }

    if (!preserveCustomizations) {
      if (preserveOwner) {
        const customResult = await deleteCustomizationsByOwner(preserveOwner);
        for (const config of CUSTOMIZATION_CONFIGS) {
          deleted[config.tableName] = customResult.deleted[config.tableName] || 0;
        }
        if (!customResult.success) {
          console.error('커스텀 설정 삭제 중 일부 오류:', customResult.errors);
        }
      } else {
        const customResult = await deleteAllCustomizations();
        for (const config of CUSTOMIZATION_CONFIGS) {
          deleted[config.tableName] = customResult.deleted[config.tableName] || 0;
        }
        if (!customResult.success) {
          console.error('커스텀 설정 삭제 중 일부 오류:', customResult.errors);
        }
      }
    } else {
      for (const config of CUSTOMIZATION_CONFIGS) {
        deleted[config.tableName] = 0;
      }
    }

    await supabase
      .from('action_history')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (preserveOwner) {
      await supabase
        .from('ignore_patterns')
        .delete()
        .neq('owner', preserveOwner);
    } else {
      await supabase
        .from('ignore_patterns')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
    }

    const DEFAULT_THRESHOLD = 1000;
    const allOwners: Owner[] = ['husband', 'wife', 'solo'];
    const ownersToInit: Owner[] = preserveOwner
      ? allOwners.filter(o => o !== preserveOwner)
      : allOwners;

    for (const o of ownersToInit) {
      await supabase
        .from('amount_thresholds')
        .upsert(
          {
            owner: o,
            income_threshold: DEFAULT_THRESHOLD,
            expense_threshold: DEFAULT_THRESHOLD,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'owner' }
        );
    }

    return { data: { deleted }, error: null };
  } catch (err) {
    return { data: null, error: String(err) };
  }
}
