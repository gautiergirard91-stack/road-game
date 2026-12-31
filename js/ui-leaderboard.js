import { app } from './state.js';
import { $, $$, on, escapeHtml, toast } from './dom.js';
import { LEVELS, THEMES, SKINS, EFFECTS, DIFFICULTIES, CURRENCIES, WINDOWS, ACHIEVEMENTS, THEME_SHOP, ENDLESS_LEVEL, WEEKEND_LEVEL, WEEKLY_LEVEL, SPECIAL_LEVELS, PACKS, SOUND_PACKS } from './data.js';
import { Game, CAR_STYLE_LABEL, renderCarPreview, renderEffectPreview, renderThemePreview, renderPackPreview, renderSoundPreview } from './game.js';
import * as store from './store.js';
import { sfx, setEnabled, setMusicEnabled, unlockAudio, pauseAudio, resumeAudio, applySoundPack, setMusicCombo, musicComboForJudge, musicSting, musicVictory, scheduleLineBeat, clearLineBeats, musicKick, musicLineAnchor } from './audio.js';
import { coinsForResult, accuracy, avgReaction, biasReaction, levelSeed, weekKey, tierOf, maxMissesFor, firstClearBonus, isPerfectClear, perfectClearBonus, dailyChallenge, weeklyQuests, fmtTime, zoneFromPoint, keyToAction, isNewerVersion, starsFor, endlessMilestones, isWeekend, weekendCoinMultiplier, filterFriendsByPseudo, canSubmitToLeaderboard, keyLabel, reactionBonus, scoreIsPlausible, ghostByLine } from './core.js';
import { Tutorial } from './tutorial.js';
import * as leaderboard from './leaderboard.js';
import * as cloudsave from './cloudsave.js';
import { restoreGoogleSession, setAuthToken, getAuthToken, signOutGoogle, isGoogleAuthConfigured, signInWithPopupGoogle } from './auth.js';
import { initAppCheck, installAppCheckFetch, appCheckDebug, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { VERSION } from './config.js';
import { pushCloud } from './cloud-sync.js';
import { displayPseudo, filterBlocked, hidePlayer, isBlocked } from './moderation.js';
import { FIREBASE_DB_URL } from './config.js';
import { appCheckHeader } from './appcheck.js';

export const LB_FILTERS_KEY = 'roadtap_lb_filters_v1';
export function loadLbFilters() {
  try {
    const raw = localStorage.getItem(LB_FILTERS_KEY);
    if (!raw) return;
    const o = JSON.parse(raw);
    if (o && typeof o === 'object') {
      if (typeof o.filter === 'string') app.lbFilter = o.filter;
      if (typeof o.level === 'string') app.lbLevelFilter = o.level;
      if (typeof o.scope === 'string') app.lbScope = o.scope;
      if (o.sort === 'score' || o.sort === 'time' || o.sort === 'reaction') app.lbSort = o.sort; // v1.3.70/73
      app.lbFiltersLoaded = true;
    }
  } catch { /* ignore */ }
}
export function saveLbFilters() {
  try {
    localStorage.setItem(LB_FILTERS_KEY, JSON.stringify({ filter: app.lbFilter, level: app.lbLevelFilter, scope: app.lbScope, sort: app.lbSort })); // v1.3.70 : + sort
  } catch { /* ignore */ }
}
loadLbFilters();


function isMeEntry(e) {
  return Boolean(app.save.pseudo && e && e.pseudo === app.save.pseudo);
}

function paintStatusBadge(id, kind, label) {
  const el = $('#' + id);
  if (!el) return;
  el.className = 'lb-status-badge ' + kind;
  el.textContent = label;
}

function scoreText(e, isSr, isReact) {
  if (isSr) return `⏱ ${fmtTime((e.timeMs || 0) / 1000)}`;
  if (isReact) return `⚡ ${e.avgMs} ms`;
  return typeof e.avgMs === 'number' ? `${e.score} · ⚡${e.avgMs}ms` : String(e.score);
}

function podiumScoreHtml(e, isSr, isReact) {
  if (isSr) return `<div class="lb-podium-score">${fmtTime((e.timeMs || 0) / 1000)}</div>`;
  if (isReact) return `<div class="lb-podium-score">${e.avgMs}<span> ms</span></div>`;
  const meta = typeof e.avgMs === 'number' ? `<div class="lb-podium-meta">⚡ ${e.avgMs} ms</div>` : '';
  return `<div class="lb-podium-score">${e.score}</div>${meta}`;
}

function timeCellHtml(e, isSr, isReact, timeByPlayer, timeLevelByPlayer) {
  if (isReact || isSr || !timeByPlayer) return '';
  const tms = timeByPlayer.get(leaderboard.playerKey(e));
  const tlvl = timeLevelByPlayer ? timeLevelByPlayer.get(leaderboard.playerKey(e)) : undefined; // v1.3.74
  const tSuffix = (app.lbLevelFilter === 'all' && tlvl && tlvl.levelId != null) ? ` · niv. ${tlvl.levelId}` : ''; // v1.3.74 : niveau du temps affiché en « Tous niveaux »
  return `<span class="lb-time">${typeof tms === 'number' ? '⏱ ' + fmtTime(tms / 1000) + tSuffix : '—'}</span>`;
}

function attachDuel(row, e, me) {
  if (app.lbScope === 'friends' && !me) { // v1.3.82 #24 : bouton duel asynchrone contre cet ami
    const b = document.createElement('button');
    b.className = 'btn small lb-duel';
    b.textContent = '⚔️ Défier';
    b.title = `Défier ${e.pseudo} sur ce niveau`;
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const lvId = Number(e.levelId) || (app.currentLevel && app.currentLevel.id) || 1;
      const myBest = store.getBest(app.save.difficulty, lvId) || 0;
      leaderboard.submitDuel(app.save.pseudo, app.save.uid || '', e.pseudo, lvId, myBest, getAuthToken())
        .then((ok2) => toast(ok2 ? `⚔️ Défi envoyé à ${e.pseudo} (niveau ${lvId}, à battre : ${myBest} pts) !` : '⚠️ Défi non envoyé (hors ligne ou connexion requise)'));
    });
    row.appendChild(b);
  }
}

let pendingReport = null;

function attachModeration(row, e, me) {
  if (me || !e) return;
  const hide = document.createElement('button');
  hide.className = 'btn small lb-mod';
  hide.textContent = 'Masquer';
  hide.title = 'Masquer ce joueur';
  hide.addEventListener('click', (ev) => {
    ev.stopPropagation();
    hidePlayer(e);
    toast('Joueur masqué sur cet appareil');
    renderLeaderboard();
  });
  const report = document.createElement('button');
  report.className = 'btn small lb-mod';
  report.textContent = 'Signaler';
  report.title = 'Signaler ce joueur';
  report.addEventListener('click', (ev) => {
    ev.stopPropagation();
    pendingReport = e;
    const sub = $('#report-modal-sub');
    if (sub) sub.textContent = `Signaler ${displayPseudo(e.pseudo)} — le signalement part vers la modération.`;
    const modal = $('#report-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('active');
    }
  });
  row.appendChild(hide);
  row.appendChild(report);
}

async function sendReport() {
  const e = pendingReport;
  const modal = $('#report-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('active');
  }
  if (!e) return;
  if (!app.save.uid || !getAuthToken()) {
    toast('Connecte-toi pour signaler un joueur');
    return;
  }
  const reason = String(($('#report-reason') && $('#report-reason').value) || '').slice(0, 120);
  try {
    const headers = { 'Content-Type': 'application/json', ...(await appCheckHeader()) };
    const res = await fetch(`${FIREBASE_DB_URL.replace(/\/$/, '')}/reports.json?auth=${encodeURIComponent(getAuthToken())}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        reporterUid: app.save.uid,
        targetUid: e.uid || '',
        targetPseudo: String(e.pseudo || '').slice(0, 16),
        reason,
        date: Date.now(),
      }),
    });
    toast(res.ok ? 'Signalement envoyé. Merci.' : 'Signalement impossible pour le moment — écris à contact@roadtap.uk');
  } catch {
    toast('Signalement impossible — écris à contact@roadtap.uk');
  }
  pendingReport = null;
}

on('btn-report-send', 'click', () => { sfx.click(); sendReport(); });
on('btn-report-cancel', 'click', () => {
  sfx.click();
  pendingReport = null;
  const modal = $('#report-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('active');
  }
});

function paintMeCard(el, top, opts) {
  if (!el) return;
  const idx = (top || []).findIndex((e) => isMeEntry(e));
  if (idx < 0) {
    el.classList.add('hidden');
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  const e = top[idx];
  el.classList.remove('hidden');
  el.hidden = false;
  el.innerHTML = `<span class="lb-me-kicker">Ta position</span><span class="lb-me-rank">#${idx + 1}</span><span class="lb-me-name">${escapeHtml(displayPseudo(e.pseudo) || 'Toi')}</span><span class="lb-me-score">${opts.scoreOf(e)}</span>`;
}

function paintPodium(el, top, opts) {
  if (!el) return;
  el.innerHTML = '';
  if (!top || !top.length) {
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
    const me = isMeEntry(e);
    const slot = document.createElement('div');
    slot.className = `lb-podium-slot ${m.cls}` + (me ? ' me' : '');
    slot.innerHTML = `<div class="lb-podium-medal">${m.place}</div><div class="lb-podium-place">${m.label}</div><div class="lb-podium-name${me ? ' me' : ''}">${escapeHtml(displayPseudo(e.pseudo) || 'Anonyme')}</div>${opts.podiumScoreOf ? opts.podiumScoreOf(e) : `<div class="lb-podium-score">${opts.scoreOf(e)}</div>`}<div class="lb-podium-level">${escapeHtml(levelLabel(e) || '—')}</div>`;
    attachDuel(slot, e, me);
    el.appendChild(slot);
  }
}

function paintSkeleton(list, podium) {
  if (podium) {
    podium.classList.remove('hidden');
    podium.innerHTML = '<div class="lb-skel lb-skel-podium"></div><div class="lb-skel lb-skel-podium tall"></div><div class="lb-skel lb-skel-podium"></div>';
  }
  if (list) {
    list.innerHTML = '<div class="lb-skel lb-skel-row"></div><div class="lb-skel lb-skel-row"></div><div class="lb-skel lb-skel-row"></div>';
  }
}

function paintEmpty(list, html) {
  if (!list) return;
  list.innerHTML = `<div class="lb-empty"><div class="lb-empty-ico">🏁</div><div class="lb-empty-txt">${html}</div></div>`;
}

// v1.3.36 : onglets 🌍 Tous / 👥 Amis au-dessus des filtres
export function renderLbScope() {
  const el = $('#lb-scope');
  if (!el) return;
  el.innerHTML = '';
  const opts = [
    { id: 'all', name: '🌍 Tous' },
    { id: 'friends', name: `👥 Amis${app.save.friends && app.save.friends.length ? ` (${app.save.friends.length})` : ''}` },
  ];
  for (const o of opts) {
    const b = document.createElement('button');
    b.className = 'btn small diff-btn lb-seg-btn' + (app.lbScope === o.id ? ' active' : '');
    b.textContent = o.name;
    b.setAttribute('aria-pressed', app.lbScope === o.id ? 'true' : 'false');
    b.addEventListener('click', () => {
      app.lbScope = o.id;
      saveLbFilters();
      sfx.click();
      renderLbScope();
      renderFriends();
      renderLeaderboard();
    });
    el.appendChild(b);
  }
  const bar = $('#friends-bar');
  if (bar) bar.classList.toggle('hidden', app.lbScope !== 'friends');
}

// v1.3.36 : puces des amis (✕ = retirer) — amis = pseudos, PAS les contacts Google du téléphone
export function renderFriends() {
  renderFriendRequests(); // v1.3.86 : demandes reçues/envoyées affichées même sans ami
  const el = $('#friends-list');
  if (!el) return;
  el.innerHTML = '';
  if (!app.save.friends.length) {
    el.innerHTML = '<div class="card-sub">Aucun ami pour l\'instant — envoie une demande ci-dessus (le pseudo doit exister en ligne).</div>';
    return;
  }
  for (const f of app.save.friends) {
    const chip = document.createElement('button');
    chip.className = 'friend-chip';
    chip.title = `Retirer ${f} de tes amis`;
    chip.innerHTML = `${escapeHtml(f)} <b>✕</b>`;
    chip.addEventListener('click', () => {
      store.removeFriend(f);
      sfx.click();
      pushCloud();
      renderLbScope();
      renderFriends();
      renderLeaderboard();
    });
    el.appendChild(chip);
  }
}

// v1.3.86 : demandes d'amis — reçues (✅ accepter / ❌ refuser) et envoyées (statut relu côté serveur)
export async function renderFriendRequests() {
  const elIn = $('#friend-requests-in');
  const elOut = $('#friend-requests-out');
  if (elIn) elIn.innerHTML = '';
  if (elOut) elOut.innerHTML = '';
  if (!app.save.uid) return; // pas connecté -> pas de demandes (la connexion est demandée à l'ouverture du classement)
  try {
    const reqs = await leaderboard.getIncomingFriendRequests(app.save.uid, getAuthToken());
    if (elIn) {
      if (!reqs.length) elIn.innerHTML = '<div class="card-sub">Aucune demande en attente.</div>';
      for (const r of reqs) {
        const row = document.createElement('div');
        row.className = 'card lb-row lb-friend-req';
        row.innerHTML = `<span class="lb-rank">📨</span><div class="card-body"><div class="card-title">${escapeHtml(r.fromPseudo || '?')}</div><div class="card-sub">veut t'ajouter comme ami</div></div>`;
        const yes = document.createElement('button');
        yes.className = 'btn small lb-req-yes';
        yes.textContent = 'Accepter';
        yes.title = 'Accepter';
        const no = document.createElement('button');
        no.className = 'btn small secondary lb-req-no';
        no.textContent = 'Refuser';
        no.title = 'Refuser';
        yes.addEventListener('click', async () => {
          await leaderboard.respondFriendRequest(app.save.uid, r.fromUid, 'accepted', getAuthToken());
          store.addFriend(r.fromPseudo); // ami ajouté localement + cloud
          await leaderboard.deleteFriendRequest(app.save.uid, r.fromUid, getAuthToken());
          sfx.coin();
          toast(`✅ ${r.fromPseudo} est maintenant ton ami !`);
          pushCloud();
          renderFriends();
          renderLeaderboard();
        });
        no.addEventListener('click', async () => {
          await leaderboard.respondFriendRequest(app.save.uid, r.fromUid, 'refused', getAuthToken());
          await leaderboard.deleteFriendRequest(app.save.uid, r.fromUid, getAuthToken());
          toast(`❌ Demande de ${r.fromPseudo} refusée`);
          renderFriendRequests();
        });
        row.appendChild(yes);
        row.appendChild(no);
        elIn.appendChild(row);
      }
    }
  } catch {
    if (elIn) elIn.innerHTML = '<div class="card-sub">Demandes indisponibles (hors ligne ?)</div>';
  }
  const out = store.getOutgoingFriendRequests();
  const keys = Object.keys(out);
  if (elOut) {
    for (const toUid of keys) {
      const o = out[toUid];
      let status = 'pending';
      try { status = (await leaderboard.getOutgoingRequestStatus(toUid, app.save.uid, getAuthToken())) || 'pending'; } catch { /* garde pending */ }
      if (status === 'accepted') {
        store.addFriend(o.pseudo);
        store.removeOutgoingFriendRequest(toUid);
        pushCloud();
        toast(`✅ ${o.pseudo} a accepté ta demande — vous êtes amis !`);
        renderFriends();
        renderLeaderboard();
        continue;
      }
      if (status === 'refused') {
        store.removeOutgoingFriendRequest(toUid);
        toast(`❌ ${o.pseudo} a refusé ta demande`);
        continue;
      }
      const row = document.createElement('div');
      row.className = 'card lb-row lb-friend-req';
      row.innerHTML = `<span class="lb-rank">📤</span><div class="card-body"><div class="card-title">${escapeHtml(o.pseudo || '?')}</div><div class="card-sub">demande en attente…</div></div>`;
      elOut.appendChild(row);
    }
    if (!elOut.innerHTML) elOut.innerHTML = '<div class="card-sub">Aucune demande envoyée.</div>';
  }
}

export async function addFriendFromInput() { // v1.3.86 : envoie une DEMANDE d'ami — le pseudo doit exister (résolu via scores/speedrun publics)
  const inp = $('#friend-input');
  const v = String(inp && inp.value || '').trim();
  if (!v) {
    toast("Entre le pseudo d'un ami 👥");
    return;
  }
  if (app.save.pseudo && v.toLowerCase() === app.save.pseudo.toLowerCase()) {
    toast("Tu ne peux pas t'ajouter toi-même 😉");
    inp.value = '';
    return;
  }
  if (!app.save.uid) {
    toast('🔑 Connecte Google d\'abord (ouvre le classement 🏆) pour envoyer des demandes d\'amis');
    return;
  }
  if (app.save.friends.some((f) => f.toLowerCase() === v.toLowerCase())) {
    toast(`${v} est déjà dans tes amis`);
    inp.value = '';
    return;
  }
  if (Object.values(store.getOutgoingFriendRequests()).some((o) => String(o.pseudo || '').toLowerCase() === v.toLowerCase())) {
    toast(`📤 Demande déjà envoyée à ${v}`);
    inp.value = '';
    return;
  }
  toast('🔍 Recherche du joueur…');
  const found = await leaderboard.resolveUidByPseudo(v);
  if (!found) {
    toast(`❌ « ${v} » n'existe pas — aucun score en ligne sous ce pseudo`);
    return;
  }
  if (found.uid === app.save.uid) {
    toast("Tu ne peux pas t'ajouter toi-même 😉");
    return;
  }
  const okSend = await leaderboard.sendFriendRequest(app.save.uid, app.save.pseudo, found.uid, found.pseudo, getAuthToken());
  if (okSend) {
    store.addOutgoingFriendRequest(found.uid, found.pseudo);
    sfx.coin();
    toast(`📤 Demande envoyée à ${found.pseudo} — elle la verra dans ses demandes reçues`);
    inp.value = '';
    renderFriendRequests();
  } else {
    const frErr = leaderboard.getLastFrError(); // v1.3.88 : HTTP xxx / réseau / hors ligne
    toast(`❌ Envoi impossible (${frErr || 'hors ligne ou refus serveur'})${/^HTTP 40/.test(frErr) ? ' — publie les règles friendRequests dans la console Firebase (v1.3.87+)' : ''} — réessaie plus tard`);
  }
}

export function renderLbLevelFilter() {
  const el = $('#lb-level-filter');
  if (!el) return;
  el.innerHTML = '';
  const opts = [
    { id: 'all', name: '🌐 Tous niveaux' }, // v1.3.67 : option explicite — à l'ouverture un filtre est TOUJOURS sélectionné
    ...LEVELS.map((l) => ({ id: String(l.id), name: `${l.id}. ${l.name}` })),
    ...SPECIAL_LEVELS.map((l) => ({ id: String(l.id), name: `★ ${l.name}` })),
    { id: String(ENDLESS_LEVEL.id), name: '∞ Survie' },
    { id: String(WEEKEND_LEVEL.id), name: '🎉 Week-end' }, // v1.3.46 : l'événement week-end a son propre filtre dans le classement
    { id: '800', name: '📅 Course du Jour' },
  ];
  for (const o of opts) {
    const b = document.createElement('button');
    b.className = 'btn small diff-btn lb-chip' + (app.lbLevelFilter === o.id ? ' active' : '');
    b.textContent = o.name;
    b.addEventListener('click', () => {
      app.lbLevelFilter = o.id;
      saveLbFilters(); // v1.3.65
      sfx.click();
      renderLbLevelFilter();
      renderLeaderboard();
    });
    el.appendChild(b);
  }
}

// v1.3.70/73 : tri du classement (persisté) — cycle 🏁 Score → ⏱ Temps → ⚡ Réaction
export function lbSortLabel() {
  return app.lbSort === 'time' ? 'Trier : ⏱ Temps' : app.lbSort === 'reaction' ? 'Trier : ⚡ Réaction' : 'Trier : 🏁 Score';
}
on('lb-sort', 'click', () => {
  app.lbSort = app.lbSort === 'score' ? 'time' : app.lbSort === 'time' ? 'reaction' : 'score'; // v1.3.73 : cycle à 3
  saveLbFilters();
  sfx.click();
  const b = $('#lb-sort');
  if (b) b.textContent = lbSortLabel();
  renderLeaderboard();
});

export function renderLbFilter() {
  const el = $('#lb-filter');
  if (!el) return;
  el.innerHTML = '';
  const opts = [...DIFFICULTIES, { id: 'reaction', name: '⚡ Réaction' }, { id: 'season', name: '🗓️ Saison' }]; // v1.3.68 : onglet Speedrun retiré — v1.3.81 #25 : onglet Saison hebdo
  for (const d of opts) {
    const b = document.createElement('button');
    b.className = 'btn small diff-btn lb-mode-btn' + (app.lbFilter === d.id ? ' active' : '');
    b.textContent = d.name;
    b.addEventListener('click', () => {
      app.lbFilter = d.id;
      saveLbFilters(); // v1.3.65
      sfx.click();
      renderLbFilter();
      renderLeaderboard();
    });
    el.appendChild(b);
  }
}

// v1.3.67 : nom du niveau affiché = LEVEL_NAMES[levelId] (les vieilles entrées ont level brut ex. 'L 1')
export const LEVEL_NAME_BY_ID = { ...Object.fromEntries(LEVELS.map((l) => [l.id, l.name])), ...Object.fromEntries(SPECIAL_LEVELS.map((l) => [l.id, l.name])), [ENDLESS_LEVEL.id]: ENDLESS_LEVEL.name, [WEEKEND_LEVEL.id]: WEEKEND_LEVEL.name, [WEEKLY_LEVEL.id]: WEEKLY_LEVEL.name, 800: 'Course du Jour' }; // v1.3.81 #13 + v1.3.109
export const levelLabel = (e) => (e && e.levelId != null && LEVEL_NAME_BY_ID[Number(e.levelId)]) || (e && e.level) || '';

export async function renderLeaderboard() {
  const list = $('#leaderboard-list');
  const podium = $('#lb-podium');
  const meCard = $('#lb-me-card');
  paintSkeleton(list, podium);
  if (meCard) {
    meCard.classList.add('hidden');
    meCard.hidden = true;
  }
  const isSr = app.lbFilter === 'speedrun'; // v1.3.31 : classement speedrun (temps, tri croissant)
  const isReact = app.lbFilter === 'reaction'; // v1.3.48 : classement par temps de réaction moyen (croissant)
  const isSeason = app.lbFilter === 'season'; // v1.3.81 #25 : classement de la semaine (reset lundi)
  let top = [];
  let timeByPlayer = null; // v1.3.68 : map joueur -> meilleur temps speedrun (colonne ⏱)
  let timeLevelByPlayer = null;
  let stScores = null; // v1.3.88 : snapshot du statut de la lecture SCORES (getSpeedrunAll écrasait sinon le compteur affiché) // v1.3.74 : map joueur -> { timeMs, levelId } du meilleur temps (niveau affiché en « Tous niveaux »)
  try {
    if (isSeason) {
      // v1.3.81 #25 : saison hebdo — nœud /seasons/<weekKey>/<mode>, mêmes règles que scores
      const all = await leaderboard.getSeasonAll(weekKey(), 'all');
      stScores = leaderboard.getLbStatus(); // v1.3.88
      top = leaderboard.dedupeByPlayer(leaderboard.filterLevel(all, app.lbLevelFilter), 'score');
    } else if (isReact) {
      // v1.3.48 : « ⚡ Réaction » — meilleur temps de réaction moyen de tout le monde (tri croissant avgMs)
      const all = await leaderboard.getAll('all');
      stScores = leaderboard.getLbStatus(); // v1.3.88
      let arr = all.filter((e) => typeof e.avgMs === 'number' && Number.isFinite(e.avgMs));
      arr = leaderboard.filterLevel(arr, app.lbLevelFilter);
      if (app.lbScope === 'friends') arr = filterFriendsByPseudo(arr, app.save.friends);
      top = leaderboard.dedupeByPlayer(arr, 'reaction').sort((a, b) => leaderboard.compareEntries(a, b, 'reaction')); // v1.3.67/v1.3.78 : départage égalités (score, date)
    } else if (app.lbScope === 'friends') {
      // v1.3.36 : on récupère TOUT le classement (sans limite) puis on filtre par pseudos d'amis côté client
      const all = await leaderboard.getAll(app.lbFilter); // v1.3.70 : mode = onglet actif
      stScores = leaderboard.getLbStatus(); // v1.3.88
      top = leaderboard.dedupeByPlayer(filterFriendsByPseudo(leaderboard.filterLevel(all, app.lbLevelFilter), app.save.friends), 'score'); // v1.3.67
    } else {
      // v1.3.68/70 : la difficulté active filtre (même avec un niveau choisi) ; on garde TOUT pour trier après
      const all = await leaderboard.getAll(app.lbFilter);
      stScores = leaderboard.getLbStatus(); // v1.3.88 : AVANT getSpeedrunAll (qui écrase le statut)
      top = filterBlocked(leaderboard.dedupeByPlayer(leaderboard.filterLevel(all, app.lbLevelFilter), 'score'));
      // v1.3.68 : colonne temps — meilleur temps speedrun de chaque joueur (même difficulté, même filtre niveau)
      try {
        const srAll = await leaderboard.getSpeedrunAll(); // v1.3.74 : toutes les entrées (plus de dedupe global)
        timeByPlayer = leaderboard.buildTimeMap(srAll, app.lbFilter, app.lbLevelFilter);
        timeLevelByPlayer = leaderboard.buildTimeLevelMap(srAll, app.lbFilter, app.lbLevelFilter);
      } catch { timeByPlayer = null; timeLevelByPlayer = null; }
    }
    // v1.3.70 : tri Score (défaut) ou Temps — on voit le meilleur score ET le meilleur temps
    if (!isReact && !isSeason) top = leaderboard.sortLbRows(top, app.lbSort, timeByPlayer);
    else if (isSeason) top = leaderboard.sortLbRows(top, app.lbSort, null); // v1.3.81 : tri saison (score/temps sans map speedrun)
    top = filterBlocked(top).slice(0, 50);
  } catch {
    top = [];
  }
  // v1.3.27 : diagnostic visible pour expliquer un classement "vide" (règles RTDB, réseau, etc.)
  const st = stScores || (leaderboard.getLbStatus ? leaderboard.getLbStatus() : null); // v1.3.88 : snapshot pris avant la lecture speedrun
  const srcEl = $('#lb-source');
  if (!leaderboard.isOnline()) {
    srcEl.textContent = 'Classement local — configure Firebase dans js/config.js pour un classement en ligne (voir README)';
    paintStatusBadge('lb-status-badge', 'local', 'Local');
  } else if (st && st.source === 'firebase') {
    srcEl.textContent = `${isSeason ? '🗓️ Saison hebdo' : isSr ? '⏱ Classement speedrun' : isReact ? '⚡ Classement réaction' : 'Classement'} en ligne (Firebase) — ${st.count} ${isSr ? 'temps' : isReact ? 'réactions' : 'score(s)'} chargé(s)${app.lbScope === 'friends' ? ` — ${top.length} affiché(s) ici (onglet 👥 Amis${app.save.friends && app.save.friends.length ? ` : ${app.save.friends.length} ami(s)` : ' : aucun ami — ajoute un pseudo ci-dessus'})` : app.lbLevelFilter !== 'all' ? ` — ${top.length} affiché(s) ici (niveau « ${LEVEL_NAME_BY_ID[Number(app.lbLevelFilter)] || app.lbLevelFilter} »)` : ''} // v1.3.88 : raison explicite du « 0 affiché »` + (st.error ? ` — ⚠ ${st.error}` : ''); // v1.3.67/v1.3.81
    paintStatusBadge('lb-status-badge', st.error ? 'off' : 'on', st.error ? 'Partiel' : 'En ligne');
  } else if (st && st.error) {
    srcEl.textContent = `⚠ ${isSr ? 'Speedrun' : 'Firebase'} injoignable ou refusé : ${st.error} — affichage local`;
    paintStatusBadge('lb-status-badge', 'off', 'Hors ligne');
  } else {
    srcEl.textContent = `${isSr ? '⏱ Classement speedrun' : isReact ? '⚡ Classement réaction' : 'Classement'} en ligne (Firebase) — aucun ${isSr ? 'temps' : isReact ? 'réactions' : 'score'} en ligne pour ce filtre, affichage local`;
    paintStatusBadge('lb-status-badge', 'local', 'Local');
  }
  // v1.3.28 : si les envois sont refusés (403…), on le dit aussi — sinon on croit que le nœud est juste vide
  if (st && st.writeError) srcEl.textContent += ` — ⚠ ${st.writeError}`;
  // v1.3.37 : sans compte Google, on ne peut PAS apparaître dans le classement (accès anonyme retiré)
  if (!app.save.uid) srcEl.textContent = '🔒 Connecte ton compte Google (bouton « ✏️ Mon pseudo ») pour apparaître dans le classement — l\'accès anonyme est retiré. ' + srcEl.textContent;
  // v1.3.45 : fenêtres de timing élargies actives -> non éligible au classement en ligne
  if (app.save.wideWindows) srcEl.textContent += ' — ♿ fenêtres élargies actives : tes scores n\'apparaissent pas dans le classement en ligne.';
  const opts = {
    scoreOf: (e) => scoreText(e, isSr, isReact),
    podiumScoreOf: (e) => podiumScoreHtml(e, isSr, isReact),
  };
  if (!top.length) {
    if (podium) {
      podium.classList.add('hidden');
      podium.innerHTML = '';
    }
    paintMeCard(meCard, [], opts);
    // v1.3.36 : message dédié quand on cherche dans ses amis
    if (app.lbScope === 'friends' && !app.save.friends.length) {
      paintEmpty(list, 'Ajoute d\'abord des amis (pseudos) ci-dessus 👥, puis reviens ici.');
      return;
    }
    if (app.lbScope === 'friends') {
      paintEmpty(list, 'Aucun de tes amis n\'a encore de score ici — invite-les à jouer ! 🎮');
      return;
    }
    // v1.3.67 : filtre niveau actif + rien -> message dédié (l'indice « règles » ne sert que sans filtre)
    const lvlName = LEVEL_NAME_BY_ID[Number(app.lbLevelFilter)] || app.lbLevelFilter;
    const hint = app.lbLevelFilter !== 'all'
      ? (leaderboard.isOnline()
          ? `Aucun ${isSr ? 'temps' : 'score'} en ligne pour « ${lvlName} » — joue ce niveau pour passer 1er ! 🏁`
          : `Aucun ${isSr ? 'temps' : 'score'} local pour « ${lvlName} » — joue une partie !`)
      : leaderboard.isOnline()
        ? (isSr
          ? 'Aucun temps speedrun en ligne — finis un niveau en mode ⏱ Speedrun ! (règles RTDB : nœud /speedrun, voir docs/FIREBASE.md)'
          : 'Vérifie les règles RTDB : ouvre ' + 'https://realtime-database-5fd49-default-rtdb.europe-west1.firebasedatabase.app/scores.json' + ' (doit répondre 200 avec des données ou null).')
        : (isSr ? 'Aucun temps pour l\'instant — joue en mode ⏱ Speedrun !' : isReact ? 'Aucune réaction enregistrée — joue une partie !' : 'Aucun score pour l\'instant — joue une partie !');
    paintEmpty(list, hint);
    return;
  }
  paintPodium(podium, top, opts);
  paintMeCard(meCard, top, opts);
  list.innerHTML = '';
  const rest = top.slice(3);
  if (!rest.length) {
    list.innerHTML = '<div class="lb-rest-note">Le podium est en tête — aucun autre pilote pour ce filtre.</div>';
    return;
  }
  rest.forEach((e, j) => {
    const i = j + 3;
    const row = document.createElement('div');
    const me = isMeEntry(e);
    row.className = 'card lb-row' + (me ? ' me' : '');
    const right = isSr ? `⏱ ${fmtTime((e.timeMs || 0) / 1000)}` : isReact ? `⚡ ${e.avgMs} ms` : (typeof e.avgMs === 'number' ? `${e.score} · ⚡${e.avgMs}ms` : e.score); // v1.3.31/v1.3.48
    // v1.3.68 : colonne temps à côté du score (sauf onglet réaction) — '—' si le joueur n'a pas de temps speedrun ici
    const timeCell = timeCellHtml(e, isSr, isReact, timeByPlayer, timeLevelByPlayer);
    const badge = me && store.isSupporter() ? ' <span class="supporter-badge inline">★ Supporter</span>' : '';
    row.innerHTML = `<span class="lb-rank">${i + 1}</span><span class="lb-name${me ? ' me' : ''}">${escapeHtml(displayPseudo(e.pseudo) || 'Anonyme')}${badge}</span><span class="lb-level">${escapeHtml(levelLabel(e))}</span><span class="lb-score">${right}</span>${timeCell}`;
    attachDuel(row, e, me);
    attachModeration(row, e, me);
    list.appendChild(row);
  });
}
