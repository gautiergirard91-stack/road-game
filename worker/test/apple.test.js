import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/index.js';
import { jsonRequest } from './helpers.js';
import { decodeJwsPayload, validateApplePayload } from '../src/apple-billing.js';
import { appleSignInConfigured } from '../src/apple-revoke.js';

function fakeJws(payload) {
  const enc = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${enc({ alg: 'ES256', kid: 'TEST' })}.${enc(payload)}.sig`;
}

describe('Apple billing + revoke stubs', () => {
  it('verify-apple sans secrets : 503 APPLE_UNCONFIGURED', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/billing/verify-apple', {
        method: 'POST',
        origin: 'https://roadtap.uk',
        body: {
          sku: 'supporter_pack',
          bundleId: 'uk.roadtap.game',
          signedTransaction: fakeJws({ productId: 'supporter_pack', bundleId: 'uk.roadtap.game' }),
        },
      }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.reason, 'APPLE_UNCONFIGURED');
  });

  it('verify-apple refuse un SKU inconnu', () => {
    const r = validateApplePayload({
      sku: 'pay_to_win',
      signedTransaction: fakeJws({ productId: 'x' }),
    });
    assert.equal(r.reason, 'INVALID_SKU');
  });

  it('décode un JWS à 3 segments', () => {
    const jws = fakeJws({ productId: 'pack_trails_neon', bundleId: 'uk.roadtap.game' });
    const d = decodeJwsPayload(jws);
    assert.equal(d.payload.productId, 'pack_trails_neon');
  });

  it('revoke-apple sans secrets : 503', async () => {
    assert.equal(appleSignInConfigured({}), false);
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/account/revoke-apple', {
        method: 'POST',
        origin: 'https://roadtap.uk',
        body: { token: 'apple-token-value' },
      }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.reason, 'APPLE_UNCONFIGURED');
  });
});
