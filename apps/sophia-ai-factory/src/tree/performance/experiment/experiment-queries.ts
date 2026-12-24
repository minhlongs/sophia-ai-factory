/**
 * Experiment Read & Listing Queries
 *
 * @module tree/performance/experiment/experiment-queries
 */

import { getD1 } from '@/seed/db/client';
import type { Experiment, ExperimentStatus } from '@/seed/types/creative-domain';
import { PerformanceError } from '../errors';
import type { ExperimentRow, VariantRow } from './types';
import {
  experimentRowToDomain,
  variantRowToDomain,
} from './variant-allocator';

const DEFAULT_EXPERIMENTS_LIMIT = 100;
const MAX_EXPERIMENTS_LIMIT = 500;
const MAX_EXPERIMENTS_OFFSET = 100_000;

export async function getExperiment(id: string, workspaceId?: string): Promise<Experiment> {
  const db = await getD1();
  if (!db) throw new PerformanceError('D1_UNAVAILABLE', 'D1 not available');

  const scopedWorkspaceId = workspaceId?.trim() || undefined;
  const expRow = scopedWorkspaceId
    ? await db
        .prepare('SELECT * FROM experiments WHERE id = ?1 AND workspace_id = ?2')
        .bind(id, scopedWorkspaceId)
        .first<ExperimentRow>()
    : await db
        .prepare('SELECT * FROM experiments WHERE id = ?1')
        .bind(id)
        .first<ExperimentRow>();

  if (!expRow) throw new PerformanceError('NOT_FOUND', `Experiment ${id} not found`);

  const varResult = await db
    .prepare('SELECT * FROM experiment_variants WHERE experiment_id = ?1')
    .bind(id)
    .all<VariantRow>();

  const variants = (varResult.results ?? []).map(variantRowToDomain);
  return experimentRowToDomain(expRow, variants);
}

export async function listExperiments(
  workspaceId: string,
  opts?: { projectId?: string; status?: ExperimentStatus; limit?: number; offset?: number },
): Promise<Experiment[]> {
  const trimmedWorkspaceId = workspaceId?.trim();
  if (!trimmedWorkspaceId) {
    throw new PerformanceError('INVALID_INPUT', 'workspaceId is required');
  }

  const db = await getD1();
  if (!db) throw new PerformanceError('D1_UNAVAILABLE', 'D1 not available');

  const rawLimit = opts?.limit ?? DEFAULT_EXPERIMENTS_LIMIT;
  const rawOffset = opts?.offset ?? 0;
  const safeLimit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_EXPERIMENTS_LIMIT, Math.floor(rawLimit)))
    : DEFAULT_EXPERIMENTS_LIMIT;
  const safeOffset = Number.isFinite(rawOffset)
    ? Math.max(0, Math.min(MAX_EXPERIMENTS_OFFSET, Math.floor(rawOffset)))
    : 0;

  const conditions = ['workspace_id = ?1'];
  const params: unknown[] = [trimmedWorkspaceId];
  let idx = 2;

  if (opts?.projectId) {
    conditions.push(`project_id = ?${idx}`);
    params.push(opts.projectId);
    idx++;
  }
  if (opts?.status) {
    conditions.push(`status = ?${idx}`);
    params.push(opts.status);
    idx++;
  }

  const limitParam = `?${idx}`;
  params.push(safeLimit);
  idx++;
  const offsetParam = `?${idx}`;
  params.push(safeOffset);

  const where = conditions.join(' AND ');
  const result = await db
    .prepare(
      `SELECT * FROM experiments WHERE ${where} ORDER BY created_at DESC LIMIT ${limitParam} OFFSET ${offsetParam}`,
    )
    .bind(...params)
    .all<ExperimentRow>();

  return (result.results ?? []).map((row) => experimentRowToDomain(row));
}
