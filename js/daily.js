// v1.3.109 : Course du Jour mondiale — piste déterministe seedée par la date UTC.
// Module pur (aucun DOM) : même YYYY-MM-DD = même piste partout dans le monde.

import { hashString, mulberry32, buildPattern } from './core.js';
import { THEMES } from './data.js';

export const DAILY_LEVEL_ID = 800;
export const DAILY_REWARD = 120;
export const DAILY_PAYOUT_AS = 8;

export const DAILY_MODIFIERS = [
  { id: 'classique', name: 'Classique' },
  { id: 'sans-repere', name: 'Sans repère' },
  { id: 'rythme', name: 'Rythme+' },
];

const DAILY_THEMES = ['autoroute', 'ville', 'desert', 'neige', 'nuit', 'neon', 'sunset'];
const DAILY_MODES = ['auto', 'permisA', 'pilote'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isUtcDayKey(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function utcDayKey(d = new Date()) {
  const x = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(x.getTime())) return utcDayKey(new Date());
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${String(x.getUTCDate()).padStart(2, '0')}`;
}

export function utcDayOffset(dateKey, days) {
  if (!isUtcDayKey(dateKey) || !Number.isFinite(days)) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return utcDayKey(dt);
}

export function msUntilNextUtcDay(now = new Date()) {
  const x = now instanceof Date ? now : new Date(now);
  const t = Number.isNaN(x.getTime()) ? Date.now() : x.getTime();
  const next = Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate() + 1);
  return Math.max(0, next - t);
}

export function formatUtcCountdown(now = new Date()) {
  const ms = msUntilNextUtcDay(now);
  const total = Math.floor(ms / 1000);
  const hh = String(Math.floor(total / 3600)).padStart(2, '0');
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function dailySeed(dateKey) {
  const key = isUtcDayKey(dateKey) ? dateKey : utcDayKey();
  return hashString(`daily-track:${key}`);
}

function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length) % arr.length];
}

function speedProfileFor(rand, modifierId) {
  const base = 340 + Math.floor(rand() * 9) * 20; // 340..500
  const boost = modifierId === 'rythme' ? 50 : 0;
  const speed = Math.min(620, base + boost);
  const gapMin = modifierId === 'rythme' ? 300 + Math.floor(rand() * 30) : 330 + Math.floor(rand() * 50);
  const gapMax = gapMin + 90 + Math.floor(rand() * 80);
  const label = speed >= 500 ? 'rapide' : speed >= 420 ? 'soutenu' : 'modéré';
  return { speed, gapMin, gapMax, label };
}

export function generateDailyTrack(dateKey = utcDayKey()) {
  const date = isUtcDayKey(dateKey) ? dateKey : utcDayKey();
  const seed = dailySeed(date);
  const rand = mulberry32(seed);
  const theme = pick(rand, DAILY_THEMES);
  const mode = pick(rand, DAILY_MODES);
  const modifier = pick(rand, DAILY_MODIFIERS);
  const lines = 24 + Math.floor(rand() * 17); // 24..40
  const profile = speedProfileFor(rand, modifier.id);
  const dash = 0.3 + rand() * 0.3;
  const band = 0.2 + rand() * 0.25;
  const chevron = Math.max(0.15, 1 - dash - band);
  const sum = dash + band + chevron;
  const w = { dash: dash / sum, band: band / sum, chevron: chevron / sum };
  const pDouble = Math.min(0.35, 0.12 + rand() * 0.22);
  const themeMeta = THEMES[theme] || THEMES.autoroute;
  return {
    date,
    seed,
    theme,
    themeName: themeMeta.name,
    mode,
    modifier: modifier.id,
    modifierName: modifier.name,
    lines,
    speed: profile.speed,
    gapMin: profile.gapMin,
    gapMax: profile.gapMax,
    speedLabel: profile.label,
    w,
    pDouble,
    hideGuideLine: modifier.id === 'sans-repere',
    crosswalk: theme === 'ville',
  };
}

export function dailyLevelFromTrack(track) {
  const t = track && typeof track === 'object' ? track : generateDailyTrack();
  return {
    id: DAILY_LEVEL_ID,
    name: 'Course du Jour',
    theme: t.theme,
    diff: t.mode,
    speed: t.speed,
    lines: t.lines,
    gapMin: t.gapMin,
    gapMax: t.gapMax,
    w: t.w,
    pDouble: t.pDouble,
    cost: 0,
    daily: true,
    dailyDate: t.date,
    seed: t.seed,
    hideGuideLine: !!t.hideGuideLine,
    crosswalk: !!t.crosswalk,
    payoutAs: DAILY_PAYOUT_AS,
    modifier: t.modifier,
    modifierName: t.modifierName,
  };
}

export function dailyLevelForDate(dateKey = utcDayKey()) {
  return dailyLevelFromTrack(generateDailyTrack(dateKey));
}

export function dailyPattern(dateKey = utcDayKey()) {
  const level = dailyLevelForDate(dateKey);
  return buildPattern(level, level.seed, level.diff);
}

export function dailyTrackFingerprint(track) {
  const t = track && typeof track === 'object' ? track : generateDailyTrack();
  return [t.date, t.theme, t.mode, t.modifier, t.lines, t.speed, t.gapMin, t.gapMax, t.pDouble.toFixed(4), t.hideGuideLine ? 1 : 0].join('|');
}

export function dailyLevelMatchingSeed(seed, aroundDate = utcDayKey(), windowDays = 400) {
  const want = Number(seed) >>> 0;
  const start = isUtcDayKey(aroundDate) ? aroundDate : utcDayKey();
  const todayLevel = dailyLevelForDate(start);
  if ((todayLevel.seed >>> 0) === want) return todayLevel;
  const span = Math.max(1, Math.min(800, Math.floor(windowDays) || 400));
  for (let i = 1; i <= span; i++) {
    const past = utcDayOffset(start, -i);
    const lv = dailyLevelForDate(past);
    if ((lv.seed >>> 0) === want) return lv;
  }
  return todayLevel;
}

export function emptyDailyState() {
  return {
    lastCompletedDate: '',
    streak: 0,
    bestStreak: 0,
    todayBestScore: 0,
    todayDate: '',
    rewardClaimedDate: '',
  };
}

function num(v, d = 0) {
  return typeof v === 'number' && Number.isFinite(v) ? v : d;
}

export function sanitizeDailyState(raw, today = utcDayKey()) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = emptyDailyState();
  out.lastCompletedDate = isUtcDayKey(s.lastCompletedDate) ? s.lastCompletedDate : '';
  out.streak = Math.max(0, Math.floor(num(s.streak)));
  out.bestStreak = Math.max(out.streak, Math.floor(num(s.bestStreak)));
  out.todayDate = isUtcDayKey(s.todayDate) ? s.todayDate : '';
  out.todayBestScore = Math.max(0, Math.floor(num(s.todayBestScore)));
  out.rewardClaimedDate = isUtcDayKey(s.rewardClaimedDate) ? s.rewardClaimedDate : '';
  return rolloverDailyState(out, today);
}

export function rolloverDailyState(state, today = utcDayKey()) {
  const s = { ...emptyDailyState(), ...(state && typeof state === 'object' ? state : {}) };
  const day = isUtcDayKey(today) ? today : utcDayKey();
  if (s.todayDate !== day) {
    s.todayDate = day;
    s.todayBestScore = 0;
  }
  s.streak = Math.max(0, Math.floor(num(s.streak)));
  s.bestStreak = Math.max(s.streak, Math.floor(num(s.bestStreak)));
  s.todayBestScore = Math.max(0, Math.floor(num(s.todayBestScore)));
  return s;
}

export function recordDailyScore(state, today, score) {
  const s = rolloverDailyState(sanitizeDailyState(state, today), today);
  const pts = Math.max(0, Math.floor(num(score)));
  if (pts > s.todayBestScore) s.todayBestScore = pts;
  return s;
}

export function claimDailyReward(state, today = utcDayKey()) {
  const day = isUtcDayKey(today) ? today : utcDayKey();
  const s = rolloverDailyState(sanitizeDailyState(state, day), day);
  if (s.rewardClaimedDate === day) return { state: s, granted: 0 };
  s.rewardClaimedDate = day;
  return { state: s, granted: DAILY_REWARD };
}

export function completeDailyTrack(state, today = utcDayKey(), score = 0) {
  const day = isUtcDayKey(today) ? today : utcDayKey();
  let s = recordDailyScore(state, day, score);
  const yesterday = utcDayOffset(day, -1);
  if (s.lastCompletedDate === day) {
    const claimed = claimDailyReward(s, day);
    return { state: claimed.state, reward: claimed.granted, streak: claimed.state.streak, alreadyCompleted: true };
  }
  s.streak = s.lastCompletedDate === yesterday ? s.streak + 1 : 1;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  s.lastCompletedDate = day;
  const claimed = claimDailyReward(s, day);
  return { state: claimed.state, reward: claimed.granted, streak: claimed.state.streak, alreadyCompleted: false };
}

export function mergeDailyState(local, remote, today = utcDayKey()) {
  const a = sanitizeDailyState(local, today);
  const b = sanitizeDailyState(remote, today);
  const later = (x, y) => (String(x || '') >= String(y || '') ? x : y);
  const out = emptyDailyState();
  out.lastCompletedDate = later(a.lastCompletedDate, b.lastCompletedDate);
  if (a.lastCompletedDate === b.lastCompletedDate) out.streak = Math.max(a.streak, b.streak);
  else out.streak = a.lastCompletedDate > b.lastCompletedDate ? a.streak : b.streak;
  out.bestStreak = Math.max(a.bestStreak, b.bestStreak, out.streak);
  out.todayDate = today;
  const aToday = a.todayDate === today ? a.todayBestScore : 0;
  const bToday = b.todayDate === today ? b.todayBestScore : 0;
  out.todayBestScore = Math.max(aToday, bToday);
  out.rewardClaimedDate = later(a.rewardClaimedDate, b.rewardClaimedDate);
  return rolloverDailyState(out, today);
}

export function dailyHudLabel(track) {
  const t = track && typeof track === 'object' ? track : generateDailyTrack();
  return `📅 ${t.date} · ${t.modifierName}`;
}
