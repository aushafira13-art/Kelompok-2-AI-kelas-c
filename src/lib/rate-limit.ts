import { prisma } from "@/lib/db";

/**
 * Rate limiter fixed-window yang disimpan di D1.
 *
 * `Map` in-memory tidak bisa dipakai di Workers: setiap isolate punya memori
 * sendiri dan bisa mati kapan saja, sehingga hitungan tidak konsisten dan
 * proteksi brute force melemah. Satu statement UPSERT ... RETURNING membuat
 * penambahan hitungan atomik di sisi D1.
 *
 * Bila D1 tidak tersedia (unit test, `next dev`), fallback ke memori.
 */

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
};

type Bucket = { count: number; resetAt: number };

const memoryBuckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

export async function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const retryAfterMs = windowStart + windowMs - now;

  try {
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimitHit" ("key", "windowStart", "count")
      VALUES (${key}, ${windowStart}, 1)
      ON CONFLICT ("key", "windowStart")
      DO UPDATE SET "count" = "count" + 1
      RETURNING "count"
    `;

    const count = Number(rows[0]?.count ?? 1);
    return {
      ok: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterMs: count <= limit ? 0 : retryAfterMs,
      limit,
    };
  } catch {
    return memoryRateLimit(key, limit, windowMs, now);
  }
}

function memoryRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): RateLimitResult {
  const bucket = memoryBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    if (memoryBuckets.size > MAX_BUCKETS) {
      for (const [k, b] of memoryBuckets) if (b.resetAt <= now) memoryBuckets.delete(k);
    }
    return { ok: true, remaining: limit - 1, retryAfterMs: 0, limit };
  }

  if (bucket.count >= limit) {
    return { ok: false, remaining: 0, retryAfterMs: bucket.resetAt - now, limit };
  }

  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count, retryAfterMs: 0, limit };
}

/** Untuk pengujian. */
export function resetRateLimits() {
  memoryBuckets.clear();
}

export function clientKey(request: Request, suffix: string): string {
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  return `${suffix}:${ip}`;
}
