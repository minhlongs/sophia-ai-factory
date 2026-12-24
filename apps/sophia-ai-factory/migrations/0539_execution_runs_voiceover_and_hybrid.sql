-- Migration 0539: Add voiceover R2/URL and render_mode columns to affiliate_execution_runs for ElevenLabs lip-sync and Hybrid 12s/48s rendering
ALTER TABLE affiliate_execution_runs ADD COLUMN voiceover_r2_key TEXT;
ALTER TABLE affiliate_execution_runs ADD COLUMN voiceover_audio_url TEXT;
ALTER TABLE affiliate_execution_runs ADD COLUMN render_mode TEXT;
