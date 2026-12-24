// v1.3.117 : helpers écran de fin — count-up, XP Passe de Route, delta de rang.
// Module testable (peu de DOM) : reduced-motion = valeurs finales instantanées.

import { xpProgressInTier, tierFromXp, SEASON_TIERS } from './season.js';

export function overReducedMotion(save, mediaReduce) {
  const s = save && typeof save === 'object' ? save : {};
  if (s.reduceAnims || s.reduceFx || s.reducedMotion) return true;
  if (mediaReduce === true) return true;
  if (mediaReduce === false) return false;
  try {
    return typeof window !== 'undefined' && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function easeOutCubic(t) {
  const x = Math.max(0, Math.min(1, Number(t) || 0));
  return 1 - (1 - x) ** 3;
}

export function countUpAt(from, to, progress) {
  const a = Number.isFinite(from) ? from : 0;
  const b = Number.isFinite(to) ? to : 0;
  return Math.round(a + (b - a) * easeOutCubic(progress));
}

export function countUpPlan(opts = {}) {
  const from = Number.isFinite(opts.from) ? opts.from : 0;
  const to = Number.isFinite(opts.to) ? opts.to : 0;
  const durationMs = Math.max(0, Math.floor(Number(opts.durationMs) || 0));
  const reduced = !!opts.reduced;
  if (reduced || durationMs <= 0 || from === to) {
    return { instant: true, durationMs: 0, from: to, to };
  }
  return { instant: false, durationMs, from, to };
}

export function xpAnimPlan(opts = {}) {
  const prevXp = Math.max(0, Math.floor(Number(opts.prevXp) || 0));
  const nextXp = Math.max(prevXp, Math.floor(Number(opts.nextXp) || 0));
  const reduced = !!opts.reduced;
  const from = xpProgressInTier(prevXp);
  const to = xpProgressInTier(nextXp);
  const fromTier = tierFromXp(prevXp);
  const toTier = tierFromXp(nextXp);
  const gained = Math.max(0, nextXp - prevXp);
  return {
    instant: reduced,
    durationMs: reduced ? 0 : Math.max(420, Math.min(1100, 380 + gained * 8)),
    prevXp,
    nextXp,
    gained,
    fromTier,
    toTier,
    tierUp: toTier > fromTier,
    fromRatio: from.tier >= SEASON_TIERS ? 1 : from.ratio,
    toRatio: to.tier >= SEASON_TIERS ? 1 : to.ratio,
    from,
    to,
    maxed: toTier >= SEASON_TIERS,
  };
}

function numScore(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function normalizeEntries(entries) {
  const out = [];
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || typeof e !== 'object') continue;
    out.push({
      score: numScore(e.score),
      key: e.key || e.uid || e.pseudo || '',
    });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

function chaseText(need, targetRank) {
  return `Plus que +${need} pts pour passer #${targetRank}`;
}

/**
 * Delta motivant vers le rang suivant.
 * rank : 1-based si déjà classé, 0 / absent = déduire depuis le score.
 */
export function nextRankDelta(opts = {}) {
  const score = numScore(opts.score);
  const entries = normalizeEntries(opts.entries);
  const isRecord = !!opts.isRecord;
  const playerKey = opts.playerKey ? String(opts.playerKey) : '';
  let rank = Math.floor(Number(opts.rank) || 0);

  if (!entries.length) {
    return {
      kind: isRecord ? 'record' : 'empty',
      text: isRecord ? '🏆 Nouveau record !' : 'Premier score — le #1 est à toi',
      delta: 0,
      targetRank: 1,
      rank: 1,
    };
  }

  const listedIdx = playerKey ? entries.findIndex((e) => e.key && e.key === playerKey) : -1;
  if (rank <= 0 && listedIdx >= 0) rank = listedIdx + 1;
  const listed = rank >= 1 && rank <= entries.length;
  const better = entries.filter((e) => e.score > score).length;
  const inferredRank = better + 1;

  const top = entries[0];
  if ((listed && rank === 1) || score > top.score || inferredRank === 1) {
    return {
      kind: 'first',
      text: '#1 du classement !',
      delta: 0,
      targetRank: 1,
      rank: 1,
    };
  }

  const unranked = !listed;
  let targetRank;
  let targetScore;
  let chase;
  if (unranked && inferredRank > entries.length) {
    targetRank = entries.length;
    targetScore = entries[entries.length - 1].score;
    const needIn = targetScore > score ? targetScore - score : 1;
    chase = `Plus que +${needIn} pts pour entrer au classement`;
    if (isRecord) {
      return { kind: 'record', text: `🏆 Nouveau record ! — ${chase}`, delta: needIn, targetRank, rank: inferredRank };
    }
    return { kind: 'unranked', text: chase, delta: needIn, targetRank, rank: inferredRank };
  }

  const useRank = listed ? rank : inferredRank;
  targetRank = Math.max(1, useRank - 1);
  targetScore = entries[targetRank - 1] ? entries[targetRank - 1].score : top.score;
  const need = targetScore > score ? targetScore - score : 1;
  chase = chaseText(need, targetRank);

  if (isRecord) {
    return {
      kind: 'record',
      text: `🏆 Nouveau record ! — ${chase}`,
      delta: need,
      targetRank,
      rank: useRank,
    };
  }

  return {
    kind: unranked ? 'unranked' : 'chase',
    text: chase,
    delta: need,
    targetRank,
    rank: useRank,
  };
}

export function perfectPercent(stats) {
  const s = stats && typeof stats === 'object' ? stats : {};
  const perfects = Math.max(0, Math.floor(Number(s.perfects) || 0));
  const goods = Math.max(0, Math.floor(Number(s.goods) || 0));
  const passables = Math.max(0, Math.floor(Number(s.passables) || 0));
  const misses = Math.max(0, Math.floor(Number(s.misses) || 0));
  const total = perfects + goods + passables + misses;
  if (!total) return 100;
  return Math.round((perfects / total) * 100);
}

let animToken = 0;

export function cancelOverAnims() {
  animToken += 1;
}

function raf(fn) {
  if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(fn);
  return setTimeout(() => fn(Date.now()), 16);
}

export function animateCount(el, plan, format) {
  if (!el || !plan) return;
  const fmt = typeof format === 'function' ? format : (n) => String(n);
  if (plan.instant) {
    el.textContent = fmt(plan.to);
    return;
  }
  const token = animToken;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const tick = (now) => {
    if (token !== animToken) return;
    const t = Math.min(1, ((now || Date.now()) - t0) / plan.durationMs);
    el.textContent = fmt(countUpAt(plan.from, plan.to, t));
    if (t < 1) raf(tick);
    else el.textContent = fmt(plan.to);
  };
  raf(tick);
}

export function animateXpBar(fillEl, plan) {
  if (!fillEl || !plan) return;
  const setRatio = (r) => {
    fillEl.style.width = `${Math.round(Math.max(0, Math.min(1, r)) * 100)}%`;
  };
  if (plan.instant) {
    setRatio(plan.toRatio);
    return;
  }
  const token = animToken;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const tick = (now) => {
    if (token !== animToken) return;
    const t = Math.min(1, ((now || Date.now()) - t0) / plan.durationMs);
    const e = easeOutCubic(t);
    if (plan.tierUp) {
      if (e < 0.55) setRatio(plan.fromRatio + (1 - plan.fromRatio) * (e / 0.55));
      else setRatio(plan.toRatio * ((e - 0.55) / 0.45));
    } else {
      setRatio(plan.fromRatio + (plan.toRatio - plan.fromRatio) * e);
    }
    if (t < 1) raf(tick);
    else setRatio(plan.toRatio);
  };
  setRatio(plan.fromRatio);
  raf(tick);
}
