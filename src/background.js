/* Holds all state. Content scripts report scrolling; this decides when to stop it. */
"use strict";
const DEFAULTS = { sites: { youtube: true, reddit: true, instagram: true }, extra: {}, min: 3, max: 8, strict: false, kinds: {} };
const GUESS_SECS = 15;   // a wrong answer faster than this counts as a guess
const REVIEW_SECS = 15;  // after a miss, how long the explanation stays up
const store = browser.storage.local;

// One operation at a time, so two tabs can't both draw a question
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn, fn));

async function load() {
  const d = await store.get(["cfg", "gate", "hist", "stats", "budget"]);
  d.cfg = { ...DEFAULTS, ...d.cfg, sites: { ...DEFAULTS.sites, ...(d.cfg || {}).sites } };
  d.hist = d.hist || { seen: {}, near: {}, last: [] };
  d.stats = d.stats || {};
  d.budget = d.budget || { used: 0, limit: roll(d.cfg) };
  return d;
}
const roll = (c) => Math.round((c.min + Math.random() * (c.max - c.min)) * 60);

// Draw an unseen question and record it as seen before anyone sees it.
async function openGate(d) {
  const q = LSAT.next(d.hist, d.cfg.kinds);
  if (!q) return null; // nothing left to ask: let him browse
  d.hist.seen[q.id] = 1;
  d.hist.near[q.near] = (d.hist.near[q.near] || 0) + 1;
  d.hist.last = [...d.hist.last, q.kind].slice(-3);
  const gate = { q, at: Date.now() };
  await store.set({ hist: d.hist, gate, budget: { used: 0, limit: roll(d.cfg) } });
  return gate;
}

const handlers = {
  async scrolled({ secs }, from) {
    const d = await load();
    if (d.gate || !tollSites.enabled(new URL(from.url).hostname, d.cfg)) return;
    d.budget.used += Math.min(Math.max(+secs || 0, 0), 30);
    if (d.budget.used >= d.budget.limit) await openGate(d); else await store.set({ budget: d.budget });
  },
  async practice() { const d = await load(); return d.gate || openGate(d); },
  async answer({ id, choice }) {
    const d = await load(), g = d.gate;
    if (!g || g.q.id !== id || g.result) return g;
    const ok = choice === g.q.answer, secs = (Date.now() - g.at) / 1000, guess = !ok && secs < GUESS_SECS;
    g.result = { choice, ok, guess, again: !ok && (guess || d.cfg.strict), until: ok ? 0 : Date.now() + REVIEW_SECS * 1000 };
    const s = (d.stats[g.q.type] = d.stats[g.q.type] || { n: 0, ok: 0 });
    s.n++; if (ok) s.ok++;
    await store.set({ gate: g, stats: d.stats });
    return g;
  },
  async done({ id }) {
    const d = await load(), g = d.gate;
    if (!g || g.q.id !== id || !g.result || Date.now() < g.result.until - 250) return g || null;
    if (g.result.again) return openGate(d);
    await store.remove("gate");
    return null;
  },
  async panel() {
    const d = await load();
    const allowed = {};
    for (const h of Object.keys(d.cfg.extra)) allowed[h] = await hasAccess(h);
    return { cfg: d.cfg, allowed, stats: d.stats, shown: Object.keys(d.hist.seen).length, locked: !!d.gate, kinds: LSAT.kinds };
  },
  async config({ cfg }) {
    const d = await load();
    if (d.gate) return false; // no switching it off mid-question
    const min = Math.min(Math.max(+cfg.min || 1, 0.5), 60), max = Math.min(Math.max(+cfg.max || min, min), 120);
    const extra = {}; // sites are added and removed below; this only switches them on or off
    for (const h of Object.keys(d.cfg.extra)) extra[h] = (cfg.extra || {})[h] !== false;
    const c = { ...cfg, extra, min, max };
    await store.set({ cfg: c, budget: { used: d.budget.used, limit: roll(c) } });
    return true;
  },
  async addSite({ host }) {
    const d = await load(), h = tollSites.clean(host || "");
    if (d.gate || !h) return false;
    d.cfg.extra[h] = true; await store.set({ cfg: d.cfg }); await syncSites();
    return true;
  },
  async removeSite({ host }) {
    const d = await load();
    if (d.gate || !Object.hasOwn(d.cfg.extra, host)) return false;
    delete d.cfg.extra[host]; await store.set({ cfg: d.cfg }); await syncSites();
    await browser.permissions.remove({ origins: [tollSites.pattern(host)] }).catch(() => {});
    return true;
  },
  async backup() { const d = await load(); return { app: "scroll-toll", hist: d.hist, stats: d.stats, cfg: d.cfg }; },
  async restore({ data }) {
    if (!data || data.app !== "scroll-toll" || !data.hist || typeof data.hist.seen !== "object") return false;
    const d = await load(); // merge, so restoring can only add to what counts as seen
    Object.assign(d.hist.seen, data.hist.seen);
    for (const [k, v] of Object.entries(data.hist.near || {})) d.hist.near[k] = Math.max(d.hist.near[k] || 0, +v || 0);
    for (const [k, v] of Object.entries(data.stats || {})) if (!d.stats[k] || +v.n > d.stats[k].n) d.stats[k] = { n: +v.n || 0, ok: +v.ok || 0 };
    await store.set({ hist: d.hist, stats: d.stats });
    return true;
  },
};

// ---- added sites ----
// Firefox asks the user to allow each added site. Once allowed, the content script is
// registered for it and started in any tab that already has it open.
const hasAccess = (h) => browser.permissions.contains({ origins: [tollSites.pattern(h)] });
const FILES = ["sites.js", "content.js"];
async function syncSites() {
  const { cfg } = await load(), want = [];
  for (const h of Object.keys(cfg.extra)) if (await hasAccess(h)) want.push(h);
  const have = (await browser.scripting.getRegisteredContentScripts()).map((s) => s.id);
  const gone = have.filter((id) => !want.includes(id)), fresh = want.filter((h) => !have.includes(h));
  if (gone.length) await browser.scripting.unregisterContentScripts({ ids: gone });
  for (const h of fresh) {
    await browser.scripting.registerContentScripts([{ id: h, matches: [tollSites.pattern(h)], js: FILES, runAt: "document_start" }]);
    for (const t of await browser.tabs.query({ url: tollSites.pattern(h) })) browser.scripting.executeScript({ target: { tabId: t.id }, files: FILES }).catch(() => {});
  }
}
const sync = () => serial(syncSites).catch((e) => console.error("Scroll Toll:", e));
browser.permissions.onAdded.addListener(sync);
browser.permissions.onRemoved.addListener(sync);
browser.runtime.onInstalled.addListener(sync);
browser.runtime.onStartup.addListener(sync);

browser.runtime.onMessage.addListener((m, from, reply) => {
  if (!m || !Object.hasOwn(handlers, m.t)) return false;
  serial(() => handlers[m.t](m, from)).then(reply, (e) => { console.error("Scroll Toll:", e); reply(null); });
  return true;
});
