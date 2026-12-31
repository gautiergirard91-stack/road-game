import { app } from './state.js';
import { $, $$, on, escapeHtml, toast } from './dom.js';
import { LEVELS, THEMES, SKINS, EFFECTS, DIFFICULTIES, CURRENCIES, WINDOWS, ACHIEVEMENTS, THEME_SHOP, ENDLESS_LEVEL, WEEKEND_LEVEL, WEEKLY_LEVEL, SPECIAL_LEVELS, PACKS, SOUND_PACKS } from './data.js';
import { generateDailyTrack, utcDayKey, formatUtcCountdown } from './daily.js';
import { Game, CAR_STYLE_LABEL, renderCarPreview, renderEffectPreview, renderThemePreview, renderPackPreview, renderSoundPreview } from './game.js';
import * as store from './store.js';
import { sfx, setEnabled, setMusicEnabled, unlockAudio, pauseAudio, resumeAudio, applySoundPack, setMusicCombo, musicComboForJudge, musicSting, musicVictory, scheduleLineBeat, clearLineBeats, musicKick, musicLineAnchor, stopRhythmGroove, fadeInMenuMusic } from './audio.js';
import { coinsForResult, accuracy, avgReaction, biasReaction, levelSeed, weekKey, tierOf, maxMissesFor, firstClearBonus, isPerfectClear, perfectClearBonus, dailyChallenge, weeklyQuests, fmtTime, zoneFromPoint, keyToAction, isNewerVersion, starsFor, endlessMilestones, isWeekend, weekendCoinMultiplier, filterFriendsByPseudo, canSubmitToLeaderboard, keyLabel, reactionBonus, scoreIsPlausible, ghostByLine, resolveQuickPlayLevel } from './core.js';
import { Tutorial } from './tutorial.js';
import * as leaderboard from './leaderboard.js';
import * as cloudsave from './cloudsave.js';
import { restoreGoogleSession, setAuthToken, getAuthToken, signOutGoogle, isGoogleAuthConfigured, signInWithPopupGoogle } from './auth.js';
import { initAppCheck, installAppCheckFetch, appCheckDebug, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { VERSION } from './config.js';
import { pushCloud } from './cloud-sync.js';
import { openLevel, startLevel, startTutorial } from './session.js';
import { registerPreview, clearPreviews } from './ui-shop.js';
import { updateSeasonBanner } from './ui-season.js';
import { levelLabel } from './ui-leaderboard.js';
import { unlockGameCenterAchievements } from './gamecenter.js';

export const MODEL_LABEL = { berline: 'Berline', sport: 'Sport', citadine: 'Citadine', suv: '4x4', f1: 'Formule 1', camion: 'Camion', van: 'Fourgon', decapotable: 'Décapotable', kart: 'Kart', limo: 'Limousine', '2cv': '2CV', monster: 'Monster truck', supercar: 'Supercar' };

export function renderDifficultyPicker() {
  const el = $('#difficulty-picker');
  if (!el) return;
  el.innerHTML = '';
  for (const d of DIFFICULTIES) {
    const b = document.createElement('button');
    b.className = 'btn small diff-btn' + ((app.save.survivalMode || 'auto') === d.id ? ' active' : '');
    b.textContent = d.name;
    b.title = d.desc;
    b.addEventListener('click', () => {
      store.setSurvivalMode(d.id); // v1.3.96 : le sélecteur ne change que la Survie ∞
      sfx.click();
      renderDifficultyPicker();
      renderLevels();
    });
    el.appendChild(b);
  }
}

export function renderAchievements() {
  const list = $('#achievements-list');
  list.innerHTML = '';
  for (const a of ACHIEVEMENTS) {
    const unlocked = app.save.achievements.includes(a.id);
    const row = document.createElement('div');
    row.className = 'card lb-row' + (unlocked ? ' ach-done' : '');
    row.innerHTML = `<span class="lb-rank">${unlocked ? '🏅' : '🔒'}</span><div class="card-body"><div class="card-title">${a.name}</div><div class="card-sub">${a.desc} — +${a.reward} ${cur(a.currency || 'auto').icon}</div></div>`;
    list.appendChild(row);
  }
}

export function checkAchievements(stats, level) {
  const ctx = { stats, level, totals: store.get().totals, mode: app.save.difficulty, best: store.bestFlat(), trophies: store.get().trophies || {}, bestTime: store.get().bestTime || {}, wallets: store.get().wallets || {}, friends: app.save.friends || [], streak: app.save.streak || 0 }; // v1.3.44 best aplati ; v1.3.66 : + bestTime/wallets/friends/streak pour les nouveaux succès
  const newly = [];
  for (const a of ACHIEVEMENTS) {
    if (!app.save.achievements.includes(a.id)) {
      let ok = false;
      try {
        ok = a.test(ctx);
      } catch {
        ok = false;
      }
      if (ok) {
        store.unlockAchievement(a.id);
        newly.push(a);
      }
    }
  }
  if (newly.length) {
    const parts = [];
    const byCur = {};
    for (const a of newly) {
      const key = a.currency || 'auto';
      byCur[key] = (byCur[key] || 0) + a.reward;
      store.addCoins(key, a.reward);
    }
    for (const [key, n] of Object.entries(byCur)) parts.push(`+${n} ${cur(key).icon}`);
    toast(`🏅 Succès débloqué${newly.length > 1 ? 's' : ''} : ${newly.map((a) => a.name).join(', ')} (${parts.join(', ')})`);
    unlockGameCenterAchievements(newly.map((a) => a.id)).catch(() => {});
  }
}

// v1.3.69 : le 1er ping au chargement peut arriver AVANT que le jeton App Check soit prêt
// (cold start) -> 401 sous Enforce alors que tout va bien. On attend le jeton (warmAppCheck)
// puis on re-tente UNE fois avant d'afficher l'état.
export async function pingServer() {
  let ok = await leaderboard.ping(getAuthToken());
  let p = leaderboard.getPingStatus();
  if (!ok && p && p.reason === 'http-401') {
    try { await warmAppCheck(); } catch { /* ignore */ }
    ok = await leaderboard.ping(getAuthToken());
    p = leaderboard.getPingStatus();
  }
  return { ok, p };
}

export function refreshStatus() {
  $('#version-label').textContent = 'v' + VERSION;
  const el = $('#net-status');
  if (!navigator.onLine) {
    el.textContent = '🔴 Hors ligne';
    el.className = 'net-pill off';
    return;
  }
  if (!leaderboard.isOnline()) {
    el.textContent = '🟠 Local (serveur non configuré)';
    el.className = 'net-pill local';
    return;
  }
  el.textContent = '🟡 Connexion au serveur…';
  el.className = 'net-pill local';
  pingServer().then(({ ok, p }) => { // v1.3.69 : ping + retry 401 si jeton App Check pas encore prêt
    // v1.3.58 : on affiche la CAUSE (HTTP xxx / réseau / ms) et pas juste « injoignable »
    if (ok && p) {
      el.textContent = `🟢 En ligne — ${p.ms} ms`;
      el.className = 'net-pill on';
      leaderboard.flushQueue(getAuthToken(), app.save.uid, app.save.pseudo); // v1.3.66 : en ligne -> on vide la file
    } else {
      el.textContent = p && p.reason && p.reason.startsWith('http-') ? `🟠 HTTP ${p.status} (mode local)` : '🔴 Injoignable (mode local)';
      el.className = 'net-pill local';
    }
  });
}

// v1.3.36 : bannière d'événement week-end sur le menu (visible UNIQUEMENT samedi/dimanche)
export function updateWeekendBanner() {
  const b = $('#weekend-banner');
  if (!b) return;
  const we = isWeekend();
  b.classList.toggle('hidden', !we);
  const txt = $('#weekend-banner-text');
  if (txt && we) txt.textContent = '🎉 Week-end : pièces ×2 + niveau spécial « Week-end doré » dans ▶ Jouer !';
}

export function updateDailyCard() {
  const b = $('#btn-daily');
  if (!b) return;
  const dc = dailyChallenge();
  const lvl = LEVELS.find((l) => l.id === dc.levelId);
  const done = store.isChallengeDone(dc.id);
  b.textContent = done
    ? 'Défi du jour réussi'
    : `Défi du jour : ${lvl ? lvl.name : 'niveau ' + dc.levelId} — ${dc.label}`;
}

let dailyTick = 0;
export function updateDailyTrackCard() {
  const card = $('#daily-track-card');
  if (!card) return;
  const today = utcDayKey();
  const track = generateDailyTrack(today);
  const st = store.getDaily();
  const dateEl = $('#daily-track-date');
  const modEl = $('#daily-track-mod');
  const themeEl = $('#daily-track-theme');
  const countEl = $('#daily-track-count');
  const bestEl = $('#daily-track-best');
  const streakEl = $('#daily-track-streak');
  if (dateEl) dateEl.textContent = today;
  if (modEl) modEl.textContent = track.modifierName;
  if (themeEl) themeEl.textContent = `${track.themeName} · ${track.speedLabel}`;
  if (countEl) countEl.textContent = `⏱ ${formatUtcCountdown()}`;
  if (bestEl) bestEl.textContent = st.todayBestScore > 0 ? `Record : ${st.todayBestScore}` : 'Record : —';
  if (streakEl) streakEl.textContent = `🔥 ${st.streak || 0}`;
  const menuStreak = $('#menu-streak-badge');
  if (menuStreak) menuStreak.textContent = `🔥 ${st.streak || 0}`;
  if (!dailyTick) {
    dailyTick = setInterval(() => {
      if (app.currentScreen === 'screen-menu') updateDailyTrackCard();
    }, 1000);
  }
}

export function show(id) {
  app.currentScreen = id;
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  const gc = $('#game');
  if (gc) gc.classList.toggle('hidden', id !== 'screen-game'); // v1.3.66 : canvas visible UNIQUEMENT en jeu (sinon sa dernière frame transparaît sous les menus)
  const hud = $('#hud');
  if (hud) hud.classList.toggle('hidden', id !== 'screen-game' || !!app.sharedReplay || !!app.watchingReplay);
  const laneBtns = $('#lane-btns');
  if (laneBtns && id !== 'screen-game') laneBtns.classList.add('hidden');
  // la bannière de tutoriel ne s'affiche que si un tutoriel est réellement actif
  const tutBanner = $('#tut-banner');
  if (tutBanner) tutBanner.classList.toggle('hidden', id !== 'screen-game' || !app.tutActive);
  if (id === 'screen-menu' || id === 'screen-over' || id === 'screen-more') stopRhythmGroove();
  if (id !== 'screen-game') {
    const chrome = $('#replay-chrome');
    if (chrome) chrome.classList.add('hidden');
  }
  if (id !== 'screen-shop' && id !== 'screen-garage') clearPreviews(); // v1.3.116 : zéro CPU aperçu hors garage/boutique
  if ((id === 'screen-menu' || id === 'screen-over' || id === 'screen-more' || id === 'screen-levels') && app.save.music && app.save.sound) {
    fadeInMenuMusic(); // v1.3.113 : retour menu = fondu vers le thème d'accueil
  }
  if (id === 'screen-menu') {
    refreshStatus();
    updateWeekendBanner();
    updateDailyCard();
    updateDailyTrackCard();
    updateSeasonBanner();
    updateTier();
    updatePlayCue();
  }
}

function updatePlayCue() {
  const el = $('#play-target');
  if (!el) return;
  const lvl = resolveQuickPlayLevel(app.save);
  if (!lvl) return;
  const mode = (DIFFICULTIES.find((d) => d.id === (lvl.diff || 'auto')) || {}).name || '';
  el.textContent = `${lvl.id}. ${lvl.name}${mode ? ' · ' + mode : ''}`;
}

export const cur = (diff) => CURRENCIES[diff] || CURRENCIES.auto;

export function refreshCoins() {
  const html = Object.entries(CURRENCIES).map(([id, c]) => `${c.icon} ${store.getWallet(id)}`).join(' · ');
  $$('.coins-display').forEach((el) => {
    el.innerHTML = html;
  });
}

export function updateSoundBtn() {
  // v1.3.53 : plus de bouton son dans le menu principal -> uniquement ⚙️ Paramètres
  const bs = $('#btn-set-sound');
  if (bs) bs.textContent = app.save.sound ? '🔊 Son : ON' : '🔇 Son : OFF';
}

export function updateMusicBtn() {
  // v1.3.53 : plus de bouton musique dans le menu principal -> uniquement ⚙️ Paramètres
  const bm = $('#btn-set-music');
  if (bm) bm.textContent = app.save.music ? '🎵 Musique : ON' : '🎵 Musique : OFF';
}

export async function renderChallenges() {
  renderDuels(); // v1.3.82 #24 : duels reçus affichés dans l'écran Défis
  const dc = dailyChallenge();
  const done = store.isChallengeDone(dc.id);
  const modeName = (DIFFICULTIES.find((d) => d.id === dc.mode) || {}).name || dc.mode;
  $('#challenge-streak').innerHTML = `
    <div class="card-body">
      <div class="card-title">🔥 Série de connexion : <b>${app.save.streak} jour${app.save.streak > 1 ? 's' : ''}</b></div>
      <div class="card-sub">Reviens chaque jour : jusqu'à +${7 * 25} 🪙 par jour (série plafonnée à 7).</div>
    </div>`;
  const dEl = $('#challenge-daily');
  dEl.innerHTML = '';
  const dCard = document.createElement('div');
  dCard.className = 'card';
  dCard.innerHTML = `
    <div class="card-body">
      <div class="card-title">${done ? '✅ Défi du jour terminé !' : '🎯 ' + dc.label}</div>
      <div class="card-sub">Niveau ${dc.levelId} · ${modeName} · récompense +${dc.reward} ${cur(dc.mode).icon}</div>
    </div>
    <button class="btn small">${done ? '✓' : '▶ Niveaux'}</button>`;
  dCard.querySelector('button').addEventListener('click', () => {
    if (done) return;
    sfx.click();
    store.setDifficulty(dc.mode);
    renderDifficultyPicker();
    renderLevels();
    show('screen-levels');
    toast(`Défi du jour : niveau ${dc.levelId} en ${modeName} — ${dc.label} !`);
  });
  dEl.appendChild(dCard);
  const qEl = $('#challenge-quests');
  qEl.innerHTML = '';
  for (const q of weeklyQuests()) {
    const qDone = !!app.save.quests.done[q.id];
    const prog = Math.min(app.save.quests.progress[q.kind] || 0, q.target);
    const row = document.createElement('div');
    row.className = 'card lb-row' + (qDone ? ' ach-done' : '');
    row.innerHTML = `<div class="card-body"><div class="card-title">${qDone ? '✅' : '🎯'} ${q.label}</div><div class="card-sub">${prog}/${q.target} · +${q.reward} 🪙</div><div class="quest-bar"><div style="width:${Math.round((100 * prog) / q.target)}%"></div></div></div>`;
    qEl.appendChild(row);
  }
  const lbEl = $('#challenge-lb');
  lbEl.innerHTML = '<div class="card-sub">Chargement…</div>';
  try {
    const top = await leaderboard.getChallengeTop(dc.id);
    lbEl.innerHTML = '';
    if (!top.length) {
      lbEl.innerHTML = '<div class="card-sub">Aucun score pour aujourd\'hui — sois le premier !</div>';
    } else {
      top.forEach((e, i) => {
        const row = document.createElement('div');
        row.className = 'card lb-row';
        row.innerHTML = `<span class="lb-rank">${i + 1}</span><span class="lb-name">${escapeHtml(e.pseudo || 'Anonyme')}</span><span class="lb-score">${e.score}</span>`;
        lbEl.appendChild(row);
      });
    }
  } catch {
    lbEl.innerHTML = '<div class="card-sub">Classement indisponible (hors ligne).</div>';
  }
}

const LEVEL_FILTERS = [
  { id: 'all', name: 'Tout voir' },
  { id: 'campaign', name: 'Campagne' },
  { id: 'special', name: 'Sans repère' },
  { id: 'endless', name: 'Survie ∞' },
  { id: 'event', name: 'Événements' },
];
let levelsFilter = 'all';

function levelMatchesFilter(l, filter) {
  if (filter === 'campaign') return !l.endless && !l.weekend && !l.weekly && !l.special;
  if (filter === 'special') return !!l.special;
  if (filter === 'endless') return !!l.endless;
  if (filter === 'event') return !!(l.weekend || l.weekly);
  return true;
}

function renderLevelFilters() {
  const el = $('#levels-filter');
  if (!el) return;
  el.innerHTML = '';
  for (const f of LEVEL_FILTERS) {
    if (f.id === 'event' && !isWeekend()) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn small secondary levels-chip' + (levelsFilter === f.id ? ' active' : '');
    b.textContent = f.name;
    b.setAttribute('aria-pressed', levelsFilter === f.id ? 'true' : 'false');
    b.addEventListener('click', () => {
      levelsFilter = f.id;
      sfx.click();
      renderLevels();
    });
    el.appendChild(b);
  }
}

export function renderLevels() {
  const list = $('#levels-list');
  list.innerHTML = '';
  list.classList.add('levels-grid');
  renderLevelFilters();
  const allDone = LEVELS.every((lv) => store.isCleared(lv.id));
  // v1.3.36 : niveau spécial de l'événement week-end, affiché UNIQUEMENT samedi/dimanche (core.isWeekend)
  const levelsShown = [ENDLESS_LEVEL, ...(isWeekend() ? [WEEKEND_LEVEL, WEEKLY_LEVEL] : []), ...LEVELS, ...SPECIAL_LEVELS]; // v1.3.81 #13 : niveau hebdo en plus le week-end
  let specialHead = false;
  for (const l of levelsShown) {
    if (!levelMatchesFilter(l, levelsFilter)) continue;
    if (l.special && !specialHead) {
      specialHead = true;
      const head = document.createElement('div');
      head.className = 'levels-special-head';
      head.textContent = 'Niveaux spéciaux — Sans repère';
      list.appendChild(head);
    }
    // Survie ∞ : débloquée seulement quand les 15 niveaux sont terminés au moins une fois
    const sequential = !l.weekend && !l.weekly && !l.endless && !l.special && l.id !== 1;
    const prevOk = l.special
      ? store.isCleared(l.unlockAfter) && (!l.prevSpecial || store.isCleared(l.prevSpecial))
      : (!sequential || store.isCleared(l.id - 1));
    const paid = l.cost === 0 || app.save.unlockedLevels.includes(l.id);
    const locked = l.endless ? !allDone : !(prevOk && paid);
    // v1.3.17 : achat du niveau N autorisé seulement si le niveau N-1 a été TERMINÉ EN ENTIER
    const canBuy = l.special ? prevOk : (!locked || l.id === 1 || store.isCleared(l.id - 1));
    const c = cur(l.diff || 'auto');
    const cardMode = l.endless ? (app.save.survivalMode || 'auto') : (l.diff || 'auto');
    const best = store.getBest(cardMode, l.id);
    const bt = store.getBestTime(cardMode, l.id);
    const md = store.getMedal(cardMode, l.id); // v1.3.81 #22
    const medal = (md ? ' ' + ['🥇', '🥈', '🥉'][md - 1] : '') + (app.save.trophies[l.id] ? ' 🥇' : '') + (l.boss ? ' 👹' : ''); // #22 médailles + #12 boss
    const starsTxt = app.save.stars[l.id] ? ' ' + '⭐'.repeat(Math.min(3, app.save.stars[l.id])) : ''; // v1.3.35
    const card = document.createElement('div');
    const cleared = !l.endless && store.isCleared(l.id);
    card.className = 'card level-card' + (locked ? ' locked' : '') + (l.special ? ' special' : '') + (cleared ? ' cleared' : '');
    const modeName = DIFFICULTIES.find((d) => d.id === cardMode)?.name || cardMode;
    const lockLabel = locked ? (l.endless ? 'Verrouillé' : l.special ? `Niv. ${l.unlockAfter}` : canBuy ? 'À débloquer' : 'Précédent requis') : (cleared ? 'Terminé' : 'Ouvert');
    card.innerHTML = `
      <canvas class="card-theme level-preview" aria-label="Aperçu ${l.name}"></canvas>
      <div class="card-body">
        <div class="card-title">${l.weekend ? '🎉 ' : l.weekly ? '🗓️ ' : l.special ? '★ ' : ''}${l.endless ? '∞' : l.special ? '' : l.id + '. '}${l.name}${medal}${starsTxt}</div>
        <div class="card-sub">${THEMES[l.theme].name} · ${modeName} · ${l.weekend ? 'événement week-end : pièces ×2 !' : l.weekly ? 'niveau hebdo thématique 🗓️' : l.endless ? 'vitesse croissante · paliers 25/50/100 lignes 🏆' : l.special ? `sans ligne d’aide · vitesse ${l.speed} · ${l.lines} lignes` : `vitesse ${l.speed} · ${l.lines} lignes · +${firstClearBonus(l)} ${cur(l.diff || 'auto').icon} au 1er clear`}</div>
        <div class="level-badges">
          <span class="level-badge mode">${modeName}</span>
          ${l.hideGuideLine ? '<span class="level-badge lock">Sans repère</span>' : ''}
          <span class="level-badge ${locked ? 'lock' : 'ok'}">${locked ? '🔒 ' : '✓ '}${lockLabel}</span>
          ${best ? `<span class="level-badge">🏆 ${best}</span>` : ''}
          ${app.save.stars[l.id] ? `<span class="level-badge">${'⭐'.repeat(Math.min(3, app.save.stars[l.id]))}</span>` : ''}
          ${md ? `<span class="level-badge">${['🥇', '🥈', '🥉'][md - 1]}</span>` : ''}
        </div>
        <div class="card-best">${best ? `🏆 Record : ${best}` : ''}${bt ? `${best ? ' · ' : ''}⏱ ${fmtTime(bt / 1000)}` : ''}</div>
      </div>
      <button class="btn small">${locked ? (l.endless ? '🔒 15 niveaux à finir' : l.special ? `🔒 Niv. ${l.unlockAfter}` : canBuy ? `🔒 ${l.cost} ${c.icon}` : `🔒 termine le niveau ${l.id - 1} en entier`) : '▶ Jouer'}</button>`;
    card.querySelector('button').addEventListener('click', () => {
      sfx.click();
      if (locked) {
        if (l.endless) {
          toast('Termine les 15 niveaux (au moins une fois chacun) pour débloquer la Survie ∞ !');
          return;
        }
        if (!canBuy) {
          toast(l.special ? `Termine d'abord le niveau ${l.unlockAfter} en entier !` : `Termine d'abord le niveau ${l.id - 1} en entier !`);
          return;
        }
        if (store.spend(l.diff || 'auto', l.cost)) {
          store.unlockLevel(l.id);
          sfx.coin();
          logEvent('purchase', { item: `level:${l.id}`, cost: l.cost, currency: l.diff || 'auto' });
          // v1.3.17 : on débloque SANS lancer la partie (le bouton passe à "▶ Jouer")
          toast(`Niveau ${l.id} débloqué ! Clique sur ▶ Jouer pour lancer la partie.`);
          pushCloud();
          refreshCoins();
          renderLevels();
        } else {
          toast(`Il te manque ${l.cost - store.getWallet(l.diff || 'auto')} ${c.icon} (${c.name})`);
        }
      } else {
        openLevel(l);
      }
    });
    // v1.3.18 : aperçu réel du thème du niveau (mini route canvas, comme en boutique)
    renderThemePreview(card.querySelector('canvas.level-preview'), l.theme, 52, 52);
    list.appendChild(card);
  }
}


export function updateTier() { // v1.3.81 #23 : tier affiché dans le menu (médailles de niveau)
  const el = $('#menu-tier');
  if (!el) return;
  const t = tierOf(app.save.medals || {});
  el.textContent = `${t.icon} Tier ${t.name} — ${t.pts} pts de médailles`;
  const badge = $('#menu-supporter');
  if (badge) badge.classList.toggle('hidden', !store.isSupporter());
}
updateTier();
// v1.3.81 #21 : icône PWA saisonnière (favicon/masque selon le mois)
export function applySeasonIcon() {
  const m = new Date().getMonth();
  const icon = m === 9 ? 'icons/icon-halloween.svg' : m === 11 ? 'icons/icon-noel.svg' : (m >= 5 && m <= 7) ? 'icons/icon-ete.svg' : 'icons/icon-192.png';
  document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((l) => { l.href = icon; });
}

export async function renderDuels() {
  const el = $('#duels-list');
  if (!el) return;
  el.innerHTML = '';
  try {
    const duels = await leaderboard.getDuels(app.save.pseudo);
    if (!duels.length) {
      el.innerHTML = '<div class="card-sub">Aucun duel en attente — défie un ami ⚔️ depuis l\'onglet « Amis » du classement.</div>';
      return;
    }
    for (const d of duels) {
      const row = document.createElement('div');
      row.className = 'card lb-row';
      row.innerHTML = `<span class="lb-rank">⚔️</span><div class="card-body"><div class="card-title">${escapeHtml(d.pseudo || '?')} te défie</div><div class="card-sub">${escapeHtml(levelLabel(d)) || 'niveau ?'} · à battre : ${d.score} pts</div></div>`;
      const b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = 'Relever';
      b.addEventListener('click', () => {
        const lv = LEVELS.find((l) => l.id === Number(d.levelId)) || WEEKLY_LEVEL;
        if (lv) startLevel(lv);
      });
      row.appendChild(b);
      el.appendChild(row);
    }
  } catch {
    el.innerHTML = '<div class="card-sub">Duels indisponibles (hors ligne ?)</div>';
  }
}
function paintDailyBadge(kind, label) {
  const el = $('#daily-lb-status-badge');
  if (!el) return;
  el.className = 'lb-status-badge ' + kind;
  el.textContent = label;
}

function paintDailyPodium(top) {
  const el = $('#daily-lb-podium');
  if (!el) return;
  el.innerHTML = '';
  if (!top.length) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');
  el.classList.toggle('solo', top.length === 1);
  el.classList.toggle('duo', top.length === 2);
  const medals = [
    { place: 1, cls: 'gold', label: 'Or' },
    { place: 2, cls: 'silver', label: 'Argent' },
    { place: 3, cls: 'bronze', label: 'Bronze' },
  ];
  const order = top.length === 1 ? [0] : top.length === 2 ? [1, 0] : [1, 0, 2];
  for (const i of order) {
    const e = top[i];
    if (!e) continue;
    const m = medals[i];
    const me = app.save.pseudo && e.pseudo === app.save.pseudo;
    const slot = document.createElement('div');
    slot.className = `lb-podium-slot ${m.cls}` + (me ? ' me' : '');
    slot.innerHTML = `<div class="lb-podium-medal">${m.place}</div><div class="lb-podium-place">${m.label}</div><div class="lb-podium-name${me ? ' me' : ''}">${escapeHtml(e.pseudo || 'Anonyme')}</div><div class="lb-podium-score">${e.score}</div>`;
    el.appendChild(slot);
  }
}

function paintDailyMe(top) {
  const el = $('#daily-lb-me');
  if (!el) return;
  const idx = (top || []).findIndex((e) => app.save.pseudo && e.pseudo === app.save.pseudo);
  if (idx < 0) {
    el.classList.add('hidden');
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  const e = top[idx];
  el.classList.remove('hidden');
  el.hidden = false;
  el.innerHTML = `<span class="lb-me-kicker">Ta position</span><span class="lb-me-rank">#${idx + 1}</span><span class="lb-me-name">${escapeHtml(e.pseudo || 'Toi')}</span><span class="lb-me-score">${e.score}</span>`;
}

export async function renderDailyLeaderboard() {
  const today = utcDayKey();
  const track = generateDailyTrack(today);
  const meta = $('#daily-lb-meta');
  const src = $('#daily-lb-source');
  const list = $('#daily-lb-list');
  const podium = $('#daily-lb-podium');
  if (meta) meta.textContent = `${today} · ${track.themeName} · ${track.modifierName} · ${track.lines} lignes`;
  if (list) list.innerHTML = '<div class="lb-skel lb-skel-row"></div><div class="lb-skel lb-skel-row"></div><div class="lb-skel lb-skel-row"></div>';
  if (podium) {
    podium.classList.remove('hidden');
    podium.innerHTML = '<div class="lb-skel lb-skel-podium"></div><div class="lb-skel lb-skel-podium tall"></div><div class="lb-skel lb-skel-podium"></div>';
  }
  try {
    const top = await leaderboard.getDailyTop(today);
    const st = leaderboard.getLbStatus();
    if (src) {
      src.textContent = st.source === 'firebase'
        ? `${st.count} score(s) en ligne`
        : (st.error ? `⚠ ${st.error}` : 'Classement local (hors ligne ou serveur indisponible)');
    }
    paintDailyBadge(st.source === 'firebase' && !st.error ? 'on' : (st.error ? 'off' : 'local'), st.source === 'firebase' && !st.error ? 'En ligne' : (st.error ? 'Hors ligne' : 'Local'));
    if (!list) return;
    list.innerHTML = '';
    const localBest = store.getDaily().todayBestScore;
    if (!top.length) {
      paintDailyPodium([]);
      paintDailyMe([]);
      list.innerHTML = localBest > 0
        ? `<div class="card lb-row me"><span class="lb-rank">★</span><span class="lb-name me">Toi (local)</span><span class="lb-score">${localBest}</span></div>`
        : '<div class="lb-empty"><div class="lb-empty-ico">📅</div><div class="lb-empty-txt">Aucun score pour aujourd\'hui — sois le premier !</div></div>';
      return;
    }
    paintDailyPodium(top);
    paintDailyMe(top);
    const rest = top.slice(3);
    if (!rest.length) {
      list.innerHTML = '<div class="lb-rest-note">Le podium est en tête — aucun autre pilote aujourd\'hui.</div>';
      return;
    }
    rest.forEach((e, j) => {
      const i = j + 3;
      const me = app.save.pseudo && e.pseudo === app.save.pseudo;
      const row = document.createElement('div');
      row.className = 'card lb-row' + (me ? ' me' : '');
      row.innerHTML = `<span class="lb-rank">${i + 1}</span><span class="lb-name${me ? ' me' : ''}">${escapeHtml(e.pseudo || 'Anonyme')}</span><span class="lb-score">${e.score}</span>`;
      list.appendChild(row);
    });
  } catch {
    if (src) src.textContent = 'Classement indisponible (hors ligne).';
    paintDailyBadge('off', 'Hors ligne');
    paintDailyPodium([]);
    paintDailyMe([]);
    if (list) {
      const localBest = store.getDaily().todayBestScore;
      list.innerHTML = localBest > 0
        ? `<div class="card lb-row me"><span class="lb-rank">★</span><span class="lb-name me">Toi (local)</span><span class="lb-score">${localBest}</span></div>`
        : '<div class="lb-empty"><div class="lb-empty-ico">📅</div><div class="lb-empty-txt">Classement indisponible (hors ligne).</div></div>';
    }
  }
}

// v1.3.80 : #29 — infobulle « 0 ms » (schéma)
