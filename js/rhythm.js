// v1.3.111 : moteur rythmique BPM — lookup, grille de beats, quantification, état pause/reset.
// Module pur (aucun DOM / WebAudio) pour rester déterministe en replay et testable headless.

import { minPlayableGapPx, peakSpeedFor } from './core.js';

export const AUDIO_OFFSET_MIN_MS = -150;
export const AUDIO_OFFSET_MAX_MS = 150;
export const RHYTHM_REPLAY_FLAG = 1;

const TIER_RANGE = {
  auto: { min: 102, max: 112 },
  permisA: { min: 116, max: 128 },
  pilote: { min: 130, max: 145 },
};

const LEVEL_BPM = {
  1: 102, 2: 104, 3: 107, 4: 109, 5: 112,
  6: 116, 7: 119, 8: 122, 9: 125, 10: 128,
  11: 130, 12: 133, 13: 137, 14: 141, 15: 145,
};

const THEME_NUDGE = {
  autoroute: 0,
  ville: 1,
  desert: -1,
  neige: -2,
  nuit: 2,
  neon: 2,
  sunset: 0,
  halloween: 1,
  noel: -1,
  ete: 1,
  highcontrast: 0,
};

export function clampAudioOffsetMs(ms) {
  const n = Math.round(Number(ms));
  if (!Number.isFinite(n)) return 0;
  return Math.max(AUDIO_OFFSET_MIN_MS, Math.min(AUDIO_OFFSET_MAX_MS, n));
}

export function beatIntervalSec(bpm) {
  const b = Number(bpm);
  if (!Number.isFinite(b) || b <= 0) return 0.5;
  return 60 / b;
}

export function subdivisionFor(mode, speed) {
  const spd = Number.isFinite(speed) && speed > 0 ? speed : 300;
  if (mode === 'pilote') return spd >= 560 ? 4 : 2;
  if (mode === 'permisA') return 2;
  return spd >= 360 ? 2 : 1;
}

export function snapTimeToGrid(timeSec, bpm, subdiv = 1) {
  const t = Number(timeSec);
  const step = beatIntervalSec(bpm) / Math.max(1, Math.floor(Number(subdiv) || 1));
  if (!Number.isFinite(t) || !(step > 0)) return 0;
  return Math.round(t / step) * step;
}

function clampBpm(bpm, mode) {
  const range = TIER_RANGE[mode] || TIER_RANGE.auto;
  const n = Math.round(Number(bpm));
  if (!Number.isFinite(n)) return range.min;
  return Math.max(range.min, Math.min(range.max, n));
}

function themeNudge(theme) {
  const n = THEME_NUDGE[theme];
  return Number.isFinite(n) ? n : 0;
}

export function survivalBpmForDistance(distance, base = 108) {
  const d = Number.isFinite(distance) ? Math.max(0, distance) : 0;
  const b = Number.isFinite(base) ? base : 108;
  const phase = d / 3500;
  const i = Math.floor(phase);
  const frac = phase - i;
  const stepped = Math.min(28, i * 4);
  const next = Math.min(28, stepped + 4);
  return Math.round(b + stepped + (next - stepped) * frac);
}

export function dailyBpmFromSeed(seed, mode = 'auto') {
  const range = TIER_RANGE[mode] || TIER_RANGE.auto;
  const span = range.max - range.min;
  const s = Number(seed) >>> 0;
  return range.min + (s % (span + 1));
}

export function bpmForLevel(level, mode, opts = {}) {
  const lv = level && typeof level === 'object' ? level : {};
  const m = mode || lv.diff || 'auto';
  if (lv.daily || lv.id === 800) {
    const seed = Number.isFinite(Number(lv.seed)) ? Number(lv.seed) : 0;
    return dailyBpmFromSeed(seed, m);
  }
  if (lv.endless || lv.id === 99 || lv.id === 0) {
    const dist = Number.isFinite(opts.distance) ? opts.distance : 0;
    const base = m === 'pilote' ? 130 : m === 'permisA' ? 118 : 108;
    return survivalBpmForDistance(dist, base);
  }
  const id = Math.trunc(Number(lv.id) || 1);
  let bpm = LEVEL_BPM[id];
  if (!Number.isFinite(bpm)) {
    if (lv.weekend || id === 100) bpm = 138;
    else if (lv.weekly || id === 900) bpm = 122;
    else if (lv.special) {
      const payout = Math.trunc(Number(lv.payoutAs) || 8);
      bpm = LEVEL_BPM[payout] || 120;
    } else {
      const range = TIER_RANGE[m] || TIER_RANGE.auto;
      bpm = Math.round((range.min + range.max) / 2);
    }
  }
  return clampBpm(bpm + themeNudge(lv.theme), m === 'auto' || m === 'permisA' || m === 'pilote' ? m : (lv.diff || 'auto'));
}

export function liveBpm(baseBpm, effSpeed, nominalSpeed) {
  const base = Number.isFinite(baseBpm) && baseBpm > 0 ? baseBpm : 108;
  const nom = Number.isFinite(nominalSpeed) && nominalSpeed > 0 ? nominalSpeed : 300;
  const spd = Number.isFinite(effSpeed) && effSpeed > 0 ? effSpeed : nom;
  const scaled = base * (spd / nom);
  return Math.max(60, Math.min(200, scaled));
}

export function rhythmConfig(level, mode, opts = {}) {
  const lv = level && typeof level === 'object' ? level : {};
  const m = mode || lv.diff || 'auto';
  const speed = Number.isFinite(lv.speed) && lv.speed > 0 ? lv.speed : 300;
  const bpm = bpmForLevel(lv, m, opts);
  const subdiv = subdivisionFor(m, speed);
  const peak = peakSpeedFor(lv);
  const minGapPx = minPlayableGapPx(peak);
  return { bpm, subdiv, speed, minGapPx, mode: m };
}

export function quantizePattern(lines, cfg = {}) {
  if (!Array.isArray(lines) || !lines.length) return [];
  const bpm = Number.isFinite(cfg.bpm) && cfg.bpm > 0 ? cfg.bpm : 108;
  const speed = Number.isFinite(cfg.speed) && cfg.speed > 0 ? cfg.speed : 300;
  const subdiv = Math.max(1, Math.floor(Number(cfg.subdiv) || 1));
  const minGapPx = Number.isFinite(cfg.minGapPx) && cfg.minGapPx > 0 ? cfg.minGapPx : 80;
  const firstMin = Number.isFinite(cfg.firstMinDist) ? cfg.firstMinDist : 600;
  const step = beatIntervalSec(bpm) / subdiv;
  const out = [];
  let prevDist = 0;
  for (let i = 0; i < lines.length; i++) {
    const src = lines[i] || {};
    const rawDist = Number(src.dist);
    let t = (Number.isFinite(rawDist) ? rawDist : firstMin) / speed;
    let snapped = snapTimeToGrid(t, bpm, subdiv);
    if (!(snapped > 0)) snapped = step;
    let dist = snapped * speed;
    if (i === 0) {
      dist = Math.max(dist, firstMin);
      snapped = Math.ceil((dist / speed) / step - 1e-9) * step;
      dist = snapped * speed;
    }
    const minNext = prevDist + minGapPx;
    if (dist < minNext) {
      snapped = Math.ceil((minNext / speed) / step - 1e-9) * step;
      dist = snapped * speed;
    }
    prevDist = dist;
    out.push({ ...src, dist });
  }
  return out;
}

export function arrivalOnBeat(dist, speed, bpm, subdiv = 1, epsSec = 0.002) {
  const spd = Number.isFinite(speed) && speed > 0 ? speed : 300;
  const t = (Number(dist) || 0) / spd;
  const snapped = snapTimeToGrid(t, bpm, subdiv);
  return Math.abs(t - snapped) <= epsSec;
}

export function createRhythmState() {
  return {
    bpm: 108,
    subdiv: 1,
    time: 0,
    paused: false,
    running: false,
    fever: false,
    offsetMs: 0,
  };
}

export function resetRhythm(state, cfg = {}) {
  const s = state && typeof state === 'object' ? state : createRhythmState();
  s.bpm = Number.isFinite(cfg.bpm) && cfg.bpm > 0 ? cfg.bpm : 108;
  s.subdiv = Math.max(1, Math.floor(Number(cfg.subdiv) || 1));
  s.time = 0;
  s.paused = false;
  s.running = true;
  s.fever = false;
  s.offsetMs = clampAudioOffsetMs(cfg.offsetMs);
  return s;
}

export function pauseRhythm(state) {
  const s = state && typeof state === 'object' ? state : createRhythmState();
  s.paused = true;
  return s;
}

export function resumeRhythm(state) {
  const s = state && typeof state === 'object' ? state : createRhythmState();
  if (s.running) s.paused = false;
  return s;
}

export function stopRhythm(state) {
  const s = state && typeof state === 'object' ? state : createRhythmState();
  s.running = false;
  s.paused = false;
  s.time = 0;
  s.fever = false;
  return s;
}

export function tickRhythm(state, dt) {
  const s = state && typeof state === 'object' ? state : createRhythmState();
  if (!s.running || s.paused) return s;
  const d = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  s.time += d;
  return s;
}

export function beatPhase(state) {
  const s = state && typeof state === 'object' ? state : createRhythmState();
  if (!s.running) return 0;
  const interval = beatIntervalSec(s.bpm);
  if (!(interval > 0)) return 0;
  const shifted = s.time + (clampAudioOffsetMs(s.offsetMs) / 1000);
  const wrapped = ((shifted % interval) + interval) % interval;
  return wrapped / interval;
}

export function beatPulseAmount(phase, reduced = false) {
  if (reduced) return 0;
  const p = Number.isFinite(phase) ? Math.max(0, Math.min(1, phase)) : 0;
  const dist = Math.min(p, 1 - p);
  return Math.max(0, 1 - dist / 0.12);
}

export function shouldUseRhythmGrid(replay) {
  if (!replay) return true;
  return replay.rhythm === RHYTHM_REPLAY_FLAG || replay.rhythm === true;
}

// v1.3.115 : calibration audio 5 taps — médiane des offsets signés, outliers écartés, clamp ±150 ms.
export const AUDIO_CALIB_BPM = 120;
export const AUDIO_CALIB_TAPS = 5;
export const AUDIO_CALIB_OUTLIER_MS = 90;

export function medianMs(values) {
  const a = Array.isArray(values) ? values.filter((v) => Number.isFinite(v)).slice().sort((x, y) => x - y) : [];
  if (!a.length) return 0;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

export function signedBeatOffsetMs(tapMs, beatTimesMs) {
  const tap = Number(tapMs);
  if (!Number.isFinite(tap) || !Array.isArray(beatTimesMs) || !beatTimesMs.length) return 0;
  let nearest = Number(beatTimesMs[0]);
  let best = Math.abs(tap - nearest);
  for (let i = 1; i < beatTimesMs.length; i++) {
    const b = Number(beatTimesMs[i]);
    if (!Number.isFinite(b)) continue;
    const d = Math.abs(tap - b);
    if (d < best) {
      best = d;
      nearest = b;
    }
  }
  return Number.isFinite(nearest) ? tap - nearest : 0;
}

export function discardCalibOutliers(offsets, maxDev = AUDIO_CALIB_OUTLIER_MS) {
  const src = Array.isArray(offsets) ? offsets.filter((v) => Number.isFinite(v)) : [];
  if (src.length < 3) return src.slice();
  const med = medianMs(src);
  const kept = src.filter((v) => Math.abs(v - med) <= maxDev);
  return kept.length >= 3 ? kept : src.slice();
}

export function calibrateAudioOffsetMs(tapTimesMs, beatTimesMs) {
  const taps = Array.isArray(tapTimesMs) ? tapTimesMs : [];
  const beats = Array.isArray(beatTimesMs) ? beatTimesMs : [];
  if (!taps.length || !beats.length) return 0;
  const offsets = [];
  for (let i = 0; i < taps.length; i++) offsets.push(signedBeatOffsetMs(taps[i], beats));
  return clampAudioOffsetMs(medianMs(discardCalibOutliers(offsets)));
}

export function createAudioCalibSession() {
  return {
    bpm: AUDIO_CALIB_BPM,
    beats: [],
    taps: [],
    done: false,
    offsetMs: 0,
  };
}

export function recordCalibBeat(session, tMs) {
  const s = session && typeof session === 'object' ? session : createAudioCalibSession();
  if (Number.isFinite(Number(tMs))) s.beats.push(Number(tMs));
  return s;
}

export function recordCalibTap(session, tMs) {
  const s = session && typeof session === 'object' ? session : createAudioCalibSession();
  if (s.done || s.taps.length >= AUDIO_CALIB_TAPS) return s;
  if (!Number.isFinite(Number(tMs))) return s;
  s.taps.push(Number(tMs));
  if (s.taps.length >= AUDIO_CALIB_TAPS && s.beats.length) {
    s.offsetMs = calibrateAudioOffsetMs(s.taps, s.beats);
    s.done = true;
  }
  return s;
}

export function formatCalibOffsetFr(ms) {
  const n = clampAudioOffsetMs(ms);
  return `Offset calibré : ${n > 0 ? '+' : ''}${n} ms`;
}
