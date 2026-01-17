-- Create rule_application_log table for tracking rule applications
-- Enables reapply and rollback functionality

CREATE TABLE IF NOT EXISTS rule_application_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  rule_id UUID REFERENCES bank_rules(id) ON DELETE SET NULL,
  run_id UUID NOT NULL,                   -- Groups all applications from a single run
  applied_at TIMESTAMPTZ DEFAULT NOW(),

  -- What changed
  changed_fields TEXT[] NOT NULL DEFAULT '{}',

  -- Previous and new values (for rollback)
  previous_data JSONB NOT NULL DEFAULT '{}',
  new_data JSONB NOT NULL DEFAULT '{}'
);

-- Indexes for efficient queries
CREATE INDEX idx_rule_app_log_transaction ON rule_application_log (transaction_id);
CREATE INDEX idx_rule_app_log_rule ON rule_application_log (rule_id) WHERE rule_id IS NOT NULL;
CREATE INDEX idx_rule_app_log_run ON rule_application_log (run_id);
CREATE INDEX idx_rule_app_log_applied_at ON rule_application_log (applied_at DESC);

-- RLS policies
ALTER TABLE rule_application_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rule_app_log_all_access" ON rule_application_log
FOR ALL
USING (true)
WITH CHECK (true);

-- Create rule_application_runs table to track run metadata
CREATE TABLE IF NOT EXISTS rule_application_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner TEXT NOT NULL,
  run_type TEXT NOT NULL,                 -- 'upload', 'reapply', 'manual'
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,

  -- Scope
  start_date DATE,
  end_date DATE,
  source_type TEXT,

  -- Results
  total_transactions INTEGER DEFAULT 0,
  rules_applied INTEGER DEFAULT 0,
  transactions_changed INTEGER DEFAULT 0,
  transactions_ignored INTEGER DEFAULT 0,

  -- Status
  status TEXT DEFAULT 'running',          -- 'running', 'completed', 'failed', 'rolled_back'
  error_message TEXT
);

-- Indexes
CREATE INDEX idx_rule_app_runs_owner ON rule_application_runs (owner);
CREATE INDEX idx_rule_app_runs_started_at ON rule_application_runs (started_at DESC);
CREATE INDEX idx_rule_app_runs_status ON rule_application_runs (status);

-- RLS policies
ALTER TABLE rule_application_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rule_app_runs_all_access" ON rule_application_runs
FOR ALL
USING (true)
WITH CHECK (true);
