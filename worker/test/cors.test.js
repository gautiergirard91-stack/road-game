import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/index.js';
import { isAllowedOrigin } from '../src/cors.js';
import { jsonRequest } from './helpers.js';

describe('CORS allowlist', () => {
  it('autorise roadtap.uk et www en production', () => {
    const env = { ENV: 'production' };
    assert.equal(isAllowedOrigin('https://roadtap.uk', env), true);
    assert.equal(isAllowedOrigin('https://www.roadtap.uk', env), true);
    assert.equal(isAllowedOrigin('capacitor://localhost', env), true);
    assert.equal(isAllowedOrigin('https://localhost', env), true);
    assert.equal(isAllowedOrigin('http://localhost:8080', env), false);
    assert.equal(isAllowedOrigin('https://evil.example', env), false);
  });

  it('autorise localhost / 127.0.0.1 seulement si ENV=dev', () => {
    const env = { ENV: 'dev' };
    assert.equal(isAllowedOrigin('http://localhost:8080', env), true);
    assert.equal(isAllowedOrigin('http://127.0.0.1:4173', env), true);
    assert.equal(isAllowedOrigin('http://localhost', env), true);
    assert.equal(isAllowedOrigin('https://localhost:8080', env), false);
  });

  it('GET /api/health pose ACAO pour une origine autorisée', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/health', { origin: 'https://roadtap.uk' }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://roadtap.uk');
    const body = await res.json();
    assert.deepEqual(body, { ok: true, service: 'roadtap-api', version: '1.3.120' });
  });

  it('refuse le preflight d\'une origine inconnue', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/score', {
        method: 'OPTIONS',
        origin: 'https://evil.example',
      }),
      { ENV: 'production' },
    );
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
  });

  it('accepte le preflight localhost en dev', async () => {
    const res = await handleRequest(
      jsonRequest('https://api.roadtap.uk/api/health', {
        method: 'OPTIONS',
        origin: 'http://localhost:8080',
      }),
      { ENV: 'dev' },
    );
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'http://localhost:8080');
  });
});
