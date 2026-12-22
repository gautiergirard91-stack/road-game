/**
 * Rate limiter glissant léger par IP et par UID.
 * Production : Cache API Cloudflare. Tests / Node : Map mémoire (repli gracieux).
 */

export const RATE_LIMIT = Object.freeze({
  WINDOW_MS: 60_000,
  MAX_PER_IP: 30,
  MAX_PER_UID: 20,
});

const memoryStore = new Map();

export function resetRateLimitMemory() {
  memoryStore.clear();
}

function prune(events, now, windowMs) {
  return (events || []).filter((t) => now - t < windowMs);
}

async function readEventsCache(cache, key) {
  const req = new Request(`https://roadtap-rate.internal/${encodeURIComponent(key)}`);
  const hit = await cache.match(req);
  if (!hit) return [];
  try {
    const data = await hit.json();
    return Array.isArray(data.events) ? data.events : [];
  } catch {
    return [];
  }
}

async function writeEventsCache(cache, key, events, windowMs) {
  const req = new Request(`https://roadtap-rate.internal/${encodeURIComponent(key)}`);
  const ttlSec = Math.max(1, Math.ceil(windowMs / 1000));
  await cache.put(
    req,
    new Response(JSON.stringify({ events }), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `max-age=${ttlSec}`,
      },
    }),
  );
}

function readEventsMemory(key) {
  return memoryStore.get(key) || [];
}

function writeEventsMemory(key, events) {
  memoryStore.set(key, events);
}

async function resolveCache(cacheOverride) {
  if (cacheOverride) return cacheOverride;
  try {
    if (typeof caches !== 'undefined' && caches.default) return caches.default;
  } catch {
    /* Node / tests */
  }
  return null;
}

/**
 * @returns {Promise<{ allowed: boolean, remaining: number, retryAfterSec: number }>}
 */
export async function consumeRateLimit(key, max, opts = {}) {
  const now = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
  const windowMs = opts.windowMs || RATE_LIMIT.WINDOW_MS;
  const cache = await resolveCache(opts.cache);

  let events;
  if (cache) {
    try {
      events = prune(await readEventsCache(cache, key), now, windowMs);
    } catch {
      events = prune(readEventsMemory(key), now, windowMs);
    }
  } else {
    events = prune(readEventsMemory(key), now, windowMs);
  }

  if (events.length >= max) {
    const oldest = events[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  events.push(now);
  if (cache) {
    try {
      await writeEventsCache(cache, key, events, windowMs);
    } catch {
      writeEventsMemory(key, events);
    }
  } else {
    writeEventsMemory(key, events);
  }
  return { allowed: true, remaining: Math.max(0, max - events.length), retryAfterSec: 0 };
}

export async function checkScoreRateLimit({ ip, uid, nowMs, cache } = {}) {
  const ipKey = `ip:${ip || 'unknown'}`;
  const uidKey = `uid:${uid || 'unknown'}`;
  const ipHit = await consumeRateLimit(ipKey, RATE_LIMIT.MAX_PER_IP, { nowMs, cache });
  if (!ipHit.allowed) return { ...ipHit, scope: 'ip' };
  const uidHit = await consumeRateLimit(uidKey, RATE_LIMIT.MAX_PER_UID, { nowMs, cache });
  if (!uidHit.allowed) return { ...uidHit, scope: 'uid' };
  return { allowed: true, remaining: Math.min(ipHit.remaining, uidHit.remaining), retryAfterSec: 0 };
}

export function clientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP')
    || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim()
    || 'unknown'
  );
}
