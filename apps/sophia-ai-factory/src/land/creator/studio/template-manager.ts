/**
 * Template management (creation, listing, archiving) for Creator Studio
 * @module land/creator/studio/template-manager
 */

import { logger } from '@/seed/utils/logger-utility';
import { isValidTenantId } from '@/seed/auth/tenant-validation';
import type {
  CreatorTemplate,
  CreateTemplateInput,
  TemplateStatus,
} from '@/seed/types/creator-marketplace';
import { CreateTemplateInputSchema } from '@/seed/types/creator-marketplace';
import type { TemplateDbRow } from './types';
import { mapTemplateRow } from './types';
import { insertCreatorTemplateRecord } from './template-manager-helpers';

/** List templates for a creator with pagination and filtering. */
export async function listCreatorTemplates(
  db: D1Database,
  creatorId: string,
  options?: { tenantId?: string; status?: TemplateStatus; limit?: number; offset?: number },
): Promise<{ items: CreatorTemplate[]; total: number }> {
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 100);
  const offset = Math.max(options?.offset ?? 0, 0);

  let countSql = `SELECT COUNT(*) as cnt FROM creator_templates WHERE creator_id = ?`;
  let selectSql = `SELECT * FROM creator_templates WHERE creator_id = ?`;
  const binds: unknown[] = [creatorId];

  if (options?.tenantId !== undefined) {
    if (!isValidTenantId(options.tenantId)) {
      return { items: [], total: 0 };
    }
    countSql += ` AND tenant_id = ?`;
    selectSql += ` AND tenant_id = ?`;
    binds.push(options.tenantId.trim());
  }

  if (options?.status) {
    countSql += ` AND status = ?`;
    selectSql += ` AND status = ?`;
    binds.push(options.status);
  } else {
    countSql += ` AND status != 'archived'`;
    selectSql += ` AND status != 'archived'`;
  }

  selectSql += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;

  let total = 0;
  try {
    const countRow = await db.prepare(countSql).bind(...binds).first<{ cnt?: number }>();
    total = countRow?.cnt ?? 0;
  } catch (err) {
    logger.warn('Failed to count creator templates', { creatorId, error: String(err) });
  }

  try {
    const rows = await db.prepare(selectSql).bind(...binds, limit, offset).all<TemplateDbRow>();
    return { items: (rows.results ?? []).map(mapTemplateRow), total };
  } catch (err) {
    logger.error('Failed to list creator templates', { creatorId, error: String(err) });
    return { items: [], total: 0 };
  }
}

/** Create a new creator template. */
export async function createCreatorTemplate(
  db: D1Database,
  creatorId: string,
  tenantId: string,
  rawInput: CreateTemplateInput,
  nowMs = Date.now(),
): Promise<{ success: boolean; template?: CreatorTemplate; error?: string }> {
  if (!isValidTenantId(tenantId)) {
    return { success: false, error: 'INVALID_TENANT_ID' };
  }
  const verifiedTenantId = tenantId.trim();

  const parseResult = CreateTemplateInputSchema.safeParse(rawInput);
  if (!parseResult.success) {
    return { success: false, error: parseResult.error.issues.map((e) => e.message).join('; ') };
  }

  const input = parseResult.data;
  const id = `tmpl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

  try {
    const created = await insertCreatorTemplateRecord({
      db, id, creatorId, tenantId: verifiedTenantId, input, royaltyPct: 70.0, status: 'pending', nowMs,
    });
    logger.info('Creator template created successfully', { templateId: id, creatorId });
    return { success: true, template: created };
  } catch (err) {
    logger.error('Failed to create creator template', { creatorId, error: String(err) });
    return { success: false, error: err instanceof Error ? err.message : 'INSERT_FAILED' };
  }
}

/** Archive / delete a creator template. */
export async function archiveCreatorTemplate(
  db: D1Database,
  templateId: string,
  creatorId: string,
  nowMs = Date.now(),
  tenantId?: string,
): Promise<{ success: boolean; error?: string }> {
  if (tenantId !== undefined && !isValidTenantId(tenantId)) {
    return { success: false, error: 'INVALID_TENANT_ID' };
  }

  try {
    const sql = tenantId
      ? `UPDATE creator_templates SET status = 'archived', updated_at = ? WHERE id = ? AND creator_id = ? AND tenant_id = ?`
      : `UPDATE creator_templates SET status = 'archived', updated_at = ? WHERE id = ? AND creator_id = ?`;
    const binds = tenantId
      ? [nowMs, templateId, creatorId, tenantId.trim()]
      : [nowMs, templateId, creatorId];

    const res = await db.prepare(sql).bind(...binds).run();

    if (res.meta && res.meta.changes === 0) {
      return { success: false, error: 'TEMPLATE_NOT_FOUND_OR_UNAUTHORIZED' };
    }
    return { success: true };
  } catch (err) {
    logger.error('Failed to archive creator template', { templateId, error: String(err) });
    return { success: false, error: err instanceof Error ? err.message : 'ARCHIVE_FAILED' };
  }
}
