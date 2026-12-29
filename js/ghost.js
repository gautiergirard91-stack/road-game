// v1.3.110 : défi fantôme — timeline déterministe, delta live, verdict.
// Module pur (aucun DOM) : réutilise le payload ?replay= v1.3.106+ sans le modifier.

export const GHOST_OPACITY = 0.42;
export const GHOST_LANE_RIGHT = 0.72;
export const GHOST_LANE_LEFT = 0.28;
export const GHOST_LANE_RATE_LEFT = 18;
export const GHOST_LANE_RATE_RIGHT = 10;
export const GHOST_SAMPLE_DT = 1 / 60;

const SAMPLE_POOL = { t: 0, carX: GHOST_LANE_RIGHT, score: 0, done: false };

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function finite(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function emptyGhostSample(out = SAMPLE_POOL) {
  out.t = 0;
  out.carX = GHOST_LANE_RIGHT;
  out.score = 0;
  out.done = false;
  return out;
}

export function challengeShareMessage(score) {
  const pts = Math.max(0, Math.round(finite(score)));
  return `J'ai fait ${pts} pts sur Road Tap Racer — bats mon fantôme !`;
}

export function liveGhostDelta(playerScore, ghostScore) {
  return Math.round(finite(playerScore) - finite(ghostScore));
}

export function formatGhostDelta(delta) {
  const d = Math.round(finite(delta));
  if (d > 0) return `👻 +${d}`;
  if (d < 0) return `👻 ${d}`;
  return '👻 0';
}

export function ghostDeltaTone(delta) {
  const d = Math.round(finite(delta));
  if (d > 0) return 'ahead';
  if (d < 0) return 'behind';
  return 'tied';
}

export function evaluateGhostDuel(playerScore, ghostScore, ghostName) {
  const player = Math.round(finite(playerScore));
  const ghost = Math.round(finite(ghostScore));
  const name = String(ghostName || 'Pilote').slice(0, 16) || 'Pilote';
  const delta = player - ghost;
  if (delta > 0) {
    return {
      outcome: 'victory',
      title: 'VICTOIRE !',
      delta,
      playerScore: player,
      ghostScore: ghost,
      ghostName: name,
    };
  }
  if (delta < 0) {
    return {
      outcome: 'defeat',
      title: `BATTU PAR ${name}`,
      delta,
      playerScore: player,
      ghostScore: ghost,
      ghostName: name,
    };
  }
  return {
    outcome: 'tie',
    title: 'ÉGALITÉ',
    delta: 0,
    playerScore: player,
    ghostScore: ghost,
    ghostName: name,
  };
}

function isLaneLeft(tp) {
  return !!(tp && (tp.lane === 'left' || tp.a === 'laneL'));
}
function isLaneRight(tp) {
  return !!(tp && (tp.lane === 'right' || tp.a === 'laneR'));
}
function isContinue(tp) {
  return !!(tp && (tp.cont || tp.a === 'continue'));
}
function isBank(tp) {
  return !!(tp && (tp.bank || tp.a === 'bank'));
}
function isScoringTap(tp) {
  if (!tp || tp.miss || isLaneLeft(tp) || isLaneRight(tp) || isContinue(tp) || isBank(tp)) return false;
  return true;
}

export function buildGhostTimeline(replay) {
  const taps = Array.isArray(replay && replay.taps) ? replay.taps : [];
  const events = [];
  let scoring = 0;
  for (let i = 0; i < taps.length; i++) {
    const tp = taps[i];
    if (!tp || typeof tp !== 'object') continue;
    const t = Math.max(0, Math.round(finite(tp.t)));
    if (isLaneLeft(tp)) events.push({ t, kind: 'lane', target: GHOST_LANE_LEFT });
    else if (isLaneRight(tp)) events.push({ t, kind: 'lane', target: GHOST_LANE_RIGHT });
    else if (isContinue(tp)) events.push({ t, kind: 'continue' });
    else if (tp.miss) events.push({ t, kind: 'miss' });
    else if (isScoringTap(tp)) {
      scoring++;
      events.push({ t, kind: 'tap', axle: tp.a === 'front' ? 'front' : 'rear' });
    }
  }
  const timeMs = Math.max(0, Math.round(finite(replay && replay.timeMs, events.length ? events[events.length - 1].t : 0)));
  const score = Math.max(0, Math.round(finite(replay && replay.score)));
  return {
    playerName: String((replay && (replay.playerName || replay.pseudo)) || 'Pilote').slice(0, 16) || 'Pilote',
    carId: (replay && (replay.carId || replay.skinId)) || 'default',
    score,
    timeMs,
    scoringTaps: scoring,
    events,
    samples: [],
    simulated: false,
  };
}

export function pushGhostSample(timeline, tMs, carX, score) {
  if (!timeline) return;
  if (!Array.isArray(timeline.samples)) timeline.samples = [];
  const t = Math.max(0, Math.round(finite(tMs)));
  const x = clamp01(carX);
  const s = Math.max(0, Math.round(finite(score)));
  const last = timeline.samples[timeline.samples.length - 1];
  if (last && last.t === t) {
    last.carX = x;
    last.score = s;
    return;
  }
  timeline.samples.push({ t, carX: x, score: s });
}

function lerp(a, b, u) {
  return a + (b - a) * u;
}

function sampleFromRecorded(samples, tMs, out) {
  const n = samples.length;
  if (!n) return false;
  if (tMs <= samples[0].t) {
    out.t = tMs;
    out.carX = samples[0].carX;
    out.score = samples[0].score;
    out.done = false;
    return true;
  }
  const last = samples[n - 1];
  if (tMs >= last.t) {
    out.t = tMs;
    out.carX = last.carX;
    out.score = last.score;
    out.done = true;
    return true;
  }
  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= tMs) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = Math.max(1, b.t - a.t);
  const u = Math.max(0, Math.min(1, (tMs - a.t) / span));
  out.t = tMs;
  out.carX = lerp(a.carX, b.carX, u);
  out.score = Math.round(lerp(a.score, b.score, u));
  out.done = false;
  return true;
}

function sampleFromEvents(timeline, tMs, out) {
  let target = GHOST_LANE_RIGHT;
  let carX = GHOST_LANE_RIGHT;
  let scoringDone = 0;
  const events = timeline.events || [];
  let prevT = 0;
  const dt = GHOST_SAMPLE_DT;
  const applyUntil = (until) => {
    let t = prevT;
    while (t < until) {
      const stepMs = Math.min(dt * 1000, until - t);
      const rate = target === GHOST_LANE_LEFT ? GHOST_LANE_RATE_LEFT : GHOST_LANE_RATE_RIGHT;
      carX += (target - carX) * Math.min(1, (stepMs / 1000) * rate);
      t += stepMs;
    }
    prevT = until;
  };
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.t > tMs) break;
    applyUntil(ev.t);
    if (ev.kind === 'lane') target = ev.target;
    else if (ev.kind === 'tap') scoringDone++;
  }
  applyUntil(tMs);
  const total = Math.max(1, timeline.scoringTaps || 0);
  const endT = Math.max(1, timeline.timeMs || (events.length ? events[events.length - 1].t : 1));
  let score;
  if (timeline.scoringTaps > 0) score = Math.round(timeline.score * Math.min(1, scoringDone / total));
  else score = Math.round(timeline.score * Math.min(1, tMs / endT));
  if (tMs >= endT) score = timeline.score;
  out.t = tMs;
  out.carX = clamp01(carX);
  out.score = Math.max(0, score);
  out.done = tMs >= endT;
  return out;
}

export function sampleGhostTimeline(timeline, tMs, out = SAMPLE_POOL) {
  const sample = out || emptyGhostSample({});
  if (!timeline) return emptyGhostSample(sample);
  const t = Math.max(0, finite(tMs));
  if (timeline.samples && timeline.samples.length) {
    sampleFromRecorded(timeline.samples, t, sample);
    if (timeline.timeMs && t >= timeline.timeMs) {
      sample.done = true;
      if (Number.isFinite(timeline.score)) sample.score = timeline.samples[timeline.samples.length - 1].score;
    }
    return sample;
  }
  return sampleFromEvents(timeline, t, sample);
}

export function ghostHudState(playerScore, timeline, tMs, out = SAMPLE_POOL) {
  const sample = sampleGhostTimeline(timeline, tMs, out);
  const delta = liveGhostDelta(playerScore, sample.score);
  return {
    sample,
    delta,
    label: formatGhostDelta(delta),
    tone: ghostDeltaTone(delta),
  };
}
