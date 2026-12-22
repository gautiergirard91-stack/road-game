import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateBillingPayload, verifyPlayPurchase, ALLOWED_SKUS } from '../src/play-billing.js';
import { handleRequest } from '../src/index.js';
import { clearGoogleTokenCache } from '../src/google-auth.js';
import { generateServiceAccount, jsonRequest } from './helpers.js';

describe('Play Billing validation & flux mocké', () => {
  beforeEach(() => clearGoogleTokenCache());

  it('accepte les 3 SKU et le package uk.roadtap.game', () => {
    for (const sku of ALLOWED_SKUS) {
      const r = validateBillingPayload({
        purchaseToken: 'token_abc12345',
        sku,
        packageName: 'uk.roadtap.game',
      });
      assert.equal(r.ok, true, sku);
    }
  });

  it('rejette un package ou un SKU inconnu', () => {
    assert.equal(validateBillingPayload({
      purchaseToken: 'token_abc12345',
      sku: 'supporter_pack',
      packageName: 'com.other.app',
    }).reason, 'INVALID_PACKAGE');
    assert.equal(validateBillingPayload({
      purchaseToken: 'token_abc12345',
      sku: 'pay_to_win_pack',
      packageName: 'uk.roadtap.game',
    }).reason, 'INVALID_SKU');
    assert.equal(validateBillingPayload({
      purchaseToken: '',
      sku: 'supporter_pack',
      packageName: 'uk.roadtap.game',
    }).reason, 'INVALID_TOKEN');
  });

  it('vérifie l\'achat, acknowledge si besoin, et renvoie le contrat public', async () => {
    const sa = await generateServiceAccount('play@example.iam.gserviceaccount.com');
    const calls = [];
    const fetchImpl = async (url, init = {}) => {
      const u = String(url);
      calls.push({ u, method: init.method || 'GET' });
      if (u.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'play_tok', expires_in: 3600 }), { status: 200 });
      }
      if (u.endsWith(':acknowledge')) {
        return new Response('', { status: 200 });
      }
      if (u.includes('/purchases/products/')) {
        return new Response(JSON.stringify({
          purchaseState: 0,
          acknowledgementState: 0,
          orderId: 'GPA.1234-5678',
          purchaseTimeMillis: '1710000000000',
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('not found', { status: 404 });
    };

    const result = await verifyPlayPurchase(
      { GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: JSON.stringify(sa.json) },
      { purchaseToken: 'token_abc12345', sku: 'pack_trails_neon', packageName: 'uk.roadtap.game' },
      { fetchImpl, nowMs: 1_700_000_000_000 },
    );
    assert.equal(result.ok, true);
    assert.deepEqual(result.value, {
      valid: true,
      sku: 'pack_trails_neon',
      orderId: 'GPA.1234-5678',
      acknowledged: true,
      purchaseTimeMillis: '1710000000000',
    });
    assert.ok(calls.some((c) => c.u.endsWith(':acknowledge') && c.method === 'POST'));
  });

  it('n\'appelle pas acknowledge si déjà acquitté', async () => {
    const sa = await generateServiceAccount('play@example.iam.gserviceaccount.com');
    let ack = 0;
    const fetchImpl = async (url) => {
      const u = String(url);
      if (u.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'play_tok', expires_in: 3600 }), { status: 200 });
      }
      if (u.endsWith(':acknowledge')) {
        ack++;
        return new Response('', { status: 200 });
      }
      return new Response(JSON.stringify({
        purchaseState: 0,
        acknowledgementState: 1,
        orderId: 'GPA.999',
        purchaseTimeMillis: '1710000000001',
      }), { status: 200 });
    };
    const result = await verifyPlayPurchase(
      { GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: sa.json },
      { purchaseToken: 'token_abc12345', sku: 'supporter_pack', packageName: 'uk.roadtap.game' },
      { fetchImpl },
    );
    assert.equal(result.value.valid, true);
    assert.equal(result.value.acknowledged, true);
    assert.equal(ack, 0);
  });

  it('POST /api/billing/verify refuse un SKU hors liste sans appeler Google', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/billing/verify', {
        method: 'POST',
        origin: 'https://roadtap.uk',
        body: { purchaseToken: 'token_abc12345', sku: 'nope', packageName: 'uk.roadtap.game' },
      }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.reason, 'INVALID_SKU');
  });

  it('POST /api/billing/verify renvoie 503 si le secret Play est absent', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/billing/verify', {
        method: 'POST',
        origin: 'https://roadtap.uk',
        body: { purchaseToken: 'token_abc12345', sku: 'supporter_pack', packageName: 'uk.roadtap.game' },
      }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.reason, 'BILLING_UNCONFIGURED');
  });
});
