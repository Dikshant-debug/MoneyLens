"use strict";
/* Pure merge of two MoneyLens states (no DOM, no network) so it can be unit-tested.
   - Lists (tx, goals, bills, owed, templates = one-tap shortcuts): union by id; newest `updatedAt` wins; a deletion (tombstone)
     beats an edit that happened before it.
   - Settings (budgets, categories, accounts, rules, recurring, opening, name): one unit, the side
     with the newer `settingsAt` wins.
   - badges: union; stats: per-key max.
   - Device-local things (theme, dismissed alerts, reminder, lastAccount) are never synced. */
const SYNC_LISTS = ["tx", "goals", "bills", "owed", "templates"];
const TOMBSTONE_TTL = 90 * 24 * 3600 * 1000;

function mergeStates(local, remote, now = Date.now()) {
  const out = JSON.parse(JSON.stringify(local));
  const dead = {};
  for (const [id, ts] of Object.entries({ ...(remote.deleted || {}) }))
    dead[id] = Math.max(ts, dead[id] || 0);
  for (const [id, ts] of Object.entries(local.deleted || {})) dead[id] = Math.max(ts, dead[id] || 0);

  for (const list of SYNC_LISTS) {
    const byId = new Map();
    for (const e of [...(remote[list] || []), ...(local[list] || [])]) {
      const cur = byId.get(e.id);
      // local entries are visited last, so on equal timestamps local wins
      if (!cur || (e.updatedAt || 0) >= (cur.updatedAt || 0)) byId.set(e.id, e);
    }
    out[list] = [...byId.values()].filter(e => !(dead[e.id] && dead[e.id] >= (e.updatedAt || 0)));
  }
  out.deleted = Object.fromEntries(Object.entries(dead).filter(([, ts]) => now - ts < TOMBSTONE_TTL));

  if ((remote.settingsAt || 0) > (local.settingsAt || 0)) {
    for (const k of SETTINGS_KEYS)
      if (remote[k] !== undefined) out[k] = JSON.parse(JSON.stringify(remote[k]));
    out.settingsAt = remote.settingsAt;
  }
  out.settingsSig = settingsSigOf(out);

  out.badges = { ...(remote.badges || {}) };
  for (const [k, v] of Object.entries(local.badges || {}))
    if (!out.badges[k] || v < out.badges[k]) out.badges[k] = v;
  out.stats = { ...(remote.stats || {}) };
  for (const [k, v] of Object.entries(local.stats || {})) out.stats[k] = Math.max(v, out.stats[k] || 0);
  return out;
}

/* After a restore: the restored device is the truth. Same as mergeStates, but entries that exist only on the
   other side are removed (and tombstoned, so other devices drop them too) instead of being merged back in. */
function replaceMerge(local, remote, now = Date.now()) {
  const out = mergeStates(local, remote, now);
  for (const list of SYNC_LISTS) {
    const mine = new Set((local[list] || []).map(e => e.id));
    for (const e of out[list]) if (!mine.has(e.id)) out.deleted[e.id] = now;
    out[list] = out[list].filter(e => mine.has(e.id));
  }
  return out;
}

/* What leaves the device. */
function syncPayload(st) {
  const p = JSON.parse(JSON.stringify(st));
  for (const k of ["theme", "dismissed", "reminder", "lastAccount", "demo"]) delete p[k];
  return p;
}
