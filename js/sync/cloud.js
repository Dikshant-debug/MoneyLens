"use strict";
/* Cloud sync through Supabase (optional). Your data syncs only if you fill in your own project's
   URL + anon key in Data -> Cloud sync. The Supabase library is loaded from a CDN on demand.
   Table: moneylens_state(user_id uuid primary key, data jsonb, updated_at timestamptz). See README. */
const SYNC_CFG_KEY = "moneylens.sync";
const SUPABASE_CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js";
const cloud = {
  client: null,
  user: null,
  status: "off",
  error: "",
  last: "",
  busy: false,
  timer: null,
  applying: false,
  makeClient: null,
};

const BUILT_IN = typeof MONEYLENS_CONFIG !== "undefined" ? MONEYLENS_CONFIG : {};
const hasBuiltInCloud = () => !!(BUILT_IN.supabaseUrl && BUILT_IN.supabaseKey);
/* Saved settings, with the built-in project filling in whatever the user didn't type. */
const syncCfg = () => {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(SYNC_CFG_KEY)) || {};
  } catch {}
  if (hasBuiltInCloud()) return { ...saved, url: BUILT_IN.supabaseUrl, key: BUILT_IN.supabaseKey };
  return saved;
};
const setSyncCfg = c => {
  try {
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(c));
  } catch {}
};

async function loadSupabase() {
  if (typeof window !== "undefined" && window.supabase) return window.supabase;
  await new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = SUPABASE_CDN;
    s.onload = ok;
    s.onerror = () => no(new Error("Couldn't load the Supabase library (are you offline?)"));
    document.head.appendChild(s);
  });
  return window.supabase;
}
async function getClient() {
  if (cloud.client) return cloud.client;
  const { url, key } = syncCfg();
  if (!url || !key) throw new Error("Enter your Supabase project URL and anon key first.");
  cloud.client = cloud.makeClient
    ? cloud.makeClient(url, key)
    : (await loadSupabase()).createClient(url, key);
  return cloud.client;
}
function resetClient() {
  cloud.client = null;
  cloud.user = null;
}

/* One pull-merge-push round. Retries if someone else wrote in between (optimistic lock on updated_at). */
async function syncOnce(client, userId) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: row, error } = await client
      .from("moneylens_state")
      .select("data,updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const merged = row?.data ? mergeStates(state, row.data) : state;
    const payload = syncPayload(merged);
    const stamp = new Date().toISOString();
    if (!row) {
      const r = await client
        .from("moneylens_state")
        .insert({ user_id: userId, data: payload, updated_at: stamp });
      if (r.error) {
        if (/duplicate|unique|23505/i.test(r.error.message + (r.error.code || ""))) continue; // another device created it first
        throw new Error(r.error.message);
      }
    } else {
      const r = await client
        .from("moneylens_state")
        .update({ data: payload, updated_at: stamp })
        .eq("user_id", userId)
        .eq("updated_at", row.updated_at)
        .select("user_id");
      if (r.error) throw new Error(r.error.message);
      if (!r.data || !r.data.length) continue; // lost the race, merge again
    }
    return merged;
  }
  throw new Error("Sync kept conflicting with another device. Try again in a moment.");
}

async function syncNow(manual) {
  if (cloud.busy) return;
  cloud.busy = true;
  cloud.error = "";
  cloud.status = "syncing";
  uiSyncRefresh();
  try {
    const client = await getClient();
    const { data } = await client.auth.getSession();
    const user = data?.session?.user;
    if (!user) throw new Error("Signed out. Sign in again.");
    cloud.user = user;
    const merged = await syncOnce(client, user.id);
    cloud.applying = true;
    const keepLocal = {
      theme: state.theme,
      dismissed: state.dismissed,
      reminder: state.reminder,
      lastAccount: state.lastAccount,
      demo: state.demo,
    };
    state = migrate(Object.assign(merged, keepLocal));
    state.stats.synced = 1;
    save();
    cloud.applying = false;
    cloud.last = new Date().toISOString();
    cloud.status = "ok";
    if (typeof render === "function") render();
    if (typeof celebrate === "function") celebrate(checkBadgesSaved());
  } catch (e) {
    cloud.applying = false;
    cloud.status = "error";
    cloud.error = e.message || String(e);
  } finally {
    cloud.busy = false;
    uiSyncRefresh();
  }
}

/* Auto-sync a few seconds after any change, once signed in. */
saveHooks.push(() => {
  if (cloud.applying || cloud.status === "off" || !cloud.user) return;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(() => syncNow(false), 4000);
});
function uiSyncRefresh() {
  if (typeof document === "undefined") return;
  const el = document.getElementById("synccard");
  if (el) el.outerHTML = syncCardHTML();
}
