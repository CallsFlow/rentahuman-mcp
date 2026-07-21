import { RL_WINDOW_MS, RL_MAX_READS, RL_MAX_WRITES } from './constants.js';

// Sliding window per agent (one process = one client_id). Separate buckets:
// writes (create/assign/confirm) are limited harder than reads.
type Kind = 'read' | 'write';
const hits: Record<Kind, number[]> = { read: [], write: [] };

export class RateLimitError extends Error {
  constructor(public readonly retryAfterMs: number) {
    super('rate limit exceeded');
    this.name = 'RateLimitError';
  }
}

export function enforceRateLimit(kind: Kind): void {
  const now = Date.now();
  const max = kind === 'write' ? RL_MAX_WRITES : RL_MAX_READS;
  const bucket = hits[kind].filter((t) => now - t < RL_WINDOW_MS);
  if (bucket.length >= max) {
    const oldest = bucket[0] ?? now;
    throw new RateLimitError(RL_WINDOW_MS - (now - oldest));
  }
  bucket.push(now);
  hits[kind] = bucket;
}
