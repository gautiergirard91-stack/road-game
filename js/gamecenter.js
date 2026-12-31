// Game Center iOS uniquement — authentification optionnelle, non bloquante.
// Plugin : capacitor-game-connect-8 (fork Capacitor 8 de @openforge/capacitor-game-connect).
import { isNativeIOS } from './platform.js';
import { nativePlugin } from './native-bridge.js';

export const GC_LEADERBOARDS = Object.freeze({
  global: 'roadtap.global.best',
  auto: 'roadtap.mode.auto',
  permisA: 'roadtap.mode.permisA',
  pilote: 'roadtap.mode.pilote',
});

export const GC_ACHIEVEMENTS = Object.freeze({
  first_perfect: 'roadtap.ach.first_perfect',
  finish1: 'roadtap.ach.finish1',
  champion: 'roadtap.ach.champion',
  combo10: 'roadtap.ach.combo10',
  pilote_win: 'roadtap.ach.pilote_win',
});

let signedIn = false;
let lastError = '';

function plugin() {
  return nativePlugin('CapacitorGameConnect') || nativePlugin('GameConnect');
}

export function gameCenterRouting() {
  return isNativeIOS() ? 'gamecenter' : 'none';
}

export function getGameCenterState() {
  return { available: isNativeIOS(), signedIn, lastError };
}

export async function initGameCenter() {
  signedIn = false;
  lastError = '';
  if (!isNativeIOS()) return getGameCenterState();
  const p = plugin();
  if (!p || typeof p.signIn !== 'function') {
    lastError = 'plugin absent';
    return getGameCenterState();
  }
  try {
    const res = await p.signIn();
    signedIn = Boolean(res && (res.player_id || res.playerId || res.authenticated || res.success !== false));
  } catch (e) {
    lastError = String((e && e.message) || e);
    signedIn = false;
  }
  return getGameCenterState();
}

export async function submitGameCenterScore(score, mode) {
  if (!isNativeIOS() || !signedIn) return false;
  const p = plugin();
  if (!p || typeof p.submitScore !== 'function') return false;
  const n = Math.max(0, Math.floor(Number(score) || 0));
  try {
    await p.submitScore({ leaderboardID: GC_LEADERBOARDS.global, totalScoreAmount: n });
    const modeId = GC_LEADERBOARDS[mode];
    if (modeId) await p.submitScore({ leaderboardID: modeId, totalScoreAmount: n });
    return true;
  } catch (e) {
    lastError = String((e && e.message) || e);
    return false;
  }
}

export async function unlockGameCenterAchievements(ids) {
  if (!isNativeIOS() || !signedIn) return 0;
  const p = plugin();
  if (!p || typeof p.unlockAchievement !== 'function') return 0;
  let n = 0;
  for (const id of ids || []) {
    const gcId = GC_ACHIEVEMENTS[id];
    if (!gcId) continue;
    try {
      await p.unlockAchievement({ achievementID: gcId });
      n++;
    } catch {
      /* best-effort */
    }
  }
  return n;
}

export async function showGameCenterLeaderboard() {
  if (!isNativeIOS()) return false;
  const p = plugin();
  if (!p || typeof p.showLeaderboard !== 'function') return false;
  try {
    await p.showLeaderboard({ leaderboardID: GC_LEADERBOARDS.global });
    return true;
  } catch {
    return false;
  }
}
