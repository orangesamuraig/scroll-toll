"use strict";
const $ = (id) => document.getElementById(id), send = (m) => browser.runtime.sendMessage(m);
const NAMES = { youtube: "YouTube", reddit: "Reddit", instagram: "Instagram" };
let cfg, allowed = {}, fresh = "";
function siteRow(name, on, data) {
  const li = document.createElement("li"), l = document.createElement("label"), s = document.createElement("span"), i = document.createElement("input");
  l.className = "line"; s.textContent = name; i.type = "checkbox"; i.className = "switch"; i.checked = on; Object.assign(i.dataset, data); l.append(s, i); li.append(l); return li;
}
function button(text, label, fn) { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.ariaLabel = label; b.addEventListener("click", fn); return b; }
function drawSites() {
  $("sites").replaceChildren(...Object.keys(NAMES).map((k) => siteRow(NAMES[k], cfg.sites[k], { site: k })),
    ...Object.keys(cfg.extra).sort().map((h) => {
      const li = siteRow(h, cfg.extra[h], { extra: h }); if (h === fresh) li.className = "fresh";
      if (!allowed[h]) li.append(button("Allow", `Allow Scroll Toll on ${h}`, () => ask(h)));
      li.append(button("Remove", `Remove ${h}`, async () => { await send({ t: "removeSite", host: h }); say(`${h} removed.`); draw(); }));
      return li;
    }));
  fresh = "";
}
const say = (t) => { $("sitemsg").textContent = t; };
// Firefox shows its own "allow access?" prompt, which must open directly from the click.
// It may close this popup; the background page finishes the job if so.
async function ask(h, isNew) {
  if (isNew) send({ t: "addSite", host: h });
  let ok = false;
  try { ok = await browser.permissions.request({ origins: [tollSites.pattern(h)] }); } catch (e) { console.error(e); }
  if (isNew && !ok) await send({ t: "removeSite", host: h });
  say(ok ? `${h} added.` : `Firefox needs your permission to run on ${h}, so it wasn't added.`);
  if (ok) { fresh = h; $("host").value = ""; await send({ t: "addSite", host: h }); }
  draw();
}
$("add").addEventListener("submit", (e) => {
  e.preventDefault();
  const h = tollSites.clean($("host").value);
  if (!h) return say("Enter a website address, like x.com.");
  if (tollSites.builtinFor(h)) return say(`${NAMES[tollSites.builtinFor(h)]} is already in the list.`);
  if (Object.hasOwn(cfg.extra, h) && allowed[h]) return say(`${h} is already in the list.`);
  ask(h, true);
});
$("host").addEventListener("input", () => say(""));
async function draw() {
  const p = await send({ t: "panel" }); cfg = p.cfg; allowed = p.allowed; drawSites();
  const rows = Object.entries(p.stats), n = rows.reduce((s, [, v]) => s + v.n, 0), ok = rows.reduce((s, [, v]) => s + v.ok, 0);
  $("sum").textContent = n ? `${n} answered, ${Math.round((100 * ok) / n)}% correct` : "No questions answered yet";
  $("lock").hidden = !p.locked; $("cfg").disabled = p.locked;
  $("min").value = cfg.min; $("max").value = cfg.max; $("strict").checked = cfg.strict;
  $("kinds").replaceChildren(...Object.entries(p.kinds).map(([k, name]) => {
    const l = document.createElement("label"), i = document.createElement("input"), sp = document.createElement("span"); sp.textContent = name;
    l.className = "line"; i.type = "checkbox"; i.className = "switch"; i.dataset.kind = k; i.checked = cfg.kinds[k] !== false; l.append(sp, i); return l;
  }));
  $("acc").hidden = !n;
  $("stats").replaceChildren(...rows.sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).map(([k, v]) => {
    const tr = document.createElement("tr"); for (const t of [k, `${v.ok} of ${v.n}`]) tr.insertCell().textContent = t; return tr;
  }));
}
$("cfg").addEventListener("change", async (e) => {
  if (e.target === $("host")) return;
  document.querySelectorAll("[data-site]").forEach((i) => { cfg.sites[i.dataset.site] = i.checked; });
  document.querySelectorAll("[data-extra]").forEach((i) => { cfg.extra[i.dataset.extra] = i.checked; });
  document.querySelectorAll("[data-kind]").forEach((i) => { cfg.kinds[i.dataset.kind] = i.checked; });
  cfg.min = +$("min").value; cfg.max = +$("max").value; cfg.strict = $("strict").checked;
  await send({ t: "config", cfg }); const p = await send({ t: "panel" });
  cfg = p.cfg; $("min").value = cfg.min; $("max").value = cfg.max;
});
$("now").addEventListener("click", () => { browser.tabs.create({ url: browser.runtime.getURL("ui/gate.html") }); window.close(); });
$("save").addEventListener("click", async () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(await send({ t: "backup" }))], { type: "application/json" }));
  a.download = "scroll-toll-backup.json"; a.click();
});
$("open").addEventListener("click", () => {
  // a file picker closes the toolbar popup in Firefox, so restore runs in a full tab
  if (location.hash !== "#tab" && innerWidth < 500) { browser.tabs.create({ url: browser.runtime.getURL("ui/panel.html#tab") }); return window.close(); }
  $("file").click();
});
$("file").addEventListener("change", async () => {
  let ok = false; try { ok = await send({ t: "restore", data: JSON.parse(await $("file").files[0].text()) }); } catch { /* not JSON */ }
  $("msg").textContent = ok ? "Restored." : "That file isn't a Scroll Toll backup."; if (ok) draw();
});
draw();
