/**
 * 룰 엔진 모듈
 *
 * 은행 거래 룰 관리 및 적용을 위한 통합 모듈
 */

// Core
export * from './core';

// Services - Rules
export {
  getRules,
  getAllRulesForAdmin,
  getRule,
  createNewRule,
  updateExistingRule,
  deleteExistingRule,
  toggleRule,
  invalidateRulesCache,
  duplicateRule,
} from './services/rules.service';

export {
  applyRules,
  previewRuleApplication,
  previewSingleRule,
  calculateRuleStats,
} from './services/apply.service';

// Services - Accounts
export {
  getAccounts,
  getAccount,
  getAccountsForBank,
  createNewAccount,
  updateExistingAccount,
  disableAccount,
  removeAccount,
  getMyAccounts,
  invalidateAccountsCache,
  getBankList,
} from './services/accounts.service';

// Strategies
export {
  detectTransferCandidates,
  linkTransferPair,
  unlinkTransferPair,
  findTransferCandidatesInPeriod,
  autoLinkTransfers,
} from './strategies/transfer';

// Migration
export {
  migrateCategoryMappings,
  migrateMerchantNameMappings,
  migrateIgnorePatterns,
  migrateAllMappings,
} from './services/migration.service';

// History (Reapply/Rollback)
export {
  getRuns,
  getRunDetails,
  reapplyRules,
  rollbackRun,
} from './services/history.service';

// Repository (for direct access if needed)
export { clearRulesCache } from './repositories/rules.repo';
export { clearAccountsCache } from './repositories/accounts.repo';
