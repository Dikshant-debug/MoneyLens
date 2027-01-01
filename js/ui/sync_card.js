"use strict";
/* Data tab card for cloud sync + the Supabase auth actions. */
function syncCardHTML() {
  const c = syncCfg(),
    on = !!cloud.user,
    st = cloud.status;
  const msg =
    st === "error"
      ? `<div class="bad" style="font-size:13px;margin-top:8px">${esc(cloud.error)}</div>`
      : st === "syncing"
        ? `<div class="muted" style="font-size:13px;margin-top:8px">Syncing… <span class="skel" style="width:90px"></span></div>`
        : cloud.last
          ? `<div class="muted" style="font-size:13px;margin-top:8px">Last synced ${new Date(cloud.last).toLocaleTimeString()}</div>`
          : "";
  return `<div class="card" id="synccard"><h3>☁️ Cloud sync <span class="chip ${on ? "good" : ""}">${on ? "on" : "off"}</span></h3>
  <p class="muted" style="font-size:13px;margin-top:0">${hasBuiltInCloud() ? "Sign in once on each device and your data stays in step between phone and laptop. Nothing leaves this device until you sign in." : "Optional. Use your own free Supabase project to keep phone and laptop in step. Nothing leaves this device until you sign in. Setup steps are in the README."}</p>
  ${on ? `<div class="row" style="gap:8px;flex-wrap:wrap"><span class="sp">Signed in as <b>${esc(cloud.user.email || c.email || "")}</b></span><button class="btn pri sm" data-act="syncnow">Sync now</button><button class="btn sm" data-act="syncout">Sign out</button></div>` : `<form data-form="cloudsign" style="display:grid;gap:8px">${hasBuiltInCloud() ? "" : `<input name="url" placeholder="Project URL (https://xxxx.supabase.co)" value="${esc(c.url || "")}" required><input name="key" placeholder="Publishable (anon) key" value="${esc(c.key || "")}" required>`}<input name="email" type="email" placeholder="Email" value="${esc(c.email || "")}" required autocomplete="username"><input name="password" type="password" placeholder="Password (min 6 characters)" required autocomplete="current-password"><div class="row" style="gap:8px"><button class="btn pri" name="mode" value="in">Sign in</button><button class="btn" name="mode" value="up">Create account</button></div></form>`}${msg}</div>`;
}
DATA_CARDS.push(syncCardHTML);
/* Accept whatever the user pasted: add https://, drop /rest/v1/ or any other path. */
function cleanSupabaseUrl(raw) {
  let u = String(raw || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    return new URL(u).origin;
  } catch {
    return u;
  }
}
FORMS.cloudsign = async (f, e) => {
  const mode = e.submitter?.value || "in";
  setSyncCfg({ url: cleanSupabaseUrl(f.url), key: (f.key || "").trim(), email: f.email.trim() });
  resetClient();
  cloud.status = "syncing";
  cloud.error = "";
  uiSyncRefresh();
  try {
    const client = await getClient();
    const creds = { email: f.email.trim(), password: f.password };
    const r = mode === "up" ? await client.auth.signUp(creds) : await client.auth.signInWithPassword(creds);
    if (r.error) throw new Error(r.error.message);
    if (!r.data?.session) throw new Error("Account created. Check your email to confirm it, then sign in.");
    cloud.user = r.data.session.user;
    cloud.status = "ok";
    try {
      localStorage.setItem("moneylens.cloud.on", "1");
    } catch {}
    await syncNow(true);
  } catch (err) {
    cloud.status = "error";
    cloud.error = err.message || String(err);
    uiSyncRefresh();
  }
};
A.syncnow = () => syncNow(true);
A.syncout = async () => {
  try {
    await (await getClient()).auth.signOut();
  } catch {}
  try {
    localStorage.removeItem("moneylens.cloud.on");
  } catch {}
  stopWatching(await getClient().catch(() => null));
  resetClient();
  cloud.status = "off";
  uiSyncRefresh();
};
/* Resume a saved session on load (if the user ever signed in on this device). */
async function resumeCloud() {
  const c = syncCfg();
  if (!c.url || !c.key || !localStorage.getItem("moneylens.cloud.on")) return; // never load the library unless this device signed in before
  try {
    const { data } = await (await getClient()).auth.getSession();
    if (data?.session) {
      cloud.user = data.session.user;
      cloud.status = "ok";
      syncNow(false);
    }
  } catch {}
}
