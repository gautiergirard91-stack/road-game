/**
 * Écriture des scores vérifiés dans Firebase RTDB (europe-west1)
 * via OAuth2 compte de service (Web Crypto RS256).
 *
 * Nœud dédié /verifiedScores/<mode> pour ne pas entrer en collision
 * avec les écritures client actuelles /scores/<auto|permisA|pilote>.
 */

import { getGoogleAccessToken, parseServiceAccount } from './google-auth.js';

export const FIREBASE_SCOPES = [
  'https://www.googleapis.com/auth/firebase.database',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

export function firebaseConfigured(env) {
  return Boolean(env && env.FIREBASE_DB_URL && parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT_JSON));
}

export function verifiedScorePath(mode) {
  return `verifiedScores/${encodeURIComponent(String(mode))}`;
}

/**
 * @param {object} env
 * @param {object} entry score déjà validé
 * @param {{ fetchImpl?: typeof fetch, nowMs?: number }} [opts]
 */
export async function writeVerifiedScore(env, entry, opts = {}) {
  if (!firebaseConfigured(env)) {
    return { persisted: false, reason: 'FIREBASE_UNCONFIGURED' };
  }
  const fetchImpl = opts.fetchImpl || fetch;
  const sa = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const token = await getGoogleAccessToken(sa, FIREBASE_SCOPES, {
    fetchImpl,
    nowMs: opts.nowMs,
  });
  const base = String(env.FIREBASE_DB_URL).replace(/\/$/, '');
  const url = `${base}/${verifiedScorePath(entry.mode)}.json`;
  const body = {
    uid: entry.uid,
    pseudo: entry.pseudo,
    mode: entry.mode,
    levelId: entry.levelId,
    score: entry.score,
    perfects: entry.perfects,
    goods: entry.goods,
    misses: entry.misses,
    durationMs: entry.durationMs,
    date: Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now(),
    verified: true,
    ...(entry.clientVersion ? { clientVersion: entry.clientVersion } : {}),
    ...(entry.replayCode ? { replayCode: entry.replayCode } : {}),
  };
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = new Error('FIREBASE_WRITE_FAILED');
    err.status = res.status;
    throw err;
  }
  const json = await res.json().catch(() => ({}));
  return { persisted: true, name: json && json.name ? json.name : null };
}
