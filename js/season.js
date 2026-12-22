// v1.3.112 : Passe de Route — saisons cosmétiques mensuelles (UTC YYYY-MM).
// Module pur (aucun DOM) : même mois UTC = même saison, partout dans le monde.

export const SEASON_TIERS = 15;
export const SEASON_XP_PARTICIPATION = 6;
export const SEASON_XP_CLEAR = 18;
export const SEASON_XP_PERFECT_CAP = 20;
export const SEASON_XP_FEVER = 12;
export const SEASON_XP_DAILY = 35;
export const SEASON_XP_GHOST = 16;

const MONTH_RE = /^\d{4}-\d{2}$/;

export const SEASON_THEMES = [
  { month: 1, id: 'polar', name: 'Saison Hiver Polaire', accent: '#9fd4ff', freeTrail: { id: 'season_polar', name: 'Givre polaire', color: '#c8ecff' }, premTrail: { id: 'season_polar_prem', name: 'Aurore boréale', color: '#7af0c8' }, freeBadge: { id: 'badge_polar', name: 'Flocon polaire' }, freeTitle: { id: 'title_polar', name: 'Explorateur polaire' }, premBadge: { id: 'badge_polar_prem', name: 'Couronne de givre' }, premTitle: { id: 'title_polar_prem', name: 'Légende polaire' } },
  { month: 2, id: 'boreal', name: 'Saison Nuit Boréale', accent: '#7aa2ff', freeTrail: { id: 'season_boreal', name: 'Lueur boréale', color: '#8eb6ff' }, premTrail: { id: 'season_boreal_prem', name: 'Voile d’étoiles', color: '#d4c4ff' }, freeBadge: { id: 'badge_boreal', name: 'Étoile boréale' }, freeTitle: { id: 'title_boreal', name: 'Veilleur boréal' }, premBadge: { id: 'badge_boreal_prem', name: 'Halo nocturne' }, premTitle: { id: 'title_boreal_prem', name: 'Souverain boréal' } },
  { month: 3, id: 'spring', name: 'Saison Vent de Printemps', accent: '#7ddea0', freeTrail: { id: 'season_spring', name: 'Brise verte', color: '#8eefb0' }, premTrail: { id: 'season_spring_prem', name: 'Pollen doré', color: '#e8d56a' }, freeBadge: { id: 'badge_spring', name: 'Bourgeon' }, freeTitle: { id: 'title_spring', name: 'Coureur de mars' }, premBadge: { id: 'badge_spring_prem', name: 'Couronne florale' }, premTitle: { id: 'title_spring_prem', name: 'Héraut du printemps' } },
  { month: 4, id: 'azur', name: 'Saison Côte d’Azur', accent: '#4ecdc4', freeTrail: { id: 'season_azur', name: 'Écume d’azur', color: '#5ee0d6' }, premTrail: { id: 'season_azur_prem', name: 'Sillage Riviera', color: '#3aa0ff' }, freeBadge: { id: 'badge_azur', name: 'Coquillage' }, freeTitle: { id: 'title_azur', name: 'Pilote d’azur' }, premBadge: { id: 'badge_azur_prem', name: 'Médaille Riviera' }, premTitle: { id: 'title_azur_prem', name: 'As de la Riviera' } },
  { month: 5, id: 'garden', name: 'Saison Jardin des Villes', accent: '#b6e36a', freeTrail: { id: 'season_garden', name: 'Sillage feuillu', color: '#c4ee7a' }, premTrail: { id: 'season_garden_prem', name: 'Rosée urbaine', color: '#7ad0ff' }, freeBadge: { id: 'badge_garden', name: 'Feuille de mai' }, freeTitle: { id: 'title_garden', name: 'Jardinier de route' }, premBadge: { id: 'badge_garden_prem', name: 'Rosace urbaine' }, premTitle: { id: 'title_garden_prem', name: 'Maire du bitume' } },
  { month: 6, id: 'solar', name: 'Saison Désert Solaire', accent: '#ffb347', freeTrail: { id: 'season_solar', name: 'Sable solaire', color: '#ffc56a' }, premTrail: { id: 'season_solar_prem', name: 'Mirage d’or', color: '#ffe08a' }, freeBadge: { id: 'badge_solar', name: 'Soleil de juin' }, freeTitle: { id: 'title_solar', name: 'Nomade solaire' }, premBadge: { id: 'badge_solar_prem', name: 'Disque solaire' }, premTitle: { id: 'title_solar_prem', name: 'Sultan du désert' } },
  { month: 7, id: 'med', name: 'Saison Été Méditerranée', accent: '#ff7a59', freeTrail: { id: 'season_med', name: 'Écume d’été', color: '#ff8f70' }, premTrail: { id: 'season_med_prem', name: 'Couchant marin', color: '#ff5c8a' }, freeBadge: { id: 'badge_med', name: 'Vague d’été' }, freeTitle: { id: 'title_med', name: 'Estivant rapide' }, premBadge: { id: 'badge_med_prem', name: 'Médaille marine' }, premTitle: { id: 'title_med_prem', name: 'Capitaine d’été' } },
  { month: 8, id: 'festival', name: 'Saison Festival Néon', accent: '#ff5c8a', freeTrail: { id: 'season_festival', name: 'Confetti néon', color: '#ff7aa0' }, premTrail: { id: 'season_festival_prem', name: 'Laser de fête', color: '#ff4fd8' }, freeBadge: { id: 'badge_festival', name: 'Badge festival' }, freeTitle: { id: 'title_festival', name: 'Fêtard de piste' }, premBadge: { id: 'badge_festival_prem', name: 'Star du festival' }, premTitle: { id: 'title_festival_prem', name: 'Tête d’affiche' } },
  { month: 9, id: 'autumn', name: 'Saison Autoroute d’Automne', accent: '#e08a3c', freeTrail: { id: 'season_autumn', name: 'Feuilles d’automne', color: '#e8a04a' }, premTrail: { id: 'season_autumn_prem', name: 'Braise d’octobre', color: '#ff6a3c' }, freeBadge: { id: 'badge_autumn', name: 'Feuille d’érable' }, freeTitle: { id: 'title_autumn', name: 'Routier d’automne' }, premBadge: { id: 'badge_autumn_prem', name: 'Couronne d’ambre' }, premTitle: { id: 'title_autumn_prem', name: 'Seigneur d’automne' } },
  { month: 10, id: 'mist', name: 'Saison Brume d’Octobre', accent: '#c792ff', freeTrail: { id: 'season_mist', name: 'Brume violette', color: '#d0a6ff' }, premTrail: { id: 'season_mist_prem', name: 'Spectre d’octobre', color: '#9b6bff' }, freeBadge: { id: 'badge_mist', name: 'Lanterne brumeuse' }, freeTitle: { id: 'title_mist', name: 'Veilleur de brume' }, premBadge: { id: 'badge_mist_prem', name: 'Masque d’octobre' }, premTitle: { id: 'title_mist_prem', name: 'Ombre d’octobre' } },
  { month: 11, id: 'tokyo', name: 'Saison Néon Tokyo', accent: '#54f0ff', freeTrail: { id: 'season_tokyo', name: 'Néon Shibuya', color: '#54f0ff' }, premTrail: { id: 'season_tokyo_prem', name: 'Pulse Shinjuku', color: '#ff4fd8' }, freeBadge: { id: 'badge_tokyo', name: 'Badge néon' }, freeTitle: { id: 'title_tokyo', name: 'Coureur néon' }, premBadge: { id: 'badge_tokyo_prem', name: 'Kanji doré' }, premTitle: { id: 'title_tokyo_prem', name: 'Légende de Tokyo' } },
  { month: 12, id: 'fetes', name: 'Saison Fêtes de Nuit', accent: '#f5c542', freeTrail: { id: 'season_fetes', name: 'Guirlande dorée', color: '#f5c542' }, premTrail: { id: 'season_fetes_prem', name: 'Éclat de minuit', color: '#fff1a8' }, freeBadge: { id: 'badge_fetes', name: 'Étoile des fêtes' }, freeTitle: { id: 'title_fetes', name: 'Livreur de fêtes' }, premBadge: { id: 'badge_fetes_prem', name: 'Couronne de minuit' }, premTitle: { id: 'title_fetes_prem', name: 'Roi des fêtes' } },
];

const FREE_COINS = { 1: 50, 3: 60, 5: 80, 7: 90, 9: 100, 11: 120, 13: 130, 14: 150 };

function num(v, d = 0) {
  return typeof v === 'number' && Number.isFinite(v) ? v : d;
}

function asDate(d) {
  const x = d instanceof Date ? d : new Date(d);
  return Number.isNaN(x.getTime()) ? new Date() : x;
}

export function isUtcMonthKey(s) {
  if (typeof s !== 'string' || !MONTH_RE.test(s)) return false;
  const [y, m] = s.split('-').map(Number);
  return y >= 1970 && y <= 9999 && m >= 1 && m <= 12;
}

export function utcMonthKey(d = new Date()) {
  const x = asDate(d);
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function monthFromKey(monthKey) {
  const key = isUtcMonthKey(monthKey) ? monthKey : utcMonthKey();
  return Number(key.slice(5, 7));
}

export function seasonThemeForMonth(month) {
  const m = Math.max(1, Math.min(12, Math.floor(num(month, 1))));
  return SEASON_THEMES[m - 1];
}

export function seasonForDate(d = new Date()) {
  const key = utcMonthKey(d);
  return seasonForMonthKey(key, d);
}

export function seasonForMonthKey(monthKey, now = new Date()) {
  const key = isUtcMonthKey(monthKey) ? monthKey : utcMonthKey(now);
  const theme = seasonThemeForMonth(monthFromKey(key));
  return {
    key,
    month: theme.month,
    id: theme.id,
    name: theme.name,
    accent: theme.accent,
    daysRemaining: daysRemainingInUtcMonth(now),
    theme,
  };
}

export function msUntilNextUtcMonth(now = new Date()) {
  const x = asDate(now);
  const next = Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 1);
  return Math.max(0, next - x.getTime());
}

export function daysRemainingInUtcMonth(now = new Date()) {
  const ms = msUntilNextUtcMonth(now);
  if (ms <= 0) return 0;
  return Math.max(1, Math.ceil(ms / 86400000));
}

export function xpNeededForTier(tier) {
  const t = Math.max(1, Math.min(SEASON_TIERS, Math.floor(num(tier, 1))));
  if (t <= 1) return 0;
  return 90 + (t - 2) * 10;
}

export function cumulativeXpForTier(tier) {
  const t = Math.max(1, Math.min(SEASON_TIERS, Math.floor(num(tier, 1))));
  let sum = 0;
  for (let i = 2; i <= t; i++) sum += xpNeededForTier(i);
  return sum;
}

export function maxSeasonXp() {
  return cumulativeXpForTier(SEASON_TIERS);
}

export function tierFromXp(xp) {
  const x = Math.max(0, Math.floor(num(xp)));
  let tier = 1;
  let acc = 0;
  for (let t = 2; t <= SEASON_TIERS; t++) {
    acc += xpNeededForTier(t);
    if (x >= acc) tier = t;
    else break;
  }
  return tier;
}

export function xpProgressInTier(xp) {
  const x = Math.max(0, Math.floor(num(xp)));
  const tier = tierFromXp(x);
  const floor = cumulativeXpForTier(tier);
  if (tier >= SEASON_TIERS) {
    return { tier, into: Math.max(0, x - floor), need: 0, ratio: 1, xp: x };
  }
  const need = xpNeededForTier(tier + 1);
  const into = Math.max(0, x - floor);
  return { tier, into, need, ratio: need > 0 ? Math.min(1, into / need) : 1, xp: x };
}

export function xpForRun(stats, ctx = {}) {
  const s = stats && typeof stats === 'object' ? stats : {};
  const c = ctx && typeof ctx === 'object' ? ctx : {};
  let xp = SEASON_XP_PARTICIPATION;
  if (s.completed) xp += SEASON_XP_CLEAR;
  xp += Math.min(SEASON_XP_PERFECT_CAP, Math.max(0, Math.floor(num(s.perfects))));
  if (c.feverTriggered || s.feverTriggered) xp += SEASON_XP_FEVER;
  if (c.dailyCompleted) xp += SEASON_XP_DAILY;
  if (c.ghost) xp += SEASON_XP_GHOST;
  return xp;
}

export function seasonTrailCatalog() {
  const out = [];
  for (const th of SEASON_THEMES) {
    out.push({ id: th.freeTrail.id, name: th.freeTrail.name, sku: null, season: true, color: th.freeTrail.color });
    out.push({ id: th.premTrail.id, name: th.premTrail.name, sku: null, season: true, premium: true, color: th.premTrail.color });
  }
  return out;
}

export function findSeasonCosmetic(id) {
  if (typeof id !== 'string' || !id) return null;
  for (const th of SEASON_THEMES) {
    for (const item of [th.freeTrail, th.premTrail, th.freeBadge, th.freeTitle, th.premBadge, th.premTitle]) {
      if (item.id === id) return { ...item, seasonId: th.id, seasonName: th.name };
    }
  }
  return null;
}

export function rewardsForSeason(monthKey) {
  const season = seasonForMonthKey(monthKey);
  const th = season.theme;
  const free = [];
  const premium = [];
  for (let tier = 1; tier <= SEASON_TIERS; tier++) {
    const coins = FREE_COINS[tier] || 0;
    let freeReward = { track: 'free', tier, kind: 'none', label: 'Palier atteint' };
    if (coins) freeReward = { track: 'free', tier, kind: 'coins', coins, label: `${coins} 🪙` };
    else if (tier === 2) freeReward = { track: 'free', tier, kind: 'badge', id: th.freeBadge.id, label: th.freeBadge.name };
    else if (tier === 6) freeReward = { track: 'free', tier, kind: 'title', id: th.freeTitle.id, label: th.freeTitle.name };
    else if (tier === 10) freeReward = { track: 'free', tier, kind: 'badge', id: `${th.freeBadge.id}_2`, label: `${th.freeBadge.name} ★` };
    else if (tier === 15) freeReward = { track: 'free', tier, kind: 'trail', id: th.freeTrail.id, label: th.freeTrail.name };
    free.push(freeReward);

    let premReward = { track: 'premium', tier, kind: 'none', label: 'Prestige' };
    if (tier === 1) premReward = { track: 'premium', tier, kind: 'title', id: th.premTitle.id, label: th.premTitle.name };
    else if (tier === 2) premReward = { track: 'premium', tier, kind: 'trail', id: th.premTrail.id, label: th.premTrail.name };
    else if (tier === 5) premReward = { track: 'premium', tier, kind: 'badge', id: th.premBadge.id, label: th.premBadge.name };
    else if (tier === 8) premReward = { track: 'premium', tier, kind: 'title', id: `${th.premTitle.id}_2`, label: `${th.premTitle.name} ★` };
    else if (tier === 12) premReward = { track: 'premium', tier, kind: 'badge', id: `${th.premBadge.id}_2`, label: `${th.premBadge.name} ★` };
    else if (tier === 15) premReward = { track: 'premium', tier, kind: 'trail', id: th.premTrail.id, label: `${th.premTrail.name} · prestige` };
    premium.push(premReward);
  }
  return { season, free, premium };
}

export function emptySeasonProgress(key = utcMonthKey()) {
  return {
    key: isUtcMonthKey(key) ? key : utcMonthKey(),
    xp: 0,
    claimedFree: [],
    claimedPremium: [],
  };
}

function uniqTiers(v) {
  const out = [];
  const seen = new Set();
  for (const x of Array.isArray(v) ? v : []) {
    const n = Math.floor(num(x, 0));
    if (n >= 1 && n <= SEASON_TIERS && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out.sort((a, b) => a - b);
}

export function sanitizeSeasonProgress(raw, now = new Date()) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = emptySeasonProgress(isUtcMonthKey(s.key) ? s.key : utcMonthKey(now));
  out.xp = Math.max(0, Math.min(maxSeasonXp() + 5000, Math.floor(num(s.xp))));
  out.claimedFree = uniqTiers(s.claimedFree);
  out.claimedPremium = uniqTiers(s.claimedPremium);
  return rolloverSeasonProgress(out, now);
}

export function rolloverSeasonProgress(state, now = new Date()) {
  const key = utcMonthKey(now);
  const s = state && typeof state === 'object' ? state : emptySeasonProgress(key);
  if (s.key !== key) return emptySeasonProgress(key);
  return {
    key,
    xp: Math.max(0, Math.floor(num(s.xp))),
    claimedFree: uniqTiers(s.claimedFree),
    claimedPremium: uniqTiers(s.claimedPremium),
  };
}

export function sanitizeSeasonUnlocks(raw) {
  const seen = new Set();
  const out = [];
  for (const id of Array.isArray(raw) ? raw : []) {
    if (typeof id !== 'string' || !id || seen.has(id)) continue;
    if (!findSeasonCosmetic(id) && !/^badge_/.test(id) && !/^title_/.test(id)) continue;
    // badge_*_2 / title_*_2 are generated labels, still stored as unlock ids
    if (findSeasonCosmetic(id) || /^(badge|title)_[a-z]+(_prem)?(_2)?$/.test(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function addSeasonXp(state, amount, now = new Date()) {
  const s = rolloverSeasonProgress(sanitizeSeasonProgress(state, now), now);
  const add = Math.max(0, Math.floor(num(amount)));
  s.xp = Math.min(maxSeasonXp() + 5000, s.xp + add);
  return s;
}

export function canAccessPremiumTrack(isSupporter) {
  return !!isSupporter;
}

export function rewardAt(monthKey, tier, track) {
  const pack = rewardsForSeason(monthKey);
  const list = track === 'premium' ? pack.premium : pack.free;
  return list.find((r) => r.tier === tier) || null;
}

export function isRewardClaimed(state, tier, track) {
  const s = state && typeof state === 'object' ? state : emptySeasonProgress();
  const list = track === 'premium' ? s.claimedPremium : s.claimedFree;
  return Array.isArray(list) && list.includes(tier);
}

export function claimSeasonReward(state, unlocks, tier, track, opts = {}) {
  const now = opts.now || new Date();
  const supporter = !!opts.supporter;
  const s = rolloverSeasonProgress(sanitizeSeasonProgress(state, now), now);
  const owned = sanitizeSeasonUnlocks(unlocks);
  const t = Math.floor(num(tier, 0));
  const tr = track === 'premium' ? 'premium' : 'free';
  const fail = (reason) => ({ state: s, unlocks: owned, granted: null, coins: 0, already: false, ok: false, reason });
  if (t < 1 || t > SEASON_TIERS) return fail('tier');
  if (tr === 'premium' && !canAccessPremiumTrack(supporter)) return fail('locked');
  if (tierFromXp(s.xp) < t) return fail('xp');
  const pending = rewardAt(s.key, t, tr);
  if (!pending || pending.kind === 'none') return fail('empty');
  if (isRewardClaimed(s, t, tr)) {
    return { state: s, unlocks: owned, granted: rewardAt(s.key, t, tr), coins: 0, already: true, ok: true, reason: 'already' };
  }
  const reward = rewardAt(s.key, t, tr);
  if (tr === 'premium') s.claimedPremium = uniqTiers([...s.claimedPremium, t]);
  else s.claimedFree = uniqTiers([...s.claimedFree, t]);
  let coins = 0;
  if (reward && reward.kind === 'coins') coins = Math.max(0, Math.floor(num(reward.coins)));
  if (reward && reward.id && (reward.kind === 'trail' || reward.kind === 'badge' || reward.kind === 'title')) {
    if (!owned.includes(reward.id)) owned.push(reward.id);
  }
  return { state: s, unlocks: owned, granted: reward, coins, already: false, ok: true, reason: 'claimed' };
}

export function listClaimableRewards(state, unlocks, opts = {}) {
  const now = opts.now || new Date();
  const supporter = !!opts.supporter;
  const s = rolloverSeasonProgress(sanitizeSeasonProgress(state, now), now);
  const tier = tierFromXp(s.xp);
  const out = [];
  for (let t = 1; t <= tier; t++) {
    const free = rewardAt(s.key, t, 'free');
    const prem = rewardAt(s.key, t, 'premium');
    if (free && free.kind !== 'none' && !isRewardClaimed(s, t, 'free')) out.push({ tier: t, track: 'free', reward: free });
    if (supporter && prem && prem.kind !== 'none' && !isRewardClaimed(s, t, 'premium')) out.push({ tier: t, track: 'premium', reward: prem });
  }
  return out;
}

export function claimAllSeasonRewards(state, unlocks, opts = {}) {
  let s = rolloverSeasonProgress(sanitizeSeasonProgress(state, opts.now || new Date()), opts.now || new Date());
  let owned = sanitizeSeasonUnlocks(unlocks);
  const claimed = [];
  let coins = 0;
  for (const item of listClaimableRewards(s, owned, opts)) {
    const res = claimSeasonReward(s, owned, item.tier, item.track, opts);
    s = res.state;
    owned = res.unlocks;
    if (res.ok && !res.already) {
      claimed.push(res.granted);
      coins += res.coins;
    }
  }
  return { state: s, unlocks: owned, claimed, coins };
}

export function mergeSeasonProgress(local, remote, now = new Date()) {
  const a = sanitizeSeasonProgress(local, now);
  const b = sanitizeSeasonProgress(remote, now);
  const key = utcMonthKey(now);
  if (a.key !== key && b.key !== key) return emptySeasonProgress(key);
  if (a.key !== key) return b.key === key ? b : emptySeasonProgress(key);
  if (b.key !== key) return a;
  return {
    key,
    xp: Math.max(a.xp, b.xp),
    claimedFree: uniqTiers([...a.claimedFree, ...b.claimedFree]),
    claimedPremium: uniqTiers([...a.claimedPremium, ...b.claimedPremium]),
  };
}

export function mergeSeasonUnlocks(local, remote) {
  return sanitizeSeasonUnlocks([...(Array.isArray(local) ? local : []), ...(Array.isArray(remote) ? remote : [])]);
}

export function seasonHudLabel(season) {
  const s = season && typeof season === 'object' ? season : seasonForDate();
  const days = s.daysRemaining;
  const dayLabel = days <= 1 ? 'dernier jour' : `${days} j restants`;
  return `${s.name} · ${dayLabel}`;
}
