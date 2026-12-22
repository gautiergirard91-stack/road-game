/**
 * Signature JWT RS256 via Web Crypto uniquement (zéro dépendance).
 * Utilisé pour OAuth2 Google (compte de service) → Firebase RTDB et Play Developer API.
 */

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const tokenCache = new Map();

export function utf8Bytes(str) {
  return new TextEncoder().encode(String(str));
}

export function base64UrlEncode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  const b64 = btoa(bin);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlDecodeToBytes(str) {
  const raw = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = raw.length % 4 === 0 ? '' : '='.repeat(4 - (raw.length % 4));
  const bin = atob(raw + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function pemToArrayBuffer(pem) {
  const cleaned = String(pem || '')
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, '')
    .replace(/-----END [A-Z0-9 ]+-----/g, '')
    .replace(/\s+/g, '');
  if (!cleaned) throw new Error('PEM vide');
  const bin = atob(cleaned);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

export function parseServiceAccount(raw) {
  if (!raw) return null;
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object') return null;
  const email = obj.client_email;
  const key = obj.private_key;
  if (!email || !key) return null;
  return {
    client_email: String(email),
    private_key: String(key),
    token_uri: obj.token_uri ? String(obj.token_uri) : TOKEN_URL,
  };
}

async function importPkcs8PrivateKey(pem) {
  return crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(pem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

/**
 * Signe un JWT compact header.payload.signature (RS256).
 * @param {Record<string, unknown>} claims
 * @param {string} privateKeyPem
 */
export async function signJwtRs256(claims, privateKeyPem, header = { alg: 'RS256', typ: 'JWT' }) {
  const encodedHeader = base64UrlEncode(utf8Bytes(JSON.stringify(header)));
  const encodedPayload = base64UrlEncode(utf8Bytes(JSON.stringify(claims)));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const key = await importPkcs8PrivateKey(privateKeyPem);
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    utf8Bytes(signingInput),
  );
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export function decodeJwtPart(part) {
  const bytes = base64UrlDecodeToBytes(part);
  return JSON.parse(new TextDecoder().decode(bytes));
}

/**
 * Échange un JWT compte de service contre un access_token OAuth2.
 * @param {object} serviceAccount
 * @param {string} scope
 * @param {{ fetchImpl?: typeof fetch, nowMs?: number }} [opts]
 */
export async function getGoogleAccessToken(serviceAccount, scope, opts = {}) {
  const sa = parseServiceAccount(serviceAccount);
  if (!sa) throw new Error('Compte de service Google invalide');
  const fetchImpl = opts.fetchImpl || fetch;
  const nowMs = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
  const cacheKey = `${sa.client_email}|${scope}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > nowMs + 60_000) return cached.token;

  const iat = Math.floor(nowMs / 1000);
  const assertion = await signJwtRs256(
    {
      iss: sa.client_email,
      scope,
      aud: sa.token_uri || TOKEN_URL,
      iat,
      exp: iat + 3600,
    },
    sa.private_key,
  );

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });
  const res = await fetchImpl(sa.token_uri || TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    const err = new Error('oauth_token_exchange_failed');
    err.status = res.status;
    err.details = json;
    throw err;
  }
  const expiresIn = Number(json.expires_in) || 3600;
  tokenCache.set(cacheKey, {
    token: json.access_token,
    expiresAt: nowMs + expiresIn * 1000,
  });
  return json.access_token;
}

export function clearGoogleTokenCache() {
  tokenCache.clear();
}

export const GOOGLE_TOKEN_URL = TOKEN_URL;
