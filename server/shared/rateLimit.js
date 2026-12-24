const windows = new Map();

/**
 * Simple sliding-window in-memory rate limiter for AI endpoints.
 */
export function checkRateLimit(key, maxRequests = 20, windowMs = 60_000) {
  const now = Date.now();
  const entry = windows.get(key) || { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
  if (entry.timestamps.length >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.timestamps[0] + windowMs - now) / 1000) };
  }
  entry.timestamps.push(now);
  windows.set(key, entry);
  if (windows.size > 5000) {
    for (const [k, v] of windows.entries()) {
      if (v.timestamps.every((t) => now - t >= windowMs)) windows.delete(k);
    }
  }
  return { allowed: true };
}
