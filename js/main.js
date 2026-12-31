import { app } from './state.js';
import { $, on, toast } from './dom.js';
import { LEVELS, SPECIAL_LEVELS } from './data.js';
import * as store from './store.js';
import { sfx, setEnabled, setMusicEnabled, applySoundPack, setAudioOffsetMs, stopRhythmGroove, startMenuMusic, armMenuMusicUnlock, setMusicScene } from './audio.js';
import { setHapticsEnabled } from './haptics.js';
import { dailyChallenge, fmtTime, resolveQuickPlayLevel } from './core.js';
import * as leaderboard from './leaderboard.js';
import * as cloudsave from './cloudsave.js';
import { restoreGoogleSession, setAuthToken, getAuthToken } from './auth.js';
import { initAppCheck, installAppCheckFetch, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { pushCloud, accountKey } from './cloud-sync.js';
import { show, refreshCoins, refreshStatus, renderDifficultyPicker, renderLevels, renderAchievements, renderChallenges, updateSoundBtn, updateMusicBtn, applySeasonIcon, renderDailyLeaderboard } from './ui-progress.js';
import { renderShop, showShopPage, renderGarage, restorePurchasesFromUi, refreshSupporterBadges } from './ui-shop.js';
import { openSeasonPass, claimAllSeasonFromUi, openSupporterShopFromSeason, renderSeasonPass, updateSeasonBanner } from './ui-season.js';
import { initBilling, onBillingChange } from './billing.js';
import { renderLeaderboard, renderLbScope, renderLbFilter, renderLbLevelFilter, renderFriends, addFriendFromInput, lbSortLabel, saveLbFilters } from './ui-leaderboard.js';
import { startTutorial, startLevel, startDailyTrack, startGhostChallenge, openLevel, togglePause, hideContinue, loop, skipOverAnims } from './session.js';
import { renderSettings, syncAccessCheckboxes, wireAccessCheckboxes, openTimingHelp, updateServerStatus, applyUiPrefs } from './ui-settings.js';
import { noteRestoredPseudo, updatePseudoSaveState, updateGoogleStatus } from './ui-auth.js';
import { renderReplays } from './replays-ui.js';
import { checkServerVersion } from './pwa.js';
import { shouldRegisterServiceWorker, isNativeIOS } from './platform.js';
import { initGameCenter } from './gamecenter.js';
import { unlockAudio } from './audio.js';
import { bootSharedReplay } from './replay-share.js';
import './input.js';
import './ui-settings.js';
import './ui-auth.js';
import './ui-leaderboard.js';
import './session.js';
import './replays-ui.js';
import './replay-share.js';
import './pwa.js';

window.addEventListener('error', (e) => {
  console.error(e.error || e.message);
  try {
    let d = document.getElementById('fatal-error');
    if (!d) {
      d = document.createElement('div');
      d.id = 'fatal-error';
      d.style.cssText = 'position:fixed;left:8px;bottom:8px;max-width:92vw;z-index:9999;background:#5c1620;color:#fff;font:12px/1.4 monospace;padding:8px 10px;border-radius:8px;white-space:pre-wrap';
      document.body.appendChild(d);
    }
    d.textContent = 'Erreur JS : ' + (e.message || String(e.error)) + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')';
  } catch { /* ignore */ }
});

setEnabled(app.save.sound);
applySoundPack(app.save.soundPack || 'default');
setAudioOffsetMs(app.save.audioOffsetMs || 0);
setHapticsEnabled(app.save.vibrate !== false);
const loginBonus = store.touchLogin();
if (loginBonus.reward > 0) {
  setTimeout(() => toast(`🔥 ${loginBonus.streak} jour${loginBonus.streak > 1 ? 's' : ''} de suite ! +${loginBonus.reward} 🪙`), 800);
}

window.addEventListener('online', () => { // v1.3.66 : de retour en ligne -> on vide la file hors ligne vers le serveur (si connecté)
  refreshStatus();
  leaderboard.flushQueue(getAuthToken(), app.save.uid, app.save.pseudo).then((n) => {
    if (n > 0) toast(`☁️ ${n} résultat(s) hors ligne envoyé(s) au classement`);
  });
});
window.addEventListener('offline', refreshStatus);

window.addEventListener('error', (e) => {
  logEvent('js_error', { message: String(e.message || '') });
});
window.addEventListener('unhandledrejection', (e) => {
  logEvent('js_error', { message: String((e && e.reason && e.reason.message) || e.reason || 'unhandledrejection') });
});

function onEasterTap() {
  app.easterLogoTaps = (app.easterLogoTaps || 0) + 1;
  if (app.easterLogoTaps < 7) return;
  app.easterLogoTaps = 0;
  if (store.claimEasterLogo()) {
    store.addCoins('auto', 91);
    refreshCoins();
    toast('🐱 Secret 91 : le chat de la route t’offre +91 🪙 !');
  } else {
    toast('🐱 Le chat de la route te reconnaît déjà.');
  }
}
on('version-label', 'click', onEasterTap);
{
  const logo = document.querySelector('#screen-menu .logo');
  if (logo) logo.addEventListener('click', onEasterTap);
}

on('btn-play', 'click', () => {
  sfx.click();
  // v1.3.85 : on joue SANS compte ni pseudo — la connexion n'est demandée que pour le classement (btn-leaderboard)
  if (!app.save.tutorialDone) {
    store.setTutorialDone(); // v1.3.84 : tutorialDone est posé au LANCEMENT — le tutoriel ne se lance qu'UNE FOIS (rejouable via Plus)
    startTutorial();
    return;
  }
  // v1.3.119 : ▶ Jouer lance tout de suite le dernier niveau (ou le prochain débloqué / le 1)
  startLevel(resolveQuickPlayLevel(app.save));
});
on('btn-menu-levels', 'click', () => {
  sfx.click();
  renderDifficultyPicker();
  renderLevels();
  show('screen-levels');
});
on('season-pass-card', 'click', () => {
  sfx.click();
  openSeasonPass();
});
on('btn-menu-season', 'click', () => {
  sfx.click();
  openSeasonPass();
});
on('btn-over-season', 'click', () => {
  sfx.click();
  openSeasonPass();
});
on('btn-season-back', 'click', () => {
  sfx.click();
  updateSeasonBanner();
  show('screen-menu');
});
on('btn-season-claim-all', 'click', () => {
  sfx.click();
  claimAllSeasonFromUi();
});
on('btn-season-supporter', 'click', () => {
  sfx.click();
  openSupporterShopFromSeason();
});
on('btn-daily-play', 'click', () => {
  sfx.click();
  if (!app.save.tutorialDone) {
    store.setTutorialDone();
    startTutorial();
    return;
  }
  startDailyTrack();
});
on('btn-daily-lb', 'click', () => {
  sfx.click();
  app.dailyLbFrom = 'screen-menu';
  renderDailyLeaderboard();
  show('screen-daily-lb');
});
on('btn-lb-daily', 'click', () => {
  sfx.click();
  app.dailyLbFrom = 'screen-leaderboard';
  renderDailyLeaderboard();
  show('screen-daily-lb');
});
on('btn-daily-lb-back', 'click', () => {
  sfx.click();
  show(app.dailyLbFrom === 'screen-leaderboard' ? 'screen-leaderboard' : 'screen-menu');
});
on('btn-daily-lb-play', 'click', () => {
  sfx.click();
  startDailyTrack();
});
on('btn-daily', 'click', () => {
  sfx.click();
  const dc = dailyChallenge();
  if (store.isChallengeDone(dc.id)) {
    toast('Défi du jour déjà réussi.');
    return;
  }
  const lvl = LEVELS.find((l) => l.id === dc.levelId);
  if (!lvl) return;
  const prevOk = lvl.id === 1 || store.isCleared(lvl.id - 1);
  const paid = lvl.cost === 0 || app.save.unlockedLevels.includes(lvl.id);
  if (!(prevOk && paid)) {
    toast(`Défi du jour : niveau ${lvl.id} ${lvl.name}. Débloque-le dans Jouer.`);
    renderLevels();
    show('screen-levels');
    return;
  }
  openLevel(lvl);
});
on('btn-achievements', 'click', () => {
  sfx.click();
  renderAchievements();
  show('screen-achievements');
});
on('btn-achievements-back', 'click', () => {
  sfx.click();
  show('screen-more');
});
on('btn-more', 'click', () => {
  sfx.click();
  show('screen-more');
});
on('btn-more-back', 'click', () => {
  sfx.click();
  show('screen-menu');
});

on('btn-leaderboard', 'click', () => {
  sfx.click();
  // Le classement s'ouvre sans compte : on peut le lire et revenir. Google + pseudo servent
  // seulement à y apparaître (bouton « Mon pseudo ») et à envoyer la file locale.
  if (!app.lbFiltersLoaded) {
    app.lbFilter = app.save.difficulty;
    app.lbLevelFilter = 'all';
    saveLbFilters();
  }
  if (app.lbFilter === 'speedrun') { app.lbFilter = app.save.difficulty; saveLbFilters(); }
  const sortBtn = $('#lb-sort');
  if (sortBtn) sortBtn.textContent = lbSortLabel();
  if (app.save.uid && app.save.pseudo) leaderboard.flushQueue(getAuthToken(), app.save.uid, app.save.pseudo);
  renderLbScope();
  renderFriends();
  renderLbFilter();
  renderLbLevelFilter();
  renderLeaderboard();
  show('screen-leaderboard');
});
// v1.3.36 : ajout d'un ami par pseudo (la liste est synchronisée avec le cloud)
on('btn-friend-add', 'click', () => {
  sfx.click();
  addFriendFromInput();
});
on('friend-input', 'keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    addFriendFromInput();
  }
});
let garageFrom = 'more';
on('btn-garage', 'click', () => {
  garageFrom = 'more';
  sfx.click();
  show('screen-garage'); // v1.3.66 : on affiche AVANT de rendre (aperçus canvas)
  renderGarage(); // v1.3.36 : garage purement visuel
});
on('btn-menu-garage', 'click', () => {
  garageFrom = 'menu';
  sfx.click();
  show('screen-garage');
  renderGarage();
});
on('btn-garage-back', 'click', () => {
  sfx.click();
  show(garageFrom === 'menu' ? 'screen-menu' : 'screen-more');
});
on('btn-challenges', 'click', () => {
  sfx.click();
  renderChallenges();
  show('screen-challenges');
});
on('btn-challenges-back', 'click', () => {
  sfx.click();
  show('screen-more');
});
on('btn-leaderboard-back', 'click', () => {
  sfx.click();
  show('screen-menu');
});
// v1.3.33/v1.3.40 : termine la connexion Google : compte lié + jeton + chargement immédiat
// de la sauvegarde cloud et FUSION avec la progression locale (anonyme) — mergeRemote fait
// max/union par champ. Il n'existe pas de « profil anonyme » côté serveur (players est keyed
// par uid et auth-only depuis v1.3.32) : la save locale devient simplement la copie de travail

on('btn-shop', 'click', () => {
  sfx.click();
  show('screen-shop'); // v1.3.66 : on affiche AVANT de rendre (les aperçus canvas ont besoin de l'écran visible)
  renderShop();
  showShopPage(app.shopCat);
});
// v1.3.77 : plus de sélecteur Standard/Speedrun — un seul mode (score + chrono + pénalités de temps)
on('btn-help', 'click', () => {
  sfx.click();
  startTutorial(); // v1.3.85 : le tutoriel se rejoue sans compte ni pseudo
});
// v1.3.22 : replier/déplier la bannière du tutoriel (le texte ne bloque plus le haut de l'écran)
on('tut-fold', 'click', () => {
  sfx.click();
  const b = $('#tut-banner');
  const f = !b.classList.contains('folded');
  b.classList.toggle('folded', f);
  $('#tut-fold').textContent = f ? '▴' : '▾';
});
on('btn-levels-back', 'click', () => {
  sfx.click();
  show('screen-menu');
});
on('btn-shop-back', 'click', () => {
  sfx.click();
  show('screen-menu');
});
document.querySelectorAll('#shop-tabs .shop-tab').forEach((b) => {
  b.addEventListener('click', () => {
    sfx.click();
    showShopPage(b.dataset.cat);
  });
});
on('btn-restore-purchases', 'click', async () => {
  sfx.click();
  await restorePurchasesFromUi();
});
on('btn-settings-restore', 'click', async () => {
  sfx.click();
  await restorePurchasesFromUi();
});

on('btn-pause', 'click', () => togglePause());
on('btn-resume', 'click', () => togglePause(false));
on('btn-quit', 'click', () => {
  if (app.game) app.game.running = false;
  $('#pause-overlay').classList.remove('active');
  if (app.tutActive) {
    app.tutActive = false;
    app.tut = null;
    const tutBanner = $('#tut-banner');
    if (tutBanner) tutBanner.classList.add('hidden');
  }
  if (app.currentLevel && app.currentLevel.daily) {
    show('screen-menu');
    return;
  }
  renderLevels();
  show('screen-levels');
});
// v1.3.45 : « Recommencer » directement depuis le menu pause
on('btn-pause-retry', 'click', () => {
  sfx.click();
  togglePause(false);
  if (app.ghostChallenge) startGhostChallenge(app.ghostChallenge);
  else if (app.currentLevel) startLevel(app.currentLevel);
});
on('btn-retry', 'click', () => {
  sfx.click();
  skipOverAnims();
  if (app.ghostChallenge) startGhostChallenge(app.ghostChallenge);
  else if (app.currentLevel) startLevel(app.currentLevel);
});
on('btn-over-levels', 'click', () => {
  sfx.click();
  renderLevels();
  show('screen-levels');
});
on('btn-over-menu', 'click', () => {
  sfx.click();
  show('screen-menu');
});
on('screen-over', 'pointerdown', (e) => {
  if (e.target.closest && e.target.closest('button, a, input')) return;
  skipOverAnims();
});
on('btn-over-next', 'click', () => { // v1.3.90 : avance MANUELLE vers le niveau suivant (plus de délai auto)
  sfx.click();
  const next = app.currentLevel
    ? (app.currentLevel.special ? SPECIAL_LEVELS.find((l) => l.prevSpecial === app.currentLevel.id) : LEVELS.find((l) => l.id === app.currentLevel.id + 1))
    : null;
  if (next) openLevel(next);
});
on('btn-continue-restart', 'click', () => {
  sfx.click();
  hideContinue();
  if (app.game) app.game.running = false;
  if (app.ghostChallenge) startGhostChallenge(app.ghostChallenge);
  else if (app.currentLevel) startLevel(app.currentLevel);
});
on('s-opt-linebeat', 'change', (e) => {
  store.setLineBeat(e.target.checked);
  toast(e.target.checked ? 'Tic des lignes activé (−45 ms, au classement)' : 'Tic des lignes coupé — le classement ne change pas');
});
on('btn-continue-train', 'click', () => {
  sfx.click();
  store.setTraining(true);
  store.setTrainingOfferSeen();
  hideContinue();
  if (app.game) app.game.running = false;
  syncAccessCheckboxes('s-');
  toast('Mode entraînement : vies infinies, hors classement');
  if (app.currentLevel) startLevel(app.currentLevel);
});
on('btn-continue-time', 'click', () => {
  app.continuesThisRun++;
  if (app.game) app.game.penaltyMs = (app.game.penaltyMs || 0) + 2000; // continuer = +2 s
  sfx.coin();
  logEvent('continue_time_penalty', { penaltyMs: 2000 });
  hideContinue();
  app.game?.resumeWithContinue();
  const t = $('#hud-time');
  if (t && app.game) t.textContent = fmtTime(app.game.elapsed + app.game.penaltyMs / 1000);
});
on('btn-continue-quit', 'click', () => {
  hideContinue();
  if (app.game) app.game.finish(false);
});

if (app.save.uid && app.save.googleRefresh) {
  restoreGoogleSession(app.save.googleRefresh).then((sess) => {
    if (sess) {
      setAuthToken(sess.idToken);
      store.setGoogleAccount(sess.uid, sess.email || app.save.googleEmail, sess.refreshToken);
    }
    if (leaderboard.isOnline() && accountKey()) {
      const hadPseudo = !!app.save.pseudo; // v1.3.89
      cloudsave.load(accountKey(), getAuthToken()).then(async (remote) => {
        if (!remote) { await new Promise((r) => setTimeout(r, 1200)); remote = await cloudsave.load(accountKey(), getAuthToken()); } // v1.3.89 : 2e essai si 401 (App Check pas prêt au boot)
        if (remote && store.mergeRemote(remote)) {
          noteRestoredPseudo(hadPseudo); // v1.3.89
          store.backupKeysForAccount(); // v1.3.57 : touches du compte calées en local aussi
          updatePseudoSaveState(); // v1.3.83 : pseudo éventuellement récupéré du cloud à la restauration de session
          refreshCoins();
          renderLevels();
          renderShop();
          toast('☁️ Progression synchronisée avec le cloud');
        }
      });
    }
  });
} else if (leaderboard.isOnline() && accountKey()) {
  const hadPseudo = !!app.save.pseudo; // v1.3.89
  cloudsave.load(accountKey(), getAuthToken()).then(async (remote) => {
    if (!remote) { await new Promise((r) => setTimeout(r, 1200)); remote = await cloudsave.load(accountKey(), getAuthToken()); } // v1.3.89 : 2e essai si 401
    if (remote && store.mergeRemote(remote)) {
      noteRestoredPseudo(hadPseudo); // v1.3.89
      store.backupKeysForAccount(); // v1.3.57 : touches du compte calées en local aussi
      refreshCoins();
      renderLevels();
      renderShop();
      toast('☁️ Progression synchronisée avec le cloud');
    }
  });
}
app.rafId = requestAnimationFrame(loop);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    if (!shouldRegisterServiceWorker()) {
      navigator.serviceWorker.getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      return;
    }
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

// WKWebView iOS : déverrouiller WebAudio au premier geste (capture).
if (isNativeIOS()) {
  const unlockOnce = () => { try { unlockAudio(); } catch { /* ignore */ } };
  window.addEventListener('touchstart', unlockOnce, { once: true, passive: true, capture: true });
  window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true, capture: true });
}

initGameCenter().catch(() => { /* Game Center optionnel, jamais bloquant */ });

applySeasonIcon();
refreshCoins();
refreshSupporterBadges();
onBillingChange(() => {
  refreshSupporterBadges();
  if (app.currentScreen === 'screen-shop') renderShop();
  if (app.currentScreen === 'screen-garage') renderGarage();
  if (app.currentScreen === 'screen-season') renderSeasonPass();
  updateSeasonBanner();
});
initBilling().then(() => {
  refreshSupporterBadges();
}).catch(() => { /* repli web : Digital Goods absent */ });
updateSoundBtn();
updateMusicBtn();
setMusicScene('menu');
setMusicEnabled(app.save.music && app.save.sound);
armMenuMusicUnlock();
startMenuMusic();
renderDifficultyPicker();
refreshStatus();
show('screen-menu');
bootSharedReplay();
initAppCheck(); // v1.3.34 : App Check (reCAPTCHA v3) — dégrade gracieusement si indisponible
installAppCheckFetch(); // pose le header X-Firebase-AppCheck sur tous les appels REST RTDB
warmAppCheck(); // v1.3.69 : préchauffe le jeton App Check au boot (fire-and-forget) — évite un faux 401 au 1er ping
checkServerVersion(); // v1.3.30 : sonde anti-SW-obsolète (démarrage uniquement)
wireAccessCheckboxes('s-');
applyUiPrefs();
