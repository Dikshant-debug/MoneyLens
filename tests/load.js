// Loads core + domain scripts (in index.html order, skipping ui/app) into one vm context.
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
function load(seed) {
  const store = {};
  if (seed) store["moneylens.v1"] = JSON.stringify(seed);
  const ctx = vm.createContext({
    console, TextEncoder, TextDecoder, Date, Math, Intl, JSON, Object, Array, Set, Map, Promise, setTimeout, clearTimeout,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: k => delete store[k] },
    _store: store,
  });
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(s => /^js\/(core|domain|sync|app\/registry)/.test(s));
  // classic scripts share one global lexical scope; concatenate to emulate that
  const code = srcs.map(s => fs.readFileSync(path.join(root, s), "utf8")).join("\n;\n");
  vm.runInContext(code + "\n;globalThis.__api={get state(){return state},set state(v){state=v}};", ctx, { filename: "bundle.js" });
  ctx.run = src => vm.runInContext(src, ctx);
  return ctx;
}
module.exports = { load };
