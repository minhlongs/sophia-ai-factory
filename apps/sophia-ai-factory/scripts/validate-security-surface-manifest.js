#!/usr/bin/env node
/**
 * Security Surface Manifest Validation
 * Validates migrations/security-surface-manifest.json against required surfaces,
 * tenant requirements, permissions, file existence on disk, and uniqueness.
 */

import fs from 'fs';
import path from 'path';

const MANIFEST_PATH = path.join('migrations', 'security-surface-manifest.json');
const REPO_ROOT = path.resolve('..', '..');

const REQUIRED_SURFACES = [
  'video-jobs-list',
  'video-job-get',
  'video-job-status',
  'video-job-get-full',
  'video-job-cancel',
  'video-job-status-action',
  'video-job-lease',
  'video-job-enqueue',
  'byok-credential-create',
  'byok-credential-resolve',
  'byok-credential-list',
  'byok-credential-revoke',
  'byok-vault-get',
];

const REQUIRED_PERMISSIONS = [
  'video:read',
  'video:write',
  'credentials:read',
  'credentials:write',
];

function main() {
  let errors = 0;

  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error(`❌ Manifest not found: ${MANIFEST_PATH}`);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  if (!manifest.version) {
    console.error('❌ Manifest missing version field');
    errors++;
  }

  // Validate permissions
  const permissionIds = new Set((manifest.permissions || []).map((p) => p.id));
  for (const required of REQUIRED_PERMISSIONS) {
    if (!permissionIds.has(required)) {
      console.error(`❌ Missing required permission: ${required}`);
      errors++;
    }
  }

  // Validate surfaces: uniqueness, tenantRequired, valid permission, and path existence
  const surfaceIds = new Set();
  for (const surface of manifest.surfaces || []) {
    if (surfaceIds.has(surface.id)) {
      console.error(`❌ Duplicate surface ID: ${surface.id}`);
      errors++;
    }
    surfaceIds.add(surface.id);

    if (surface.tenantRequired !== true) {
      console.error(`❌ Surface ${surface.id} missing tenantRequired=true`);
      errors++;
    }
    if (!surface.permission || !permissionIds.has(surface.permission)) {
      console.error(`❌ Surface ${surface.id} has undeclared permission: ${surface.permission}`);
      errors++;
    }
    if (!surface.path) {
      console.error(`❌ Surface ${surface.id} missing path`);
      errors++;
    } else {
      const fullPath = path.resolve(REPO_ROOT, surface.path);
      if (!fs.existsSync(fullPath)) {
        console.error(`❌ Surface ${surface.id} path not found on disk: ${surface.path}`);
        errors++;
      } else if (surface.handler) {
        const source = fs.readFileSync(fullPath, 'utf8');
        const escaped = surface.handler.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const exportPattern = new RegExp(
          `export\\s+(?:async\\s+)?(?:function|const|let|var)\\s+${escaped}\\b|export\\s*\\{[^}]*\\b${escaped}\\b[^}]*\\}`
        );
        if (!exportPattern.test(source)) {
          console.error(
            `❌ Surface ${surface.id} handler "${surface.handler}" not exported in ${surface.path}`
          );
          errors++;
        }
      }
    }
  }

  for (const required of REQUIRED_SURFACES) {
    if (!surfaceIds.has(required)) {
      console.error(`❌ Missing required surface: ${required}`);
      errors++;
    }
  }

  if (errors > 0) {
    console.error(`\n❌ Security surface manifest validation failed: ${errors} error(s)`);
    process.exit(1);
  }

  console.log(
    `✅ Security surface manifest valid: ${manifest.surfaces.length} surfaces, ${manifest.permissions.length} permissions`
  );
}

main();
