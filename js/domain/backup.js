"use strict";
/* Restoring a backup REPLACES this data everywhere, so it has to beat what the cloud already holds.
   Old behaviour kept the backup's old edit times and old deletions, so the next cloud sync let the newer
   deletions win and the restored entries vanished a few seconds later. Now every restored entry counts as
   edited right now, restored ids are un-deleted, and anything that exists now but isn't in the backup is
   deleted explicitly (so a copy sitting in the cloud or on another device can't bring it back). */
const RESTORE_LISTS = ["tx", "goals", "bills", "owed", "templates"];
function restoreBackup(d, nowIn = Date.now()) {
  /* Strictly later than every edit and deletion already here, even when they happened in the same millisecond. */
  let now = nowIn;
  const bump = v => {
    if (typeof v === "number" && v >= now) now = v + 1;
  };
  Object.values(state.deleted || {}).forEach(bump);
  bump(state.settingsAt);
  for (const list of RESTORE_LISTS) for (const e of state[list] || []) bump(e.updatedAt);
  const keepIds = new Set();
  const next = migrate(Object.assign(defaults(), d));
  const tomb = { ...state.deleted }; // deletions already made on this device stay deleted
  for (const list of RESTORE_LISTS)
    for (const e of next[list] || []) {
      e.updatedAt = now;
      keepIds.add(e.id);
      delete tomb[e.id];
    }
  for (const list of RESTORE_LISTS)
    for (const e of state[list] || []) if (!keepIds.has(e.id)) tomb[e.id] = now;
  next.deleted = tomb;
  next.settingsAt = now;
  return next;
}
