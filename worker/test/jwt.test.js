import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  signJwtRs256,
  decodeJwtPart,
  parseServiceAccount,
  getGoogleAccessToken,
  clearGoogleTokenCache,
  base64UrlDecodeToBytes,
} from '../src/google-auth.js';
import { generateServiceAccount } from './helpers.js';

describe('JWT RS256 (Web Crypto)', () => {
  beforeEach(() => clearGoogleTokenCache());

  it('produit un JWT compact header.payload.signature avec alg RS256', async () => {
    const sa = await generateServiceAccount();
    const jwt = await signJwtRs256(
      { iss: sa.json.client_email, aud: 'https://oauth2.googleapis.com/token', iat: 1, exp: 2 },
      sa.privatePem,
    );
    const parts = jwt.split('.');
    assert.equal(parts.length, 3);
    assert.ok(parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p)));
    const header = decodeJwtPart(parts[0]);
    const payload = decodeJwtPart(parts[1]);
    assert.equal(header.alg, 'RS256');
    assert.equal(header.typ, 'JWT');
    assert.equal(payload.iss, sa.json.client_email);
    assert.ok(base64UrlDecodeToBytes(parts[2]).length >= 256);
  });

  it('la signature se vérifie avec la clé publique', async () => {
    const sa = await generateServiceAccount();
    const jwt = await signJwtRs256({ sub: 'roadtap', iat: 10, exp: 20 }, sa.privatePem);
    const [h, p, s] = jwt.split('.');
    const key = await crypto.subtle.importKey(
      'spki',
      await crypto.subtle.exportKey('spki', sa.pair.publicKey),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      base64UrlDecodeToBytes(s),
      new TextEncoder().encode(`${h}.${p}`),
    );
    assert.equal(ok, true);
  });

  it('parseServiceAccount refuse un JSON incomplet', () => {
    assert.equal(parseServiceAccount('{}'), null);
    assert.equal(parseServiceAccount('not-json'), null);
  });

  it('échange le JWT contre un access_token via fetch mocké', async () => {
    const sa = await generateServiceAccount();
    let seenAssertion = '';
    const fetchImpl = async (url, init) => {
      assert.equal(String(url), 'https://oauth2.googleapis.com/token');
      const params = new URLSearchParams(init.body);
      assert.equal(params.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer');
      seenAssertion = params.get('assertion');
      return new Response(JSON.stringify({ access_token: 'tok_test', expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    const token = await getGoogleAccessToken(sa.json, 'https://www.googleapis.com/auth/androidpublisher', {
      fetchImpl,
      nowMs: 1_700_000_000_000,
    });
    assert.equal(token, 'tok_test');
    assert.equal(seenAssertion.split('.').length, 3);
    const header = decodeJwtPart(seenAssertion.split('.')[0]);
    assert.equal(header.alg, 'RS256');
  });
});
