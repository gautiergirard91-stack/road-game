import { WINDOWS, CONTINUE_BASE_COST, LEVELS } from './data.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function judge(dtMs, windows = WINDOWS) {
  if (!Number.isFinite(dtMs)) return null; // v1.3.27 : NaN (ex: vitesse 0) ne doit jamais passer pour un jugement
  const a = Math.abs(dtMs);
  if (a <= windows.perfect) return 'perfect';
  if (a <= windows.good) return 'good';
  if (a <= windows.passable) return 'passable';
  return null;
}

export const BASE_POINTS = { perfect: 100, good: 60, passable: 25 };

export function pointsFor(result, combo) {
  const base = BASE_POINTS[result] || 0; // v1.3.27 : result inconnu/NaN -> 0, jamais NaN
  const c = Number.isFinite(combo) ? combo : 0;
  return Math.round(base * (1 + Math.min(c, 40) * 0.05));
}

// v1.3.113 : plafond RTDB par ligne auteur (Permis A / Pilote = 2 taps, doubles pDouble, Fever ×1.5).
// Ancien plafond lines*600 trop bas : un full perfect « Double vue » (~24 800 pts / 28 lignes) était refusé.
export const RTDB_SCORE_PER_LINE = 1600;
export function rtdbScoreCap(lines) {
  const n = Math.max(1, Math.min(10000, Math.floor(Number(lines) || 1)));
  return n * RTDB_SCORE_PER_LINE;
}

// Plafond théorique d'un score honnête : chaque ligne PARFAIT au combo max, plus les doubles.
// Un score au-dessus n'est pas envoyé au classement (la sauvegarde locale, elle, reste sur l'appareil).
export function maxPlausibleScore(level, stats) {
  const authored = Math.max(1, Math.floor(Number(level && level.lines)) || 1);
  const seen = Math.max(0, Math.floor(Number(stats && stats.lines)) || 0);
  const endless = !!(level && level.endless);
  // v1.3.113 : pDouble ajoute des lignes au-delà de level.lines ; Permis A / Pilote jugent 2 essieux.
  const axleMul = level && level.diff && level.diff !== 'auto' ? 2 : 1;
  const nLines = Math.max(authored, seen);
  const hits = endless ? Math.max(seen, 1) * 2 + 4 : Math.ceil(nLines * 1.45) * axleMul + 8;
  // v1.3.108 : le Mode Fever applique ×1.5 sur les hits scorés — le plafond honnête suit
  // v1.3.120 : marge encaissement de combo + timing serré (reste sous lines*1600 RTDB)
  const extra = Math.round(nLines * 40);
  return Math.round(hits * pointsFor('perfect', 40) * 1.5) + extra;
}
export function scoreIsPlausible(level, stats) {
  const score = Number(stats && stats.score);
  if (!Number.isFinite(score) || score < 0) return false;
  return score <= maxPlausibleScore(level, stats);
}

// Vitesse de pointe d'un niveau : nominale × bonus PARFAIT (+80 %) × plafond Survie (×2,4).
export function peakSpeedFor(level) {
  const base = Number(level && level.speed);
  const speed = Number.isFinite(base) && base > 0 ? base : 270;
  const endless = !!(level && level.endless);
  return speed * (endless ? 2.4 : 1) * 1.8;
}

// Écart minimal (px) pour que deux lignes restent hors de la fenêtre OK à la vitesse de pointe.
export function minPlayableGapPx(speed, windows = WINDOWS) {
  const spd = Number.isFinite(speed) && speed > 0 ? speed : 270;
  const pass = windows && Number.isFinite(windows.passable) ? windows.passable : WINDOWS.passable;
  return Math.ceil((pass / 1000) * spd) + 8;
}

// Fantôme du record : indexé par ligne (_gi), pas par ordre chronologique des taps.
export function ghostByLine(taps) {
  const out = [];
  if (!Array.isArray(taps)) return out;
  let seq = 0;
  for (const tp of taps) {
    if (!tp || tp.miss) continue;
    const i = Number.isFinite(tp.i) ? tp.i : seq++;
    if (typeof tp.dt === 'number') out[i] = tp;
    else out[i] = { dt: 0, a: tp.a };
  }
  return out;
}

export function buildPattern(level, seed, mode = 'auto') {
  const rand = mulberry32(seed);
  let types = Object.keys(level.w || {}).filter((k) => level.w[k] > 0);
  if (!types.length) types = ['dash']; // v1.3.27 : poids corrompus -> dash par défaut
  // v1.3.27 : jamais de boucle infinie, même avec un level bidouillé (lines = NaN/Infinity/énorme)
  const nLines = Math.max(1, Math.min(Math.floor(Number(level.lines)) || 1, 10000));
  const peakGap = minPlayableGapPx(peakSpeedFor(level));
  const gapMin = Math.max(260, peakGap, Number.isFinite(level.gapMin) ? level.gapMin : 540); // v1.3.81 #9 + v1.3.103 : jouable même à vitesse bonus
  const gapMax = Number.isFinite(level.gapMax) && level.gapMax >= gapMin ? level.gapMax : gapMin + 180;
  const axle = () => (mode === 'auto' ? 'rear' : rand() < 0.5 ? 'front' : 'rear');
  const lines = [];
  let dist = Math.max(gapMax, 620);
  let crosswalks = 0; // v1.3.65 : MAX 1 passage piéton par niveau (niveaux "ville")
  lines.push({ type: 'dash', dist, axle: axle() });
  for (let i = 1; i < nLines; i++) {
    const r = rand();
    let acc = 0;
    let type = types[0];
    for (const t of types) {
      acc += level.w[t];
      if (r <= acc) {
        type = t;
        break;
      }
    }
    if (level.crosswalk && crosswalks < 1 && i > 2 && rand() < 0.1) { type = 'crosswalk'; crosswalks++; } // v1.3.65 : cap à 1
    const gap = gapMin + rand() * (gapMax - gapMin);
    dist += gap;
    lines.push({ type, dist, axle: axle() });
    if (rand() < Math.min(level.pDouble || 0, 0.35)) { // v1.3.96 : pDouble plafonné à 0,35, boss compris
      dist += Math.max(130, peakGap); // v1.3.103 : double jouable à vitesse de pointe (bonus + Survie)
      lines.push({ type: 'dash', dist, axle: axle() });
    }
  }
  return lines;
}

// v1.3.35 : étoiles par niveau — 0 si pas terminé, 1 si terminé, 2 si >= 60 % de PARFAIT, 3 si full parfait
export function starsFor(stats) {
  const s = stats || {};
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  if (!s.completed) return 0;
  if (isPerfectClear(s)) return 3;
  const judged = n(s.perfects) + n(s.goods) + n(s.passables);
  if (judged > 0 && n(s.perfects) / judged >= 0.6) return 2;
  return 1;
}

// v1.3.35 : paliers de la Survie ∞ (lignes résolues) — récompense en pièces à chaque palier,
// skin exclusive à 50 lignes
export const ENDLESS_MILESTONES = [10, 25, 50, 100, 150, 200, 300, 500];
export function endlessMilestones(prev, next) {
  const p = Number.isFinite(prev) ? prev : 0;
  const n = Number.isFinite(next) ? next : 0;
  return ENDLESS_MILESTONES.filter((m) => p < m && m <= n).map((m) => ({ m, coins: m * 2, skin: m === 50 }));
}

export function isPerfectClear(stats) {
  const s = stats || {};
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return n(s.perfects) > 0 && n(s.goods) === 0 && n(s.passables) === 0 && n(s.misses) === 0;
}

function payoutId(level) {
  const mapped = Number(level && level.payoutAs);
  if (Number.isFinite(mapped) && mapped > 0) return Math.min(15, mapped);
  const id = Number(level && level.id);
  if (!Number.isFinite(id) || id < 0) return 0;
  return Math.min(15, id); // v1.3.99 : le week-end (100) et l'orage (900) ne paient pas comme un niveau 100 ou 900
}

export function perfectClearBonus(level) {
  return 90 + payoutId(level) * 20;
}

export function coinsForResult(stats, level, completed) {
  // v1.3.27 : stats corrompues -> 0 (jamais NaN, sinon le portefeuille devenait NaN)
  const fin = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const s = stats || {};
  const id = payoutId(level);
  const perfectBonus = completed && isPerfectClear(s) ? perfectClearBonus(level) : 0;
  // v1.3.105 : économie resserrée — score/14 + 1×PARFAIT + complétion plus sobre
  return Math.round(fin(s.score) / 14) + fin(s.perfects) * 1 + (completed ? 40 + id * 8 : 0) + perfectBonus;
}

export function accuracy(stats) {
  const total = stats.perfects + stats.goods + stats.passables + stats.misses;
  if (!total) return 100;
  return Math.round(((stats.perfects + stats.goods + stats.passables) / total) * 100);
}

export function continueCost(continues) {
  return CONTINUE_BASE_COST * Math.pow(2, continues);
}

export function maxMissesFor(mode) {
  return mode === 'auto' ? 3 : 5;
}

export function firstClearBonus(level) {
  return 60 + payoutId(level) * 12;
}

// v1.3.105 : réglages Pilote par niveau — 11-13 plus lisibles, 14-15 plus serrés
export function piloteTune(level) {
  const raw = Number(level && (level.tuneAs || level.id));
  const n = Number.isFinite(raw) ? raw : 11;
  const early = n <= 13;
  return {
    sameGap: early ? 680 : 540,
    sameSpawnMin: early ? 7 : 5.2,
    sameSpawnVar: early ? 5 : 4.2,
    grace: early ? 1.45 : 1.15,
    oncomingLeadLeft: early ? 1300 : 1100,
    oncomingLeadLeftVar: 800,
    warnDist: early ? 980 : 820,
    swipeWindow: early ? 1.8 : 1.45,
    laneReturnRate: 10,
  };
}

export function axleDelta(wheelY, frontAxleY, axle) {
  return axle === 'front' ? wheelY - frontAxleY : 0;
}

// v1.3.28 : mapping zone de tap, pur et testable.
// horizontal = option "zones gauche/droite" (gauche = AV, droite = AR), sinon haut/bas.
export function zoneFromPoint(x, y, w, h, horizontal, ratio = 0.5) { // v1.3.80 : #6 ratio réglable (gros doigts = 0,6)
  if (!Number.isFinite(x) || !Number.isFinite(y) || !(w > 0) || !(h > 0)) return 'rear';
  return horizontal ? (x < w * ratio ? 'front' : 'rear') : y < h * ratio ? 'front' : 'rear';
}

// v1.3.30 : comparaison de versions "x.y.z" (sonde anti-SW-obsolète, voir main.js)
export function parseVersion(v) {
  const m = String(v || '').match(/(\d+)\.(\d+)\.(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
}
export function isNewerVersion(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i];
  }
  return false;
}

// v1.3.28 : touche clavier -> UNE SEULE action ('front' | 'rear' | 'swipe' | null).
// Avant, avec les zones horizontales ON, ArrowLeft faisait tap AV **et** swipe en même temps.
// En mode horizontal, le swipe passe sur ArrowDown / KeyS (le swipe tactile reste sur le geste).
// --- v1.3.47 : touches personnalisables (menu Paramètres) ---
export const KEY_ACTIONS = ['front', 'rear', 'swipe', 'retry']; // v1.3.49 : retry = recommencer le niveau
export const DEFAULT_KEYS = { front: 'KeyZ', rear: 'KeyS', swipe: 'ArrowLeft', retry: 'KeyR' }; // v1.3.76 : Z=AV, S=AR, flèches G/D = voies

// codes clavier plausibles (KeyboardEvent.code) — évite de garder une chaîne invalide
const KEY_CODE_RE = /^(Key[A-Z]|Digit\d|Numpad\d|Numpad(Add|Subtract|Multiply|Divide|Decimal|Enter)|Arrow(Up|Down|Left|Right)|F([1-9]|1[0-2])|Mouse(Left|Middle|Right)|Space|Enter|Escape|Tab|Backspace|Delete|Insert|Home|End|PageUp|PageDown|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Meta(Left|Right)|CapsLock|[A-Za-z0-9;=,./'\\[\\]\\-`])$/;
export function isValidKeyCode(c) {
  return typeof c === 'string' && c.length > 0 && c.length <= 24 && KEY_CODE_RE.test(c);
}

export function sanitizeKeys(k) {
  const out = { ...DEFAULT_KEYS };
  if (k && typeof k === 'object') {
    for (const a of KEY_ACTIONS) if (isValidKeyCode(k[a])) out[a] = k[a];
  }
  return out;
}

// libellé lisible d'un code clavier ("ArrowUp" -> "↑ Haut", "KeyA" -> "A", "Space" -> "Espace")
export function keyLabel(code) {
  const map = { ArrowUp: '↑ Haut', ArrowDown: '↓ Bas', ArrowLeft: '← Gauche', ArrowRight: '→ Droite', Space: 'Espace', Enter: 'Entrée', Escape: 'Échap', Tab: 'Tab', MouseLeft: '🖱️ Clic gauche', MouseMiddle: '🖱️ Clic milieu', MouseRight: '🖱️ Clic droit' }; // v1.3.49
  if (map[code]) return map[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  return String(code);
}

// retourne une copie de keys avec action->code, ou null si code est déjà prise par une autre action
export function bindKey(keys, action, code) {
  if (!KEY_ACTIONS.includes(action) || !isValidKeyCode(code)) return null;
  const next = { ...sanitizeKeys(keys) };
  for (const a of KEY_ACTIONS) if (a !== action && next[a] === code) return null; // doublon
  next[action] = code;
  return next;
}

export function keyToAction(code, horizontal, keys) {
  // v1.3.47 : les touches choisies par le joueur priment, puis repli sur le mapping intégré.
  // v1.3.76 : Z = roues AV, S = roues AR, flèches GAUCHE/DROITE = changements de voie
  // (dans toutes les orientations — le paramètre horizontal ne gouverne plus les flèches).
  const k = sanitizeKeys(keys);
  const isCustom = (a) => code === k[a] && k[a] !== DEFAULT_KEYS[a];
  if (isCustom('front')) return 'front';
  if (isCustom('rear')) return 'rear';
  if (isCustom('swipe')) return 'swipe';
  if (isCustom('retry')) return 'retry'; // v1.3.49
  if (code === 'KeyZ' || code === 'ArrowUp') return 'front';
  if (code === 'KeyS' || code === 'Space' || code === 'ArrowDown' || code === 'Enter') return 'rear';
  if (code === 'ArrowLeft') return 'swipe';
  if (code === 'ArrowRight') return 'swipeRight'; // v1.3.76 : revenir dans la voie de droite
  if (code === 'KeyR') return 'retry'; // v1.3.49
  return null;
}

// v1.3.48 : bonus de pièces selon la réactivité du résultat (temps de réaction moyen + précision).
// Le meilleur joueur fait full parfait (déjà médaillé en v1.3.35) ET a le meilleur temps de réaction.
export function reactionBonus(coins, stats) {
  const avg = avgReaction(stats); // ms (moyenne des |dtMs|), null si aucune réaction
  const acc = accuracy(stats); // 0..100
  if (!Number.isFinite(coins) || coins <= 0 || avg === null || !Number.isFinite(avg)) {
    return { coins: 0, pct: 0, avgMs: avg, acc };
  }
  let pct = 0;
  if (avg <= 40) pct += 25; // réflexes de fou
  else if (avg <= 70) pct += 15;
  else if (avg <= 110) pct += 5;
  if (acc >= 100) pct += 10; // précision parfaite
  return { coins: Math.round((coins * pct) / 100), pct, avgMs: avg, acc };
}

export function avgReaction(stats) {
  if (!stats.reactions.length) return null;
  return Math.round(stats.reactions.reduce((a, b) => a + b, 0) / stats.reactions.length);
}

// v1.3.78 : biais signé moyen des dtMs (négatif = taps en moyenne trop TÔT) — indicateur ±ms à l'écran de fin
export function biasReaction(stats) {
  const arr = stats && stats.reactionsSigned;
  if (!arr || !arr.length) return null;
  return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
}

// --- Défis & quêtes (rétention) ---

// v1.3.19 : formatage du chrono speedrun -> "m:ss.cc" (v1.3.27 : garde NaN/infini/négatif)
export function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}


// v1.3.51 : seed déterministe d'un niveau — le même niveau (id + mode) produit EXACTEMENT
// le même parcours à chaque partie (speedrun-friendly : on peut apprendre le niveau par cœur).
export function levelSeed(levelId, mode = 'auto') {
  return hashString(`lvl:${levelId}:${mode || 'auto'}`);
}

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// v1.3.81 : #23 — tiers de rang (Bronze -> Légende), calculés sur les médailles de niveau (or=3, argent=2, bronze=1 pts)
export const TIERS = [
  { id: 'bronze', name: 'Bronze', min: 0, icon: '🥉' },
  { id: 'argent', name: 'Argent', min: 10, icon: '🥈' },
  { id: 'or', name: 'Or', min: 25, icon: '🥇' },
  { id: 'platine', name: 'Platine', min: 45, icon: '💠' },
  { id: 'diamant', name: 'Diamant', min: 70, icon: '💎' },
  { id: 'legende', name: 'Légende', min: 100, icon: '👑' },
];
export function tierOf(medals) {
  let pts = 0;
  for (const k of Object.keys(medals || {})) {
    const m = Number(medals[k]);
    if (m >= 1 && m <= 3) pts += 4 - m;
  }
  let t = TIERS[0];
  for (const x of TIERS) if (pts >= x.min) t = x;
  return { ...t, pts };
}

export function weekKey(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // lundi de la semaine
  return dayKey(x);
}

// --- v1.3.36 : événement week-end (rétention J7) — samedi/dimanche ---

// Pur et déterministe : une date invalide n'est JAMAIS un week-end (pas de fallback sur "maintenant")
export function isWeekend(d = new Date()) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return false;
  const day = d.getDay();
  return day === 0 || day === 6; // dimanche = 0, samedi = 6
}

// Multiplicateur de pièces de l'événement week-end : 2 le week-end, 1 sinon
export function weekendCoinMultiplier(d = new Date()) {
  return isWeekend(d) ? 2 : 1;
}

// --- v1.3.36 : classement « amis » — filtrage par pseudo (insensible à la casse, espaces ignorés) ---
// Amis = liste de pseudos saisie par le joueur (save.friends) ; on ne lit JAMAIS les contacts
// Google du téléphone (People API = permission intrusive, voir docs/PRIVACY.md).

// v1.3.45 : éligibilité au classement EN LIGNE — pseudo + compte Google lié requis (v1.3.40),
// et PAS de fenêtres de timing élargies (option accessibilité wideWindows) : un joueur qui
// joue avec des fenêtres allongées ne doit pas apparaître dans le classement.
export function canSubmitToLeaderboard(s) {
  // v1.3.80 : #27 marqueur 0 ms = aide -> hors classement en ligne (comme wideWindows)
  // v1.3.82 : #1 entraînement, #11 fenêtres adaptatives, #5 calibration latence -> idem (aides = hors LB)
  return Boolean(s && s.pseudo && s.uid && !s.wideWindows && !s.hitMarker && !s.training && (!s.windowLevel || s.windowLevel === 'standard') && !(s.latencyOffsetMs)); // le bip (−45 ms) est optionnel et ne sort jamais du classement
}

// v1.3.82 : #2 buffer d'input (coyote time) — garde les derniers taps (ms) pour pardonner la latence, sans widen les fenêtres
export function makeInputBuffer(maxMs = 120) {
  const taps = [];
  return {
    push(t, axle) {
      taps.push({ t, axle });
      while (taps.length && taps[0].t < t - maxMs - 50) taps.shift();
    },
    // rend le tap le plus récent pour cet essieu dans la fenêtre, et le consomme
    consume(now, axle) {
      for (let i = taps.length - 1; i >= 0; i--) {
        if (taps[i].axle === axle && taps[i].t <= now && now - taps[i].t <= maxMs) {
          const [tp] = taps.splice(i, 1);
          return tp.t;
        }
      }
      return null;
    },
    size: () => taps.length,
  };
}

export function filterFriendsByPseudo(entries, friends) {
  const set = new Set(
    (Array.isArray(friends) ? friends : [])
      .map((p) => String(p == null ? '' : p).trim().toLowerCase())
      .filter(Boolean)
  );
  return (Array.isArray(entries) ? entries : []).filter((e) => e && set.has(String(e.pseudo || '').trim().toLowerCase()));
}

const CHALLENGE_KINDS = [
  { id: 'score', label: (t) => `Marquer ${t} points`, min: 300, step: 150 },
  { id: 'perfects', label: (t) => `${t} PARFAIT dans la partie`, min: 5, step: 3 },
  { id: 'combo', label: (t) => `Atteindre un combo x${t}`, min: 5, step: 2 },
  { id: 'overtakes', label: (t) => `${t} dépassement(s)`, min: 1, step: 1 },
  { id: 'complete', label: () => 'Terminer le niveau', min: 1, step: 1 },
  { id: 'nomiss', label: (t) => `0 raté sur ${t} lignes`, min: 10, step: 10 }, // v1.3.81 #14
  { id: 'maxcombo', label: (t) => `Combo max x${t}`, min: 8, step: 3 }, // v1.3.81 #14
];

// Défi du jour : identique pour tous les joueurs (dérivé de la date), avec son classement Firebase
export function dailyChallenge(d = new Date()) {
  const key = dayKey(d);
  const rand = mulberry32(hashString('dc:' + key));
  const kind = CHALLENGE_KINDS[Math.floor(rand() * CHALLENGE_KINDS.length)];
  if (kind.id !== 'overtakes') rand(); // v1.3.98 : l'ancien tirage de mode est ignoré, le palier du niveau décide
  const pool = kind.id === 'overtakes' ? LEVELS.filter((l) => l.diff === 'pilote') : LEVELS;
  const level = pool[Math.floor(rand() * pool.length)];
  const mode = level.diff || 'auto';
  const target = kind.min + Math.floor(rand() * 3) * kind.step;
  const reward = 45 + payoutId(level) * 4 + Math.round(target * (kind.id === 'score' ? 0.35 : 2));
  return { id: key, mode, levelId: level.id, kind: kind.id, target, label: kind.label(target), reward };
}

const QUEST_KINDS = [
  { id: 'runs', label: (t) => `Jouer ${t} parties`, min: 3, step: 2, reward: (t) => 30 + t * 5 },
  { id: 'perfects', label: (t) => `${t} PARFAIT cumulés`, min: 10, step: 10, reward: (t) => 40 + t * 3 },
  { id: 'overtakes', label: (t) => `${t} dépassements`, min: 3, step: 2, reward: (t) => 35 + t * 5 },
  { id: 'score', label: (t) => `${t} points cumulés`, min: 1000, step: 500, reward: (t) => Math.round(50 + t / 20) },
  { id: 'complete', label: (t) => `Terminer ${t} niveau(x)`, min: 1, step: 1, reward: (t) => 60 + t * 20 },
];

// 3 quêtes hebdo, identiques pour tous (dérivées de la semaine courante)
export function weeklyQuests(d = new Date()) {
  const wk = weekKey(d);
  const rand = mulberry32(hashString('wq:' + wk));
  const pool = [...QUEST_KINDS];
  const out = [];
  while (out.length < 3 && pool.length) {
    const k = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    const target = k.min + Math.floor(rand() * 3) * k.step;
    out.push({ id: `${wk}:${k.id}`, kind: k.id, target, label: k.label(target), reward: Math.round(k.reward(target)) });
  }
  return out;
}

function clearedFlag(save, id) {
  const c = save && save.cleared;
  return Boolean(c && (c[id] || c[String(id)]));
}

// Un niveau de campagne est lançable s'il est le 1, ou si le précédent est terminé et qu'il est payé.
export function levelIsPlayable(level, save) {
  if (!level || level.endless || level.special || level.daily || level.weekend || level.weekly) return false;
  if (level.id === 1) return true;
  const prev = clearedFlag(save, level.id - 1);
  const unlocked = Array.isArray(save && save.unlockedLevels) && save.unlockedLevels.map(Number).includes(level.id);
  const paid = !level.cost || unlocked;
  return prev && paid;
}

// ▶ Jouer : dernier niveau joué s'il est encore lançable, sinon le prochain débloqué, sinon le 1.
export function resolveQuickPlayLevel(save, levels = LEVELS) {
  const s = save && typeof save === 'object' ? save : {};
  const list = (levels || LEVELS).filter((l) => l && !l.endless && !l.special && !l.daily && !l.weekend && !l.weekly);
  const last = list.find((l) => l.id === Number(s.lastLevelId));
  if (last && levelIsPlayable(last, s)) return last;
  const open = list.filter((l) => levelIsPlayable(l, s));
  const next = open.find((l) => !clearedFlag(s, l.id));
  return next || open[open.length - 1] || list[0] || LEVELS[0];
}
