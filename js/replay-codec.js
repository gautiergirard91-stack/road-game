// v1.3.106 : payload compact base64url pour les liens de replay partageables.
// Autonome, déterministe, sans dépendance — jouable dès l’ouverture de ?replay=…

export const REPLAY_CODEC_VERSION = 1;
export const REPLAY_URL_SOFT_LIMIT = 1800;

const MODE_TO_ID = { auto: 0, permisA: 1, pilote: 2 };
const ID_TO_MODE = ['auto', 'permisA', 'pilote'];

const TYPE_TAP_REAR = 0;
const TYPE_TAP_FRONT = 1;
const TYPE_MISS_REAR = 2;
const TYPE_MISS_FRONT = 3;
const TYPE_LANE_LEFT = 4;
const TYPE_LANE_RIGHT = 5;
const TYPE_CONTINUE = 6;
const TYPE_CW_REAR = 7;
const TYPE_CW_FRONT = 8;
const TYPE_BANK = 9; // v1.3.120 : encaissement de combo

const te = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const td = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

function utf8Encode(str) {
  if (te) return te.encode(str);
  const out = [];
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 128) out.push(c);
    else if (c < 2048) out.push(192 | (c >> 6), 128 | (c & 63));
    else out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
  }
  return Uint8Array.from(out);
}

function utf8Decode(bytes) {
  if (td) return td.decode(bytes);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

function clampInt(v, min, max, fallback = 0) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function writeU8(buf, v) { buf.push(v & 255); }
function writeU16(buf, v) { buf.push((v >>> 8) & 255, v & 255); }
function writeU32(buf, v) {
  const n = v >>> 0;
  buf.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
}
function writeVarint(buf, v) {
  let n = Math.max(0, v >>> 0);
  while (n >= 0x80) {
    buf.push((n & 0x7f) | 0x80);
    n >>>= 7;
  }
  buf.push(n);
}
function writeStr(buf, str, maxLen) {
  const raw = utf8Encode(String(str || '').slice(0, maxLen));
  writeU8(buf, raw.length);
  for (let i = 0; i < raw.length; i++) buf.push(raw[i]);
}

function readState(bytes) {
  return { b: bytes, i: 0 };
}
function need(st, n) {
  if (st.i + n > st.b.length) throw new Error('truncated');
}
function readU8(st) { need(st, 1); return st.b[st.i++]; }
function readU16(st) { need(st, 2); const v = (st.b[st.i] << 8) | st.b[st.i + 1]; st.i += 2; return v; }
function readU32(st) {
  need(st, 4);
  const v = ((st.b[st.i] << 24) | (st.b[st.i + 1] << 16) | (st.b[st.i + 2] << 8) | st.b[st.i + 3]) >>> 0;
  st.i += 4;
  return v;
}
function readVarint(st) {
  let n = 0;
  let shift = 0;
  for (let k = 0; k < 5; k++) {
    const b = readU8(st);
    n |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) return n >>> 0;
    shift += 7;
  }
  throw new Error('varint');
}
function readStr(st, maxLen) {
  const len = readU8(st);
  if (len > maxLen) throw new Error('strlen');
  need(st, len);
  const slice = st.b.subarray(st.i, st.i + len);
  st.i += len;
  return utf8Decode(slice);
}

export function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === 'function'
    ? btoa(bin)
    : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromBase64Url(str) {
  const raw = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = raw.length % 4 === 0 ? '' : '='.repeat(4 - (raw.length % 4));
  const b64 = raw + pad;
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

function eventTypeOf(tp) {
  if (!tp || typeof tp !== 'object') return TYPE_TAP_REAR;
  if (tp.lane === 'left' || tp.a === 'laneL') return TYPE_LANE_LEFT;
  if (tp.lane === 'right' || tp.a === 'laneR') return TYPE_LANE_RIGHT;
  if (tp.cont || tp.a === 'continue') return TYPE_CONTINUE;
  if (tp.bank || tp.a === 'bank') return TYPE_BANK;
  const front = tp.a === 'front';
  if (tp.miss) return front ? TYPE_MISS_FRONT : TYPE_MISS_REAR;
  if (tp.cw) return front ? TYPE_CW_FRONT : TYPE_CW_REAR;
  return front ? TYPE_TAP_FRONT : TYPE_TAP_REAR;
}

function tapFromType(type, t, x, y) {
  const pos = (x != null && y != null) ? { x, y } : {};
  if (type === TYPE_LANE_LEFT) return { a: 'laneL', lane: 'left', t };
  if (type === TYPE_LANE_RIGHT) return { a: 'laneR', lane: 'right', t };
  if (type === TYPE_CONTINUE) return { a: 'continue', cont: 1, t };
  if (type === TYPE_BANK) return { a: 'bank', bank: 1, t };
  if (type === TYPE_MISS_FRONT) return { a: 'front', miss: 1, t, ...pos };
  if (type === TYPE_MISS_REAR) return { a: 'rear', miss: 1, t, ...pos };
  if (type === TYPE_CW_FRONT) return { a: 'front', cw: 1, t, ...pos };
  if (type === TYPE_CW_REAR) return { a: 'rear', cw: 1, t, ...pos };
  if (type === TYPE_TAP_FRONT) return { a: 'front', t, ...pos };
  return { a: 'rear', t, ...pos };
}

function isTapLike(type) {
  return type <= TYPE_MISS_FRONT || type === TYPE_CW_REAR || type === TYPE_CW_FRONT;
}

export function encodeReplay(run) {
  if (!run || !Array.isArray(run.taps)) throw new Error('replay vide');
  const taps = run.taps.filter((t) => t && typeof t === 'object' && Number.isFinite(Number(t.t))).slice(0, 8000);
  const hasXY = taps.some((t) => Number.isFinite(t.x) && Number.isFinite(t.y));
  const buf = [];
  writeU8(buf, REPLAY_CODEC_VERSION);
  writeU16(buf, clampInt(run.levelId, 0, 65535, 1));
  writeU8(buf, MODE_TO_ID[run.mode] ?? 0);
  writeU8(buf, (hasXY ? 1 : 0) | (run.completed ? 2 : 0) | (run.rhythm === 1 || run.rhythm === true ? 4 : 0));
  writeU16(buf, clampInt(run.score, 0, 65535));
  writeU16(buf, clampInt(run.perfectCount ?? run.perfects, 0, 65535));
  writeU16(buf, clampInt(run.comboMax ?? run.bestCombo, 0, 65535));
  writeU32(buf, clampInt(run.seed, 0, 0xffffffff));
  writeU32(buf, clampInt(run.timeMs, 0, 0xffffffff));
  writeStr(buf, run.carId || run.skinId || 'default', 24);
  writeStr(buf, run.playerName || run.pseudo || 'Pilote', 16);
  writeU16(buf, taps.length);
  let prevT = 0;
  for (const tp of taps) {
    const t = clampInt(tp.t, 0, 0xffffffff);
    const dt = Math.max(0, t - prevT);
    prevT = t;
    writeVarint(buf, dt);
    const type = eventTypeOf(tp);
    writeU8(buf, type);
    if (hasXY && isTapLike(type)) {
      writeU8(buf, clampInt((Number(tp.x) || 0) * 255, 0, 255));
      writeU8(buf, clampInt((Number(tp.y) || 0) * 255, 0, 255));
    }
  }
  return toBase64Url(Uint8Array.from(buf));
}

export function decodeReplay(payload) {
  try {
    const cleaned = extractPayload(payload);
    if (!cleaned) return { ok: false, error: 'empty' };
    const bytes = fromBase64Url(cleaned);
    if (!bytes.length) return { ok: false, error: 'empty' };
    const st = readState(bytes);
    const version = readU8(st);
    if (version !== REPLAY_CODEC_VERSION) return { ok: false, error: 'version' };
    const levelId = readU16(st);
    const mode = ID_TO_MODE[readU8(st)] || 'auto';
    const flags = readU8(st);
    const hasXY = !!(flags & 1);
    const completed = !!(flags & 2);
    const rhythm = (flags & 4) ? 1 : 0;
    const score = readU16(st);
    const perfectCount = readU16(st);
    const comboMax = readU16(st);
    const seed = readU32(st);
    const timeMs = readU32(st);
    const carId = readStr(st, 24) || 'default';
    const playerName = readStr(st, 16) || 'Pilote';
    const count = readU16(st);
    if (count > 8000) return { ok: false, error: 'count' };
    const taps = [];
    let t = 0;
    for (let i = 0; i < count; i++) {
      t += readVarint(st);
      const type = readU8(st);
      if (type > TYPE_BANK) return { ok: false, error: 'type' };
      let x;
      let y;
      if (hasXY && isTapLike(type)) {
        x = readU8(st) / 255;
        y = readU8(st) / 255;
      }
      taps.push(tapFromType(type, t, x, y));
    }
    if (st.i !== bytes.length) return { ok: false, error: 'extra' };
    return {
      ok: true,
      replay: {
        version,
        levelId,
        mode,
        completed,
        rhythm,
        score,
        perfectCount,
        comboMax,
        seed,
        timeMs,
        carId,
        playerName,
        taps,
      },
    };
  } catch {
    return { ok: false, error: 'corrupt' };
  }
}

function payloadFromParams(searchParams, hash) {
  const challengeQ = searchParams.get('challenge');
  if (challengeQ) return { payload: challengeQ.trim(), kind: 'challenge', source: 'query' };
  const replayQ = searchParams.get('replay');
  if (replayQ) return { payload: replayQ.trim(), kind: 'replay', source: 'query' };
  const h = String(hash || '').replace(/^#/, '');
  if (h.startsWith('challenge=')) return { payload: h.slice(10).trim(), kind: 'challenge', source: 'hash' };
  if (h.startsWith('replay=')) return { payload: h.slice(7).trim(), kind: 'replay', source: 'hash' };
  return null;
}

export function extractPayload(input) {
  const s = String(input || '').trim();
  if (!s) return '';
  try {
    if (s.includes('replay=') || s.includes('challenge=')) {
      const u = s.includes('://') ? new URL(s) : new URL(s, 'https://roadtap.uk/');
      const found = payloadFromParams(u.searchParams, u.hash);
      if (found && found.payload) return found.payload;
    }
  } catch { /* brut */ }
  if (s.startsWith('#challenge=')) return s.slice(11).trim();
  if (s.startsWith('challenge=')) return s.slice(10).trim();
  if (s.startsWith('#replay=')) return s.slice(8).trim();
  if (s.startsWith('replay=')) return s.slice(7).trim();
  return s.replace(/\s+/g, '');
}

export function readReplayFromLocation(loc = typeof location !== 'undefined' ? location : null) {
  if (!loc) return { present: false };
  try {
    const found = payloadFromParams(new URLSearchParams(loc.search || ''), loc.hash);
    if (found) return { present: true, payload: found.payload, source: found.source, kind: found.kind };
    return { present: false };
  } catch {
    return { present: true, payload: '', source: 'query', kind: 'replay' };
  }
}

export function buildReplayUrl(payload, origin) {
  const base = String(origin || 'https://roadtap.uk').replace(/\/$/, '');
  const encoded = encodeURIComponent(payload);
  if (payload.length <= REPLAY_URL_SOFT_LIMIT) return `${base}/?replay=${encoded}`;
  return `${base}/#replay=${encoded}`;
}

export function buildChallengeUrl(payload, origin) {
  const base = String(origin || 'https://roadtap.uk').replace(/\/$/, '');
  const encoded = encodeURIComponent(payload);
  if (payload.length <= REPLAY_URL_SOFT_LIMIT) return `${base}/?challenge=${encoded}`;
  return `${base}/#challenge=${encoded}`;
}

export function runToSharePayload(run) {
  return encodeReplay({
    levelId: run.levelId,
    mode: run.mode,
    score: run.score,
    perfectCount: run.perfectCount ?? run.perfects ?? 0,
    comboMax: run.comboMax ?? run.bestCombo ?? 0,
    seed: run.seed,
    timeMs: run.timeMs,
    carId: run.carId || run.skinId || 'default',
    playerName: run.playerName || run.pseudo || 'Pilote',
    completed: !!run.completed,
    rhythm: run.rhythm === 1 || run.rhythm === true ? 1 : 0,
    taps: run.taps || [],
  });
}
