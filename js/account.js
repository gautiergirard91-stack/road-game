// Suppression de compte (Guideline 5.1.1(v)) : Auth Firebase + nœuds RTDB + localStorage.
import { FIREBASE_DB_URL } from './config.js';
import { appCheckHeader } from './appcheck.js';
import { getAuthToken, setAuthToken, signOutGoogle, deleteFirebaseUser, reauthenticateCurrentUser } from './auth.js';
import * as store from './store.js';
import { clearBlocked } from './moderation.js';
import { isNativeIOS } from './platform.js';

const WORKER_REVOKE = 'https://api.roadtap.uk/api/account/revoke-apple';
const MODES = ['auto', 'permisA', 'pilote'];

function baseUrl() {
  return String(FIREBASE_DB_URL || '').replace(/\/$/, '');
}

async function rtdb(path, { method = 'GET', idToken, body } = {}) {
  const headers = { ...(await appCheckHeader()) };
  if (body != null) headers['Content-Type'] = 'application/json';
  const auth = idToken ? `?auth=${encodeURIComponent(idToken)}` : '';
  const res = await fetch(`${baseUrl()}${path}.json${auth}`, {
    method,
    headers,
    body: body != null ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  return res;
}

async function readJson(path, idToken) {
  const res = await rtdb(path, { idToken });
  if (!res.ok) return null;
  try { return await res.json(); } catch { return null; }
}

async function deletePath(path, idToken) {
  try {
    const res = await rtdb(path, { method: 'DELETE', idToken });
    return res.ok;
  } catch {
    return false;
  }
}

async function deleteOwnedEntries(root, idToken, uid) {
  const data = await readJson(root, idToken);
  if (!data || typeof data !== 'object') return 0;
  let n = 0;
  for (const [id, entry] of Object.entries(data)) {
    if (entry && entry.uid === uid) {
      if (await deletePath(`${root}/${id}`, idToken)) n++;
    }
  }
  return n;
}

export async function deleteCloudData(uid, idToken) {
  if (!uid || !idToken || !FIREBASE_DB_URL) return { ok: false, deleted: 0 };
  let deleted = 0;
  if (await deletePath(`/players/${encodeURIComponent(uid)}`, idToken)) deleted++;

  for (const mode of MODES) {
    deleted += await deleteOwnedEntries(`/scores/${mode}`, idToken, uid);
  }

  const speed = await readJson('/speedrun', idToken);
  if (speed && typeof speed === 'object') {
    for (const levelId of Object.keys(speed)) {
      deleted += await deleteOwnedEntries(`/speedrun/${levelId}`, idToken, uid);
    }
  }

  const seasons = await readJson('/seasons', idToken);
  if (seasons && typeof seasons === 'object') {
    for (const week of Object.keys(seasons)) {
      for (const mode of MODES) {
        deleted += await deleteOwnedEntries(`/seasons/${week}/${mode}`, idToken, uid);
      }
    }
  }

  const daily = await readJson('/dailyLeaderboard', idToken);
  if (daily && typeof daily === 'object') {
    for (const day of Object.keys(daily)) {
      deleted += await deleteOwnedEntries(`/dailyLeaderboard/${day}`, idToken, uid);
    }
  }

  const challenges = await readJson('/challenges', idToken);
  if (challenges && typeof challenges === 'object') {
    for (const day of Object.keys(challenges)) {
      deleted += await deleteOwnedEntries(`/challenges/${day}`, idToken, uid);
    }
  }

  const incoming = await readJson(`/friendRequests/${encodeURIComponent(uid)}`, idToken);
  if (incoming && typeof incoming === 'object') {
    if (await deletePath(`/friendRequests/${encodeURIComponent(uid)}`, idToken)) deleted++;
  }

  // Demandes envoyées : on ne peut pas lister toute la racine friendRequests (lecture fermée).
  // Les demandes sortantes connues localement sont effacées une par une.
  const outgoing = store.getOutgoingFriendRequests() || {};
  for (const toUid of Object.keys(outgoing)) {
    if (await deletePath(`/friendRequests/${encodeURIComponent(toUid)}/${encodeURIComponent(uid)}`, idToken)) deleted++;
  }

  return { ok: true, deleted };
}

export function wipeLocalData() {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('roadtap_')) keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
  clearBlocked();
  try { store.load(); } catch { /* ignore */ }
}

async function revokeAppleIfNeeded(appleToken) {
  if (!appleToken) return { ok: true, skipped: true };
  try {
    const res = await fetch(WORKER_REVOKE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: appleToken, tokenTypeHint: 'access_token' }),
    });
    if (res.status === 503) return { ok: true, skipped: true, reason: 'APPLE_UNCONFIGURED' };
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function deleteAccount({ confirmText } = {}) {
  if (String(confirmText || '').trim().toUpperCase() !== 'SUPPRIMER') {
    return { ok: false, reason: 'confirm' };
  }
  const uid = store.get().uid;
  let idToken = getAuthToken();
  const appleToken = store.get().appleAuthToken || '';

  if (uid && idToken) {
    try {
      await deleteCloudData(uid, idToken);
    } catch {
      /* on continue : l'utilisateur Auth doit quand même pouvoir partir */
    }
    if (isNativeIOS() || appleToken) {
      await revokeAppleIfNeeded(appleToken);
    }
    try {
      await deleteFirebaseUser();
    } catch (e) {
      const code = e && (e.code || e.message || '');
      if (String(code).includes('requires-recent-login')) {
        try {
          const sess = await reauthenticateCurrentUser();
          if (sess && sess.idToken) {
            idToken = sess.idToken;
            setAuthToken(idToken);
            await deleteCloudData(uid, idToken);
            await deleteFirebaseUser();
          } else {
            return { ok: false, reason: 'reauth' };
          }
        } catch {
          return { ok: false, reason: 'reauth' };
        }
      } else {
        return { ok: false, reason: 'auth', message: String((e && e.message) || e) };
      }
    }
  }

  signOutGoogle();
  setAuthToken(null);
  wipeLocalData();
  return { ok: true };
}
