// v1.3.108 : Mode Fever — jauge 0..100, déclenchement à 100 %, drain 7,5 s, bonus ×1.5.
// Module pur (aucun DOM / WebAudio) pour rester déterministe en replay.

export const FEVER_MAX = 100;
export const FEVER_DURATION_MS = 7500;
export const FEVER_MULT = 1.5;
export const FEVER_GAIN_PERFECT = 14;
export const FEVER_GAIN_GOOD = 4;
export const FEVER_DECAY_MISS = 18;

export function createFever() {
  return { gauge: 0, active: false, remainingMs: 0, justTriggered: false, durationMs: FEVER_DURATION_MS };
}

export function resetFever(state) {
  const s = state && typeof state === 'object' ? state : createFever();
  s.gauge = 0;
  s.active = false;
  s.remainingMs = 0;
  s.justTriggered = false;
  if (!Number.isFinite(s.durationMs) || s.durationMs <= 0) s.durationMs = FEVER_DURATION_MS;
  return s;
}

export function feverMultiplier(state) {
  return state && state.active ? FEVER_MULT : 1;
}

export function applyFeverScore(basePts, state) {
  const pts = Number.isFinite(basePts) ? basePts : 0;
  return Math.round(pts * feverMultiplier(state));
}

function clampGauge(v) {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(FEVER_MAX, v));
}

export function applyFeverEvent(state, kind) {
  const s = state && typeof state === 'object' ? state : createFever();
  s.justTriggered = false;
  if (s.active) return s; // pendant le Fever, la jauge ne se recharge pas : elle drainera
  let delta = 0;
  if (kind === 'perfect') delta = FEVER_GAIN_PERFECT;
  else if (kind === 'good') delta = FEVER_GAIN_GOOD;
  else if (kind === 'miss') delta = -FEVER_DECAY_MISS;
  s.gauge = clampGauge(s.gauge + delta);
  if (s.gauge >= FEVER_MAX) {
    s.gauge = FEVER_MAX;
    s.active = true;
    s.remainingMs = Number.isFinite(s.durationMs) && s.durationMs > 0 ? s.durationMs : FEVER_DURATION_MS;
    s.justTriggered = true;
  }
  return s;
}

export function tickFever(state, dtMs) {
  const s = state && typeof state === 'object' ? state : createFever();
  s.justTriggered = false;
  if (!s.active) return s;
  const dt = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  s.remainingMs = Math.max(0, s.remainingMs - dt);
  const dur = Number.isFinite(s.durationMs) && s.durationMs > 0 ? s.durationMs : FEVER_DURATION_MS;
  s.gauge = clampGauge((s.remainingMs / dur) * FEVER_MAX);
  if (s.remainingMs <= 0) {
    s.active = false;
    s.gauge = 0;
    s.remainingMs = 0;
  }
  return s;
}
