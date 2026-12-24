import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest, SERVICE_NAME, SERVICE_VERSION } from '../src/index.js';
import { jsonRequest, legitScore } from './helpers.js';

describe('health + dégradation sans secrets', () => {
  it('GET /health renvoie le contrat production', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/health', { origin: 'https://roadtap.uk' }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://roadtap.uk');
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    const body = await res.json();
    assert.deepEqual(body, { ok: true, service: SERVICE_NAME, version: SERVICE_VERSION });
    assert.equal(SERVICE_VERSION, '1.3.118');
  });

  it('GET /api/health reste un alias', async () => {
    const res = await handleRequest(jsonRequest('https://api.roadtap.uk/api/health'), { ENV: 'production' });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, 'roadtap-api');
  });

  it('POST /api/score sans secret Firebase : accepté, persisted false', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/score', {
        method: 'POST',
        origin: 'https://roadtap.uk',
        body: legitScore(),
      }),
      { ENV: 'production', FIREBASE_DB_URL: 'https://realtime-database-5fd49-default-rtdb.europe-west1.firebasedatabase.app' },
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.accepted, true);
    assert.equal(body.persisted, false);
  });

  it('POST /api/billing/verify sans secret Play : 503 BILLING_UNCONFIGURED', async () => {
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
