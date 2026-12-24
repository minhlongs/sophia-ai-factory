/**
 * Tests for resolve-user-api-key — Phase 4G-BYOK (fail-closed).
 *
 * Covers env gating, user-key resolution, absence handling, and
 * fail-closed behavior — never falls back to platform/env keys.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}))

vi.mock('@/seed/auth/workspace', () => ({
  verifyWorkspaceAccess: vi.fn().mockResolvedValue(true),
}))

import { resolveUserApiKey, isByokEnabled } from '@/tree/byok/resolve-user-api-key'
import * as store from '@/tree/byok/user-api-key-store'

describe('resolve-user-api-key', () => {
  beforeEach(() => {
    delete process.env.BYOK_ENABLED
    vi.restoreAllMocks()
  })

  describe('isByokEnabled', () => {
    it('false when env unset', () => {
      expect(isByokEnabled()).toBe(false)
    })

    it('false for "true" (strict "1")', () => {
      process.env.BYOK_ENABLED = 'true'
      expect(isByokEnabled()).toBe(false)
    })

    it('true only for "1"', () => {
      process.env.BYOK_ENABLED = '1'
      expect(isByokEnabled()).toBe(true)
    })
  })

  describe('resolveUserApiKey', () => {
    it('returns null when BYOK disabled (never queries store)', async () => {
      const spy = vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({ status: 'FOUND', key: 'sk-user' })
      const result = await resolveUserApiKey('u-1', 'openrouter')
      expect(result).toBeNull()
      expect(spy).not.toHaveBeenCalled()
    })

    it('returns null when userId missing (cron context)', async () => {
      process.env.BYOK_ENABLED = '1'
      const spy = vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({ status: 'FOUND', key: 'sk-user' })
      const result = await resolveUserApiKey(null, 'openrouter')
      expect(result).toBeNull()
      expect(spy).not.toHaveBeenCalled()
    })

    it('returns user key when BYOK on and stored', async () => {
      process.env.BYOK_ENABLED = '1'
      vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({ status: 'FOUND', key: 'sk-user-byok' })

      const result = await resolveUserApiKey('u-1', 'openrouter')
      expect(result).toBe('sk-user-byok')
    })

    it('returns null when user has no stored key (no env fallback)', async () => {
      process.env.BYOK_ENABLED = '1'
      vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({ status: 'NOT_CONFIGURED' })

      const result = await resolveUserApiKey('u-noop', 'openrouter')
      expect(result).toBeNull()
    })

    it('returns null when BYOK on, no user key', async () => {
      process.env.BYOK_ENABLED = '1'
      vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({ status: 'NOT_CONFIGURED' })

      const result = await resolveUserApiKey('u-1', 'anthropic')
      expect(result).toBeNull()
    })

    it.each(['STORE_UNAVAILABLE', 'DECRYPT_FAILED', 'KEY_VERSION_UNSUPPORTED'] as const)(
      'stays non-throwing on an unreadable store for %s, returning null', async (status) => {
      process.env.BYOK_ENABLED = '1'
      const spy = vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({ status })

      await expect(resolveUserApiKey('u-1', 'openrouter')).resolves.toBeNull()
      expect(spy).toHaveBeenCalledWith('u-1', 'openrouter')
    })

    it('honors exact provider match (no bleed)', async () => {
      process.env.BYOK_ENABLED = '1'
      const spy = vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({
        status: 'FOUND',
        key: 'sk-ant-key',
      })

      await resolveUserApiKey('u-1', 'anthropic')
      expect(spy).toHaveBeenCalledWith('u-1', 'anthropic')
    })

    it('forwards tenantId to lookupUserApiKey when provided', async () => {
      process.env.BYOK_ENABLED = '1'
      const spy = vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({
        status: 'FOUND',
        key: 'sk-tenant-key',
      })

      const result = await resolveUserApiKey('u-1', 'openrouter', 'tenant-a')
      expect(result).toBe('sk-tenant-key')
      expect(spy).toHaveBeenCalledWith('u-1', 'openrouter', 'tenant-a')
    })

    it('returns null for whitespace-only userId without querying store', async () => {
      process.env.BYOK_ENABLED = '1'
      const spy = vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({
        status: 'FOUND',
        key: 'sk-user',
      })

      const result = await resolveUserApiKey('   ', 'openrouter', 'tenant-a')
      expect(result).toBeNull()
      expect(spy).not.toHaveBeenCalled()
    })

    it('never falls back to process.env platform key when lookup fails', async () => {
      process.env.BYOK_ENABLED = '1'
      const origKey = process.env.OPENROUTER_API_KEY
      process.env.OPENROUTER_API_KEY = 'sk-founder-platform-never-use'
      try {
        vi.spyOn(store, 'lookupUserApiKey').mockResolvedValue({ status: 'DECRYPT_FAILED' })
        const result = await resolveUserApiKey('u-1', 'openrouter', 'tenant-a')
        expect(result).toBeNull()
      } finally {
        if (origKey === undefined) delete process.env.OPENROUTER_API_KEY
        else process.env.OPENROUTER_API_KEY = origKey
      }
    })
  })
})
