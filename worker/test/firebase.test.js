import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { writeVerifiedScore } from '../src/firebase.js';
import { handleRequest } from '../src/index.js';
import { clearGoogleTokenCache } from '../src/google-auth.js';
import { resetRateLimitMemory } from '../src/rate-limit.js';
import { generateServiceAccount, jsonRequest, legitScore } from './helpers.js';

describe('Firebase RTDB write', () => {
  beforeEach(() => {
    clearGoogleTokenCache();
    resetRateLimitMemory();
  });

  it('POST un score vérifié avec Bearer OAuth2', async () => {
    const sa = await generateServiceAccount('firebase@example.iam.gserviceaccount.com');
    const calls = [];
    const fetchImpl = async (url, init = {}) => {
      calls.push({ url: String(url), init });
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'fb_tok', expires_in: 3600 }), { status: 200 });
      }
      return new Response(JSON.stringify({ name: '-Nverified1' }), { status: 200 });
    };
    const env = {
      FIREBASE_DB_URL: 'https://realtime-database-5fd49-default-rtdb.europe-west1.firebasedatabase.app',
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(sa.json),
    };
    const written = await writeVerifiedScore(env, legitScore(), { fetchImpl, nowMs: 42 });
    assert.equal(written.persisted, true);
    assert.equal(written.name, '-Nverified1');
    const post = calls.find((c) => c.url.includes('/verifiedScores/classic.json'));
    assert.ok(post);
    assert.equal(post.init.headers.Authorization, 'Bearer fb_tok');
    const body = JSON.parse(post.init.body);
    assert.equal(body.verified, true);
    assert.equal(body.score, 4200);
  });

  it('POST /api/score persiste quand les secrets Firebase sont présents', async () => {
    const sa = await generateServiceAccount('firebase@example.iam.gserviceaccount.com');
    const fetchImpl = async (url) => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'fb_tok', expires_in: 3600 }), { status: 200 });
      }
      return new Response(JSON.stringify({ name: '-Nabc' }), { status: 200 });
    };
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/score', {
        method: 'POST',
        origin: 'https://roadtap.uk',
        body: legitScore({ uid: 'firebasePersistUid01' }),
      }),
      {
        ENV: 'production',
        FIREBASE_DB_URL: 'https://realtime-database-5fd49-default-rtdb.europe-west1.firebasedatabase.app',
        FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(sa.json),
      },
      {},
      { fetchImpl },
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.persisted, true);
    assert.equal(body.firebaseId, '-Nabc');
  });
});
