ALTER TABLE users ADD COLUMN recovery_hash TEXT;
ALTER TABLE plans ADD COLUMN view_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_plans_view ON plans(view_id);
