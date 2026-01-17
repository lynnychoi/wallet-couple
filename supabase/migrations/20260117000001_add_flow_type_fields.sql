-- Add flow_type related fields to transactions table
-- These fields support bank transaction flow classification (EXPENSE, INCOME, TRANSFER, IGNORE, ADJUSTMENT)

-- Add flow_type column with default 'EXPENSE'
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS flow_type TEXT DEFAULT 'EXPENSE';

-- Add is_ignored column for ignored transactions (transfers, duplicates, etc.)
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS is_ignored BOOLEAN DEFAULT FALSE;

-- Add transfer_group_key for linking transfer pairs
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS transfer_group_key UUID;

-- Create index for faster transfer pair lookups
CREATE INDEX IF NOT EXISTS idx_transactions_transfer_group_key
ON transactions (transfer_group_key)
WHERE transfer_group_key IS NOT NULL;

-- Create index for flow_type filtering
CREATE INDEX IF NOT EXISTS idx_transactions_flow_type
ON transactions (flow_type);

-- Create index for ignored transactions
CREATE INDEX IF NOT EXISTS idx_transactions_is_ignored
ON transactions (is_ignored)
WHERE is_ignored = TRUE;

-- Migrate existing data: set flow_type based on transaction_type
UPDATE transactions
SET flow_type = 'INCOME'
WHERE transaction_type = 'income' AND flow_type = 'EXPENSE';

-- Add constraint for valid flow_type values
ALTER TABLE transactions
ADD CONSTRAINT chk_flow_type
CHECK (flow_type IN ('EXPENSE', 'INCOME', 'TRANSFER', 'IGNORE', 'ADJUSTMENT'));
