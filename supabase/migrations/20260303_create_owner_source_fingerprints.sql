-- Owner source fingerprints table
-- Maps card/account identifiers to owners for mismatch detection during upload
CREATE TABLE IF NOT EXISTS owner_source_fingerprints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier_hash TEXT NOT NULL,
  identifier_display TEXT NOT NULL,
  source_type TEXT NOT NULL,
  owner TEXT NOT NULL,
  upload_count INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(identifier_hash, source_type)
);

-- Enable RLS
ALTER TABLE owner_source_fingerprints ENABLE ROW LEVEL SECURITY;

-- Allow all operations for authenticated and anon users (same pattern as other tables)
CREATE POLICY "Allow all access to owner_source_fingerprints"
  ON owner_source_fingerprints
  FOR ALL
  USING (true)
  WITH CHECK (true);
