// v1.3.120 : mécaniques de rétention « encore une partie ».
// Module pur (aucun DOM) : So Close, encaissement de combo, modificateurs,
// coffres, dépassement serré, retry instantané, courbe de tension.

import { hashString, mulberry32 } from './core.js';

export const BANK_COMBO_MIN = 10;
export const BANK_POINTS_PER_COMBO = 12;
export const CLOSE_CALL_MS = 22;
export const CLOSE_CALL_BONUS = 18;
export const CLOSE_CALL_GRACE_S = 0.38;
export const SO_CLOSE_RATIO = 0.85;
export const CHEST_PITY_RUNS = 7;
export const CHEST_BASE_CHANCE = 0.22;
export const CHEST_JACKPOT_CHANCE = 0.05;
export const OVER_SHOW_DELAY_MS = 0;
export const PACING_FLAG = 1;

export const MODIFIER_POOL = [
  { id: 'perfect15', name: 'Fenêtre PARFAIT +15 %', desc: 'La zone PARFAIT est un peu plus large.', scoreAffecting: true },
  { id: 'coins2', name: 'Pièces ×2', desc: 'Les pièces de cette course sont doublées.', scoreAffecting: false },
  { id: 'fever3', name: 'Fever +3 s', desc: 'Le Mode Fever dure 3 secondes de plus.', scoreAffecting: true },
  { id: 'combo5', name: 'Combo démarre à 5', desc: 'Tu commences déjà à COMBO x5.', scoreAffecting: true },
  { id: 'forgive1', name: '1 erreur pardonnée', desc: 'Un raté de plus avant la fin de course.', scoreAffecting: true },
  { id: 'bank25', name: 'Encaissement +25 %', desc: 'Le bonus d’encaissement du combo est majoré.', scoreAffecting: true },
  { id: 'close30', name: 'Serré +30 %', desc: 'Le bonus de timing serré rapporte plus.', scoreAffecting: true },
  { id: 'calmtraffic', name: 'Trafic plus calme', desc: 'Un peu moins de voitures, même exigence de timing.', scoreAffecting: false },
];

export function soCloseProgress(score, personalBest) {
  const s = Math.max(0, Math.floor(Number(score) || 0));
  const pb = Math.max(0, Math.floor(Number(personalBest) || 0));
  if (pb <= 0) {
    return { hidden: true, firstRun: true, ratio: 0, pct: 0, score: s, pb: 0, beat: false, close: false, label: '', hint: '' };
  }
  const ratio = s / pb;
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  const beat = s > pb;
  const close = !beat && ratio >= SO_CLOSE_RATIO;
  return {
    hidden: false,
    firstRun: false,
    ratio,
    pct,
    score: s,
    pb,
    beat,
    close,
    label: `${pct} % de ton record`,
    hint: close ? 'Si près ! Encore une ?' : '',
    goalLabel: `Record ${pb}`,
  };
}

export function bankBonus(combo, opts = {}) {
  const c = Math.max(0, Math.floor(Number(combo) || 0));
  if (c < BANK_COMBO_MIN) return 0;
  const mul = Number.isFinite(opts.mul) && opts.mul > 0 ? opts.mul : 1;
  return Math.round(c * BANK_POINTS_PER_COMBO * mul);
}

export function canBankCombo(combo, enabled = true) {
  return !!enabled && Math.floor(Number(combo) || 0) >= BANK_COMBO_MIN;
}

export function applyBank(state, opts = {}) {
  const s = state && typeof state === 'object' ? state : { combo: 0, score: 0, banked: 0 };
  const combo = Math.max(0, Math.floor(Number(s.combo) || 0));
  if (!canBankCombo(combo, opts.enabled !== false)) {
    return { ok: false, bonus: 0, combo, score: Math.max(0, Math.floor(Number(s.score) || 0)) };
  }
  const bonus = bankBonus(combo, opts);
  s.combo = 0;
  s.score = Math.max(0, Math.floor(Number(s.score) || 0)) + bonus;
  s.banked = Math.max(0, Math.floor(Number(s.banked) || 0)) + bonus;
  s.atRisk = 0;
  return { ok: true, bonus, combo: 0, score: s.score };
}

export function loseUnbankedOnMiss(state) {
  const s = state && typeof state === 'object' ? state : { combo: 0, atRisk: 0 };
  const lost = bankBonus(s.combo, { mul: s.bankMul });
  s.combo = 0;
  s.atRisk = 0;
  s.lostBank = lost;
  return lost;
}

export function atRiskBonus(combo, opts = {}) {
  return canBankCombo(combo, opts.enabled !== false) ? bankBonus(combo, opts) : 0;
}

export function findModifier(id) {
  return MODIFIER_POOL.find((m) => m.id === id) || null;
}

export function dailyModifierSeed(dateKey) {
  const key = typeof dateKey === 'string' && dateKey ? dateKey : '1970-01-01';
  return hashString(`daily-mods:${key}`);
}

export function drawModifiers(seed, count = 3) {
  const n = Math.max(1, Math.min(MODIFIER_POOL.length, Math.floor(Number(count) || 3)));
  const rand = mulberry32((Number(seed) >>> 0) || 1);
  const bag = MODIFIER_POOL.slice();
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return bag.slice(0, n);
}

export function drawDailyModifiers(dateKey) {
  return drawModifiers(dailyModifierSeed(dateKey), 3);
}

export function drawCampaignModifiers(levelId, mode, runIndex = 0) {
  const seed = hashString(`mods:${levelId || 0}:${mode || 'auto'}:${runIndex || 0}`);
  return drawModifiers(seed, 3);
}

export function modifierScoreAffecting(mod) {
  if (!mod) return false;
  const m = typeof mod === 'string' ? findModifier(mod) : mod;
  return !!(m && m.scoreAffecting);
}

export function applyModifierWindows(windows, mod) {
  const w = windows && typeof windows === 'object' ? { ...windows } : { perfect: 45, good: 100, passable: 160 };
  const id = typeof mod === 'string' ? mod : mod && mod.id;
  if (id === 'perfect15') w.perfect = Math.round((Number(w.perfect) || 45) * 1.15);
  return w;
}

export function modifierFeverBonusMs(mod) {
  const id = typeof mod === 'string' ? mod : mod && mod.id;
  return id === 'fever3' ? 3000 : 0;
}

export function modifierStartCombo(mod) {
  const id = typeof mod === 'string' ? mod : mod && mod.id;
  return id === 'combo5' ? 5 : 0;
}

export function modifierForgive(mod) {
  const id = typeof mod === 'string' ? mod : mod && mod.id;
  return id === 'forgive1' ? 1 : 0;
}

export function modifierBankMul(mod) {
  const id = typeof mod === 'string' ? mod : mod && mod.id;
  return id === 'bank25' ? 1.25 : 1;
}

export function modifierCloseMul(mod) {
  const id = typeof mod === 'string' ? mod : mod && mod.id;
  return id === 'close30' ? 1.3 : 1;
}

export function modifierCoinMul(mod) {
  const id = typeof mod === 'string' ? mod : mod && mod.id;
  return id === 'coins2' ? 2 : 1;
}

export function modifierTrafficMul(mod) {
  const id = typeof mod === 'string' ? mod : mod && mod.id;
  return id === 'calmtraffic' ? 0.82 : 1;
}

export function emptyChestState() {
  return { pity: 0, opened: 0, lastCoins: 0, lastKind: '' };
}

export function sanitizeChestState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const pity = Math.max(0, Math.min(99, Math.floor(Number(s.pity) || 0)));
  const opened = Math.max(0, Math.floor(Number(s.opened) || 0));
  const lastCoins = Math.max(0, Math.floor(Number(s.lastCoins) || 0));
  const lastKind = typeof s.lastKind === 'string' ? s.lastKind.slice(0, 16) : '';
  return { pity, opened, lastCoins, lastKind };
}

export function rollChest(rand, pity = 0) {
  const r = typeof rand === 'function' ? rand : Math.random;
  const p = Math.max(0, Math.floor(Number(pity) || 0));
  const forced = p >= CHEST_PITY_RUNS;
  const hit = forced || r() < CHEST_BASE_CHANCE;
  if (!hit) {
    return { awarded: false, kind: '', coins: 0, jackpot: false, pity: p + 1, forced: false };
  }
  const jackpot = r() < CHEST_JACKPOT_CHANCE;
  let kind = 'small';
  let coins = 12 + Math.floor(r() * 19); // 12..30
  if (jackpot) {
    kind = 'jackpot';
    coins = 180 + Math.floor(r() * 71); // 180..250
  } else if (r() < 0.28) {
    kind = 'medium';
    coins = 40 + Math.floor(r() * 31); // 40..70
  }
  return { awarded: true, kind, coins, jackpot, pity: 0, forced };
}

export function isCloseCallHit(dtMs, windows) {
  const a = Math.abs(Number(dtMs));
  if (!Number.isFinite(a)) return false;
  const perfect = windows && Number.isFinite(windows.perfect) ? windows.perfect : 45;
  return a <= Math.min(CLOSE_CALL_MS, perfect);
}

export function isCloseCallOvertake(graceS) {
  const g = Number(graceS);
  return Number.isFinite(g) && g >= 0 && g <= CLOSE_CALL_GRACE_S;
}

export function closeCallBonus(opts = {}) {
  const mul = Number.isFinite(opts.mul) && opts.mul > 0 ? opts.mul : 1;
  return Math.round(CLOSE_CALL_BONUS * mul);
}

export function retryRestartPlan() {
  return {
    waitMs: OVER_SHOW_DELAY_MS,
    blocksOnCountUp: false,
    blocksOnChest: false,
    keyboard: ['KeyR', 'Space'],
  };
}

export function instantRetryReady(opts = {}) {
  const plan = retryRestartPlan();
  const waited = Math.max(0, Number(opts.waitedMs) || 0);
  if (plan.blocksOnCountUp && opts.animating) return false;
  return waited >= plan.waitMs;
}

export function pacingIntensity(progress01) {
  const p = Math.max(0, Math.min(1, Number(progress01) || 0));
  // build-up → pic → respiration → pic plus fort → calme → pic final
  if (p < 0.16) return 0.78 + p * 0.8;
  if (p < 0.34) return 1.12;
  if (p < 0.48) return 0.72;
  if (p < 0.68) return 1.22;
  if (p < 0.82) return 0.80;
  return 1.38;
}

export function pacingAverage(samples = 50) {
  const n = Math.max(2, Math.floor(samples) || 50);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += pacingIntensity(i / (n - 1));
  return sum / n;
}

export function levelProgress01(distance, lastDist, endless) {
  const d = Math.max(0, Number(distance) || 0);
  if (endless) return Math.min(1, (d % 8000) / 8000);
  const end = Math.max(1, Number(lastDist) || 1);
  return Math.max(0, Math.min(1, d / end));
}

export function pacedInterval(base, intensity) {
  const b = Number.isFinite(base) && base > 0 ? base : 1;
  const k = Number.isFinite(intensity) && intensity > 0.4 ? intensity : 1;
  return b / k;
}

export function shouldOfferModifiers(level, save, replayOrGhost) {
  if (replayOrGhost) return false;
  if (save && save.modsOff) return false;
  if (!level) return false;
  if (level.daily) return true;
  if (level.endless || level.weekend || level.weekly || level.special) return false;
  const id = Number(level.id);
  return id >= 1 && id <= 15;
}
