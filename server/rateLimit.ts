export const RATE_LIMIT_MAX_REQUESTS = 10;
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

interface Bucket {
  timestamps: number[];
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class IpRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private lastPrunedAt = 0;

  constructor(
    maxRequests: number = RATE_LIMIT_MAX_REQUESTS,
    windowMs: number = RATE_LIMIT_WINDOW_MS
  ) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(ip: string, nowMs: number = Date.now()): RateLimitDecision {
    const key = (ip || 'unknown').trim() || 'unknown';
    const windowStart = nowMs - this.windowMs;

    // Periodically prune idle buckets so memory stays bounded.
    if (nowMs - this.lastPrunedAt > this.windowMs) {
      this.prune(windowStart);
      this.lastPrunedAt = nowMs;
    }

    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [] };
      this.buckets.set(key, bucket);
    }

    bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

    if (bucket.timestamps.length >= this.maxRequests) {
      const oldestTs = bucket.timestamps[0];
      const retryAfterMs = Math.max(1000, oldestTs + this.windowMs - nowMs);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    bucket.timestamps.push(nowMs);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - bucket.timestamps.length),
      retryAfterSeconds: 0,
    };
  }

  private prune(windowStart: number): void {
    for (const [key, bucket] of this.buckets.entries()) {
      const active = bucket.timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        bucket.timestamps = active;
      }
    }
  }

  reset(): void {
    this.buckets.clear();
  }
}

export function formatRetryAfterMessage(
  retryAfterSeconds: number,
  maxRequests: number = RATE_LIMIT_MAX_REQUESTS
): string {
  const safeSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  if (safeSeconds >= 60) {
    const minutes = Math.ceil(safeSeconds / 60);
    return `Rate limit exceeded (${maxRequests} requests per 15 minutes). Please wait about ${minutes} ${
      minutes === 1 ? 'minute' : 'minutes'
    } before trying again.`;
  }
  return `Rate limit exceeded (${maxRequests} requests per 15 minutes). Please wait ${safeSeconds} ${
    safeSeconds === 1 ? 'second' : 'seconds'
  } before trying again.`;
}
