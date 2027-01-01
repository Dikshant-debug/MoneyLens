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
/* JSON with sorted keys, so two states compare equal regardless of key order. */
function stableStr(v) {
  if (Array.isArray(v)) return "[" + v.map(stableStr).join(",") + "]";
  if (v && typeof v === "object")
    return (
      "{" +
      Object.keys(v)
        .sort()
        .map(k => JSON.stringify(k) + ":" + stableStr(v[k]))
        .join(",") +
      "}"
    );
  return JSON.stringify(v);
}
/* Set by "Restore backup": the next successful sync makes the cloud match this device instead of merging. */
const REPLACE_KEY = "moneylens.replaceRemote";
function replaceRemoteWanted() {
  try {
    return localStorage.getItem(REPLACE_KEY) === "1";
  } catch {
    return false;
  }
}
function setReplaceRemote(on) {
  try {
    on ? localStorage.setItem(REPLACE_KEY, "1") : localStorage.removeItem(REPLACE_KEY);
  } catch {}
}
async function syncOnce(client, userId) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: row, error } = await client
      .from("moneylens_state")
      .select("data,updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const replace = replaceRemoteWanted();
    const merged = row?.data
      ? replace
        ? replaceMerge(state, row.data)
        : mergeStates(state, row.data)
      : state;
    const payload = syncPayload(merged);
    if (row?.data && stableStr(payload) === stableStr(row.data)) return merged; // nothing new either way: no write, no echo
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

const uiBusy = () =>
  typeof document !== "undefined" &&
  (!!document.querySelector("#modal .modalbg") ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || ""));
function renderAfterSync() {
  if (typeof render !== "function") return;
  if (uiBusy()) {
    cloud.pendingRender = true; // don't wipe what the user is typing; draw it as soon as they're done
    return;
  }
  cloud.pendingRender = false;
  render();
}
async function syncNow(manual) {
  if (cloud.busy) {
    cloud.again = true; // something changed while we were syncing: go round once more
    return;
  }
  cloud.busy = true;
  cloud.error = "";
  if (manual || cloud.status !== "ok") cloud.status = "syncing";
  uiSyncRefresh();
  try {
    const client = await getClient();
    const { data } = await client.auth.getSession();
    const user = data?.session?.user;
    if (!user) throw new Error("Signed out. Sign in again.");
    cloud.user = user;
    watchRemote(client, user.id);
    const wasReplace = replaceRemoteWanted();
    const merged = await syncOnce(client, user.id);
    if (wasReplace) setReplaceRemote(false); // the cloud now matches the restored data
    const incoming = stableStr(syncPayload(merged)) !== stableStr(syncPayload(state));
    if (incoming || !state.stats?.synced) {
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
      renderAfterSync();
      if (typeof celebrate === "function") celebrate(checkBadgesSaved());
    }
    cloud.last = new Date().toISOString();
    cloud.status = "ok";
  } catch (e) {
    cloud.applying = false;
    cloud.status = "error";
    cloud.error = e.message || String(e);
  } finally {
    cloud.busy = false;
    uiSyncRefresh();
    if (cloud.again) {
      cloud.again = false;
      setTimeout(() => syncNow(false), 300);
    }
  }
}

/* Live updates: Supabase tells us the moment the other device saves (needs the realtime line in supabase.sql). */
function watchRemote(client, userId) {
  if (cloud.channel || !client.channel) return;
  try {
    cloud.channel = client
      .channel("moneylens-state")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "moneylens_state", filter: `user_id=eq.${userId}` },
        () => syncNow(false)
      )
      .subscribe();
  } catch {}
}
function stopWatching(client) {
  try {
    if (cloud.channel && client?.removeChannel) client.removeChannel(cloud.channel);
  } catch {}
  cloud.channel = null;
}
/* Safety nets in case realtime isn't on: check when you come back to the tab, and every 15 s while it's open. */
if (typeof document !== "undefined") {
  const poke = () => {
    if (cloud.user && cloud.status !== "off" && document.visibilityState === "visible") syncNow(false);
  };
  document.addEventListener("visibilitychange", poke);
  window.addEventListener("online", poke);
  setInterval(poke, 15000);
  setInterval(() => {
    if (cloud.pendingRender && !uiBusy()) renderAfterSync();
  }, 1500);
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
