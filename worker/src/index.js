/**
 * Road Tap Racer API — Cloudflare Worker
 * GET  /health  et  GET /api/health
 * POST /api/score
 * POST /api/billing/verify
 */

import { applyCors, corsHeaders, isAllowedOrigin } from './cors.js';
import { validateScorePayload } from './anticheat.js';
import { checkScoreRateLimit, clientIp } from './rate-limit.js';
import { firebaseConfigured, writeVerifiedScore } from './firebase.js';
import { verifyPlayPurchase } from './play-billing.js';
import { verifyApplePurchase } from './apple-billing.js';
import { revokeAppleToken } from './apple-revoke.js';

export const SERVICE_NAME = 'roadtap-api';
export const SERVICE_VERSION = '1.3.120';

const MAX_JSON_BYTES = 32_768;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

async function readJsonBody(request) {
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_JSON_BYTES) {
    const err = new Error('PAYLOAD_TOO_LARGE');
    err.status = 413;
    throw err;
  }
  const text = await request.text();
  if (text.length > MAX_JSON_BYTES) {
    const err = new Error('PAYLOAD_TOO_LARGE');
    err.status = 413;
    throw err;
  }
  if (!text) {
    const err = new Error('INVALID_JSON');
    err.status = 400;
    throw err;
  }
  try {
    return JSON.parse(text);
  } catch {
    const err = new Error('INVALID_JSON');
    err.status = 400;
    throw err;
  }
}

function pathnameOf(request) {
  try {
    return new URL(request.url).pathname.replace(/\/+$/, '') || '/';
  } catch {
    return '/';
  }
}

export async function handleRequest(request, env = {}, ctx = {}, deps = {}) {
  const method = request.method.toUpperCase();
  const path = pathnameOf(request);
  const origin = request.headers.get('Origin') || '';

  if (method === 'OPTIONS') {
    if (origin && !isAllowedOrigin(origin, env)) {
      return applyCors(json({ ok: false, reason: 'CORS_FORBIDDEN' }, 403), request, env);
    }
    return new Response(null, { status: 204, headers: corsHeaders(request, env) });
  }

  let response;
  try {
    response = await route(request, env, ctx, deps, method, path);
  } catch (e) {
    const status = e && e.status ? e.status : 500;
    const reason = e && e.message ? e.message : 'INTERNAL_ERROR';
    response = json({ ok: false, reason }, status);
  }
  return applyCors(response, request, env);
}

async function route(request, env, ctx, deps, method, path) {
  if ((path === '/health' || path === '/api/health') && method === 'GET') {
    return json({ ok: true, service: SERVICE_NAME, version: SERVICE_VERSION });
  }

  if (path === '/api/score' && method === 'POST') {
    return handleScore(request, env, deps);
  }

  if (path === '/api/billing/verify' && method === 'POST') {
    return handleBilling(request, env, deps);
  }

  if (path === '/api/billing/verify-apple' && method === 'POST') {
    return handleAppleBilling(request, env);
  }

  if (path === '/api/account/revoke-apple' && method === 'POST') {
    return handleAppleRevoke(request, env, deps);
  }

  if (path === '/health' || path === '/api/health' || path === '/api/score' || path === '/api/billing/verify' || path === '/api/billing/verify-apple' || path === '/api/account/revoke-apple') {
    return json({ ok: false, reason: 'METHOD_NOT_ALLOWED' }, 405);
  }

  return json({ ok: false, reason: 'NOT_FOUND' }, 404);
}

async function handleScore(request, env, deps) {
  const payload = await readJsonBody(request);
  const checked = validateScorePayload(payload);
  if (!checked.ok) {
    return json({ ok: false, reason: checked.reason }, checked.status || 422);
  }

  const rate = await checkScoreRateLimit({
    ip: clientIp(request),
    uid: checked.value.uid,
    nowMs: deps.nowMs,
    cache: deps.cache,
  });
  if (!rate.allowed) {
    return json(
      { ok: false, reason: 'RATE_LIMITED', scope: rate.scope },
      429,
      { 'Retry-After': String(rate.retryAfterSec || 60) },
    );
  }

  let persisted = false;
  let firebaseId = null;
  if (firebaseConfigured(env)) {
    try {
      const written = await writeVerifiedScore(env, checked.value, {
        fetchImpl: deps.fetchImpl,
        nowMs: deps.nowMs,
      });
      persisted = Boolean(written.persisted);
      firebaseId = written.name || null;
    } catch {
      return json({ ok: false, reason: 'FIREBASE_WRITE_FAILED' }, 502);
    }
  }

  return json({
    ok: true,
    accepted: true,
    persisted,
    firebaseId,
    score: checked.value.score,
    mode: checked.value.mode,
  });
}

async function handleBilling(request, env, deps) {
  const payload = await readJsonBody(request);
  const result = await verifyPlayPurchase(env, payload, {
    fetchImpl: deps.fetchImpl,
    nowMs: deps.nowMs,
  });
  if (!result.ok) {
    return json({ ok: false, reason: result.reason }, result.status || 400);
  }
  return json(result.value, result.status || 200);
}

async function handleAppleBilling(request, env) {
  const payload = await readJsonBody(request);
  const result = await verifyApplePurchase(env, payload);
  if (!result.ok) {
    return json({ ok: false, reason: result.reason }, result.status || 400);
  }
  return json(result.value, result.status || 200);
}

async function handleAppleRevoke(request, env, deps) {
  const payload = await readJsonBody(request);
  const result = await revokeAppleToken(env, payload, {
    fetchImpl: deps.fetchImpl,
    nowMs: deps.nowMs,
  });
  if (!result.ok) {
    return json({ ok: false, reason: result.reason }, result.status || 400);
  }
  return json(result.value, result.status || 200);
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },
};
