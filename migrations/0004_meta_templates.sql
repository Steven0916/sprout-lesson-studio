ALTER TABLE plans ADD COLUMN theme TEXT;
ALTER TABLE plans ADD COLUMN cls TEXT;
ALTER TABLE plans ADD COLUMN age TEXT;
ALTER TABLE plans ADD COLUMN plan_date TEXT;
ALTER TABLE plans ADD COLUMN tags TEXT;
UPDATE plans SET theme=json_extract(data,'$.theme'), cls=json_extract(data,'$.cls'), age=json_extract(data,'$.age'), plan_date=json_extract(data,'$.date'), tags=json_extract(data,'$.tags');

CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_templates_user ON templates(user_id, created_at DESC);
