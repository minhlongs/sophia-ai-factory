-- Wave 4A (F19): Add nullable video_id and campaign_id attribution columns to
-- conversion_events and nullable video_id to affiliate_conversions so both
-- legacy e-commerce and ClickBank conversions attribute back to originating videos.
ALTER TABLE conversion_events ADD COLUMN video_id TEXT;
ALTER TABLE conversion_events ADD COLUMN campaign_id TEXT;
CREATE INDEX IF NOT EXISTS idx_conv_events_video_id ON conversion_events(video_id);
CREATE INDEX IF NOT EXISTS idx_conv_events_campaign_id ON conversion_events(campaign_id);

ALTER TABLE affiliate_conversions ADD COLUMN video_id TEXT;
CREATE INDEX IF NOT EXISTS idx_affiliate_conv_video_id ON affiliate_conversions(video_id);
