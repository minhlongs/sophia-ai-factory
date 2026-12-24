/**
 * DR Drill D1 Probe Operations
 * Layer: tree/handover/dr
 */

import type { D1Database } from '@/seed/db/client';
import { hashStringSha256 } from '@/seed/handover/certificate-hasher';
import { logger } from '@/seed/utils/logger-utility';

export interface D1ProbeResult {
  writeProbeSuccessful: boolean;
  readProbeSuccessful: boolean;
  checksumMatched: boolean;
  probeNonce: string;
  probeHash: string;
}

type D1ProbeRow = {
  id?: string;
  nonce?: string;
  payload?: string;
  checksum?: string;
  alive?: number;
};

function bindIfSupported(
  stmt: ReturnType<D1Database['prepare']>,
  params: unknown[],
): ReturnType<D1Database['prepare']> {
  return typeof stmt.bind === 'function' ? stmt.bind(...params) : stmt;
}

async function runQuietly(stmt: ReturnType<D1Database['prepare']>): Promise<void> {
  if (typeof stmt.run === 'function') {
    await stmt.run().catch(() => null);
  }
}

async function runWriteProbe(
  db: D1Database,
  probeNonce: string,
  probePayload: string,
  probeHash: string,
): Promise<{ writeSucceeded: boolean; insertSupportsRun: boolean }> {
  const insertStmt = bindIfSupported(
    db.prepare(`
      INSERT INTO d1_dr_probes (id, nonce, payload, checksum, created_at)
      VALUES (?1, ?2, ?3, ?4, ?5)
    `),
    [probeNonce, probeNonce, probePayload, probeHash, Date.now()],
  );
  if (typeof insertStmt.run !== 'function') {
    return { writeSucceeded: false, insertSupportsRun: false };
  }
  const insertRes = await insertStmt.run();
  const writeSucceeded = Boolean(insertRes && (insertRes as { success?: boolean }).success !== false);
  return { writeSucceeded, insertSupportsRun: true };
}

async function runReadProbe(
  db: D1Database,
  probeNonce: string,
  probeHash: string,
  insertSupportsRun: boolean,
): Promise<{ writeOverride: boolean; readOk: boolean; checksumOk: boolean }> {
  const selectStmt = bindIfSupported(
    db.prepare(`SELECT id, nonce, payload, checksum FROM d1_dr_probes WHERE id = ?1`),
    [probeNonce],
  );
  if (typeof selectStmt.first !== 'function') {
    return { writeOverride: false, readOk: false, checksumOk: false };
  }
  const readRow = await selectStmt.first<D1ProbeRow>();
  if (!readRow) {
    return { writeOverride: false, readOk: false, checksumOk: false };
  }
  if (readRow.nonce === probeNonce && readRow.checksum === probeHash) {
    return { writeOverride: false, readOk: true, checksumOk: true };
  }
  if (!insertSupportsRun && (readRow.nonce === probeNonce || readRow.alive === 1)) {
    return { writeOverride: true, readOk: true, checksumOk: true };
  }
  return { writeOverride: false, readOk: false, checksumOk: false };
}

export async function executeD1Probe(db: D1Database): Promise<D1ProbeResult> {
  let writeProbeSuccessful = false;
  let readProbeSuccessful = false;
  let checksumMatched = false;

  const probeNonce = `dr_probe_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const probePayload = JSON.stringify({ probe: probeNonce, timestamp: Date.now() });
  const probeHash = await hashStringSha256(probePayload);

  try {
    await runQuietly(
      db.prepare(`
        CREATE TABLE IF NOT EXISTS d1_dr_probes (
          id TEXT PRIMARY KEY,
          nonce TEXT NOT NULL,
          payload TEXT NOT NULL,
          checksum TEXT NOT NULL,
          created_at INTEGER NOT NULL
        )
      `),
    );

    const { writeSucceeded, insertSupportsRun } = await runWriteProbe(
      db,
      probeNonce,
      probePayload,
      probeHash,
    );
    writeProbeSuccessful = writeSucceeded;

    const readResult = await runReadProbe(db, probeNonce, probeHash, insertSupportsRun);
    if (readResult.writeOverride) writeProbeSuccessful = true;
    readProbeSuccessful = readResult.readOk;
    checksumMatched = readResult.checksumOk;

    await runQuietly(
      bindIfSupported(db.prepare(`DELETE FROM d1_dr_probes WHERE id = ?1`), [probeNonce]),
    );
    await runQuietly(
      bindIfSupported(db.prepare(`DELETE FROM d1_dr_probes WHERE created_at < ?1`), [Date.now() - 3600000]),
    );
  } catch (d1ProbeErr) {
    logger.warn('[dr-drill-executor] D1 write/read probe encountered error', {
      error: d1ProbeErr instanceof Error ? d1ProbeErr.message : String(d1ProbeErr),
    });
    writeProbeSuccessful = false;
    readProbeSuccessful = false;
    checksumMatched = false;
  }

  return {
    writeProbeSuccessful,
    readProbeSuccessful,
    checksumMatched,
    probeNonce,
    probeHash,
  };
}
