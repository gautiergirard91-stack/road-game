import { beatIntervalSec, clampAudioOffsetMs } from './rhythm.js';

let ctx = null;
let enabled = true;
let audioOffsetMs = 0;

export function setEnabled(on) {
  enabled = on;
}

function hasAudio() {
  return typeof window !== 'undefined' && Boolean(window.AudioContext || window.webkitAudioContext);
}
function ac() {
  if (!ctx) {
    if (!hasAudio()) return null; // headless / sans WebAudio -> aucun son, aucun crash
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

let audioWarmed = false;

export function unlockAudio() {
  try {
    ac();
    warmAudio();
  } catch {
    /* audio indisponible */
  }
}

export function isAudioWarmed() {
  return audioWarmed;
}

/** Prépare le graphe WebAudio (buffer bruit, bus, silence) au 1er geste — évite le hitch du 1er tap. */
export function warmAudio() {
  try {
    const c = ac();
    if (!c) return false;
    if (c.state === 'suspended') c.resume();
    getNoise(c);
    getBus(c);
    if (!audioWarmed) {
      const buf = c.createBuffer(1, 1, c.sampleRate || 44100);
      const src = c.createBufferSource();
      const g = c.createGain();
      g.gain.value = 0;
      src.buffer = buf;
      src.connect(g).connect(c.destination);
      src.start(0);
      audioWarmed = true;
    }
    return true;
  } catch {
    return false;
  }
}

export function setAudioOffsetMs(ms) {
  audioOffsetMs = clampAudioOffsetMs(ms);
  return audioOffsetMs;
}

export function getAudioOffsetMs() {
  return audioOffsetMs;
}

export function pauseAudio() {
  try {
    stopMusic();
    pauseMenuMusic();
    pauseRhythmGroove();
    clearLineBeats();
    if (ctx && ctx.state === 'running') ctx.suspend();
  } catch {
    /* audio indisponible */
  }
}

export function resumeAudio() {
  try {
    const c = ac();
    if (c && c.state === 'suspended') c.resume();
    if (musicOn && enabled) {
      if (musicScene === 'menu') startMenuMusic();
      else startMusic();
    }
    resumeRhythmGroove();
  } catch {
    /* audio indisponible */
  }
}

function tone(freq, dur, type = 'sine', vol = 0.18, when = 0, slide = 0) {
  if (!enabled) return;
  try {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  } catch {
    /* audio indisponible */
  }
}

// --- Musique ADAPTATIVE procédurale (WebAudio, zéro asset) — v1.3.42 ---
// Sequencer 16 pas/mesure avec scheduling lookahead (timer 25 ms, fenêtre 0.15 s).
// L'intensité dépend du combo de PARFAIT : tempo 96 -> 160 BPM, couches qui s'ajoutent
// (kick / hats / caisse / basse / arpège / pad), filtre du bus musique qui s'ouvre.
// Chaque pression du joueur joue un « bit » dont la hauteur monte avec le combo (300 -> 1200 Hz).
// Raté -> sting (mini-thème dissonant descendant) + combo remis à 0. Victoire -> arpège montant.
let musicTimer = null;
let musicStep = 0;
let musicNext = 0;
let musicOn = false;
let musicScene = 'menu'; // v1.3.113 : 'menu' | 'race' — le menu a son propre thème, fondu vers la course
let musicCombo = 0;
let musicFloor = 0; // v1.3.102 : plancher d'intro — les 1ers jugements ne font plus chuter le groove
let schedCombo = 0; // combo réellement joué par le séquenceur (changé en début de mesure)
let musicBus = null; // gain + lowpass dont la fréquence de coupure suit l'intensité
let noiseBuf = null;

// --- helpers purs (testables headless) ---
export function comboIntensity(combo) {
  const c = Number.isFinite(combo) ? Math.max(0, combo) : 0;
  return Math.min(1, c / 16);
}
export function musicTempo(combo) {
  return Math.round((curTheme.base || 96) + comboIntensity(combo) * 64); // v1.3.92 : base du niveau + combo (jusqu'à +64 BPM)
}
export function tapFreq(combo) {
  const c = Number.isFinite(combo) ? Math.max(0, combo) : 0;
  return Math.round(300 * Math.pow(2, Math.min(c, 24) / 12)); // 300 Hz -> 1200 Hz max
}
// v1.3.108 : montée harmonique douce sur les PARFAIT consécutifs, plafonnée à 12
export function perfectHarmonicFreq(combo) {
  const c = Number.isFinite(combo) ? Math.max(0, combo) : 0;
  return Math.round(880 * Math.pow(2, Math.min(c, 12) / 24));
}
export function musicLayers(combo) {
  const i = comboIntensity(combo);
  return { kick: i > 0.05, hat8: i > 0.25, snare: i > 0.45, bass: i > 0.2, pad: i > 0.4, arp: i > 0.6, hat16: i > 0.8 };
}
export function setMusicCombo(n) {
  const v = Number.isFinite(n) ? Math.max(0, Math.min(99, n)) : 0;
  if (v === 0) musicFloor = 0;
  musicCombo = Math.max(v, musicFloor);
}
// PARFAIT ouvre le groove, BIEN le garde, OK le calme sans le couper. Le raté passe par musicSting (0).
export function musicComboForJudge(combo, result) {
  const c = Number.isFinite(combo) ? Math.max(0, combo) : 0;
  if (result === 'perfect') return Math.max(c, 5);
  if (result === 'good') return Math.max(c, 3);
  if (result === 'passable') return Math.max(2, Math.round(c * 0.5));
  return Math.max(2, c);
}
export function getMusicState() {
  return { combo: musicCombo, intensity: comboIntensity(musicCombo), tempo: musicTempo(musicCombo), on: musicOn };
}

// v1.3.92 : thème musical PAR NIVEAU — chaque niveau a sa tonalité, son mode, sa progression
// (tons relatifs) et son tempo de base. Le séquenceur reste ancré sur chaque ligne (pas + kick, v1.3.76),
// donc le beat musical tombe SUR les lignes du niveau.
const LEVEL_THEMES = [
  { root: 220.0, mode: 'minor', prog: [0, -4, 2, -2], base: 96 },   // La mineur
  { root: 246.94, mode: 'minor', prog: [0, -2, -4, 2], base: 104 },  // Si b mineur
  { root: 196.0, mode: 'major', prog: [0, 4, 7, 9], base: 112 },     // Sol majeur
  { root: 261.63, mode: 'minor', prog: [0, 2, -4, -2], base: 120 },  // Do mineur
  { root: 174.61, mode: 'major', prog: [0, 2, 7, 4], base: 100 },    // Fa majeur
  { root: 293.66, mode: 'minor', prog: [0, -4, -2, 2], base: 128 },   // Re mineur
  { root: 164.81, mode: 'minor', prog: [0, 5, 2, -4], base: 92 },    // Mi b mineur
  { root: 233.08, mode: 'major', prog: [0, 4, 9, 7], base: 116 },    // Si b majeur
];
let curTheme = LEVEL_THEMES[0];
export function setMusicLevel(levelId) { // thème du niveau joué (appelé par musicKick au lancement)
  const i = (Math.abs(Math.trunc(Number(levelId) || 1)) - 1) % LEVEL_THEMES.length;
  curTheme = LEVEL_THEMES[i] || LEVEL_THEMES[0];
  return curTheme;
}
export function getMusicLevel() { return curTheme; }
function themeChords() { // 4 mesures -> 4 accords [fond, tierce, quinte] en Hz depuis root/mode/prog
  return curTheme.prog.map((st) => {
    const r = curTheme.root * Math.pow(2, st / 12);
    const third = curTheme.mode === 'major' ? 4 : 3;
    return [r, r * Math.pow(2, third / 12), r * Math.pow(2, 7 / 12)];
  });
}

function getBus(c) {
  if (!musicBus) {
    const g = c.createGain();
    g.gain.value = 0.5;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.connect(f).connect(c.destination);
    musicBus = { g, f };
  }
  return musicBus;
}

function getNoise(c) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function env(g, t0, a, peak, dur) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

function oscNote(c, dest, t0, freq, dur, type, peak, slideTo) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  env(g, t0, 0.008, peak, dur);
  o.connect(g).connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noiseHit(c, dest, t0, dur, peak, filterType, freq) {
  const src = c.createBufferSource();
  src.buffer = getNoise(c);
  const f = c.createBiquadFilter();
  f.type = filterType;
  f.frequency.value = freq;
  const g = c.createGain();
  env(g, t0, 0.004, peak, dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

function scheduleStep(step, t0) {
  const c = ac();
  if (!c) return;
  const bus = getBus(c);
  const inten = comboIntensity(schedCombo);
  // le filtre du bus s'ouvre avec l'intensité : plus intense = plus brillant
  bus.f.frequency.setTargetAtTime(500 + inten * 4200, t0, 0.05);
  const layers = musicLayers(schedCombo);
  const bar = Math.floor(step / 16) % 4;
  const chord = themeChords()[bar]; // v1.3.92 : accords du thème du niveau
  const s = step % 16;
  const root = chord[0] / 2;
  if (layers.kick && (s % 4 === 0 || (s === 14 && inten > 0.75))) oscNote(c, bus.g, t0, 150, 0.14, 'sine', 0.5, 45);
  if (layers.hat8 && s % 2 === 0) noiseHit(c, bus.g, t0, 0.03, layers.hat16 ? 0.1 : 0.06, 'highpass', 6500);
  if (layers.hat16 && s % 2 === 1) noiseHit(c, bus.g, t0, 0.02, 0.05, 'highpass', 8000);
  if (layers.snare && (s === 4 || s === 12)) {
    noiseHit(c, bus.g, t0, 0.12, 0.25, 'bandpass', 1800);
    oscNote(c, bus.g, t0, 190, 0.1, 'triangle', 0.2);
  }
  if (layers.bass && s % 2 === 0) {
    const f = root * (s % 8 === 6 ? 1.5 : 1);
    oscNote(c, bus.g, t0, f, 0.16, 'sawtooth', 0.16, f * 0.99);
  }
  if (layers.pad && s === 0) {
    for (const f of chord) oscNote(c, bus.g, t0, f, 1.6, 'sawtooth', 0.045);
  }
  if (layers.arp) {
    const seq = [chord[0], chord[1], chord[2], chord[0] * 2, chord[2], chord[1], chord[0] * 2, chord[2]];
    oscNote(c, bus.g, t0, seq[s % 8], 0.09, 'square', 0.06);
  }
}

function schedule() {
  if (rhythmOn) return; // v1.3.111 : le groove BPM lookahead remplace le séquenceur combo
  if (!musicOn || !enabled) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const c = ac();
  if (!c) return;
  const ahead = c.currentTime + 0.28; // v1.3.102 : lookahead plus large — le démarrage de niveau ne fait plus de trou
  const stepDur = () => 60 / musicTempo(schedCombo) / 4;
  if (!musicNext) musicNext = c.currentTime + 0.06;
  else if (musicNext < c.currentTime && musicNext >= c.currentTime - 0.03) musicNext = c.currentTime;
  else if (musicNext < c.currentTime - 0.03) {
    // en retard : on saute les pas manqués au lieu de tout rejouer d'un coup (saccade)
    while (musicNext < c.currentTime) {
      musicNext += stepDur();
      musicStep++;
    }
  }
  while (musicNext < ahead) {
    if (musicStep % 16 === 0) schedCombo = musicCombo; // tempo/couches calés sur la mesure
    scheduleStep(musicStep, musicNext);
    musicNext += stepDur(); // doubles croches, tempo selon combo de la mesure
    musicStep++;
  }
}

// v1.3.76 : ancre la musique sur le rythme des LIGNES — appelé quand une ligne atteint les
// roues : un pas du séquenceur + un kick accent sont joués EXACTEMENT à ce moment, et le
// scheduler lookahead est re-calé dessus (la musique ne dérive plus par rapport aux lignes).
export function musicLineAnchor() {
  if (!musicOn || !enabled) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + 0.02;
  // v1.3.97 : kick d'accent sur la ligne seulement. Un scheduleStep + musicStep++ en plus
  // doublait la note et faisait avancer le tempo à chaque ligne (le groove « sautait »).
  const step = 60 / musicTempo(schedCombo || musicCombo) / 4;
  try {
    oscNote(c, getBus(c).g, t0, 150, 0.12, 'sine', 0.35, 45);
  } catch { /* ignore */ }
  // v1.3.102 : on ne saute plus de pas à chaque ligne (ça saccadait dès les 1ers combos).
  // Recalage seulement si la grille a vraiment dérivé. Le lookahead déjà programmé n'est pas rejoué.
  if (musicNext < t0) musicNext = t0 + 60 / musicTempo(musicCombo) / 4;
  else if (Math.abs(musicNext - t0) > 0.22) musicNext = t0 + step;
}

export function setMusicEnabled(on) {
  musicOn = !!on;
  if (musicOn) {
    if (musicScene === 'menu') startMenuMusic();
    else startMusic();
  } else {
    stopMusic();
    stopMenuMusic(true);
    pauseRhythmGroove();
  }
}

function startMusic() {
  if (musicTimer || !hasAudio()) return; // headless -> pas de timer (pas de fuite de timer)
  // v1.3.93 : ne PAS reset musicStep/musicNext ici — musicKick les a déjà calés (sinon double downbeat)
  musicTimer = setInterval(schedule, 25);
}

// v1.3.65 : à appeler au LANCEMENT d'une partie (clic « Jouer » = geste utilisateur) — reprend le
// contexte audio (autoplay) et resynchronise le séquenceur pour que la musique démarre tout de suite.
export function musicKick(levelId) {
  if (levelId != null) setMusicLevel(levelId); // v1.3.92 : thème musical DU niveau (state pure, même headless)
  musicFloor = 8; // v1.3.102 : le 1er PARFAIT/BIEN ne redescend plus l'intro (8 -> 5/3), source de saccade
  setMusicCombo(8); // v1.3.93 : INTRO — groove complet dès le 1er pas (combo 0 = silence sinon), le 1er juge remettra le vrai combo
  schedCombo = 8;
  musicScene = 'race';
  fadeOutMenuMusic(0.45); // v1.3.113 : fondu menu -> course
  const c = ac(); // crée/reprend le contexte (autorisé car appelé depuis un geste)
  if (!c) return;
  if (c.state === 'suspended') c.resume(); // v1.3.91 : reprise explicite — sinon le 1er niveau démarre muet/en retard
  stopMusic(); // v1.3.91 : restart propre à chaque niveau
  musicStep = 0;
  const t0 = c.currentTime + 0.05; // v1.3.93 : downbeat dans 50 ms (pas après un tick de 25 ms + 60 ms)
  musicNext = t0 + 60 / musicTempo(musicCombo) / 4;
  if (musicOn && enabled) {
    scheduleStep(musicStep, t0); // v1.3.93 : 1er pas (downbeat) joué IMMÉDIATEMENT
    oscNote(c, getBus(c).g, t0, 150, 0.16, 'sine', 0.55, 45); // v1.3.93 : kick d'intro bien présent
    musicStep = 1;
    startMusic();
  }
}

function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}

// « bit » à chaque pression du joueur : hauteur qui monte avec le combo + mini-kick
function tapBeat() {
  tone(tapFreq(musicCombo), 0.06, 'square', 0.1);
  tone(120, 0.05, 'sine', 0.12, 0, -60);
}

// mini-thème d'échec : 3 notes descendantes dissonantes (2 osc detunés par note) + boom,
// et le combo retombe à 0 -> la musique se calme derrière
export function musicSting() {
  musicFloor = 0;
  musicCombo = 0;
  schedCombo = 0;
  if (!enabled) return;
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + 0.02;
    [233.08, 220.0, 207.65].forEach((f, i) => {
      oscNote(c, c.destination, t0 + i * 0.13, f, 0.16, 'sawtooth', 0.16);
      oscNote(c, c.destination, t0 + i * 0.13, f * 1.035, 0.16, 'sawtooth', 0.12); // detune -> dissonance
    });
    oscNote(c, c.destination, t0 + 0.42, 90, 0.35, 'sine', 0.4, 40); // boom
  } catch {
    /* audio indisponible */
  }
}

// --- v1.3.46 : beat calé sur chaque ligne (style Geometry Dash) ---
// Le jeu appelle scheduleLineBeat(tSec, key) à chaque frame avec le temps restant avant
// qu'une ligne atteigne un essieu : un « tic » est joué EXACTEMENT à ce moment -> un joueur
// confirmé peut jouer rien qu'à l'oreille. Si la vitesse change, le tic est re-calé (stop + re-programmé).
const beatSched = new Map(); // key -> { osc, at }
// v1.3.92 : le bip joue à −45 ms (AVANT la ligne, pas à 0). Comme l'humain réagit en retard au son,
// un bip à −45 ms permet de taper au plus près du 0 ms (fenêtre PARFAIT ±45 ms). Latence de sortie compensée.
const BEAT_OFFSET_S = -0.045;
export function scheduleLineBeat(tSec, key) {
  if (!enabled || !hasAudio()) return;
  if (!(tSec < 0.7)) return; // v1.3.91 : plus de borne basse — le bip part même si une frame saute le 0 (haute vitesse / bas fps)
  const c = ac();
  if (!c) return;
  // v1.3.91 : compense la latence de SORTIE audio (outputLatency, souvent 20-150 ms sur mobile) :
  // sans ça, le bip sonne en RETARD par rapport au moment visuel où la ligne passe sous la roue
  const rawLat = (typeof c.outputLatency === 'number' && isFinite(c.outputLatency) && c.outputLatency > 0) ? c.outputLatency : 0;
  const lat = Math.min(0.06, rawLat); // v1.3.97 : plafond 60 ms — un outputLatency gonflé jouait le bip bien avant la ligne
  const prev = beatSched.get(key);
  if (prev) {
    if (prev.at <= 0.02) return; // v1.3.91 : bip déjà tiré (0 ms atteint ou passé) — on ne reprogramme pas (anti double-bip)
    if (Math.abs(prev.at - tSec) < 0.06) return; // déjà calé à peu près juste
    try { prev.osc.stop(); } catch { /* déjà arrêté */ }
    beatSched.delete(key);
  }
  const t0 = c.currentTime + Math.max(0, tSec + BEAT_OFFSET_S - lat - audioOffsetMs / 1000); // v1.3.92 : calé à −45 ms ; v1.3.111 : décalage Bluetooth
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'square';
  o.frequency.setValueAtTime(1250, t0);
  o.frequency.exponentialRampToValueAtTime(620, t0 + 0.045);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.13, t0 + 0.004); // v1.3.91 : plus doux (0.22 -> 0.13) — moins « métronome » agressif
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07); // v1.3.91 : plus court
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + 0.1);
  beatSched.set(key, { osc: o, at: tSec });
}
export function clearLineBeats() {
  for (const [, v] of beatSched) {
    try { v.osc.stop(); } catch { /* ignore */ }
  }
  beatSched.clear();
}

// thème de victoire : arpège de La mineur montant
export function musicVictory() {
  if (!enabled) return;
  const c = ac();
  if (!c) return;
  try {
    [220, 261.63, 329.63, 440, 523.25, 659.25, 880].forEach((f, i) => tone(f, 0.16, 'triangle', 0.14, 0.05 + i * 0.09));
  } catch {
    /* audio indisponible */
  }
}

export function playPerfectCombo(combo) {
  sfx.perfect();
  const f = perfectHarmonicFreq(combo);
  tone(f * 1.5, 0.11, 'sine', 0.07, 0.02);
  tone(f * 2, 0.09, 'triangle', 0.04, 0.045);
}

export function feverChime() {
  tone(523.25, 0.1, 'triangle', 0.16);
  tone(783.99, 0.14, 'sine', 0.14, 0.06);
  tone(1046.5, 0.2, 'sine', 0.12, 0.12);
  tone(1318.5, 0.16, 'triangle', 0.08, 0.18);
}

export const sfx = {
  tap: () => tapBeat(), // v1.3.42 : bit à chaque pression, hauteur selon le combo
  perfect: () => {
    tone(880, 0.12, 'sine', 0.2);
    tone(1320, 0.18, 'sine', 0.13, 0.05);
  },
  good: () => tone(660, 0.1, 'sine', 0.15),
  passable: () => tone(440, 0.1, 'triangle', 0.11),
  fail: () => tone(160, 0.5, 'sawtooth', 0.2, 0, -100),
  miss: () => tone(220, 0.28, 'sawtooth', 0.16, 0, -90),
  coin: () => {
    tone(990, 0.07, 'square', 0.07);
    tone(1480, 0.14, 'square', 0.07, 0.07);
  },
  closeCall: () => {
    tone(988, 0.08, 'square', 0.12);
    tone(1318, 0.12, 'sine', 0.1, 0.04);
  },
  click: () => tone(700, 0.05, 'triangle', 0.09),
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'sine', 0.15, i * 0.09));
  },
};

// --- Packs de sons (boutique, 100 % cosmétiques) ---
const BASE_SFX = { ...sfx };

const SOUND_PACK_VARIANTS = {
  arcade: {
    tap: () => tone(440, 0.06, 'square', 0.12),
    perfect: () => {
      tone(660, 0.08, 'square', 0.18);
      tone(990, 0.12, 'square', 0.16, 0.06);
    },
    good: () => tone(520, 0.08, 'square', 0.14),
    passable: () => tone(392, 0.08, 'square', 0.1),
    fail: () => tone(180, 0.4, 'square', 0.2, 0, -120),
    miss: () => tone(200, 0.25, 'square', 0.16, 0, -80),
    coin: () => {
      tone(880, 0.06, 'square', 0.08);
      tone(1320, 0.12, 'square', 0.08, 0.06);
    },
    click: () => tone(620, 0.04, 'square', 0.1),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'square', 0.14, i * 0.08)),
  },
  synthwave: {
    tap: () => tone(300, 0.09, 'sawtooth', 0.08, 0, 120),
    perfect: () => {
      tone(523, 0.14, 'sawtooth', 0.16, 0, 400);
      tone(1047, 0.2, 'sine', 0.12, 0.06);
    },
    good: () => tone(392, 0.1, 'sawtooth', 0.12, 0, 80),
    passable: () => tone(330, 0.1, 'triangle', 0.1),
    fail: () => tone(120, 0.6, 'sawtooth', 0.22, 0, -60),
    miss: () => tone(160, 0.3, 'sawtooth', 0.15, 0, -50),
    coin: () => {
      tone(784, 0.07, 'triangle', 0.1);
      tone(1568, 0.16, 'triangle', 0.1, 0.07);
    },
    click: () => tone(500, 0.05, 'sawtooth', 0.08, 0, 100),
    win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.13, i * 0.07)),
  },
};

export function applySoundPack(id) {
  Object.assign(sfx, BASE_SFX);
  const v = SOUND_PACK_VARIANTS[id];
  if (v) Object.assign(sfx, v);
}

// --- v1.3.111 : groove BPM lookahead (AudioContext.currentTime, zéro dérive) ---
let rhythmOn = false;
let rhythmPaused = false;
let rhythmTimer = null;
let rhythmNext = 0;
let rhythmStep = 0;
let rhythmBpm = 108;
let rhythmFever = false;
let rhythmStartAt = 0;

function rhythmStepDur() {
  return beatIntervalSec(rhythmBpm) / 4;
}

function scheduleRhythmStep(step, t0) {
  const c = ac();
  if (!c) return;
  const bus = getBus(c);
  const s = step % 16;
  const beat = s % 4 === 0;
  const fever = rhythmFever;
  bus.f.frequency.setTargetAtTime(fever ? 4200 : 1800, t0, 0.04);
  bus.g.gain.setTargetAtTime(fever ? 0.62 : 0.48, t0, 0.05);
  if (s === 0 || s === 8) oscNote(c, bus.g, t0, fever ? 160 : 148, 0.13, 'sine', fever ? 0.42 : 0.32, 42);
  if (s % 2 === 1) noiseHit(c, bus.g, t0, 0.025, fever ? 0.09 : 0.055, 'highpass', fever ? 8200 : 6800);
  if (beat && s % 8 !== 0) {
    noiseHit(c, bus.g, t0, 0.08, 0.12, 'bandpass', 1900);
  }
  if (s % 4 === 0) {
    const root = (getMusicLevel().root || 220) / 2;
    oscNote(c, bus.g, t0, root, fever ? 0.18 : 0.14, 'sawtooth', fever ? 0.14 : 0.1, root * 0.99);
  }
  if (fever || s % 2 === 0) {
    const chord = themeChords()[Math.floor(step / 16) % 4];
    const seq = [chord[0], chord[1], chord[2], chord[0] * 2];
    oscNote(c, bus.g, t0, seq[s % 4], 0.08, fever ? 'square' : 'triangle', fever ? 0.07 : 0.035);
  }
}

function scheduleRhythm() {
  if (!rhythmOn || rhythmPaused || !enabled || !musicOn) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const c = ac();
  if (!c) return;
  const ahead = c.currentTime + 0.22;
  const stepDur = rhythmStepDur();
  const offset = audioOffsetMs / 1000;
  if (!rhythmNext) rhythmNext = c.currentTime + 0.04;
  else if (rhythmNext < c.currentTime - 0.03) {
    while (rhythmNext < c.currentTime) {
      rhythmNext += stepDur;
      rhythmStep++;
    }
  }
  while (rhythmNext < ahead) {
    scheduleRhythmStep(rhythmStep, Math.max(c.currentTime, rhythmNext - offset));
    rhythmNext += stepDur;
    rhythmStep++;
  }
}

export function startRhythmGroove(bpm) {
  rhythmBpm = Number.isFinite(bpm) && bpm > 0 ? bpm : 108;
  rhythmOn = true;
  rhythmPaused = false;
  rhythmFever = false;
  rhythmStep = 0;
  const c = ac();
  if (!c) {
    rhythmStartAt = 0;
    return;
  }
  if (c.state === 'suspended') c.resume();
  stopMusic();
  const t0 = c.currentTime + 0.05;
  rhythmStartAt = t0;
  rhythmNext = t0;
  if (musicOn && enabled) {
    scheduleRhythmStep(0, Math.max(c.currentTime, t0 - audioOffsetMs / 1000));
    rhythmStep = 1;
    rhythmNext = t0 + rhythmStepDur();
    if (!rhythmTimer && hasAudio()) rhythmTimer = setInterval(scheduleRhythm, 25);
  }
}

export function setRhythmBpm(bpm) {
  if (Number.isFinite(bpm) && bpm > 0) rhythmBpm = Math.max(60, Math.min(200, bpm));
}

export function setRhythmFever(on) {
  rhythmFever = !!on;
}

export function pauseRhythmGroove() {
  rhythmPaused = true;
  if (rhythmTimer) {
    clearInterval(rhythmTimer);
    rhythmTimer = null;
  }
}

export function resumeRhythmGroove() {
  if (!rhythmOn || !rhythmPaused) return;
  rhythmPaused = false;
  const c = ac();
  if (c) rhythmNext = c.currentTime + 0.04;
  if (musicOn && enabled && !rhythmTimer && hasAudio()) rhythmTimer = setInterval(scheduleRhythm, 25);
}

export function stopRhythmGroove() {
  rhythmOn = false;
  rhythmPaused = false;
  rhythmFever = false;
  rhythmStep = 0;
  rhythmNext = 0;
  rhythmStartAt = 0;
  if (rhythmTimer) {
    clearInterval(rhythmTimer);
    rhythmTimer = null;
  }
}

export function getRhythmClock() {
  const c = ctx;
  if (!c || !rhythmOn) return { time: 0, bpm: rhythmBpm, phase: 0, on: rhythmOn, paused: rhythmPaused };
  const t = Math.max(0, c.currentTime - rhythmStartAt + audioOffsetMs / 1000);
  const interval = beatIntervalSec(rhythmBpm);
  const phase = interval > 0 ? ((t % interval) + interval) % interval / interval : 0;
  return { time: t, bpm: rhythmBpm, phase, on: rhythmOn, paused: rhythmPaused };
}

export function isRhythmGrooveOn() {
  return rhythmOn && !rhythmPaused;
}

// --- v1.3.113 : thème du menu — nappe chaude, groove lent, fondu vers la course ---
let menuTimer = null;
let menuNext = 0;
let menuStep = 0;
let menuBus = null;
let menuWanted = false;
const MENU_BPM = 86;
const MENU_PROG = [
  [220.00, 261.63, 329.63], // La mineur
  [174.61, 220.00, 261.63], // Fa majeur
  [196.00, 246.94, 293.66], // Sol majeur
  [164.81, 196.00, 246.94], // Mi mineur
];

function getMenuBus(c) {
  if (!menuBus) {
    const g = c.createGain();
    g.gain.value = 0.0001;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    g.connect(f).connect(c.destination);
    menuBus = { g, f };
  }
  return menuBus;
}

function menuStepDur() {
  return 60 / MENU_BPM / 2; // croches
}

function scheduleMenuStep(step, t0) {
  const c = ac();
  if (!c) return;
  const bus = getMenuBus(c);
  const chord = MENU_PROG[Math.floor(step / 8) % 4];
  const s = step % 8;
  if (s === 0) {
    for (const f of chord) oscNote(c, bus.g, t0, f, 2.4, 'sine', 0.045);
    oscNote(c, bus.g, t0, chord[0] / 2, 1.8, 'triangle', 0.05);
  }
  if (s === 0 || s === 4) oscNote(c, bus.g, t0, 92, 0.18, 'sine', 0.11, 48);
  if (s % 2 === 1) noiseHit(c, bus.g, t0, 0.03, 0.028, 'highpass', 5200);
  const melody = [chord[2], chord[1], chord[2] * 2, chord[0] * 2, chord[2], chord[1], chord[0], chord[1]];
  if (s === 2 || s === 5 || s === 7) oscNote(c, bus.g, t0, melody[s], 0.28, 'triangle', 0.038);
}

function scheduleMenu() {
  if (!menuWanted || !musicOn || !enabled) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const c = ac();
  if (!c) return;
  const ahead = c.currentTime + 0.32;
  const dur = menuStepDur();
  if (!menuNext) menuNext = c.currentTime + 0.05;
  else if (menuNext < c.currentTime - 0.04) {
    while (menuNext < c.currentTime) {
      menuNext += dur;
      menuStep++;
    }
  }
  while (menuNext < ahead) {
    scheduleMenuStep(menuStep, menuNext);
    menuNext += dur;
    menuStep++;
  }
}

export function setMusicScene(scene) {
  musicScene = scene === 'race' ? 'race' : 'menu';
}

export function getMusicScene() {
  return musicScene;
}

export function startMenuMusic() {
  musicScene = 'menu';
  menuWanted = true;
  if (!musicOn || !enabled || !hasAudio()) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const c = ac();
  if (!c) return;
  if (c.state === 'suspended') {
    armMenuMusicUnlock();
    return;
  }
  stopMusic();
  const bus = getMenuBus(c);
  try {
    bus.g.gain.cancelScheduledValues(c.currentTime);
    bus.g.gain.setTargetAtTime(0.22, c.currentTime, 0.18);
  } catch { /* ignore */ }
  if (!menuNext) menuNext = c.currentTime + 0.06;
  if (!menuTimer) menuTimer = setInterval(scheduleMenu, 40);
}

export function pauseMenuMusic() {
  menuWanted = false;
  if (menuTimer) {
    clearInterval(menuTimer);
    menuTimer = null;
  }
}

export function stopMenuMusic(immediate) {
  pauseMenuMusic();
  menuStep = 0;
  menuNext = 0;
  const c = ctx;
  if (menuBus && c) {
    try {
      menuBus.g.gain.cancelScheduledValues(c.currentTime);
      if (immediate) menuBus.g.gain.setValueAtTime(0.0001, c.currentTime);
      else menuBus.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.12);
    } catch { /* ignore */ }
  }
}

export function fadeOutMenuMusic(seconds = 0.45) {
  const c = ctx;
  menuWanted = false;
  if (menuTimer) {
    clearInterval(menuTimer);
    menuTimer = null;
  }
  if (menuBus && c) {
    try {
      const t = Math.max(0.08, Number(seconds) || 0.45);
      menuBus.g.gain.cancelScheduledValues(c.currentTime);
      menuBus.g.gain.setTargetAtTime(0.0001, c.currentTime, t / 3);
    } catch { /* ignore */ }
  }
}

export function fadeInMenuMusic() {
  musicScene = 'menu';
  stopMusic();
  stopRhythmGroove();
  startMenuMusic();
}

let menuUnlockArmed = false;
export function armMenuMusicUnlock() {
  if (menuUnlockArmed || typeof window === 'undefined') return;
  menuUnlockArmed = true;
  const go = () => {
    menuUnlockArmed = false;
    try {
      unlockAudio();
      warmAudio();
      if (musicScene === 'menu' && musicOn && enabled) startMenuMusic();
    } catch { /* audio indisponible */ }
  };
  window.addEventListener('pointerdown', go, { once: true, passive: true });
  window.addEventListener('keydown', go, { once: true });
  window.addEventListener('touchstart', go, { once: true, passive: true });
}

export function isMenuMusicOn() {
  return menuWanted && musicScene === 'menu';
}

// v1.3.115 : métronome de calibration 5 taps (120 BPM) — arrêt propre à la fermeture.
let calibTimer = null;
let calibBeatHandler = null;
let calibBeatIndex = 0;

export function playCalibClick(accent = false) {
  if (!enabled) return;
  try {
    unlockAudio();
    tone(accent ? 1480 : 980, 0.055, 'square', accent ? 0.16 : 0.11, 0, accent ? -420 : -260);
  } catch {
    /* audio indisponible */
  }
}

export function stopCalibMetronome() {
  if (calibTimer) {
    clearTimeout(calibTimer);
    calibTimer = null;
  }
  calibBeatHandler = null;
  calibBeatIndex = 0;
}

export function startCalibMetronome(bpm, onBeat) {
  stopCalibMetronome();
  try { unlockAudio(); } catch { /* audio indisponible */ }
  const interval = Math.max(200, Math.round(60000 / (Number(bpm) > 0 ? Number(bpm) : 120)));
  calibBeatHandler = typeof onBeat === 'function' ? onBeat : null;
  const tick = () => {
    const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const idx = calibBeatIndex++;
    playCalibClick(idx % 4 === 0);
    if (calibBeatHandler) {
      try { calibBeatHandler(idx, t); } catch { /* UI fermée */ }
    }
    calibTimer = setTimeout(tick, interval);
  };
  calibTimer = setTimeout(tick, 280);
  return interval;
}

export function calibMetronomeRunning() {
  return calibTimer != null;
}
