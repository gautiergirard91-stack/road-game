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
import { restoreGoogleSession, setAuthToken, getAuthToken, signOutGoogle, isGoogleAuthConfigured, signInWithPopupGoogle } from './auth.js';
import { initAppCheck, installAppCheckFetch, appCheckDebug, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { VERSION } from './config.js';

export async function resetSWAndReload() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if (window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch (e) {
    console.warn('[sw] reset impossible:', e);
  }
  location.reload();
}

export async function checkServerVersion() {
  try {
    // version.json n'est jamais caché par le SW (sw.js v1.3.30) -> on lit le vrai serveur
    const res = await fetch(`version.json?ts=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const serverV = data && data.version;
    if (!serverV || !isNewerVersion(serverV, VERSION)) return; // à jour (ou serveur plus vieux = dev)
    console.info(`[version] serveur v${serverV} > page chargée v${VERSION} -> reset SW proposé`);
    const banner = $('#version-banner');
    const txt = $('#version-banner-text');
    if (txt) txt.textContent = `🔄 Mise à jour dispo : v${serverV} (page : v${VERSION})`;
    if (banner) banner.classList.remove('hidden');
    if (!sessionStorage.getItem('roadtap_sw_reset_once')) {
      sessionStorage.setItem('roadtap_sw_reset_once', '1');
      await resetSWAndReload(); // auto, une seule fois par session
    }
  } catch {
    /* hors ligne : la sonde échoue silencieusement */
  }
}
on('btn-version-reset', 'click', () => {
  sfx.click();
  resetSWAndReload();
});
