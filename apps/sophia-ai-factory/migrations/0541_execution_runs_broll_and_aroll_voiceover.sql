-- Migration 0541: Add B-Roll R2 key and Hybrid A-Roll voiceover columns to affiliate_execution_runs
ALTER TABLE affiliate_execution_runs ADD COLUMN broll_r2_key TEXT;
ALTER TABLE affiliate_execution_runs ADD COLUMN aroll_voiceover_r2_key TEXT;
ALTER TABLE affiliate_execution_runs ADD COLUMN aroll_voiceover_audio_url TEXT;
