-- UnitIQ alerts (DRAFT). One row per member.
CREATE TABLE IF NOT EXISTS alert_prefs (
  user_email TEXT PRIMARY KEY,
  deadlines INTEGER NOT NULL DEFAULT 0,
  results INTEGER NOT NULL DEFAULT 0,
  field_scouting INTEGER NOT NULL DEFAULT 0,
  states TEXT NOT NULL DEFAULT '[]',
  by_push INTEGER NOT NULL DEFAULT 0,
  by_email INTEGER NOT NULL DEFAULT 0,
  push_sub TEXT,
  updated_at INTEGER NOT NULL
);
-- So the same alert is never sent twice.
CREATE TABLE IF NOT EXISTS alert_sent (
  user_email TEXT NOT NULL,
  alert_key TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (user_email, alert_key)
);
