import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { consumeRateLimit, resetRateLimitMemory, RATE_LIMIT } from '../src/rate-limit.js';
import { handleRequest } from '../src/index.js';
import { jsonRequest, legitScore } from './helpers.js';

describe('rate limiter sliding window', () => {
  beforeEach(() => resetRateLimitMemory());

  it('bloque après MAX_PER_UID dans la fenêtre (repli mémoire)', async () => {
    const now = 1_000_000;
    for (let i = 0; i < RATE_LIMIT.MAX_PER_UID; i++) {
      const r = await consumeRateLimit('uid:burst', RATE_LIMIT.MAX_PER_UID, { nowMs: now + i });
      assert.equal(r.allowed, true);
    }
    const blocked = await consumeRateLimit('uid:burst', RATE_LIMIT.MAX_PER_UID, { nowMs: now + 50 });
    assert.equal(blocked.allowed, false);
    const later = await consumeRateLimit('uid:burst', RATE_LIMIT.MAX_PER_UID, {
      nowMs: now + RATE_LIMIT.WINDOW_MS + 10,
    });
    assert.equal(later.allowed, true);
  });

  it('POST /api/score renvoie 429 après trop de soumissions du même UID', async () => {
    const env = { ENV: 'production' };
    let last;
    for (let i = 0; i < RATE_LIMIT.MAX_PER_UID + 1; i++) {
      last = await handleRequest(
        jsonRequest('https://api.roadtap.uk/api/score', {
          method: 'POST',
          origin: 'https://roadtap.uk',
          headers: { 'CF-Connecting-IP': '203.0.113.10' },
          body: legitScore({ uid: 'sameUidRateLimit01' }),
        }),
        env,
        {},
        { nowMs: 5_000_000 + i },
      );
    }
    assert.equal(last.status, 429);
    const body = await last.json();
    assert.equal(body.reason, 'RATE_LIMITED');
  });
});
