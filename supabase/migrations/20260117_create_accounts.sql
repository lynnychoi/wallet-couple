-- Create accounts table for managing user's bank accounts
-- Used for transfer detection and account-specific rules

CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner TEXT NOT NULL,
  bank_name TEXT NOT NULL,              -- 은행명 (예: '우리은행', '토스뱅크')
  account_alias TEXT NOT NULL,          -- 계좌 별칭 (예: '급여통장', '생활비통장')
  account_no_masked TEXT,               -- 마스킹된 계좌번호 (예: '1002-***-123456')
  is_internal BOOLEAN DEFAULT TRUE,     -- 내 계좌 여부 (이체 감지용)
  is_active BOOLEAN DEFAULT TRUE,       -- 활성 계좌 여부
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_accounts_owner ON accounts (owner);
CREATE INDEX idx_accounts_bank_name ON accounts (bank_name);
CREATE INDEX idx_accounts_is_internal ON accounts (is_internal) WHERE is_internal = TRUE;

-- RLS policies
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "accounts_all_access" ON accounts
FOR ALL
USING (true)
WITH CHECK (true);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_accounts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_accounts_updated_at
BEFORE UPDATE ON accounts
FOR EACH ROW
EXECUTE FUNCTION update_accounts_updated_at();

-- Add account_id foreign key to bank_rules (optional reference)
-- Already defined as UUID in bank_rules, now add foreign key constraint
ALTER TABLE bank_rules
ADD CONSTRAINT fk_bank_rules_account
FOREIGN KEY (account_id) REFERENCES accounts(id)
ON DELETE SET NULL;
