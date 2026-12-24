import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HAPTIC_PATTERNS,
  hapticSupported,
  pulseHaptic,
  setHapticsEnabled,
  hapticsEnabled,
  defaultHapticsEnabled,
} from '../js/haptics.js';
import {
  AUDIO_OFFSET_MIN_MS,
  AUDIO_OFFSET_MAX_MS,
  AUDIO_CALIB_BPM,
  AUDIO_CALIB_TAPS,
  clampAudioOffsetMs,
  medianMs,
  signedBeatOffsetMs,
  discardCalibOutliers,
  calibrateAudioOffsetMs,
  createAudioCalibSession,
  recordCalibBeat,
  recordCalibTap,
  formatCalibOffsetFr,
} from '../js/rhythm.js';
import { juicePalette } from '../js/game.js';
import { LEVELS } from '../js/data.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
const version = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const settingsSrc = readFileSync(new URL('../js/ui-settings.js', import.meta.url), 'utf8');
const storeSrc = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8');

assert.equal(cfg.includes("VERSION = '1.3.115'"), true);
assert.equal(sw.includes('roadtap-v121'), true);
assert.equal(version.version, '1.3.115');
assert.equal(ci.includes('node tests/sprint11.test.mjs'), true);
assert.ok(sw.includes("'./js/haptics.js'"), 'haptics.js dans le cache SW');

assert.equal(HAPTIC_PATTERNS.perfect, 10);
assert.equal(HAPTIC_PATTERNS.good, 6);
assert.deepEqual(HAPTIC_PATTERNS.miss, [18, 24, 18]);
assert.ok(Array.isArray(HAPTIC_PATTERNS.fever) && HAPTIC_PATTERNS.fever.length >= 5);
assert.ok(Array.isArray(HAPTIC_PATTERNS.victory) && HAPTIC_PATTERNS.victory.length >= 3);
assert.ok(Array.isArray(HAPTIC_PATTERNS.record) && HAPTIC_PATTERNS.record.length >= 5);

assert.equal(hapticSupported(null), false);
assert.equal(hapticSupported({}), false);
assert.equal(hapticSupported({ vibrate() { return true; } }), true);
assert.equal(defaultHapticsEnabled({ vibrate() {} }, {}), true);

{
  const calls = [];
  const nav = { vibrate(p) { calls.push(p); return true; } };
  setHapticsEnabled(true);
  assert.equal(hapticsEnabled(), true);
  assert.equal(pulseHaptic('perfect', { navigator: nav }), true);
  assert.equal(calls[0], 10);
  assert.equal(pulseHaptic('good', { navigator: nav }), true);
  assert.equal(calls[1], 6);
  assert.equal(pulseHaptic('miss', { navigator: nav }), true);
  assert.deepEqual(calls[2], [18, 24, 18]);
  pulseHaptic('fever', { navigator: nav });
  pulseHaptic('victory', { navigator: nav });
  pulseHaptic('record', { navigator: nav });
  assert.equal(calls.length, 6);
}

{
  const nav = { vibrate() { throw new Error('should not vibrate'); } };
  assert.equal(pulseHaptic('perfect', { navigator: nav, enabled: false }), false);
  setHapticsEnabled(false);
  assert.equal(pulseHaptic('miss', { navigator: { vibrate() { return true; } } }), false);
  setHapticsEnabled(true);
}

{
  assert.equal(pulseHaptic('perfect', { navigator: null }), false);
  assert.equal(pulseHaptic('perfect', { navigator: {} }), false);
  assert.equal(pulseHaptic('unknown', { navigator: { vibrate() { return true; } } }), false);
}

{
  const mem = {};
  globalThis.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
  };
  const store = await import('../js/store.js');
  store.load();
  assert.equal(store.get().vibrate, true, 'haptics ON par défaut');
  store.setVibrate(false);
  assert.equal(store.get().vibrate, false);
  assert.equal(JSON.parse(mem.roadtap_save_v1).vibrate, false, 'toggle persisté');
  store.load();
  assert.equal(store.get().vibrate, false, 'toggle relu depuis localStorage');
  store.setVibrate(true);
  store.setAudioOffsetMs(0);
}

assert.equal(medianMs([10, 30, 20]), 20);
assert.equal(medianMs([10, 20, 30, 40]), 25);
assert.equal(medianMs([]), 0);
assert.equal(signedBeatOffsetMs(1035, [1000, 1500, 2000]), 35);
assert.equal(signedBeatOffsetMs(980, [1000, 1500]), -20);

{
  const kept = discardCalibOutliers([32, 35, 34, 33, 180]);
  assert.deepEqual(kept, [32, 35, 34, 33], 'outlier 180 ms écarté');
  const keptNeg = discardCalibOutliers([-40, -38, -41, -39, -200]);
  assert.equal(keptNeg.includes(-200), false);
}

assert.equal(calibrateAudioOffsetMs([1035, 1534, 2036, 2533, 3035], [1000, 1500, 2000, 2500, 3000]), 35);
assert.equal(calibrateAudioOffsetMs([980, 1478, 1982, 2480, 2979], [1000, 1500, 2000, 2500, 3000]), -20);
assert.equal(
  calibrateAudioOffsetMs([1030, 1530, 2030, 2530, 2400], [1000, 1500, 2000, 2500, 3000]),
  30,
  'tap aberrant n’écrase pas la médiane',
);
assert.equal(calibrateAudioOffsetMs([1180, 1680, 2180, 2680, 3180], [1000, 1500, 2000, 2500, 3000]), AUDIO_OFFSET_MAX_MS);
assert.equal(calibrateAudioOffsetMs([820, 1320, 1820, 2320, 2820], [1000, 1500, 2000, 2500, 3000]), AUDIO_OFFSET_MIN_MS);
assert.equal(clampAudioOffsetMs(999), 150);
assert.equal(formatCalibOffsetFr(35), 'Offset calibré : +35 ms');
assert.equal(formatCalibOffsetFr(-12), 'Offset calibré : -12 ms');
assert.equal(AUDIO_CALIB_BPM, 120);
assert.equal(AUDIO_CALIB_TAPS, 5);

{
  const session = createAudioCalibSession();
  for (let i = 0; i < 5; i++) recordCalibBeat(session, 1000 + i * 500);
  for (let i = 0; i < 5; i++) recordCalibTap(session, 1040 + i * 500);
  assert.equal(session.done, true);
  assert.equal(session.offsetMs, 40);
}

{
  const mem = {};
  globalThis.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
  };
  const store = await import('../js/store.js');
  store.load();
  const offset = calibrateAudioOffsetMs([1028, 1530, 2026, 2531, 3029], [1000, 1500, 2000, 2500, 3000]);
  store.setAudioOffsetMs(offset);
  assert.equal(store.get().audioOffsetMs, 29);
  store.load();
  assert.equal(store.get().audioOffsetMs, 29, 'offset calibré persisté dans le réglage rythme');
}

{
  const pal = juicePalette({ color: '#e0393e' }, 'neon_cyan', 0);
  assert.equal(pal.primary, '#e0393e');
  assert.equal(pal.accent, '#54f0ff');
  const none = juicePalette({ color: '#2f7de1' }, 'none', 0);
  assert.equal(none.accent, '#2f7de1');
}

assert.ok(html.includes('id="s-opt-vibrate"'));
assert.ok(html.includes('Vibrations haptiques'));
assert.ok(html.includes('id="btn-audio-calib"'));
assert.ok(html.includes('Calibrer en 5 taps'));
assert.ok(html.includes('id="modal-audio-calib"'));
assert.ok(html.includes('id="audio-calib-pad"'));
assert.ok(html.includes('id="btn-audio-calib-retry"'));
assert.ok(html.includes('id="btn-audio-calib-reset"'));
assert.ok(html.includes('Réinitialiser (0 ms)'));
assert.ok(css.includes('.audio-calib-pad'));
assert.ok(css.includes('.audio-calib-pulse.beat'));
assert.ok(settingsSrc.includes('startCalibMetronome'));
assert.ok(settingsSrc.includes('stopCalibMetronome'));
assert.ok(settingsSrc.includes('calibrateAudioOffsetMs') || settingsSrc.includes('recordCalibTap'));
assert.ok(storeSrc.includes('audioOffsetMs'));
assert.ok(gameSrc.includes('spawnHitJuice'));
assert.ok(gameSrc.includes('juicePalette'));
assert.ok(gameSrc.includes('calmFx()'));
assert.ok(gameSrc.includes('fxPool'));
assert.ok(gameSrc.includes('spawnVictoryBurst'));

{
  Object.defineProperty(globalThis, 'window', {
    value: { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2 },
    configurable: true,
  });
  function makeCtx() {
    return new Proxy({}, {
      get(t, k) {
        if (k === 'measureText') return () => ({ width: 10 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
        return () => {};
      },
      set() { return true; },
    });
  }
  const canvas = { getContext: () => makeCtx(), style: {}, width: 0, height: 0 };
  const { Game } = await import('../js/game.js');

  const live = new Game(canvas, {
    level: LEVELS[0], mode: 'auto', skinId: 'rouge', trail: 'neon_cyan', effects: [], audio: {}, access: {},
  });
  live.start();
  live.spawnHitJuice('rear', 'perfect');
  assert.ok(live.sparkPool.some((p) => p.alive), 'impact PARFAIT spawn des sparks poolés');
  assert.ok(live.sparkPool.some((p) => p.alive && (p.color === '#e0393e' || p.color === '#54f0ff' || p.color === '#ffe08a')));
  assert.ok(live.impactRings.some((r) => r.alive && r.color === '#ffe08a'));
  assert.ok(live.camZoom > 1, 'micro-zoom caméra sur PARFAIT');
  live.spawnHitJuice('rear', 'good');
  assert.ok(live.impactRings.some((r) => r.alive && r.color === '#7ee081'));
  live.spawnVictoryBurst(false);
  assert.ok(live.victoryFlash > 0);
  live.celebrateRecord();
  assert.ok(live.recordFlash > 0);

  const calm = new Game(canvas, {
    level: LEVELS[0], mode: 'auto', skinId: 'rouge', trail: 'neon_cyan', effects: ['trail'], audio: {},
    access: { reduceAnims: true, reducedMotion: true },
  });
  calm.start();
  calm.spawnHitJuice('rear', 'perfect');
  calm.spawnVictoryBurst(true);
  calm.bumpCam(1.02, 2);
  calm.spawnTrail();
  assert.equal(calm.sparkPool.some((p) => p.alive), false, 'reduced-motion : pas de sparks');
  assert.equal(calm.impactRings.some((r) => r.alive), false, 'reduced-motion : pas d’anneau');
  assert.equal(calm.camZoom, 1, 'reduced-motion : pas de zoom');
  assert.equal(calm.victoryFlash, 0);
  assert.equal(calm.fxPool.some((p) => p.alive), false, 'reduced-motion : pas de trail pool');
}

console.log('OK - sprint 11 : haptics, calibration 5 taps, juice skin/trail, reduced-motion, version 1.3.115');
