-- Migration 0542: Cloudflare-Native D1 Durable Step Runner tables
-- Provides $0/month durable workflow execution & step memoization with zero
-- platform Inngest Cloud quota dependency.

CREATE TABLE IF NOT EXISTS opc_durable_workflows (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  workflow_name TEXT NOT NULL,
  event_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  wake_at_ms INTEGER NOT NULL DEFAULT 0,
  locked_until_ms INTEGER NOT NULL DEFAULT 0,
  lock_owner TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_opc_durable_workflows_due
  ON opc_durable_workflows (status, wake_at_ms);

CREATE INDEX IF NOT EXISTS idx_opc_durable_workflows_tenant_due
  ON opc_durable_workflows (tenant_id, status, wake_at_ms);

CREATE TABLE IF NOT EXISTS opc_durable_step_cache (
  workflow_id TEXT NOT NULL,
  step_id TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  result_json TEXT,
  wake_at_ms INTEGER,
  updated_at_ms INTEGER NOT NULL,
  PRIMARY KEY (workflow_id, step_id)
);
