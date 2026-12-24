-- Migration 0538: Add source_campaign_id to tracking_clicks for KOL Toolkit cross-tool attribution
ALTER TABLE tracking_clicks ADD COLUMN source_campaign_id TEXT;
CREATE INDEX IF NOT EXISTS idx_tracking_clicks_source_campaign
  ON tracking_clicks(source_campaign_id, ts DESC);
