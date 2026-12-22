export async function generateServiceAccount(email = 'roadtap-worker@example.iam.gserviceaccount.com') {
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey);
  const spki = await crypto.subtle.exportKey('spki', pair.publicKey);
  const pem = (buf, label) => {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = btoa(bin).replace(/(.{64})/g, '$1\n');
    return `-----BEGIN ${label}-----\n${b64}\n-----END ${label}-----\n`;
  };
  return {
    pair,
    privatePem: pem(pkcs8, 'PRIVATE KEY'),
    publicPem: pem(spki, 'PUBLIC KEY'),
    json: {
      type: 'service_account',
      client_email: email,
      private_key: pem(pkcs8, 'PRIVATE KEY'),
      token_uri: 'https://oauth2.googleapis.com/token',
    },
  };
}

export function jsonRequest(url, { method = 'GET', body, origin, headers = {} } = {}) {
  const h = new Headers(headers);
  if (origin) h.set('Origin', origin);
  if (body !== undefined) h.set('Content-Type', 'application/json');
  return new Request(url, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function legitScore(overrides = {}) {
  return {
    uid: 'playerUid1234567890abcd',
    pseudo: 'Pilote',
    mode: 'classic',
    levelId: 3,
    score: 4200,
    perfects: 18,
    goods: 6,
    misses: 1,
    durationMs: 45_000,
    clientVersion: '1.3.107',
    ...overrides,
  };
}

/** Replay codec v1 minimal (en-tête seulement, assez pour le contrôle structurel). */
export function minimalReplayCode() {
  const bytes = new Uint8Array([
    1, // version
    0, 3, // levelId
    0, // mode
    2, // flags completed
    0, 10, // score
    0, 4, // perfects
    0, 4, // combo
    0, 0, 0, 1, // seed
    0, 0, 0x2e, 0xe0, // timeMs
    0, // car empty
    0, // name empty
    0, 0, // tap count
  ]);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
