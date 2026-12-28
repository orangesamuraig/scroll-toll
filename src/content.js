/* Runs on the covered sites. Measures active scrolling and covers the page while a question is open. */
(() => {
  "use strict";
  if (globalThis.scrollTollRunning) return; // an added site can be started twice
  globalThis.scrollTollRunning = true;
  // left behind if the extension was updated while a question was open
  document.querySelectorAll("dialog[data-scroll-toll]").forEach((d) => { d.remove(); document.documentElement.style.removeProperty("overflow"); });
  const youtube = tollSites.builtinFor(location.hostname) === "youtube";
  const store = browser.storage.local;
  let enabled = false, locked = false, dlg = null, timer = 0, last = 0, acc = 0, sent = 0, edge = false;

  // ---- scrolling ----
  // Time between scrolls counts, up to 15 s a gap, so Shorts and Reels add up
  // but a long video or an idle tab does not.
  function scrolled() {
    if (!enabled || locked || document.hidden) return;
    const now = Date.now(), gap = (now - last) / 1000;
    acc += last && gap < 90 ? Math.min(gap, 15) : 0; last = now;
    if (acc >= 2 && now - sent > 2000) {
      const secs = acc; acc = 0; sent = now;
      try { browser.runtime.sendMessage({ t: "scrolled", secs }).catch(() => {}); } catch { /* extension was updated */ }
    }
  }
  const on = (type, fn) => window.addEventListener(type, fn, { capture: true, passive: type !== "keydown" });
  const block = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  // Passive, so it never slows the page down. Blocking listeners exist only while a question is up.
  for (const t of ["wheel", "touchmove"]) on(t, (e) => { if (e.isTrusted) scrolled(); });
  const hold = (yes) => { for (const t of ["wheel", "touchmove"]) window[yes ? "addEventListener" : "removeEventListener"](t, block, { capture: true, passive: false }); };
  on("keydown", (e) => {
    if (!e.isTrusted) return;
    if (locked) return block(e);
    const typing = e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    const arrows = !youtube || location.pathname.startsWith("/shorts"); // arrows are volume on the YouTube player
    if (!typing && (/^Page(Up|Down)$/.test(e.key) || (arrows && /^Arrow(Up|Down)$/.test(e.key)))) scrolled();
  });
  on("pointermove", (e) => { edge = e.clientX > window.innerWidth - 20; }); // dragging the scrollbar
  on("scroll", () => { if (edge && !locked) scrolled(); });

  // ---- cover ----
  const css = (el, o) => { for (const k in o) el.style.setProperty(k, o[k], "important"); };
  const pause = () => document.querySelectorAll("video, audio").forEach((m) => m.pause());
  on("play", (e) => { if (locked && e.target.pause) e.target.pause(); });

  let was = null; // the page's own overflow setting, put back on unlock
  function freeze(on) {
    const st = document.documentElement.style;
    if (on) { if (!was) was = [st.getPropertyValue("overflow"), st.getPropertyPriority("overflow")]; st.setProperty("overflow", "hidden", "important"); }
    else if (was) { st.setProperty("overflow", ...was); was = null; }
  }

  // The page stays visible, lightly blurred, behind the question.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const veil = (el, on) => css(el, { "background-color": on ? "rgba(18, 16, 14, .34)" : "rgba(18, 16, 14, 0)", "backdrop-filter": on ? "blur(3px)" : "blur(0px)" });
  const EXIT_MS = calm ? 0 : 640; // matches the exit animation in gate.css

  function cover() {
    if (!locked || !document.documentElement) return;
    pause(); freeze(true);
    if (dlg && dlg.isConnected && dlg.open) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.setAttribute("data-scroll-toll", "");
      css(dlg, { all: "initial", position: "fixed", inset: "0", width: "100vw", height: "100vh", "max-width": "none", "max-height": "none", margin: "0", padding: "0", border: "0", overflow: "hidden", display: "block", "z-index": "2147483647" });
      veil(dlg, false);
      const f = document.createElement("iframe");
      f.src = browser.runtime.getURL("ui/gate.html"); f.title = "LSAT question";
      // the matching color-scheme is what lets the frame stay see-through
      css(f, { all: "initial", display: "block", width: "100%", height: "100%", border: "0", background: "transparent", "color-scheme": "light dark" });
      f.addEventListener("load", () => f.focus());
      dlg.append(f);
      dlg.addEventListener("cancel", (e) => e.preventDefault());
    }
    if (dlg.open) dlg.close();
    if (!dlg.isConnected) document.documentElement.append(dlg);
    dlg.showModal();
    dlg.getBoundingClientRect(); // start the fade from clear
    if (!calm) css(dlg, { transition: "background-color .4s ease-out, backdrop-filter .4s ease-out" });
    veil(dlg, true);
  }
  function set(on) {
    if (on === locked) return;
    locked = on; hold(on); clearInterval(timer);
    if (on) { cover(); timer = setInterval(cover, 400); return; }
    freeze(false); last = 0; acc = 0;
    const d = dlg; dlg = null; if (!d) return;
    css(d, { "transition-delay": calm ? "0s" : ".24s" }); veil(d, false);
    setTimeout(() => { d.close(); d.remove(); }, EXIT_MS);
  }
  async function sync() {
    const { gate, cfg } = await store.get(["gate", "cfg"]);
    enabled = tollSites.enabled(location.hostname, cfg);
    set(!!gate && enabled);
  }
  browser.storage.onChanged.addListener((c, area) => { if (area === "local" && (c.gate || c.cfg)) sync(); });
  sync();
  document.addEventListener("DOMContentLoaded", () => { if (locked) cover(); });
})();
