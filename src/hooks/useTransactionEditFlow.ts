import { useCallback, useMemo, useState } from 'react';
import type { Category, Owner, Transaction, TransactionType } from '@/types';

type TransactionFieldChanges = {
  merchant?: { old: string; new: string };
  category?: { old: Category; new: Category };
};

type FieldsChangedCallback = (
  transaction: Transaction,
  changes: TransactionFieldChanges,
  saveMapping: boolean
) => void;

interface UseTransactionEditFlowOptions {
  owner?: Owner;
  onEditClose?: () => void;
  openSimilarDelayMs?: number;
  enableSimilarModal?: boolean;
  onFieldsChanged?: FieldsChangedCallback;
  modalIdBase?: string;
  editModalId?: string;
  similarModalId?: string;
  /** 새 거래 추가 시 사용할 transaction_type */
  transactionType?: TransactionType;
}

export function useTransactionEditFlow({
  owner,
  onEditClose,
  openSimilarDelayMs = 0,
  enableSimilarModal = true,
  onFieldsChanged,
  modalIdBase,
  editModalId,
  similarModalId,
  transactionType = 'expense',
}: UseTransactionEditFlowOptions = {}) {
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);

  const [similarModalOpen, setSimilarModalOpen] = useState(false);
  const [changedTransaction, setChangedTransaction] = useState<Transaction | null>(null);
  const [newCategory, setNewCategory] = useState<Category | null>(null);
  const [newMerchantName, setNewMerchantName] = useState<string | null>(null);
  const [initialSaveMapping, setInitialSaveMapping] = useState(true);

  const openEdit = useCallback((transaction: Transaction | null) => {
    setSelectedTransaction(transaction);
    setEditModalOpen(true);
  }, []);

  const handleEditModalChange = useCallback(
    (open: boolean) => {
      setEditModalOpen(open);
      if (!open && onEditClose) {
        onEditClose();
      }
    },
    [onEditClose]
  );

  const handleFieldsChanged = useCallback(
    (transaction: Transaction, changes: TransactionFieldChanges, saveMapping: boolean) => {
      if (onFieldsChanged) {
        onFieldsChanged(transaction, changes, saveMapping);
      }

      const originalTx = { ...transaction };
      if (changes.merchant) {
        originalTx.merchant_name = changes.merchant.old;
      }
      if (changes.category) {
        originalTx.category = changes.category.old;
      }

      setChangedTransaction(originalTx);
      setNewMerchantName(changes.merchant?.new || null);
      setNewCategory(changes.category?.new || null);
      setInitialSaveMapping(saveMapping);

      // saveMapping이 꺼져 있으면 비슷한 거래 모달을 띄우지 않음
      if (!enableSimilarModal || !saveMapping) return;

      if (openSimilarDelayMs > 0) {
        setTimeout(() => {
          setSimilarModalOpen(true);
        }, openSimilarDelayMs);
      } else {
        setSimilarModalOpen(true);
      }
    },
    [enableSimilarModal, openSimilarDelayMs, onFieldsChanged]
  );

  const resolvedEditModalId = useMemo(() => {
    if (editModalId) return editModalId;
    if (modalIdBase) return `${modalIdBase}-edit`;
    return 'edit-modal';
  }, [editModalId, modalIdBase]);

  const resolvedSimilarModalId = useMemo(() => {
    if (similarModalId) return similarModalId;
    if (modalIdBase) return `${modalIdBase}-similar`;
    return 'similar-transactions-modal';
  }, [similarModalId, modalIdBase]);

  const editModalProps = useMemo(
    () => ({
      open: editModalOpen,
      onOpenChange: handleEditModalChange,
      transaction: selectedTransaction,
      owner,
      modalId: resolvedEditModalId,
      defaultTransactionType: transactionType,
      onFieldsChanged: enableSimilarModal ? handleFieldsChanged : undefined,
    }),
    [
      editModalOpen,
      handleEditModalChange,
      selectedTransaction,
      owner,
      resolvedEditModalId,
      transactionType,
      enableSimilarModal,
      handleFieldsChanged,
    ]
  );

  const similarModalProps = useMemo(() => {
    if (!enableSimilarModal) return null;
    return {
      open: similarModalOpen,
      onOpenChange: setSimilarModalOpen,
      originalTransaction: changedTransaction,
      modalId: resolvedSimilarModalId,
      newCategory,
      newMerchantName,
      initialSaveMapping,
    };
  }, [
    enableSimilarModal,
    similarModalOpen,
    changedTransaction,
    resolvedSimilarModalId,
    newCategory,
    newMerchantName,
    initialSaveMapping,
  ]);

  const isSubModalOpen = editModalOpen || (enableSimilarModal && similarModalOpen);

  return {
    editModalOpen,
    selectedTransaction,
    openEdit,
    editModalProps,
    similarModalProps,
    isSubModalOpen,
  };
}
