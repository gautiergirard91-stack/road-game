/**
 * Révocation Sign in with Apple : POST https://appleid.apple.com/auth/revoke
 * client_secret = JWT ES256 signé avec APPLE_SIGNIN_KEY_P8.
 */

import { base64UrlEncode, pemToArrayBuffer, utf8Bytes } from './google-auth.js';

export function appleSignInConfigured(env) {
  return Boolean(
    env
    && env.APPLE_TEAM_ID
    && env.APPLE_KEY_ID
    && env.APPLE_SIGNIN_KEY_P8
    && env.APPLE_CLIENT_ID,
  );
}

function fail(reason, status = 400) {
  return { ok: false, status, reason };
}

async function signEs256Jwt(env, nowMs) {
  const header = { alg: 'ES256', kid: String(env.APPLE_KEY_ID) };
  const iat = Math.floor((nowMs || Date.now()) / 1000);
  const payload = {
    iss: String(env.APPLE_TEAM_ID),
    iat,
    exp: iat + 3600,
    aud: 'https://appleid.apple.com',
    sub: String(env.APPLE_CLIENT_ID),
  };
  const enc = `${base64UrlEncode(utf8Bytes(JSON.stringify(header)))}.${base64UrlEncode(utf8Bytes(JSON.stringify(payload)))}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(env.APPLE_SIGNIN_KEY_P8),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8Bytes(enc));
  return `${enc}.${base64UrlEncode(sig)}`;
}

export async function revokeAppleToken(env, payload, opts = {}) {
  if (!appleSignInConfigured(env)) return fail('APPLE_UNCONFIGURED', 503);
  const token = payload && payload.token ? String(payload.token).trim() : '';
  if (!token) return fail('INVALID_TOKEN');
  const hint = payload.tokenTypeHint === 'refresh_token' ? 'refresh_token' : 'access_token';
  const fetchImpl = opts.fetchImpl || fetch;
  let clientSecret;
  try {
    clientSecret = await signEs256Jwt(env, opts.nowMs);
  } catch {
    return fail('APPLE_KEY_INVALID', 500);
  }
  const body = new URLSearchParams({
    client_id: String(env.APPLE_CLIENT_ID),
    client_secret: clientSecret,
    token,
    token_type_hint: hint,
  });
  const res = await fetchImpl('https://appleid.apple.com/auth/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) return fail('APPLE_REVOKE_FAILED', 502);
  return { ok: true, status: 200, value: { revoked: true } };
}
