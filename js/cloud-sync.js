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

export const accountKey = () => app.save.uid || '';

// v1.3.37 : pushCloud en PULL-MERGE-PUSH — le PUT écrase tout le nœud /players/<uid>, donc si on
// pousse sans avoir d'abord fusionné le cloud, on efface la progression faite sur l'autre appareil
// (cause « tel ≠ PC »). On lit le distant, on merge (max par champ), puis on pousse le snapshot fusionné.
// keepalive:true côté cloudsave + appels sur pagehide/visibilitychange = la sauvegarde part même si
// l'app est fermée juste après une partie (mobile).
export async function pushCloud() {
  if (!leaderboard.isOnline() || !accountKey()) return;
  if (app.cloudPushing) return app.cloudPushing;
  app.cloudPushing = (async () => {
    try {
      // v1.3.89 : pull d'abord via loadRaw — si le pull ÉCHOUE (401 App Check pas encore prêt / réseau),
      // on NE pousse PAS : le PUT écraserait tout le nœud players/<uid> (perte du pseudo, des amis, etc.)
      const r = await cloudsave.loadRaw(accountKey(), getAuthToken());
      if (!r.ok) return;
      if (r.data) store.mergeRemote(r.data);
      await cloudsave.save(accountKey(), store.snapshot(), getAuthToken());
    } catch {
      /* push best-effort : la prochaine ouverture refera la synchro */
    }
  })();
  try {
    await app.cloudPushing;
  } finally {
    app.cloudPushing = null;
  }
}
