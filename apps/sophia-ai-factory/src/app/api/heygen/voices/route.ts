import { NextResponse } from "next/server";
import { ServiceFactory } from "@/land/services/factory";
import { getCurrentUser } from "@/seed/auth/better-auth-session";

// Isolate-scoped per-user cache — never share BYOK provider assets across tenants
const VOICES_CACHE = new Map<string, { data: unknown; expiresAt: number }>();
const TTL = 5 * 60 * 1000; // 5 min
const MAX_CACHE_ENTRIES = 200;

function buildVoiceCacheKey(userId: string): string {
  return `user:${userId}:provider:heygen:voices`;
}

/** Exposed for testing only — resets the cache. */
export function _resetCacheForTest() {
  VOICES_CACHE.clear();
}

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const cacheKey = buildVoiceCacheKey(user.id);
    const cached = VOICES_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json(cached.data);
    }

    const videoService = await ServiceFactory.getVideoService(user.id);
    const voices = await videoService.listVoices();
    const data = { voices };
    if (VOICES_CACHE.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = VOICES_CACHE.keys().next().value;
      if (oldestKey) VOICES_CACHE.delete(oldestKey);
    }
    VOICES_CACHE.set(cacheKey, { data, expiresAt: Date.now() + TTL });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Failed to fetch voices" }, { status: 500 });
  }
}
