import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  utcMonthKey,
  isUtcMonthKey,
  seasonForDate,
  seasonForMonthKey,
  daysRemainingInUtcMonth,
  tierFromXp,
  cumulativeXpForTier,
  xpNeededForTier,
  xpForRun,
  emptySeasonProgress,
  addSeasonXp,
  claimSeasonReward,
  claimAllSeasonRewards,
  canAccessPremiumTrack,
  rolloverSeasonProgress,
  mergeSeasonUnlocks,
  rewardsForSeason,
  SEASON_TIERS,
  SEASON_THEMES,
} from '../js/season.js';
import { TRAILS, findTrail } from '../js/data.js';
import { pointsFor, maxMissesFor } from '../js/core.js';

assert.equal(SEASON_TIERS, 15);
assert.equal(SEASON_THEMES.length, 12);
assert.equal(isUtcMonthKey('2026-12'), true);
assert.equal(isUtcMonthKey('2026-13'), false);
assert.equal(isUtcMonthKey('2026-12-22'), false);

assert.equal(utcMonthKey(new Date(Date.UTC(2026, 11, 22, 15, 0, 0))), '2026-12');
assert.equal(utcMonthKey(new Date(Date.UTC(2026, 0, 1, 0, 0, 0))), '2026-01');
assert.equal(utcMonthKey(new Date(Date.UTC(2026, 0, 1, 0, 0, 0) - 1)), '2025-12');

{
  const dec = seasonForDate(new Date(Date.UTC(2026, 11, 22)));
  assert.equal(dec.key, '2026-12');
  assert.equal(dec.name, 'Saison Fêtes de Nuit');
  assert.ok(dec.accent);
  const jan = seasonForMonthKey('2026-01');
  assert.equal(jan.name, 'Saison Hiver Polaire');
  const apr = seasonForMonthKey('2026-04');
  assert.equal(apr.name, 'Saison Côte d’Azur');
  const jun = seasonForMonthKey('2026-06');
  assert.equal(jun.name, 'Saison Désert Solaire');
  const sep = seasonForMonthKey('2026-09');
  assert.equal(sep.name, 'Saison Autoroute d’Automne');
  const nov = seasonForMonthKey('2026-11');
  assert.equal(nov.name, 'Saison Néon Tokyo');
}

{
  const almostEnd = daysRemainingInUtcMonth(new Date(Date.UTC(2026, 11, 31, 23, 0, 0)));
  assert.equal(almostEnd, 1);
  const mid = daysRemainingInUtcMonth(new Date(Date.UTC(2026, 11, 22, 0, 0, 0)));
  assert.ok(mid >= 9 && mid <= 10, `jours restants décembre: ${mid}`);
}

assert.equal(tierFromXp(0), 1);
assert.equal(tierFromXp(cumulativeXpForTier(2) - 1), 1);
assert.equal(tierFromXp(cumulativeXpForTier(2)), 2);
assert.equal(tierFromXp(cumulativeXpForTier(15)), 15);
assert.equal(tierFromXp(cumulativeXpForTier(15) + 999), 15);
assert.equal(xpNeededForTier(1), 0);
assert.ok(xpNeededForTier(15) > xpNeededForTier(2), 'courbe XP en rampe');
assert.ok(cumulativeXpForTier(15) >= 1800 && cumulativeXpForTier(15) <= 2600, 'passe finissable en 2–3 semaines');

{
  const xp = xpForRun(
    { completed: true, perfects: 12, feverTriggered: true },
    { dailyCompleted: true, ghost: true },
  );
  assert.ok(xp > xpForRun({ completed: false, perfects: 0 }, {}), 'un clear + bonus rapporte plus qu’une participation');
  assert.equal(xpForRun({ perfects: 99 }, {}).valueOf() >= 6, true);
}

assert.equal(canAccessPremiumTrack(false), false);
assert.equal(canAccessPremiumTrack(true), true);

{
  const now = new Date(Date.UTC(2026, 11, 10));
  let state = emptySeasonProgress('2026-12');
  state = addSeasonXp(state, cumulativeXpForTier(3), now);
  assert.equal(tierFromXp(state.xp), 3);

  const locked = claimSeasonReward(state, [], 1, 'premium', { supporter: false, now });
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, 'locked');

  const first = claimSeasonReward(state, [], 1, 'free', { supporter: false, now });
  assert.equal(first.ok, true);
  assert.equal(first.already, false);
  assert.equal(first.coins, 50);
  const second = claimSeasonReward(first.state, first.unlocks, 1, 'free', { supporter: false, now });
  assert.equal(second.ok, true);
  assert.equal(second.already, true);
  assert.equal(second.coins, 0, 'claim idempotent : pas de second versement');

  const prem = claimSeasonReward(first.state, first.unlocks, 1, 'premium', { supporter: true, now });
  assert.equal(prem.ok, true);
  assert.equal(prem.already, false);
  assert.ok(prem.unlocks.includes('title_fetes_prem'));

  const tooSoon = claimSeasonReward(prem.state, prem.unlocks, 15, 'free', { supporter: true, now });
  assert.equal(tooSoon.ok, false);
  assert.equal(tooSoon.reason, 'xp');

  const at4 = addSeasonXp(state, cumulativeXpForTier(4), now);
  const empty = claimSeasonReward(at4, [], 4, 'free', { supporter: false, now });
  assert.equal(empty.ok, false);
  assert.equal(empty.reason, 'empty');
}

{
  const now = new Date(Date.UTC(2026, 11, 20));
  let state = addSeasonXp(emptySeasonProgress('2026-12'), cumulativeXpForTier(15), now);
  const all = claimAllSeasonRewards(state, [], { supporter: true, now });
  assert.ok(all.claimed.length >= 10);
  assert.ok(all.unlocks.includes('season_fetes'));
  assert.ok(all.unlocks.includes('season_fetes_prem'));
  const again = claimAllSeasonRewards(all.state, all.unlocks, { supporter: true, now });
  assert.equal(again.claimed.length, 0);
  assert.equal(again.coins, 0);

  const jan = new Date(Date.UTC(2027, 0, 2));
  const rolled = rolloverSeasonProgress(all.state, jan);
  assert.equal(rolled.key, '2027-01');
  assert.equal(rolled.xp, 0);
  assert.deepEqual(rolled.claimedFree, []);
  const kept = mergeSeasonUnlocks(all.unlocks, []);
  assert.ok(kept.includes('season_fetes'), 'la traînée réclamée reste débloquée après rollover');
  assert.ok(kept.includes('title_fetes_prem'));
}

{
  const pack = rewardsForSeason('2026-01');
  assert.equal(pack.free.length, 15);
  assert.equal(pack.premium.length, 15);
  assert.equal(pack.free[14].kind, 'trail');
  assert.equal(pack.free[0].kind, 'coins');
  const coinSum = pack.free.filter((r) => r.kind === 'coins').reduce((s, r) => s + r.coins, 0);
  assert.ok(coinSum >= 50 * 4 && coinSum <= 150 * 8, `économie serrée, total ${coinSum}`);
}

assert.ok(TRAILS.some((t) => t.id === 'season_polar'));
assert.equal(findTrail('season_tokyo').season, true);
assert.equal(TRAILS[0].id, 'none');
assert.equal(pointsFor('perfect', 0), 100);
assert.equal(maxMissesFor('auto'), 3);

{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="season-pass-card"'), 'bannière Passe de Route sur l’accueil');
  assert.ok(html.includes('id="screen-season"'));
  assert.ok(html.includes('id="btn-season-claim-all"'));
  assert.ok(html.includes('id="garage-season-badges"'));
  assert.ok(html.includes('Soutenir &amp; Cosmétiques') || html.includes('Soutenir & Cosmétiques'));
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("'./js/season.js'"));
  assert.ok(sw.includes("'./js/ui-season.js'"));
  assert.ok(sw.includes('roadtap-v123'));
  const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
  assert.ok(cfg.includes("VERSION = '1.3.117'"));
}

{
  const mem = {};
  globalThis.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
  };
  const store = await import('../js/store.js');
  store.load();
  assert.equal(store.getSeason().xp, 0);
  store.addSeasonRunXp(cumulativeXpForTier(2));
  assert.equal(tierFromXp(store.getSeason().xp), 2);
  const before = store.getWallet('auto');
  const c1 = store.claimSeasonTier(1, 'free');
  assert.equal(c1.coins, 50);
  assert.equal(store.getWallet('auto'), before + 50);
  const c2 = store.claimSeasonTier(1, 'free');
  assert.equal(c2.already, true);
  assert.equal(store.getWallet('auto'), before + 50);
  assert.equal(store.claimSeasonTier(1, 'premium').ok, false);
  store.grantIapSku('supporter_pack');
  const p1 = store.claimSeasonTier(1, 'premium');
  assert.equal(p1.ok, true);
  assert.equal(store.getWallet('auto'), before + 50, 'la Voie Supporter ne verse pas de pièces');
  const wallets = { ...store.get().wallets };
  store.grantIapSku('supporter_pack');
  assert.deepEqual(store.get().wallets, wallets);

  store.addSeasonRunXp(cumulativeXpForTier(15));
  const fin = store.claimSeasonTier(15, 'free');
  assert.equal(fin.ok, true);
  assert.ok(store.getSeasonUnlocks().includes(fin.granted.id));
  assert.equal(store.selectTrail(fin.granted.id), true);

  const snap = store.snapshot();
  assert.ok(snap.seasonUnlocks.includes(fin.granted.id));
  mem['roadtap_save_v1'] = JSON.stringify({
    ...JSON.parse(mem['roadtap_save_v1']),
    season: { key: '2020-01', xp: 9999, claimedFree: [1, 2], claimedPremium: [1] },
    seasonUnlocks: snap.seasonUnlocks,
    trail: fin.granted.id,
  });
  store.load();
  assert.equal(store.getSeason().key, utcMonthKey(), 'rollover au chargement si le mois UTC a changé');
  assert.equal(store.getSeason().xp, 0);
  assert.ok(store.getSeasonUnlocks().includes(fin.granted.id), 'cosmétiques conservés après rollover');
  assert.equal(store.get().trail, fin.granted.id);
}

console.log('OK - sprint 8 : Passe de Route, saisons UTC, XP, claims idempotents, version 1.3.117');
