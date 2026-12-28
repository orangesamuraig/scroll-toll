/* Which sites are covered. Shared by the background page, the content script, and settings. */
globalThis.tollSites = {
  builtin: { youtube: /^(www\.|m\.)?youtube\.com$/, reddit: /(^|\.)reddit\.com$/, instagram: /(^|\.)instagram\.com$/ },
  builtinFor(host) { return Object.keys(this.builtin).find((k) => this.builtin[k].test(host)) || null; },
  // the added site that applies to this host, preferring the most specific one
  extraFor(host, extra) { return Object.keys(extra || {}).filter((h) => host === h || host.endsWith("." + h)).sort((a, b) => b.length - a.length)[0] || null; },
  enabled(host, cfg) {
    const b = this.builtinFor(host); if (b) return ((cfg || {}).sites || {})[b] !== false;
    const x = this.extraFor(host, (cfg || {}).extra); return !!x && cfg.extra[x] !== false;
  },
  // "https://www.X.com/home" -> "x.com"; null if it isn't a website address
  clean(text) {
    try {
      const u = new URL(/^[a-z]+:\/\//i.test(text.trim()) ? text.trim() : "https://" + text.trim());
      const h = u.hostname.replace(/^www\./, "");
      return /^https?:$/.test(u.protocol) && /^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(h) ? h : null;
    } catch { return null; }
  },
  pattern: (h) => `*://*.${h}/*`,
};
