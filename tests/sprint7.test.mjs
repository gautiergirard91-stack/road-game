import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, ENDLESS_LEVEL } from '../js/data.js';
import { buildPattern, minPlayableGapPx, peakSpeedFor } from '../js/core.js';
import { generateDailyTrack, dailyLevelForDate } from '../js/daily.js';
import {
  AUDIO_OFFSET_MIN_MS,
  AUDIO_OFFSET_MAX_MS,
  clampAudioOffsetMs,
  beatIntervalSec,
  snapTimeToGrid,
  subdivisionFor,
  bpmForLevel,
  dailyBpmFromSeed,
  survivalBpmForDistance,
  rhythmConfig,
  quantizePattern,
  arrivalOnBeat,
  createRhythmState,
  resetRhythm,
  pauseRhythm,
  resumeRhythm,
  stopRhythm,
  tickRhythm,
  beatPhase,
  beatPulseAmount,
  shouldUseRhythmGrid,
} from '../js/rhythm.js';
import { encodeReplay, decodeReplay } from '../js/replay-codec.js';

assert.equal(AUDIO_OFFSET_MIN_MS, -150);
assert.equal(AUDIO_OFFSET_MAX_MS, 150);
assert.equal(clampAudioOffsetMs(0), 0);
assert.equal(clampAudioOffsetMs(-150), -150);
assert.equal(clampAudioOffsetMs(150), 150);
assert.equal(clampAudioOffsetMs(-999), -150);
assert.equal(clampAudioOffsetMs(999), 150);
assert.equal(clampAudioOffsetMs('12.6'), 13);
assert.equal(clampAudioOffsetMs(NaN), 0);
assert.equal(clampAudioOffsetMs(undefined), 0);

assert.ok(Math.abs(beatIntervalSec(120) - 0.5) < 1e-9, '120 BPM = 500 ms');
assert.ok(Math.abs(beatIntervalSec(60) - 1) < 1e-9);
assert.equal(snapTimeToGrid(0.51, 120, 1), 0.5);
assert.equal(snapTimeToGrid(0.24, 120, 2), 0.25);
assert.equal(snapTimeToGrid(0.13, 120, 4), 0.125);

assert.equal(subdivisionFor('auto', 270), 1);
assert.equal(subdivisionFor('auto', 380), 2);
assert.equal(subdivisionFor('permisA', 440), 2);
assert.equal(subdivisionFor('pilote', 500), 2);
assert.equal(subdivisionFor('pilote', 655), 4);

for (const level of LEVELS) {
  const bpm = bpmForLevel(level, level.diff);
  if (level.diff === 'auto') assert.ok(bpm >= 102 && bpm <= 112, `Auto école ${level.id} BPM ${bpm}`);
  if (level.diff === 'permisA') assert.ok(bpm >= 116 && bpm <= 128, `Permis A ${level.id} BPM ${bpm}`);
  if (level.diff === 'pilote') assert.ok(bpm >= 130 && bpm <= 145, `Pilote ${level.id} BPM ${bpm}`);
}

assert.equal(bpmForLevel(LEVELS[0], 'auto'), bpmForLevel(LEVELS[0], 'auto'), 'BPM niveau déterministe');
assert.ok(bpmForLevel(LEVELS[4], 'auto') >= bpmForLevel(LEVELS[0], 'auto'), 'Auto école : BPM non décroissant en fin de palier');

{
  const track = generateDailyTrack('2026-12-22');
  const level = dailyLevelForDate('2026-12-22');
  const a = bpmForLevel(level, level.diff);
  const b = bpmForLevel({ ...level, seed: track.seed, daily: true }, level.diff);
  assert.equal(a, b, 'Course du Jour : même seed = même BPM');
  assert.equal(dailyBpmFromSeed(track.seed, level.diff), a);
  const other = dailyLevelForDate('2026-12-23');
  assert.equal(typeof bpmForLevel(other, other.diff), 'number');
}

{
  const s0 = survivalBpmForDistance(0, 108);
  const s1 = survivalBpmForDistance(4000, 108);
  const s2 = survivalBpmForDistance(20000, 108);
  assert.equal(s0, 108);
  assert.ok(s1 > s0, 'Survie : le BPM monte avec la distance');
  assert.ok(s2 >= s1, 'Survie : palier suivant au moins aussi rapide');
  assert.ok(bpmForLevel(ENDLESS_LEVEL, 'auto', { distance: 8000 }) > bpmForLevel(ENDLESS_LEVEL, 'auto', { distance: 0 }));
}

{
  const cfg = rhythmConfig(LEVELS[0], 'auto');
  const raw = buildPattern(LEVELS[0], 12345, 'auto');
  const q1 = quantizePattern(raw, cfg);
  const q2 = quantizePattern(raw, cfg);
  assert.deepEqual(q1, q2, 'quantification déterministe');
  assert.equal(q1.length, raw.length);
  assert.ok(q1[0].dist >= 600, 'délai de départ conservé');
  for (let i = 0; i < q1.length; i++) {
    assert.ok(arrivalOnBeat(q1[i].dist, cfg.speed, cfg.bpm, cfg.subdiv), `ligne ${i} calée sur la grille`);
    if (i > 0) {
      const gap = q1[i].dist - q1[i - 1].dist;
      const peak = peakSpeedFor(LEVELS[0]);
      assert.ok(gap + 1e-6 >= minPlayableGapPx(peak), 'écart jouable après snap');
      assert.ok(q1[i].dist > q1[i - 1].dist, 'distances croissantes');
    }
  }
}

for (const level of LEVELS) {
  const cfg = rhythmConfig(level, level.diff);
  const q = quantizePattern(buildPattern(level, 99, level.diff), cfg);
  const peak = peakSpeedFor(level);
  for (let i = 1; i < q.length; i++) {
    const gapMs = ((q[i].dist - q[i - 1].dist) / peak) * 1000;
    assert.ok(gapMs > 160, `niveau ${level.id}: encore jouable à vitesse de pointe après snap`);
    assert.ok(arrivalOnBeat(q[i].dist, cfg.speed, cfg.bpm, cfg.subdiv, 0.003), `niveau ${level.id} ligne ${i} sur le beat`);
  }
}

{
  const st = createRhythmState();
  resetRhythm(st, { bpm: 120, subdiv: 2, offsetMs: 40 });
  assert.equal(st.running, true);
  assert.equal(st.paused, false);
  assert.equal(st.time, 0);
  assert.equal(st.bpm, 120);
  assert.equal(st.offsetMs, 40);
  tickRhythm(st, 0.25);
  assert.ok(Math.abs(st.time - 0.25) < 1e-9);
  const phase = beatPhase(st);
  assert.ok(phase >= 0 && phase < 1);
  pauseRhythm(st);
  tickRhythm(st, 1);
  assert.equal(st.time, 0.25, 'pause : le temps rythmique ne avance plus');
  resumeRhythm(st);
  tickRhythm(st, 0.25);
  assert.ok(Math.abs(st.time - 0.5) < 1e-9);
  stopRhythm(st);
  assert.equal(st.running, false);
  assert.equal(st.time, 0);
  tickRhythm(st, 1);
  assert.equal(st.time, 0, 'stop/reset : horloge à zéro');
}

assert.equal(beatPulseAmount(0, false) > 0.9, true, 'pulse max sur le beat');
assert.equal(beatPulseAmount(0.5, false), 0, 'pas de pulse hors beat');
assert.equal(beatPulseAmount(0, true), 0, 'effets réduits : pulse coupé');

assert.equal(shouldUseRhythmGrid(null), true);
assert.equal(shouldUseRhythmGrid({ taps: [] }), false, 'ancien replay sans flag : grille d’origine');
assert.equal(shouldUseRhythmGrid({ rhythm: 1 }), true);

{
  const payload = encodeReplay({
    levelId: 4,
    mode: 'auto',
    score: 100,
    perfectCount: 2,
    comboMax: 2,
    seed: 7,
    timeMs: 1000,
    completed: true,
    rhythm: 1,
    taps: [{ a: 'rear', t: 400 }],
  });
  const decoded = decodeReplay(payload);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.replay.rhythm, 1, 'flag rhythm conservé dans le codec');
  const old = encodeReplay({
    levelId: 4, mode: 'auto', score: 100, seed: 7, timeMs: 1000, taps: [{ a: 'rear', t: 400 }],
  });
  assert.equal(decodeReplay(old).replay.rhythm, 0, 'anciens liens restent lisibles, rhythm=0');
}

{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const settings = readFileSync(new URL('../js/ui-settings.js', import.meta.url), 'utf8');
  const store = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(html.includes('id="s-opt-audio-offset"'), 'slider Bluetooth dans Paramètres');
  assert.ok(html.includes('Décalage audio (Bluetooth)'));
  assert.ok(html.includes('Avancé'));
  assert.ok(settings.includes('s-opt-audio-offset'));
  assert.ok(store.includes('audioOffsetMs'));
  assert.ok(sw.includes("'./js/rhythm.js'"), 'rhythm.js dans le cache SW');
}

console.log('OK - sprint7 BPM / grille / offset / pause');
