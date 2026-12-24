-- Add monotonic dispatch_generation column to publishing_jobs so quiescence
-- claim-release transitions advance the Inngest deduplication token without
-- mutating customer scheduled_at timestamps.
ALTER TABLE publishing_jobs ADD COLUMN dispatch_generation INTEGER NOT NULL DEFAULT 0;
