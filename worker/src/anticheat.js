/**
 * Règles déterministes de plausibilité pour POST /api/score.
 * Marge volontairement large (combo max, doubles AV/AR, dépassements, futur Fever)
 * pour ne jamais rejeter un joueur légitime ; bloque les scores impossibles.
 */

export const VALID_MODES = Object.freeze(['classic', 'survival', 'duel', 'norep', 'daily']);

export const LIMITS = Object.freeze({
  PSEUDO_MIN: 1,
  PSEUDO_MAX: 20,
  UID_MAX: 128,
  DURATION_MIN_MS: 2500,
  DURATION_MAX_MS: 3_600_000,
  HIT_MAX: 20_000,
  SCORE_MAX: 1_000_000,
  // PARFAIT combo 40 = 300 pts ; marge Fever / bonus / doubles ≈ 800.
  MAX_SCORE_PER_HIT: 800,
  // ~12 hits/s * 800 avec marge ; 999999 / 3 s est très au-dessus.
  MAX_SCORE_PER_SECOND: 4000,
  // Si aucun compteur de hits : estimation généreuse basée sur la durée.
  MAX_HITS_PER_SECOND: 16,
  REPLAY_MIN_LEN: 16,
  REPLAY_MAX_LEN: 24_000,
  CLIENT_VERSION_MAX: 32,
  LEVEL_ID_MAX: 64,
});

const REPLAY_B64URL_RE = /^[A-Za-z0-9_-]+$/;
const UID_RE = /^[A-Za-z0-9:_-]{1,128}$/;
const LEVEL_ID_RE = /^[A-Za-z0-9:_-]{1,64}$/;

export function sanitizePseudo(raw) {
  if (raw == null) return '';
  let s = String(raw);
  s = s.replace(/[\u0000-\u001F\u007F]/g, '');
  s = s.replace(/[<>"'`\\]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function isNonNegInt(n) {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && Number.isFinite(n);
}

function asInt(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return NaN;
}

function fail(reason, extra = {}) {
  return { ok: false, status: extra.status || 422, reason, ...extra };
}

/**
 * Contrôle structurel optionnel du replayCode (base64url, codec v1 si décodable).
 */
export function checkReplayCode(replayCode) {
  if (replayCode == null || replayCode === '') return { ok: true };
  if (typeof replayCode !== 'string') return fail('INVALID_REPLAY');
  const code = replayCode.trim();
  if (code.length < LIMITS.REPLAY_MIN_LEN || code.length > LIMITS.REPLAY_MAX_LEN) {
    return fail('INVALID_REPLAY');
  }
  if (!REPLAY_B64URL_RE.test(code)) return fail('INVALID_REPLAY');
  try {
    const raw = code.replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw.length % 4 === 0 ? '' : '='.repeat(4 - (raw.length % 4));
    const bin = atob(raw + pad);
    if (bin.length < 8) return fail('INVALID_REPLAY');
    const version = bin.charCodeAt(0);
    if (version !== 1) return fail('INVALID_REPLAY');
  } catch {
    return fail('INVALID_REPLAY');
  }
  return { ok: true, replayCode: code };
}

/**
 * @param {unknown} payload
 * @returns {{ ok: true, value: object } | { ok: false, status: number, reason: string }}
 */
export function validateScorePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return fail('INVALID_PAYLOAD', { status: 400 });
  }

  const uid = payload.uid == null ? '' : String(payload.uid).trim();
  if (!uid || !UID_RE.test(uid)) return fail('INVALID_UID', { status: 400 });

  const pseudo = sanitizePseudo(payload.pseudo);
  if (pseudo.length < LIMITS.PSEUDO_MIN || pseudo.length > LIMITS.PSEUDO_MAX) {
    return fail('INVALID_PSEUDO', { status: 400 });
  }

  const mode = payload.mode == null ? '' : String(payload.mode).trim();
  if (!VALID_MODES.includes(mode)) return fail('INVALID_MODE', { status: 400 });

  let levelId = payload.levelId;
  if (typeof levelId === 'number' && Number.isFinite(levelId)) {
    if (!Number.isInteger(levelId) || levelId < 0 || levelId > 99999) {
      return fail('INVALID_LEVEL', { status: 400 });
    }
  } else if (typeof levelId === 'string' && LEVEL_ID_RE.test(levelId.trim())) {
    levelId = levelId.trim();
  } else {
    return fail('INVALID_LEVEL', { status: 400 });
  }

  const score = asInt(payload.score);
  if (!Number.isInteger(score) || score < 0 || score > LIMITS.SCORE_MAX) {
    return fail(score < 0 ? 'SCORE_NEGATIVE' : 'INVALID_SCORE', { status: score < 0 ? 422 : 400 });
  }

  const perfects = asInt(payload.perfects);
  const goods = asInt(payload.goods);
  const misses = asInt(payload.misses);
  const passables = payload.passables == null ? 0 : asInt(payload.passables);
  if (![perfects, goods, misses, passables].every(isNonNegInt)) {
    return fail('INVALID_HITS', { status: 400 });
  }
  if (perfects > LIMITS.HIT_MAX || goods > LIMITS.HIT_MAX || misses > LIMITS.HIT_MAX || passables > LIMITS.HIT_MAX) {
    return fail('INVALID_HITS', { status: 422 });
  }

  const durationMs = asInt(payload.durationMs);
  if (!Number.isInteger(durationMs)) return fail('INVALID_DURATION', { status: 400 });
  if (durationMs < LIMITS.DURATION_MIN_MS || durationMs > LIMITS.DURATION_MAX_MS) {
    return fail('INVALID_DURATION', { status: 422 });
  }

  const hits = perfects + goods + passables;
  const seconds = durationMs / 1000;
  const maxHitsByTime = Math.ceil(seconds * LIMITS.MAX_HITS_PER_SECOND) + 8;
  if (hits + misses > maxHitsByTime * 2) {
    return fail('TOO_MANY_HITS', { status: 422 });
  }

  if (hits > 0 && score > hits * LIMITS.MAX_SCORE_PER_HIT) {
    return fail('SCORE_TOO_HIGH_PER_HIT', { status: 422 });
  }
  if (hits === 0 && score > 0) {
    const impliedHits = Math.max(1, Math.ceil(seconds * LIMITS.MAX_HITS_PER_SECOND));
    if (score > impliedHits * LIMITS.MAX_SCORE_PER_HIT) {
      return fail('SCORE_TOO_HIGH_PER_HIT', { status: 422 });
    }
  }

  if (score > seconds * LIMITS.MAX_SCORE_PER_SECOND) {
    return fail('SCORE_TOO_HIGH_PER_SECOND', { status: 422 });
  }

  if (payload.replayCode != null && payload.replayCode !== '') {
    const replay = checkReplayCode(payload.replayCode);
    if (!replay.ok) return replay;
  }

  let clientVersion;
  if (payload.clientVersion != null && payload.clientVersion !== '') {
    clientVersion = String(payload.clientVersion).trim().slice(0, LIMITS.CLIENT_VERSION_MAX);
    if (!clientVersion) return fail('INVALID_CLIENT_VERSION', { status: 400 });
  }

  return {
    ok: true,
    value: {
      uid,
      pseudo,
      mode,
      levelId,
      score,
      perfects,
      goods,
      misses,
      passables,
      durationMs,
      hits,
      ...(payload.replayCode ? { replayCode: String(payload.replayCode).trim() } : {}),
      ...(clientVersion ? { clientVersion } : {}),
    },
  };
}
