"use strict";
/* Delete several transactions at once, and take it back. Deleting a split bill's own expense also removes the
   "owes you" entries made with it (same splitId); undo brings both back. */
function bulkDeleteTx(ids) {
  const set = new Set(ids);
  const txs = state.tx.filter(t => set.has(t.id)).map(t => ({ ...t }));
  const splitIds = new Set(txs.map(t => t.splitId).filter(Boolean));
  const owed = state.owed.filter(o => o.splitId && splitIds.has(o.splitId)).map(o => ({ ...o }));
  removeTx(txs.map(t => t.id));
  owed.forEach(o => removeEntity("owed", o.id));
  return { txs, owed };
}
function undoBulkDelete(snap) {
  const back = (list, items) => {
    for (const e of items) {
      if (state[list].some(x => x.id === e.id)) continue;
      // newer than the deletion mark, so other devices take it back instead of deleting it again
      const at = Math.max(Date.now(), (state.deleted[e.id] || 0) + 1);
      delete state.deleted[e.id];
      state[list].push({ ...e, updatedAt: at });
    }
  };
  back("tx", snap.txs);
  back("owed", snap.owed);
}
