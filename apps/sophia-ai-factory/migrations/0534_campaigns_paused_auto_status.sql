-- Widen campaigns.status CHECK constraint to permit reversible 'paused_auto'
-- status for War-Room KILL_PRUNE automation.
-- Preserves all 18 columns, defaults, constraints, indexes, and SEC-03 org_id
-- invariant triggers from 0498_rebuild_sixteen_tables_without_legacy_user_fk.sql.

PRAGMA defer_foreign_keys = ON;

DROP TABLE IF EXISTS campaigns_backup;

CREATE TABLE campaigns_backup AS
SELECT
  id, user_id, title, topic, audience, status, progress, template_id,
  script_content, audio_url, video_url, thumbnail_url, error_message,
  created_at, updated_at, org_id, refund_badge_cents, refund_badge_updated_at
FROM campaigns;

DROP TABLE campaigns;

CREATE TABLE campaigns (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  topic TEXT,
  audience TEXT,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft','queued','processing_script','processing_video','completed','failed','video_timeout','paused_auto')),
  progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  template_id TEXT,
  script_content TEXT,
  audio_url TEXT,
  video_url TEXT,
  thumbnail_url TEXT,
  error_message TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  org_id TEXT,
  refund_badge_cents INTEGER NOT NULL DEFAULT 0,
  refund_badge_updated_at TEXT
);

INSERT INTO campaigns (
  id, user_id, title, topic, audience, status, progress, template_id,
  script_content, audio_url, video_url, thumbnail_url, error_message,
  created_at, updated_at, org_id, refund_badge_cents, refund_badge_updated_at
)
SELECT
  id, user_id, title, topic, audience, status, progress, template_id,
  script_content, audio_url, video_url, thumbnail_url, error_message,
  created_at, updated_at, org_id, refund_badge_cents, refund_badge_updated_at
FROM campaigns_backup;

DROP TABLE campaigns_backup;

CREATE INDEX IF NOT EXISTS idx_campaigns_user_id ON campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_campaigns_created_at ON campaigns(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaigns_org_created ON campaigns(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaigns_org_user ON campaigns(org_id, user_id);

DROP TRIGGER IF EXISTS trg_campaigns_set_org_id;
DROP TRIGGER IF EXISTS trg_campaigns_reject_null_org_update;
DROP TRIGGER IF EXISTS trg_campaigns_assert_org_after_insert;

-- SQLite executes multiple AFTER INSERT triggers in reverse creation order
-- (most-recently-created fires first). Create the post-insert assertion
-- trigger BEFORE trg_campaigns_set_org_id so auto-population runs first.
CREATE TRIGGER IF NOT EXISTS trg_campaigns_assert_org_after_insert
AFTER INSERT ON campaigns
FOR EACH ROW
WHEN (SELECT org_id FROM campaigns WHERE id = NEW.id) IS NULL
BEGIN
  SELECT RAISE(ABORT, 'campaigns.org_id cannot be NULL — supply org_id or ensure user has org_members row (SEC-03)');
END;

CREATE TRIGGER IF NOT EXISTS trg_campaigns_reject_null_org_update
BEFORE UPDATE OF org_id ON campaigns
FOR EACH ROW
WHEN NEW.org_id IS NULL
BEGIN
  SELECT RAISE(ABORT, 'campaigns.org_id cannot be NULL (SEC-03 invariant)');
END;

CREATE TRIGGER IF NOT EXISTS trg_campaigns_set_org_id
AFTER INSERT ON campaigns
FOR EACH ROW
WHEN NEW.org_id IS NULL AND NEW.user_id IS NOT NULL
BEGIN
  UPDATE campaigns
     SET org_id = (
       SELECT om.org_id
         FROM org_members om
        WHERE om.user_id = NEW.user_id
        ORDER BY CASE om.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END,
                 om.created_at ASC
        LIMIT 1
     )
   WHERE id = NEW.id;
END;

PRAGMA foreign_key_check;
