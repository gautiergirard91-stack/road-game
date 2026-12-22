import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateScorePayload, sanitizePseudo } from '../src/anticheat.js';
import { handleRequest } from '../src/index.js';
import { resetRateLimitMemory } from '../src/rate-limit.js';
import { jsonRequest, legitScore, minimalReplayCode } from './helpers.js';

describe('anti-cheat validation', () => {
  beforeEach(() => resetRateLimitMemory());

  it('accepte une partie légitime', () => {
    const r = validateScorePayload(legitScore());
    assert.equal(r.ok, true);
    assert.equal(r.value.pseudo, 'Pilote');
    assert.equal(r.value.mode, 'classic');
  });

  it('accepte survie / duel / norep / daily', () => {
    for (const mode of ['survival', 'duel', 'norep', 'daily']) {
      const r = validateScorePayload(legitScore({ mode, levelId: mode === 'daily' ? '2026-12-22' : 1 }));
      assert.equal(r.ok, true, mode);
    }
  });

  it('rejette un score impossible 999999 en 3 secondes', () => {
    const r = validateScorePayload(legitScore({
      score: 999999,
      durationMs: 3000,
      perfects: 4,
      goods: 0,
      misses: 0,
    }));
    assert.equal(r.ok, false);
    assert.equal(r.status, 422);
    assert.match(r.reason, /SCORE_TOO_HIGH/);
  });

  it('rejette une durée trop courte ou trop longue', () => {
    const short = validateScorePayload(legitScore({ durationMs: 1200 }));
    assert.equal(short.ok, false);
    assert.equal(short.reason, 'INVALID_DURATION');
    const long = validateScorePayload(legitScore({ durationMs: 3_600_001 }));
    assert.equal(long.ok, false);
    assert.equal(long.reason, 'INVALID_DURATION');
  });

  it('rejette un pseudo vide, trop long ou uniquement des caractères interdits', () => {
    assert.equal(validateScorePayload(legitScore({ pseudo: '   ' })).reason, 'INVALID_PSEUDO');
    assert.equal(validateScorePayload(legitScore({ pseudo: 'x'.repeat(21) })).reason, 'INVALID_PSEUDO');
    assert.equal(sanitizePseudo('  Neo<>  '), 'Neo');
    assert.equal(validateScorePayload(legitScore({ pseudo: '  Neo  ' })).ok, true);
  });

  it('rejette un mode inconnu et des hits négatifs', () => {
    assert.equal(validateScorePayload(legitScore({ mode: 'auto' })).reason, 'INVALID_MODE');
    assert.equal(validateScorePayload(legitScore({ perfects: -1 })).reason, 'INVALID_HITS');
    assert.equal(validateScorePayload(legitScore({ goods: 1.5 })).reason, 'INVALID_HITS');
  });

  it('accepte un replayCode structurellement valide et refuse un blob corrompu', () => {
    const ok = validateScorePayload(legitScore({ replayCode: minimalReplayCode() }));
    assert.equal(ok.ok, true);
    const bad = validateScorePayload(legitScore({ replayCode: '!!!not-base64!!!' }));
    assert.equal(bad.ok, false);
    assert.equal(bad.reason, 'INVALID_REPLAY');
  });

  it('POST /api/score renvoie 422 avec reason pour un hack évident', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/score', {
        method: 'POST',
        origin: 'https://roadtap.uk',
        body: legitScore({ score: 999999, durationMs: 3000, perfects: 2, goods: 0 }),
      }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 422);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.ok(body.reason);
  });

  it('POST /api/score accepte une partie légitime sans Firebase configuré', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/score', {
        method: 'POST',
        origin: 'https://www.roadtap.uk',
        body: legitScore(),
      }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.accepted, true);
    assert.equal(body.persisted, false);
  });
});
