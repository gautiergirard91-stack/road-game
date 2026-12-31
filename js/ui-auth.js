import { app } from './state.js';
import { $, $$, on, escapeHtml, toast } from './dom.js';
import { LEVELS, THEMES, SKINS, EFFECTS, DIFFICULTIES, CURRENCIES, WINDOWS, ACHIEVEMENTS, THEME_SHOP, ENDLESS_LEVEL, WEEKEND_LEVEL, WEEKLY_LEVEL, PACKS, SOUND_PACKS } from './data.js';
import { Game, CAR_STYLE_LABEL, renderCarPreview, renderEffectPreview, renderThemePreview, renderPackPreview, renderSoundPreview } from './game.js';
import * as store from './store.js';
import { sfx, setEnabled, setMusicEnabled, unlockAudio, pauseAudio, resumeAudio, applySoundPack, setMusicCombo, musicComboForJudge, musicSting, musicVictory, scheduleLineBeat, clearLineBeats, musicKick, musicLineAnchor } from './audio.js';
import { coinsForResult, accuracy, avgReaction, biasReaction, levelSeed, weekKey, tierOf, maxMissesFor, firstClearBonus, isPerfectClear, perfectClearBonus, dailyChallenge, weeklyQuests, fmtTime, zoneFromPoint, keyToAction, isNewerVersion, starsFor, endlessMilestones, isWeekend, weekendCoinMultiplier, filterFriendsByPseudo, canSubmitToLeaderboard, keyLabel, reactionBonus, scoreIsPlausible, ghostByLine } from './core.js';
import { Tutorial } from './tutorial.js';
import * as leaderboard from './leaderboard.js';
import * as cloudsave from './cloudsave.js';
import { restoreGoogleSession, setAuthToken, getAuthToken, signOutGoogle, isGoogleAuthConfigured, signInGoogle, signInApple } from './auth.js';
import { isNativeIOS } from './platform.js';
import { validatePseudo, pseudoErrorMessage } from './moderation.js';
import { initAppCheck, installAppCheckFetch, appCheckDebug, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { VERSION } from './config.js';
import { pushCloud } from './cloud-sync.js';
import { refreshCoins, renderLevels } from './ui-progress.js';
import { renderShop } from './ui-shop.js';

export function noteRestoredPseudo(hadPseudo) { // v1.3.89 : toast + UI quand le pseudo revient du cloud à la reconnexion
  if (!hadPseudo && app.save.pseudo) {
    toast(`✏️ Pseudo « ${app.save.pseudo} » récupéré du cloud`);
    updatePseudoSaveState();
    const pin = $('#pseudo-input');
    if (pin) pin.value = app.save.pseudo;
  }
}

export async function completeGoogleSignIn(sess) {
  setAuthToken(sess.idToken);
  store.setGoogleAccount(sess.uid, sess.email, sess.refreshToken, { provider: sess.provider, appleAuthToken: sess.appleAuthToken });
  try { window.__ROADTAP_LAST_PROVIDER__ = sess.provider || 'google'; } catch { /* ignore */ }
  sfx.coin();
  // v1.3.37 : si la modale forcée est ouverte, on pré-remplit le pseudo depuis le compte Google
  const pmodal = $('#pseudo-modal');
  const pinp = $('#pseudo-input');
  if (pmodal && !pmodal.classList.contains('hidden') && pinp && !app.save.pseudo) {
    const base = String(sess.displayName || (sess.email || '').split('@')[0] || 'Joueur').replace(/\s+/g, '');
    pinp.value = base.slice(0, 16);
  }
  updatePseudoSaveState();
  toast(`🔗 Compte Google lié : ${sess.email || sess.uid}`);
  updateGoogleStatus();
  if (leaderboard.isOnline() && app.save.uid) {
    try {
      const hadPseudo = !!app.save.pseudo; // v1.3.89 : détecter la restauration du pseudo
      let remote = await cloudsave.load(app.save.uid, getAuthToken());
      if (!remote) { // v1.3.89 : 2e essai — juste après le popup, le jeton App Check peut manquer (401)
        await new Promise((r) => setTimeout(r, 1200));
        remote = await cloudsave.load(app.save.uid, getAuthToken());
      }
      if (remote && store.mergeRemote(remote)) {
        noteRestoredPseudo(hadPseudo); // v1.3.89
        refreshCoins();
        renderLevels();
        renderShop();
        renderDifficultyPicker();
        toast('☁️ Progression synchronisée avec le cloud');
        // v1.3.83 : le pseudo revient du cloud — si la modale pseudo était ouverte, on la ferme et on enchaîne l'action en attente
        if (app.save.pseudo) {
          updatePseudoSaveState();
          if (pinp) pinp.value = app.save.pseudo; // v1.3.89 : le champ reflète le pseudo restauré
          const pm = $('#pseudo-modal');
          if (pm && !pm.classList.contains('hidden')) {
            pm.classList.add('hidden');
            pm.classList.remove('active');
            const fn = app.pendingAfterPseudo;
            app.pendingAfterPseudo = null;
            if (fn) fn();
          }
        }
      }
    } catch (e) {
      console.warn('[auth] chargement cloud après connexion:', e);
    }
  }
  pushCloud();
  store.backupKeysForAccount(); // v1.3.57 : les touches fusionnées (cloud) sont aussi calées sur le compte en local
  leaderboard.flushQueue(getAuthToken(), app.save.uid, app.save.pseudo).then((n) => { // v1.3.66 : résultats hors ligne -> serveur
    if (n > 0) toast(`☁️ ${n} résultat(s) hors ligne envoyé(s) au classement`);
  });
}

export function updateGoogleStatus() {
  const el = $('#google-status');
  const out = $('#btn-google-out');
  const popup = $('#btn-google-popup');
  const apple = $('#btn-apple-signin');
  if (popup) popup.classList.toggle('hidden', !isGoogleAuthConfigured() || !!app.save.uid);
  if (apple) apple.classList.toggle('hidden', !isNativeIOS() || !!app.save.uid);
  if (el) {
    el.textContent = app.save.uid
      ? `🔗 Compte lié : ${app.save.googleEmail || app.save.uid}`
      : isGoogleAuthConfigured()
        ? (isNativeIOS()
          ? 'Connecte-toi avec Google ou Apple : ta progression sera sauvegardée dans le cloud sur tous tes appareils.'
          : 'Connecte-toi avec Google : ta progression sera sauvegardée dans le cloud (sécurisé, liée à ton compte) sur tous tes appareils.')
        : 'Google Sign-In non configuré (clés dans js/config.js — voir docs/FIREBASE.md §5). Sans Google, la progression reste locale (cet appareil uniquement).';
  }
  if (out) out.classList.toggle('hidden', !app.save.uid);
}

// v1.3.29 : pseudo OBLIGATOIRE avant la première partie + classement par défaut (opt-in retiré)

export function openPseudoModal(forced) {
  app.pseudoForced = !!forced;
  $('#pseudo-input').value = app.save.pseudo;
  if (app.save.uid && !app.save.pseudo) { // v1.3.84 : pré-rempli depuis le compte Google si pas encore de pseudo
    const pin = $('#pseudo-input');
    if (pin && !pin.value) pin.value = String(app.save.googleEmail || '').split('@')[0].replace(/\s+/g, '').slice(0, 16) || 'Joueur';
  }
  updateGoogleStatus();
  const cancel = $('#btn-pseudo-cancel');
  if (cancel) cancel.classList.toggle('hidden', app.pseudoForced); // pas d'annulation si obligatoire
  updatePseudoSaveState(); // v1.3.37 : bouton Enregistrer désactivé tant que pas Google+pseudo (mode forcé)
  // v1.3.38 : UN SEUL bouton Google dans la modale : « 🔑 Connexion Google » (btn-google-popup,
  // affiché par updateGoogleStatus quand pas encore connecté) — plus de bouton GIS « Continuer en tant que ».
  $('#pseudo-modal').classList.remove('hidden');
  $('#pseudo-modal').classList.add('active');
  setTimeout(() => $('#pseudo-input').focus(), 50);
}

// v1.3.40 : on peut JOUER SANS compte Google (progression 100 % locale sur l'appareil).
// Google n'est obligatoire QUE pour (a) garder sa progression dans le cloud (synchro tel ↔ PC)
// et (b) apparaître dans le classement (règles RTDB auth != null, envois réservés aux comptes liés).
// Le pseudo reste obligatoire avant de jouer.
export function ensurePseudoThen(fn) {
  // v1.3.84 : le pseudo n'est choisi QU'APRÈS la connexion Google (uid + pseudo requis pour jouer)
  if (app.save.uid && app.save.pseudo) {
    fn();
    return;
  }
  app.pendingAfterPseudo = fn;
  openPseudoModal(true);
}

// v1.3.40 : état du bouton "Enregistrer" — en mode forcé, seul le PSEUDO est requis pour jouer
// (Google reste facultatif : cloud + classement uniquement)
export function updatePseudoSaveState() {
  const btn = $('#btn-pseudo-save');
  const inp = $('#pseudo-input');
  // v1.3.84 : en mode forcé, il faut ETRE connecté (uid) ET avoir un pseudo pour enregistrer
  if (btn) btn.disabled = Boolean(app.pseudoForced && !(app.save.uid && String(inp && inp.value || '').trim()));
  const hint = $('#pseudo-hint');
  if (hint) {
    hint.textContent = app.pseudoForced
      ? !app.save.uid
        ? "🔑 Connecte d'abord ton compte Google (bouton ci-dessus), PUIS choisis ton pseudo (16 car. max) — il sert au classement en ligne 🏆"
        : app.save.pseudo
          ? '✔ Pseudo déjà défini — tu peux enregistrer.'
          : '✔ Compte Google lié — choisis un pseudo (16 car. max) pour apparaître dans le classement 🏆'
      : 'Ton pseudo est public dans le classement 🏆 — connecte ton compte Google (« 🔑 Connexion Google » ci-dessus) pour y figurer et synchroniser ta progression.';
  }
}

on('btn-pseudo', 'click', () => {
  sfx.click();
  openPseudoModal(false);
});
// v1.3.38 : UNIQUE bouton de connexion Google — popup SDK Firebase chargé depuis gstatic
on('btn-google-popup', 'click', () => {
  sfx.click();
  signInGoogle()
    .then((sess) => {
      if (sess && sess.uid) completeGoogleSignIn(sess);
      else toast('❌ Connexion Google annulée');
    })
    .catch((err) => {
      console.error('[auth] popup error:', err);
      toast('❌ Connexion Google impossible : ' + (err && err.message ? err.message : 'erreur inconnue') + ' — vérifie les domaines autorisés (docs/FIREBASE.md §5)');
    });
});
on('btn-apple-signin', 'click', () => {
  sfx.click();
  signInApple()
    .then((sess) => {
      if (sess && sess.uid) completeGoogleSignIn(sess);
      else toast('Connexion Apple annulée');
    })
    .catch((err) => {
      console.error('[auth] apple error:', err);
      toast('Connexion Apple impossible : ' + (err && err.message ? err.message : 'erreur inconnue'));
    });
});
on('btn-google-out', 'click', () => {
  signOutGoogle();
  store.clearGoogleAccount();
  // v1.3.40 : à la déconnexion, on repart de 0 EN LOCAL (le cloud players/<uid> est conservé
  // tel quel : à la reconnexion, la save locale fusionne avec, mergeRemote = max par champ).
  // v1.3.57 : resetProgress conserve la config (touches, accessibilité, son/musique) — seule la
  // progression repart de 0.
  store.resetProgress();
  sfx.click();
  updateGoogleStatus();
  updatePseudoSaveState();
  refreshCoins();
  renderDifficultyPicker();
  renderLevels();
  renderShop();
  $('#pseudo-modal').classList.add('hidden');
  $('#pseudo-modal').classList.remove('active');
  toast('🔓 Compte Google délié — progression locale remise à 0 (tes touches et réglages sont conservés). Reconnecte-toi pour retrouver ton cloud.');
});
on('btn-pseudo-cancel', 'click', () => {
  sfx.click();
  app.pendingAfterPseudo = null;
  app.pseudoForced = false;
  $('#pseudo-modal').classList.add('hidden');
  $('#pseudo-modal').classList.remove('active');
});
on('pseudo-input', 'input', () => updatePseudoSaveState()); // v1.3.37 : réactive Enregistrer dès qu'un pseudo est tapé
on('btn-pseudo-save', 'click', () => {
  // v1.3.40 : plus besoin de Google pour jouer — seul le pseudo est obligatoire en mode forcé
  const raw = $('#pseudo-input').value.trim().slice(0, 16);
  const checked = validatePseudo(raw);
  const p = checked.ok ? checked.pseudo : '';
  // v1.3.84 : le pseudo n'est enregistrable QU'APRÈS connexion Google
  if (!app.save.uid) {
    toast("🔑 Connecte ton compte Google d'abord (bouton ci-dessus), puis choisis ton pseudo 🏆");
    sfx.miss?.();
    return;
  }
  if (app.pseudoForced && !raw) {
    toast('Choisis un pseudo pour jouer 🙂 (16 caractères max)');
    sfx.miss?.();
    return;
  }
  if (raw && !checked.ok) {
    toast(pseudoErrorMessage(checked.reason));
    sfx.miss?.();
    return;
  }
  store.setPseudo(p);
  $('#pseudo-modal').classList.add('hidden');
  $('#pseudo-modal').classList.remove('active');
  sfx.coin();
  toast(p ? (app.save.uid ? `Pseudo enregistré : ${p} — tu apparaîtras dans le classement 🌍` : `Pseudo enregistré : ${p} — connecte Google (🔑) pour apparaître dans le classement 🌍 et garder ta progression dans le cloud`) : 'Pseudo vide — il te sera redemandé à la prochaine partie');
  pushCloud();
  const fn = app.pendingAfterPseudo;
  app.pendingAfterPseudo = null;
  if (fn) fn();
});
