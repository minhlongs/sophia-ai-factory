import { NextResponse } from "next/server";
import { ServiceFactory } from "@/land/services/factory";
import { getCurrentUser } from "@/seed/auth/better-auth-session";

// Isolate-scoped per-user cache — never share BYOK provider assets across tenants
const AVATARS_CACHE = new Map<string, { data: unknown; expiresAt: number }>();
const TTL = 5 * 60 * 1000; // 5 min
const MAX_CACHE_ENTRIES = 200;

function buildAvatarCacheKey(userId: string): string {
  return `user:${userId}:provider:heygen:avatars`;
}

/** Exposed for testing only — resets the cache. */
export function _resetCacheForTest() {
  AVATARS_CACHE.clear();
}

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const cacheKey = buildAvatarCacheKey(user.id);
    const cached = AVATARS_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json(cached.data);
    }

    const videoService = await ServiceFactory.getVideoService(user.id);
    const avatars = await videoService.listAvatars();
    const data = { avatars };
    if (AVATARS_CACHE.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = AVATARS_CACHE.keys().next().value;
      if (oldestKey) AVATARS_CACHE.delete(oldestKey);
    }
    AVATARS_CACHE.set(cacheKey, { data, expiresAt: Date.now() + TTL });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Failed to fetch avatars" }, { status: 500 });
  }
}
