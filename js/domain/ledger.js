"use strict";
/* All writes to synced data go through these helpers so `updatedAt` and deletion
   tombstones stay correct (the cloud-sync merge depends on them). They do NOT call save(). */
const stamp = o => {
  o.updatedAt = Date.now();
  return o;
};

function addTx(t) {
  const tx = stamp({ id: uid(), ...t });
  state.tx.push(tx);
  return tx;
}
function updateTx(id, patch) {
  const t = state.tx.find(x => x.id === id);
  if (!t) return null;
  Object.assign(t, patch);
  return stamp(t);
}
function removeTx(ids) {
  const set = new Set([].concat(ids));
  const now = Date.now();
  set.forEach(id => (state.deleted[id] = now));
  state.tx = state.tx.filter(t => !set.has(t.id));
}

/* Generic list entities: "goals" | "bills" | "owed" */
function addEntity(list, o) {
  const e = stamp({ id: uid(), ...o });
  state[list].push(e);
  return e;
}
function updateEntity(list, id, patch) {
  const e = state[list].find(x => x.id === id);
  if (!e) return null;
  Object.assign(e, patch);
  return stamp(e);
}
function removeEntity(list, id) {
  state.deleted[id] = Date.now();
  state[list] = state[list].filter(e => e.id !== id);
}
