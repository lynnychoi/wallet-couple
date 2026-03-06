import {
  getUploadedFiles,
  getUploadedFileById,
  deleteUploadedFile,
  deleteAllFiles,
} from '@/lib/supabase/queries';
import type { Owner } from '@/types';

export async function fetchUploadedFiles(owner?: Owner) {
  return getUploadedFiles(owner);
}

export async function fetchUploadedFileById(fileId: string) {
  return getUploadedFileById(fileId);
}

export async function removeUploadedFile(fileId: string, owner?: Owner) {
  return deleteUploadedFile(fileId, owner);
}

export async function removeAllFiles(preserveMappings: boolean) {
  return deleteAllFiles(preserveMappings);
}
