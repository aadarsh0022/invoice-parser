import { getSharedRedis } from "@invoice-parser/worker";

/**
 * Fixed-window rate limit backed by Redis (already required for the job
 * queue), so limits hold across every web instance. Fails open if Redis is
 * unreachable: a Redis outage should not lock everyone out of signing in.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const redis = getSharedRedis();
    const bucket = `ratelimit:${key}`;
    const count = await redis.incr(bucket);
    if (count === 1) {
      await redis.expire(bucket, windowSeconds);
    }
    return count <= limit;
  } catch (err) {
    console.error("[rate-limit] redis unavailable, allowing request", err);
    return true;
  }
}

export function clientIp(req: Request | undefined): string {
  const forwarded = req?.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || req?.headers.get("x-real-ip") || "unknown";
}
