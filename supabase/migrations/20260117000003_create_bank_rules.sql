-- Create bank_rules table for bank transaction rule management
-- Rules are used to automatically classify bank transactions

CREATE TABLE IF NOT EXISTS bank_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner TEXT NOT NULL,
  name TEXT NOT NULL,
  enabled BOOLEAN DEFAULT TRUE,
  priority INTEGER DEFAULT 100,

  -- Match conditions
  match_field TEXT NOT NULL,        -- 'descriptionNorm' | 'rawDescription' | 'counterpartyNorm' | 'rawCounterparty' | 'merchant'
  match_type TEXT NOT NULL,         -- 'contains' | 'startsWith' | 'endsWith' | 'equals' | 'regex'
  match_value TEXT NOT NULL,
  min_amount INTEGER,               -- Minimum amount (inclusive)
  max_amount INTEGER,               -- Maximum amount (inclusive)
  source_type TEXT,                 -- Filter by source type (e.g., '우리은행')
  account_id UUID,                  -- Filter by specific account (for future use)

  -- Actions
  action_flow_type TEXT,            -- 'EXPENSE' | 'INCOME' | 'TRANSFER' | 'IGNORE' | 'ADJUSTMENT'
  action_category TEXT,             -- Category to assign
  action_merchant_name TEXT,        -- Merchant name to assign
  action_ignore BOOLEAN,            -- Whether to ignore this transaction

  -- Metadata
  match_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Constraints for valid field values
ALTER TABLE bank_rules
ADD CONSTRAINT chk_match_field
CHECK (match_field IN ('descriptionNorm', 'rawDescription', 'counterpartyNorm', 'rawCounterparty', 'merchant'));

ALTER TABLE bank_rules
ADD CONSTRAINT chk_match_type
CHECK (match_type IN ('contains', 'startsWith', 'endsWith', 'equals', 'regex'));

ALTER TABLE bank_rules
ADD CONSTRAINT chk_action_flow_type
CHECK (action_flow_type IS NULL OR action_flow_type IN ('EXPENSE', 'INCOME', 'TRANSFER', 'IGNORE', 'ADJUSTMENT'));

-- Indexes for efficient queries
CREATE INDEX idx_bank_rules_owner ON bank_rules (owner);
CREATE INDEX idx_bank_rules_enabled ON bank_rules (enabled) WHERE enabled = TRUE;
CREATE INDEX idx_bank_rules_priority ON bank_rules (priority);
CREATE INDEX idx_bank_rules_source_type ON bank_rules (source_type) WHERE source_type IS NOT NULL;

-- RLS policies
ALTER TABLE bank_rules ENABLE ROW LEVEL SECURITY;

-- Allow all operations for authenticated users (adjust as needed)
CREATE POLICY "bank_rules_all_access" ON bank_rules
FOR ALL
USING (true)
WITH CHECK (true);

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_bank_rules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function on updates
CREATE TRIGGER trigger_bank_rules_updated_at
BEFORE UPDATE ON bank_rules
FOR EACH ROW
EXECUTE FUNCTION update_bank_rules_updated_at();

-- Function to increment match_count
CREATE OR REPLACE FUNCTION increment_bank_rule_match_count(rule_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE bank_rules
  SET match_count = match_count + 1
  WHERE id = rule_id;
END;
$$ LANGUAGE plpgsql;
