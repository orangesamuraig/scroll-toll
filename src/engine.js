/* Question engine. Every generated question is checked by brute force before it
 * is returned: the right answer is proven right and all four others proven wrong. */
(function (root) {
  "use strict";

  // ---------- small helpers ----------
  const R = Math.random;
  const ri = (n) => Math.floor(R() * n);
  const pick = (a) => a[ri(a.length)];
  const shuffle = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const sample = (a, n) => shuffle(a).slice(0, n);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const an = (n) => (/^(?!uni)[aeiou]/i.test(n) ? "an " : "a ") + n;

  // 53-bit string hash (cyrb53), used as the fingerprint of a question
  function hash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  // Assemble a question. `key` is what makes it "the same question": wording and
  // answer order are deliberately left out of it, so a reshuffle is still a repeat.
  function make(type, key, near, stim, stem, right, wrong, why) {
    const opts = shuffle([right, ...wrong]);
    return { id: hash(type + "|" + key), near, type, stim, stem, opts, answer: opts.indexOf(right), why };
  }

  // ---------- topics ----------
  // Verb phrases are in base form and conjugated below.
  const TOPICS = [
    { n: "gallery", p: "galleries", names: ["the Alder", "the Brandt", "the Corvo", "the Delmar"], v: ["be insured", "charge admission", "display sculpture", "employ a curator", "stay open on Sundays", "lend works abroad", "receive public funding"] },
    { n: "bakery", p: "bakeries", names: ["Hearthside", "Golden Crumb", "Tilly's", "Rye & Co."], v: ["mill its own flour", "open before dawn", "sell sourdough", "supply restaurants", "use a wood oven", "accept online orders", "offer baking classes"] },
    { n: "orchid", p: "orchids", names: ["the Selby orchid", "the Marlow orchid", "the Tanaka orchid"], v: ["be fragrant", "bloom in winter", "tolerate frost", "need daily misting", "grow on bark", "attract moths", "have striped petals"] },
    { n: "startup", p: "startups", names: ["Lumen", "Parcelwise", "Northfold", "Quill"], v: ["be profitable", "hold a patent", "employ an in-house lawyer", "export its products", "publish its finances", "lease office space", "have outside investors"] },
    { n: "novel", p: "novels", names: ["Saltmarsh", "The Ninth Clerk", "Inheritance Tax", "Low Tide"], v: ["have an unreliable narrator", "be set in a city", "win a major prize", "be out of print", "end happily", "include a map", "be written in the present tense"] },
    { n: "bridge", p: "bridges", names: ["the Harlan Bridge", "the Mill Street Bridge", "the Ostrander Bridge"], v: ["be inspected yearly", "carry rail traffic", "charge a toll", "have a pedestrian walkway", "be made of steel", "appear on the historic register", "require major repairs"] },
    { n: "clinic", p: "clinics", names: ["Eastgate", "the Rowan Clinic", "Lakeview", "Fairmont"], v: ["accept walk-ins", "employ a translator", "operate a pharmacy", "be affiliated with a hospital", "offer evening hours", "train residents", "keep paper records"] },
    { n: "vineyard", p: "vineyards", names: ["Castellan", "Two Wells", "Marrow Hill"], v: ["be irrigated", "harvest by hand", "offer tours", "age its wine in oak", "face south", "grow white grapes", "ship overseas"] },
    { n: "podcast", p: "podcasts", names: ["Dead Air", "Second Draft", "The Long Way", "Plainspoken"], v: ["run advertisements", "have two hosts", "release weekly episodes", "publish transcripts", "interview scientists", "be recorded live", "employ a sound editor"] },
    { n: "law firm", p: "law firms", names: ["Abbott Lane", "Greer & Sato", "Whitcomb", "Ferris Dow"], v: ["take pro bono cases", "handle criminal appeals", "bill by the hour", "sponsor a moot court", "have a Sacramento office", "hire summer associates", "publish a newsletter"] },
    { n: "satellite", p: "satellites", names: ["Kestrel-2", "Orison", "Halcyon", "Pathlight"], v: ["orbit over the poles", "carry a camera", "use solar power", "be privately owned", "transmit continuously", "contain a backup battery", "track storms"] },
    { n: "theater", p: "theaters", names: ["the Orpheum", "the Lantern", "the Palisade", "the Vesper"], v: ["stage musicals", "sell season passes", "have an orchestra pit", "rent out its costumes", "receive city grants", "run a youth program", "seat over a thousand people"] },
    { n: "trail", p: "trails", names: ["Heron Loop", "the Ridge Trail", "Cutbank", "Old Quarry"], v: ["be paved", "allow bicycles", "cross a stream", "close in winter", "require a permit", "have a campsite", "pass a waterfall"] },
    { n: "museum exhibit", p: "museum exhibits", names: ["Glassworks", "Tides", "First Light", "Common Ground"], v: ["be interactive", "travel to other cities", "require a timed ticket", "include film footage", "have an audio guide", "borrow private items", "draw school groups"] },
    { n: "software tool", p: "software tools", names: ["Ledgerly", "Patchbay", "Skein", "Tessera"], v: ["be open source", "work offline", "encrypt its data", "support plug-ins", "run on tablets", "require a subscription", "collect usage statistics"] },
    { n: "union local", p: "union locals", names: ["Local 12", "Local 88", "Local 304", "Local 57"], v: ["maintain a strike fund", "elect officers yearly", "own its hall", "represent nurses", "publish its minutes", "offer legal aid", "run an apprenticeship"] },
    { n: "ferry", p: "ferries", names: ["the Calloway", "the Juniper", "the Merrin", "the Osprey"], v: ["carry vehicles", "sail at night", "serve hot food", "burn diesel", "stop at Gull Island", "require reservations", "have an open deck"] },
    { n: "scholarship", p: "scholarships", names: ["the Pell-Ames award", "the Dunmore award", "the Okafor award"], v: ["be renewable", "require an essay", "cover housing", "go to transfer students", "have a spring deadline", "involve an interview", "be funded by alumni"] },
    { n: "coral reef", p: "coral reefs", names: ["Pinnacle Reef", "Sable Reef", "Long Reef", "Tern Reef"], v: ["be protected by law", "shelter sea turtles", "lie near a river mouth", "attract divers", "show signs of bleaching", "contain staghorn coral", "be monitored by drone"] },
    { n: "newspaper", p: "newspapers", names: ["the Courier", "the Beacon", "the Sentinel", "the Dispatch"], v: ["endorse candidates", "print on Sundays", "employ a cartoonist", "charge for online access", "run obituaries", "be family owned", "cover high school sports"] },
    { n: "apartment complex", p: "apartment complexes", names: ["Birchwood", "The Aster", "Canal Court", "Stonegate"], v: ["allow pets", "have a gym", "require a security deposit", "include parking", "be near a train station", "have on-site staff", "offer short leases"] },
    { n: "treaty", p: "treaties", names: ["the Lisgar Treaty", "the Tolland Accord", "the Port Reyes Treaty"], v: ["be publicly available", "contain an exit clause", "address fishing rights", "need legislative approval", "establish a tribunal", "expire after ten years", "be binding on successors"] },
    { n: "chess club", p: "chess clubs", names: ["Rookery", "Fianchetto", "the Exchange", "Zugzwang"], v: ["charge dues", "host tournaments", "admit children", "meet outdoors", "keep a rating list", "employ a coach", "own a library"] },
    { n: "observatory", p: "observatories", names: ["Mount Teller", "Quiet Ridge", "Sorrel Peak", "Farpoint"], v: ["be open to the public", "sit above the clouds", "operate a radio telescope", "receive university funding", "employ night staff", "search for comets", "restrict nearby lighting"] },
  ];

  function conj(base) {
    const [v, ...rest] = base.split(" "); const r = rest.length ? " " + rest.join(" ") : "";
    if (v === "be") return ["is" + r, "is not" + r, "are" + r, "are not" + r];
    const s = v === "have" ? "has" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ies" : /(s|sh|ch|x|o)$/.test(v) ? v + "es" : v + "s";
    const plR = r.replace(/\bits\b/g, "their");
    return [s + r, "does not " + v + r, v + plR, "do not " + v + plR];
  }
  TOPICS.forEach((t) => { t.c = t.v.map(conj); });

  // A literal is {i: predicate index, s: true/false}
  // "Local 88, a union local," but not "the Mill Street Bridge, a bridge,"
  const intro1 = (t, n) => cap(n) + (n.toLowerCase().includes(t.n) ? "" : `, ${an(t.n)},`);
  const L = (i, s = true) => ({ i, s });
  const neg = (l) => L(l.i, !l.s);
  const sg = (t, l) => t.c[l.i][l.s ? 0 : 1];
  const pl = (t, l) => t.c[l.i][l.s ? 2 : 3];
  const lk = (l) => (l.s ? "+" : "-") + l.i;
  const short = (t, l) => sg(t, l);

  // ---------- propositional checker (one individual, conditionals + facts) ----------
  // statement: {a, b} means a -> b ; {f} means the literal f holds
  const holds = (m, l) => (((m >> l.i) & 1) === 1) === l.s;
  const sat = (m, st) => (st.f ? holds(m, st.f) : !holds(m, st.a) || holds(m, st.b));
  const models = (sts) => { const o = []; for (let m = 0; m < 128; m++) if (sts.every((s) => sat(m, s))) o.push(m); return o; };
  const entails = (sts, c) => models(sts).every((m) => sat(m, c));
  const consistent = (sts) => models(sts).length > 0;
  const condKey = (s) => [lk(neg(s.a)), lk(s.b)].sort().join("v"); // same for contrapositive

  function cond(t, s) {
    const { a, b } = s, N = t.n;
    const forms = [() => `If ${an(N)} ${sg(t, a)}, then it ${sg(t, b)}.`];
    if (a.s) forms.push(() => `${cap(an(N))} ${sg(t, a)} only if it ${sg(t, b)}.`);
    if (a.s && b.s) forms.push(() => `${cap(an(N))} ${sg(t, neg(a))} unless it ${sg(t, b)}.`);
    // "every ... does not" is ambiguous in English, so negative results use "no"
    if (b.s) forms.push(() => `Every ${N} that ${sg(t, a)} ${sg(t, b)}.`, () => `Any ${N} that ${sg(t, a)} ${sg(t, b)}.`);
    else { const f = () => `No ${N} that ${sg(t, a)} ${sg(t, neg(b))}.`; forms.push(f, f); }
    return pick(forms)();
  }
  const condOpt = (t, s) => pick([
    () => (s.b.s ? `Every ${t.n} that ${sg(t, s.a)} ${sg(t, s.b)}.` : `No ${t.n} that ${sg(t, s.a)} ${sg(t, neg(s.b))}.`),
    () => `If ${an(t.n)} ${sg(t, s.a)}, then it ${sg(t, s.b)}.`,
  ])();

  // Random linked conditionals over n predicates
  function web(idx) {
    const lits = [L(idx[0], R() < 0.75)], out = [];
    for (let k = 1; k < idx.length; k++) {
      const from = R() < 0.65 ? lits[lits.length - 1] : pick(lits), m = L(idx[k], R() < 0.72);
      out.push(R() < 0.6 ? { a: from, b: m } : { a: m, b: from });
      lits.push(m);
    }
    return out;
  }
  function path(sts, a, b) { // BFS through conditionals and contrapositives
    const q = [[a]], seen = new Set([lk(a)]);
    while (q.length) {
      const p = q.shift(), e = p[p.length - 1];
      if (lk(e) === lk(b)) return p;
      for (const s of sts) for (const [x, y] of [[s.a, s.b], [neg(s.b), neg(s.a)]])
        if (lk(x) === lk(e) && !seen.has(lk(y))) { seen.add(lk(y)); q.push([...p, y]); }
    }
    return null;
  }
  const chainText = (t, p) => p.map((l) => short(t, l)).join(" → ");
  const allConds = (idx) => {
    const o = [];
    for (const i of idx) for (const j of idx) if (i !== j) for (const x of [true, false]) for (const y of [true, false]) o.push({ a: L(i, x), b: L(j, y) });
    return o;
  };
  const setKey = (sts) => sts.map(condKey).sort().join(",");

  function uniqueConds(list) { const s = new Set(); return list.filter((c) => { const k = condKey(c); if (s.has(k)) return false; s.add(k); return true; }); }

  // ---------- 1. Must be true, conditional chains ----------
  function gInference() {
    const ti = ri(TOPICS.length), t = TOPICS[ti], idx = sample([0, 1, 2, 3, 4, 5, 6], 4 + ri(2)), sts = web(idx);
    const mode = pick(["cond", "fact", "except"]);
    if (mode === "cond") {
      const all = shuffle(allConds(idx));
      const good = all.filter((c) => entails(sts, c) && !sts.some((s) => condKey(s) === condKey(c)));
      if (!good.length) return null;
      const right = pick(good);
      const badAll = uniqueConds(all.filter((c) => !entails(sts, c)));
      const tempting = badAll.filter((c) => entails(sts, { a: c.b, b: c.a }) || entails(sts, { a: neg(c.a), b: c.b }));
      const wrong = [...tempting, ...badAll.filter((c) => !tempting.includes(c))].slice(0, 4);
      return make("Must be true", ti + setKey(sts) + "=>" + condKey(right), "inf-c" + ti,
        shuffle(sts).map((s) => cond(t, s)).join(" "),
        "If the statements above are true, which one of the following must also be true?",
        condOpt(t, right), wrong.map((c) => condOpt(t, c)),
        `Link the rules, taking contrapositives where needed: ${chainText(t, path(sts, right.a, right.b))}. The other choices reverse or negate a link, or connect things the rules never connect.`);
    }
    const start = L(pick(idx), R() < 0.5), name = pick(t.names), prem = [...sts, { f: start }];
    if (!consistent(prem)) return null;
    const lits = idx.filter((i) => i !== start.i).flatMap((i) => [L(i, true), L(i, false)]);
    const forced = lits.filter((l) => entails(prem, { f: l }));
    const far = forced.filter((l) => (path(sts, start, l) || []).length >= 3);
    if (!far.length) return null;
    const stim = shuffle(sts).map((s) => cond(t, s)).join(" ") + ` ${intro1(t, name)} ${sg(t, start)}.`;
    const target = pick(far), p = path(sts, start, target);
    if (mode === "fact") {
      const w = shuffle(lits.filter((l) => !forced.some((f) => lk(f) === lk(l))));
      if (w.length < 4) return null;
      return make("Must be true", ti + setKey(sts) + "@" + lk(start) + "=>" + lk(target), "inf-f" + ti, stim,
        "Which one of the following can be properly inferred from the statements above?",
        `${cap(name)} ${sg(t, target)}.`, w.slice(0, 4).map((l) => `${cap(name)} ${sg(t, l)}.`),
        `Start from the fact about ${name} and follow the rules: ${chainText(t, p)}. Nothing in the rules forces any of the other choices.`);
    }
    const ok = shuffle(lits.filter((l) => consistent([...prem, { f: l }])));
    if (ok.length < 4) return null;
    return make("Cannot be true", ti + setKey(sts) + "@" + lk(start) + "x" + lk(target), "inf-x" + ti, stim,
      "If the statements above are true, each of the following could be true EXCEPT:",
      `${cap(name)} ${sg(t, neg(target))}.`, ok.slice(0, 4).map((l) => `${cap(name)} ${sg(t, l)}.`),
      `The rules force the opposite: ${chainText(t, p)}. Every other choice is consistent with the statements.`);
  }

  // ---------- 2. Sufficient assumption ----------
  function gSufficient() {
    const ti = ri(TOPICS.length), t = TOPICS[ti], n = 4 + ri(2), idx = sample([0, 1, 2, 3, 4, 5, 6], n);
    const ch = idx.map((i) => L(i, R() < 0.72)), gap = 1 + ri(n - 3 + 1) - (R() < 0.2 ? 1 : 0);
    const links = []; for (let k = 0; k < n - 1; k++) links.push({ a: ch[k], b: ch[k + 1] });
    if (gap < 0 || gap > n - 2) return null;
    const missing = links[gap], prem = links.filter((_, k) => k !== gap);
    const factual = R() < 0.5, name = pick(t.names);
    const base = factual ? [...prem, { f: ch[0] }] : prem;
    const concl = factual ? { f: ch[n - 1] } : { a: ch[0], b: ch[n - 1] };
    if (entails(base, concl) || !entails([...base, missing], concl)) return null;
    const cands = shuffle(allConds(idx)).filter((c) => !entails([...base, c], concl) && !prem.some((s) => condKey(s) === condKey(c)));
    const rev = { a: missing.b, b: missing.a }, tempt = [rev, { a: neg(missing.a), b: missing.b }, { a: ch[n - 1], b: ch[0] }]
      .filter((c) => !entails([...base, c], concl));
    const wrong = uniqueConds([...tempt, ...cands]).filter((c) => condKey(c) !== condKey(missing)).slice(0, 4);
    if (wrong.length < 4) return null;
    const show = R() < 0.4 ? { a: neg(missing.b), b: neg(missing.a) } : missing;
    const c = factual ? `${cap(name)} ${sg(t, ch[n - 1])}` : condOpt(t, concl).slice(0, -1);
    const lead = pick(["Therefore, ", "It follows that ", "So "]);
    const low = factual || /^(Every|If|No)/.test(c) ? c[0].toLowerCase() + c.slice(1) : c;
    const fact = factual ? ` ${intro1(t, name)} ${sg(t, ch[0])}.` : "";
    return make("Sufficient assumption", ti + setKey(links) + "g" + gap + factual, "suf" + ti,
      shuffle(prem).map((s) => cond(t, s)).join(" ") + fact + " " + lead + (factual && !/^the /.test(name) ? c : low) + ".",
      "The conclusion follows logically if which one of the following is assumed?",
      condOpt(t, show), wrong.map((x) => condOpt(t, x)),
      `The premises leave one gap: from "${short(t, missing.a)}" to "${short(t, missing.b)}." Fill it and the chain is complete: ${chainText(t, ch)}. The reversal of that link does not get you there.`);
  }

  // ---------- 3. Quantifiers ----------
  // regions 0..7 of three sets, each holding 0..3 things
  let QM = null;
  function qmodels() {
    if (QM) return QM; QM = [];
    for (let k = 0; k < 65536; k++) { const m = new Uint8Array(8); for (let r = 0; r < 8; r++) m[r] = (k >> (2 * r)) & 3; QM.push(m); }
    return QM;
  }
  function qsat(m, s) {
    let xy = 0, x = 0;
    for (let r = 0; r < 8; r++) if ((((r >> s.x.i) & 1) === 1) === s.x.s) { x += m[r]; if ((((r >> s.y.i) & 1) === 1) === s.y.s) xy += m[r]; }
    return s.q === "all" ? xy === x : s.q === "some" ? xy > 0 : 2 * xy > x;
  }
  const Q = (q, x, y) => ({ q, x, y });
  const QF = [
    { p: (a, b, c) => [Q("most", a, b), Q("all", b, c)], c: (a, b, c) => Q("most", a, c), w: "More than half of the first group is in the second, and everything in the second is in the third, so more than half of the first is in the third." },
    { p: (a, b, c) => [Q("most", a, b), Q("most", a, c)], c: (a, b, c) => Q("some", b, c), w: "Two majorities of the same group have to overlap, so at least one member has both features. Two majorities guarantee only \"some.\"" },
    { p: (a, b, c) => [Q("some", a, b), Q("all", b, c)], c: (a, b, c) => Q("some", c, a), w: "The members in the \"some\" overlap are carried along by the \"all\" statement, so they have the third feature as well." },
    { p: (a, b, c) => [Q("all", a, b), Q("some", a, c)], c: (a, b, c) => Q("some", b, c), w: "The ones that satisfy the \"some\" statement also satisfy the \"all\" statement, so the two features occur together at least once." },
    { p: (a, b, c) => [Q("all", a, b), Q("most", c, a)], c: (a, b, c) => Q("most", c, b), w: "A majority of one group falls inside a second, and that second falls entirely inside a third, so the majority carries through." },
    { p: (a, b, c) => [Q("all", a, neg(b)), Q("some", c, a)], c: (a, b, c) => Q("some", c, neg(b)), w: "The overlapping members cannot have the excluded feature, so some of that group lack it." },
  ];
  function qtext(t, s) {
    const X = `${t.p} that ${pl(t, s.x)}`, y = pl(t, s.y);
    if (s.q === "all") return !s.y.s ? `No ${X} ${pl(t, neg(s.y))}.` : pick([`All ${X} ${y}.`, `Every ${t.n} that ${sg(t, s.x)} ${sg(t, s.y)}.`]);
    return s.q === "most" ? pick([`Most ${X} ${y}.`, `More than half of the ${X} ${y}.`]) : pick([`Some ${X} ${y}.`, `At least one ${t.n} that ${sg(t, s.x)} ${sg(t, s.y)}.`]);
  }
  function gQuant() {
    const ti = ri(TOPICS.length), t = TOPICS[ti], real = sample([0, 1, 2, 3, 4, 5, 6], 3), fi = ri(QF.length), F = QF[fi];
    const [a, b, c] = shuffle([0, 1, 2]).map((i) => L(i, R() < 0.8));
    const pr = F.p(a, b, c), right = F.c(a, b, c), ms = qmodels().filter((m) => pr.every((s) => qsat(m, s)));
    if (!ms.length || !ms.every((m) => qsat(m, right))) return null;
    const cands = [];
    for (const x of [a, b, c]) for (const y of [a, b, c]) if (x.i !== y.i) for (const q of ["all", "most", "some"]) for (const z of [y, neg(y)]) cands.push(Q(q, x, z));
    const wrong = [], pairSeen = {};
    for (const s of shuffle(cands)) {
      const pk = s.q + [lk(s.x), lk(s.y)].sort(); if (s.q !== "all" && s.q !== "most" && pairSeen[pk]) continue;
      if (ms.some((m) => !qsat(m, s))) { pairSeen[pk] = 1; wrong.push(s); if (wrong.length === 4) break; }
    }
    if (wrong.length < 4) return null;
    const map = (l) => L(real[l.i], l.s), rs = (s) => Q(s.q, map(s.x), map(s.y));
    const key = pr.concat(right).map(rs).map((s) => s.q + lk(s.x) + lk(s.y)).join();
    return make("Must be true", ti + "q" + key, "qu" + ti, shuffle(pr).map((s) => qtext(t, rs(s))).join(" "),
      "If the statements above are true, which one of the following must also be true?",
      qtext(t, rs(right)), wrong.map((s) => qtext(t, rs(s))), F.w + " Each of the other choices can be false while both statements are true.");
  }

  // ---------- 4. Parallel reasoning ----------
  const U = (t, a, b) => pick([`Every ${t.n} that ${sg(t, a)} ${sg(t, b)}.`, `If ${an(t.n)} ${sg(t, a)}, then it ${sg(t, b)}.`]);
  const isA = (t, n, l) => `${cap(n)} ${sg(t, l)}.`;
  const so = (s) => pick(["Therefore, ", "So ", "Hence, "]) + (/^(The|Every|If|No|Some) /.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
  const FORMS = [
    { k: "chain", ok: 1, d: "chains two conditionals and applies them to one case", f: (t, x, a, b, c) => [U(t, a, b), U(t, b, c), isA(t, x, a), so(isA(t, x, c))] },
    { k: "mt", ok: 1, d: "applies a rule in the contrapositive: the required feature is missing, so the triggering one is too", f: (t, x, a, b) => [U(t, a, b), isA(t, x, neg(b)), so(isA(t, x, neg(a)))] },
    { k: "mt2", ok: 1, d: "chains two conditionals and applies the contrapositive to one case", f: (t, x, a, b, c) => [U(t, a, b), U(t, b, c), isA(t, x, neg(c)), so(isA(t, x, neg(a)))] },
    { k: "prob", ok: 1, d: "moves from what is true of most of a group to what is probably true of one member", f: (t, x, a, b) => [`Most ${t.p} that ${pl(t, a)} ${pl(t, b)}.`, isA(t, x, a), `So it is likely that ${x} ${sg(t, b)}.`] },
    { k: "disj", ok: 1, d: "eliminates one of two exhaustive options", f: (t, x, a, b) => [`Every ${t.n} either ${sg(t, a)} or ${sg(t, b)}.`, isA(t, x, neg(a)), so(isA(t, x, b))] },
    { k: "excl", ok: 1, d: "shows that one group falls within a second that excludes a third, so the first excludes the third", f: (t, x, a, b, c) => [`All ${t.p} that ${pl(t, a)} ${pl(t, b)}.`, `No ${t.p} that ${pl(t, b)} ${pl(t, c)}.`, so(`No ${t.p} that ${pl(t, a)} ${pl(t, c)}.`)] },
    { k: "ac", ok: 0, d: "treats a feature the rule makes necessary as if it were sufficient", f: (t, x, a, b) => [U(t, a, b), isA(t, x, b), so(isA(t, x, a))] },
    { k: "da", ok: 0, d: "assumes that failing the sufficient condition means failing the necessary one", f: (t, x, a, b) => [U(t, a, b), isA(t, x, neg(a)), so(isA(t, x, neg(b)))] },
    { k: "some", ok: 0, d: "assumes two \"some\" overlaps must share members", f: (t, x, a, b, c) => [`Some ${t.p} that ${pl(t, a)} ${pl(t, b)}.`, `Some ${t.p} that ${pl(t, b)} ${pl(t, c)}.`, so(`Some ${t.p} that ${pl(t, a)} ${pl(t, c)}.`)] },
    { k: "und", ok: 0, d: "concludes that one group is inside another just because both are inside a third", f: (t, x, a, b, c) => [`All ${t.p} that ${pl(t, a)} ${pl(t, b)}.`, `All ${t.p} that ${pl(t, c)} ${pl(t, b)}.`, so(`Every ${t.n} that ${sg(t, a)} ${sg(t, c)}.`)] },
    { k: "probrev", ok: 0, d: "reverses a \"most\" statement", f: (t, x, a, b) => [`Most ${t.p} that ${pl(t, a)} ${pl(t, b)}.`, isA(t, x, b), `So it is likely that ${x} ${sg(t, a)}.`] },
    { k: "two", ok: 0, d: "takes two features that one group always has and concludes that the first always comes with the second", f: (t, x, a, b, c) => [`All ${t.p} that ${pl(t, a)} ${pl(t, b)}.`, `All ${t.p} that ${pl(t, a)} ${pl(t, c)}.`, so(`Every ${t.n} that ${sg(t, b)} ${sg(t, c)}.`)] },
  ];
  function gParallel() {
    const F = pick(FORMS), others = sample(FORMS.filter((g) => g !== F), 4), tis = sample(TOPICS.map((_, i) => i), 6);
    const inst = (form, ti) => {
      const t = TOPICS[ti], ix = sample([0, 1, 2, 3, 4, 5, 6], 3), x = pick(t.names);
      const parts = form.f(t, x, L(ix[0]), L(ix[1]), L(ix[2])), last = parts.pop();
      return { s: [...(R() < 0.5 ? parts : shuffle(parts)), last].join(" "), k: ti + "." + ix.join("") };
    };
    const S = inst(F, tis[0]), C = inst(F, tis[1]), W = others.map((g, i) => inst(g, tis[i + 2]));
    return make(F.ok ? "Parallel reasoning" : "Parallel flaw", F.k + S.k, "par" + F.k + tis[0], S.s,
      F.ok ? "The pattern of reasoning in the argument above is most similar to that in which one of the following?"
        : "The flawed pattern of reasoning in the argument above is most similar to that in which one of the following?",
      C.s, W.map((w) => w.s), `The original ${F.d}. The right answer has the same structure, whatever order its premises come in. The others use different forms.`);
  }

  // ---------- 5. Principle application ----------
  // each condition: [as stated in the rule, met in a case, not met in a case]
  const PRIN = [
    { who: "A manager", act: "monitor an employee's email", ing: "monitoring", did: "monitored an employee's email", c: [["the employee has been told monitoring may occur", "had told the employee that monitoring might occur", "had never told the employee that monitoring might occur"], ["there is specific evidence of misconduct", "had specific evidence of misconduct", "had no evidence of misconduct"]], sc: ["at a shipping company", "at a credit union", "at a design studio", "at a hotel", "at a print shop", "at a film distributor"] },
    { who: "A journalist", act: "publish a private letter", ing: "publishing", did: "published a private letter", c: [["the letter bears on the conduct of a public office", "saw that the letter bore on the conduct of a public office", "saw that the letter had no bearing on any public office"], ["its author has been given a chance to respond", "had given the letter's author a chance to respond", "had not contacted the letter's author"]], sc: ["covering a port authority", "covering a county sheriff", "covering a school board", "covering a transit agency", "covering a water district", "covering a state auditor"] },
    { who: "A landlord", act: "enter a tenant's unit", ing: "entering", did: "entered a tenant's unit", c: [["the tenant has received a day's notice", "had given the tenant a day's notice", "had given the tenant no notice"], ["there is a repair to be made", "had a repair to make", "had no repair to make"]], sc: ["with one duplex", "with a downtown tower", "with a row house", "with a garden complex", "with a converted mill", "with two cottages"] },
    { who: "A museum", act: "sell a donated work", ing: "selling", did: "sold a donated work", c: [["the donor placed no restriction on the gift", "had received the work with no restriction from the donor", "had agreed to a donor restriction on the work"], ["the proceeds will be used to buy other art", "used the proceeds to buy other art", "used the proceeds to repair its roof"]], sc: ["in a college town", "in a former bank", "in a coastal city", "in a restored depot", "in a mountain village", "in a state capital"] },
    { who: "A coach", act: "bench a starting player", ing: "benching", did: "benched a starting player", c: [["the player has missed practice without excuse", "knew the player had missed practice without excuse", "knew the player had attended every practice"], ["the team was told of the attendance rule in advance", "had told the team of the attendance rule in advance", "had never told the team of the attendance rule"]], sc: ["of a rowing team", "of a volleyball team", "of a lacrosse team", "of a water polo team", "of a debate squad", "of a hockey team"] },
    { who: "A researcher", act: "exclude a data point", ing: "excluding", did: "excluded a data point", c: [["the instrument was malfunctioning when it was recorded", "had confirmed that the instrument was malfunctioning at the time", "had confirmed that the instrument was working at the time"], ["the exclusion is reported in the published results", "reported the exclusion in the published results", "left the exclusion out of the published results"]], sc: ["studying glaciers", "studying sleep", "studying bee colonies", "studying soil", "studying traffic noise", "studying tides"] },
    { who: "A teacher", act: "reopen a graded exam", ing: "reopening", did: "reopened a graded exam", c: [["a question was ambiguous", "found that a question was ambiguous", "found that every question was clear"], ["the same opportunity is given to the whole class", "gave the same opportunity to the whole class", "gave the opportunity to only one student"]], sc: ["of chemistry", "of Latin", "of economics", "of music theory", "of geography", "of statistics"] },
    { who: "A city", act: "remove a street tree", ing: "removing", did: "removed a street tree", c: [["an arborist has found the tree to be diseased", "had an arborist's finding that the tree was diseased", "had an arborist's finding that the tree was healthy"], ["nearby residents have been consulted", "had consulted nearby residents", "had not consulted nearby residents"]], sc: ["on a river", "near the border", "in the foothills", "on a peninsula", "in a farming valley", "on a lake"] },
    { who: "An editor", act: "change an author's title", ing: "changing the title", did: "changed an author's title", c: [["the original title is misleading", "judged correctly that the original title was misleading", "judged correctly that the original title was accurate"], ["the author has been told of the change before publication", "told the author of the change before publication", "told the author of the change only after publication"]], sc: ["of a poetry journal", "of a medical review", "of a travel magazine", "of a trade weekly", "of a history quarterly", "of a campus paper"] },
    { who: "A bank", act: "freeze a customer's account", ing: "freezing", did: "froze a customer's account", c: [["there have been transactions the customer did not authorize", "found transactions that the customer had not authorized", "found that the customer had authorized every transaction"], ["the customer is notified the same day", "notified the customer the same day", "notified the customer a week later"]], sc: ["with rural branches", "serving small businesses", "with no branches", "serving mostly students", "owned by its depositors", "founded last year"] },
    { who: "A library", act: "discard a book", ing: "discarding", did: "discarded a book", c: [["no one has borrowed the book in ten years", "knew that no one had borrowed the book in ten years", "knew that the book had been borrowed that month"], ["another library in the region holds a copy", "had confirmed that another library in the region held a copy", "had confirmed that no other library in the region held a copy"]], sc: ["in a small town", "at a seminary", "at a law school", "in a hospital", "on a naval base", "at a botanical garden"] },
  ];
  function gPrinciple() {
    const pi = ri(PRIN.length), P = PRIN[pi], suff = R() < 0.5, cs = R() < 0.5 ? P.c : [P.c[1], P.c[0]], scs = sample(P.sc, 5);
    const rule = suff
      ? `${P.who} is justified in ${gerund(P.act)} if ${cs[0][0]} and ${cs[1][0]}.`
      : `${P.who} is justified in ${gerund(P.act)} only if ${cs[0][0]} and ${cs[1][0]}.`;
    const kase = (sc, a, b, just) => {
      const f = [cs[0][a ? 1 : 2], cs[1][b ? 1 : 2]];
      return `${P.who} ${sc} ${P.did}. The ${P.who.split(" ")[1]} ${f[0]} ${a === b ? "and" : "but"} ${f[1]}. The action was ${just ? "" : "not "}justified.`;
    };
    // (a, b, verdict) triples: which are derivable from the rule?
    const one = R() < 0.5;
    const right = suff ? [1, 1, 1] : one ? [1, 0, 0] : [0, 1, 0];
    const pool = suff ? [[1, 0, 1], [0, 1, 1], [1, 0, 0], [0, 1, 0], [0, 0, 0], [0, 0, 1], [1, 1, 0]] : [[1, 1, 1], [1, 0, 1], [0, 1, 1], [0, 0, 1], [1, 1, 0]];
    const wrong = sample(pool, 4);
    if (suff ? !wrong.some((w) => !w[2]) : !wrong.some((w) => w[0] && w[1] && w[2])) return null;
    return make("Principle", pi + (suff ? "s" : "n" + one), "prin" + pi, "Principle: " + rule,
      "Which one of the following judgments most closely conforms to the principle above?",
      kase(scs[0], ...right), wrong.map((w, i) => kase(scs[i + 1], ...w)),
      suff ? "\"If\" makes the two conditions together enough to justify the action. So the rule can only deliver a verdict of \"justified,\" and only when both are met. It never tells you an action was unjustified."
        : "\"Only if\" makes both conditions necessary. So the rule can only deliver a verdict of \"not justified,\" when at least one is missing. Meeting both does not prove the action was justified.");
  }
  function gerund(a) {
    const [v, ...r] = a.split(" ");
    const g = { be: "being", bench: "benching" }[v] || (/e$/.test(v) ? v.slice(0, -1) + "ing" : v + "ing");
    return [g, ...r].join(" ");
  }

  // ---------- 6. Shares and totals ----------
  const NUM = [
    ["electric cars", "cars sold in Varna County", "cars sold there"], ["hardcovers", "books sold by Pell Street Books", "books it sold"], ["overnight stays", "visits to Calder Hospital", "visits"],
    ["night trains", "trains run by the Orland line", "trains it ran"], ["poetry submissions", "submissions to the Wren Review", "submissions"], ["jury trials", "trials held in Marsh County", "trials"],
    ["oat milk drinks", "drinks sold at Corner Cafe", "drinks"], ["solar installations", "building permits issued in Tamsin", "permits"], ["appeals", "cases filed in the Eighth District", "cases"],
    ["transfer students", "students admitted to Hale College", "students admitted"], ["freight flights", "flights out of Denby Airport", "flights"], ["documentaries", "films shown at the Rialto", "films shown"],
    ["pumpkins", "vegetables harvested at Low Farm", "vegetables harvested"], ["foreign visitors", "visitors to Fort Ansel", "visitors"], ["kayak rentals", "rentals at Pine Lake", "rentals"],
  ];
  const GROW = [["doubled", 2], ["tripled", 3], ["fell by half", 0.5], ["rose by 50 percent", 1.5], ["stayed the same", 1], ["quadrupled", 4], ["fell by 20 percent", 0.8], ["rose by 25 percent", 1.25]];
  function gNumbers() {
    const ni = ri(NUM.length), [x, tot, tshort] = NUM[ni], a = 5 * (2 + ri(14)), b = 5 * (2 + ri(14)), gi = ri(GROW.length), [gw, g] = GROW[gi];
    if (a === b) return null;
    const y = 2015 + ri(6), z = y + 2 + ri(4), X = [a, b * g], O = [100 - a, (100 - b) * g];
    const cmp = (p) => (Math.abs(p[1] - p[0]) < 1e-9 ? 0 : p[1] > p[0] ? 1 : -1), cx = cmp(X), co = cmp(O);
    const st = [
      [`The number of ${x} was greater in ${z} than in ${y}.`, cx === 1], [`The number of ${x} was smaller in ${z} than in ${y}.`, cx === -1],
      [`The number of ${x} was the same in ${z} as in ${y}.`, cx === 0],
      [`The number of ${tshort} other than ${x} was greater in ${z} than in ${y}.`, co === 1], [`The number of ${tshort} other than ${x} was smaller in ${z} than in ${y}.`, co === -1],
      [`The number of ${x} at least doubled from ${y} to ${z}.`, X[1] >= 2 * X[0]],
      [`In ${z}, ${x} outnumbered all other ${tshort} combined.`, b > 50],
      [`People were more interested in ${x} in ${z} than in ${y}.`, false], [`The number of ${x} will continue to change at the same rate after ${z}.`, false],
      [`The number of ${x} changed from ${y} to ${z} because of a change in cost.`, false],
    ];
    // the interesting cases: share and count move in different directions
    if (cx === Math.sign(b - a) && R() < 0.7) return null;
    const tr = st.slice(0, 7).filter((s) => s[1]), fa = st.filter((s) => !s[1]);
    const hot = tr.filter((s) => st.indexOf(s) < 5); const right = pick(hot), wrong = [];
    const lure = st[b > a ? 0 : 1]; if (!lure[1]) wrong.push(lure);
    for (const s of shuffle(fa)) if (wrong.length < 4 && !wrong.includes(s)) wrong.push(s);
    const fmt = (v) => +v.toFixed(1);
    return make("Numbers and percentages", [ni, a, b, gi, st.indexOf(right)].join(), "num" + ni,
      `In ${y}, ${x} made up ${a} percent of all ${tot}. In ${z}, they made up ${b} percent. Over the same period, the total number of ${tshort} ${gw}.`,
      "If the statements above are true, which one of the following must also be true?", right[0], wrong.map((s) => s[0]),
      `Pick an easy total. If there were 100 in ${y}, there were ${fmt(100 * g)} in ${z}. On that scale, ${x} go from ${a} to ${fmt(X[1])}, and everything else goes from ${100 - a} to ${fmt(O[1])}. A percentage alone never settles the count; you need the total.`);
  }

  // ---------- 7. Flaw ----------
  const CLAIMS = [
    ["the new bus lanes will shorten commutes", "the new bus lanes will not shorten commutes"], ["the old cannery is structurally sound", "the old cannery is not structurally sound"],
    ["the reservoir will be full by spring", "the reservoir will not be full by spring"], ["the disputed portrait is authentic", "the disputed portrait is not authentic"],
    ["the merger will lower shipping prices", "the merger will not lower shipping prices"], ["longer recess improves test scores", "longer recess does not improve test scores"],
    ["the comet will be visible without a telescope", "the comet will not be visible without a telescope"], ["the proposed stadium will pay for itself", "the proposed stadium will not pay for itself"],
    ["the harbor cleanup has succeeded", "the harbor cleanup has not succeeded"], ["the ancient road reached the sea", "the ancient road did not reach the sea"],
    ["remote hearings are as fair as those held in person", "remote hearings are not as fair as those held in person"], ["the new zoning code will increase housing", "the new zoning code will not increase housing"],
    ["wolves are returning to the northern forest", "wolves are not returning to the northern forest"], ["the town's water is safe to drink", "the town's water is not safe to drink"],
    ["a four-day week would raise productivity", "a four-day week would not raise productivity"], ["the poem was written by a single author", "the poem was not written by a single author"],
    ["the bridge can carry heavier trucks", "the bridge cannot carry heavier trucks"], ["the curfew reduces traffic accidents", "the curfew does not reduce traffic accidents"],
    ["the island was once inhabited", "the island was never inhabited"], ["the tax credit helps small farms", "the tax credit does not help small farms"],
    ["the vaccine storage units are reliable", "the vaccine storage units are not reliable"], ["the orchestra will remain solvent", "the orchestra will not remain solvent"],
    ["the lighthouse should be moved inland", "the lighthouse should not be moved inland"], ["the new grading policy is fairer", "the new grading policy is not fairer"],
    ["the drought was predictable", "the drought was not predictable"], ["the witness misread the clock", "the witness did not misread the clock"],
    ["the tunnel will be finished on time", "the tunnel will not be finished on time"], ["night classes would attract more students", "night classes would not attract more students"],
  ];
  const WHO = ["Councilor Adeyemi", "Dr. Lindqvist", "Ms. Barros", "Professor Hsu", "Mr. Tolliver", "Commissioner Reyes", "Dr. Nakamura", "Ms. Okonkwo", "Mr. Petrov", "Judge Farrow"];
  const FLAWS = [
    { k: "adhom", x: ["tuq"], s: (p, c, n) => `${p} argues that ${c}. But ${p} ${pick(["is paid by a company with a stake in the outcome", "would profit personally if people believed this", "has a well-known grudge against those who say otherwise", "is running for office and needs the publicity"])}. We should conclude, then, that ${n}.`, a: ["rejects a claim because of the motives of the person making it", "attacks the source of a claim instead of addressing the evidence for it"], w: "A person's motives can be a reason for caution. They are not evidence that the claim is false." },
    { k: "absence", x: ["falfal", "poss"], s: (p, c, n) => `${p} has long maintained that ${c}. Yet in all this time ${p} has not managed to prove it. It is therefore clear that ${n}.`, a: ["treats a failure to prove a claim as proof that the claim is false", "infers that a claim is false merely because it has not been shown to be true"], w: "Unproven is not the same as disproven." },
    { k: "pop", x: ["auth"], s: (p, c) => `A careful survey of residents found that a large majority believe that ${c}. ${pick(["That many people would not all be mistaken", "Public agreement on this point has only grown"])}. So ${c}.`, a: ["takes the fact that a claim is widely believed as evidence that it is true", "relies on popular opinion about a matter that popular opinion does not settle"], w: "What most people believe and what is true are separate questions." },
    { k: "auth", x: ["pop"], s: (p, c) => `${pick(["The celebrated novelist Ines Calder", "The champion sprinter Dov Marsh", "The award-winning chef Lena Ruiz", "The beloved actor Tom Aldous"])} has stated publicly that ${c}. Few people are more accomplished or more respected. So we can be confident that ${c}.`, a: ["relies on the word of someone whose expertise is not shown to be relevant", "treats achievement in one field as authority in an unrelated one"], w: "Being accomplished at something else gives no special knowledge of this matter." },
    { k: "circ", x: [], s: (p, c) => `Some people doubt that ${c}. But those people are wrong, since anyone who holds the correct view of the matter accepts that ${c}. Thus, there is no doubt that ${c}.`, a: ["presupposes the truth of what it sets out to establish", "offers as support a claim that already assumes the conclusion"], w: "Calling it \"the correct view\" already assumes the claim is true, which is the thing to be shown." },
    { k: "falfal", x: ["absence"], s: (p, c, n) => `${p} defends the view that ${c} by citing a single report. That report, it turns out, contains ${pick(["serious arithmetic errors", "several misquoted sources", "figures copied from the wrong year"])}. It follows that ${n}.`, a: ["concludes that a claim is false on the grounds that one argument for it is defective", "takes the weakness of the support offered for a position to refute that position"], w: "A bad argument for a claim leaves the claim unsupported by that argument. It does not make it false." },
    { k: "samp", x: ["pop"], s: (p, c) => `Do most people in the region think that ${c}? ${p} put the question to everyone who attended ${pick(["a rally organized by supporters of that view", "a dinner honoring the view's leading defender", "a meeting of a club founded to promote that view"])}, and nearly all said yes. So most people in the region think that ${c}.`, a: ["draws a conclusion about a population from a sample likely to be unrepresentative of it", "generalizes from a group selected in a way that favors one response"], w: "People at that event were already inclined to agree, so they tell us little about the region." },
    { k: "poss", x: ["absence"], s: (p, c) => `${p} has reviewed the available evidence and reports that nothing in it rules out the view that ${c}. Since the view is entirely consistent with everything we know, we can be certain that ${c}.`, a: ["treats the fact that a claim could be true as establishing that it is true", "moves from a claim's not having been ruled out to its being certain"], w: "Consistent with the evidence means possible. It does not mean proven." },
    { k: "tuq", x: ["adhom"], s: (p, c, n) => `${p} now insists that ${c}. But only two years ago ${p} was telling audiences exactly the opposite. So we can safely conclude that ${n}.`, a: ["rejects a claim because the person making it once held a contrary view", "takes a person's change of position to show that the new position is false"], w: "People change their minds, sometimes for good reasons. The earlier view does not refute the later one." },
  ];
  const NEVER = ["confuses a condition necessary for a result with one sufficient for it", "infers that one event caused another merely because it came first", "assumes that what is true of each part of a thing must be true of the whole", "overlooks the difference between a percentage and an absolute number", "uses a key term in two different senses", "treats two options as the only ones available when others exist", "assumes that what has been true in the past will remain true"];
  function gFlaw() {
    const F = pick(FLAWS), ci = ri(CLAIMS.length), [c, n] = CLAIMS[ci], p = pick(WHO);
    const w = [...sample(FLAWS.filter((f) => f !== F && !F.x.includes(f.k) && !f.x.includes(F.k)), 2).map((f) => pick(f.a)), ...sample(NEVER, 2)];
    return make("Flaw", F.k + ci, "flaw" + ci, F.s(p, c, n), "The reasoning in the argument above is flawed because the argument", pick(F.a) + ".", w.map((s) => s + "."), F.w);
  }

  // ---------- 8. Ordering games ----------
  const GAMES = [
    ["speakers", "speak at a conference, one at a time", ["Farid", "Gwen", "Hugo", "Ines", "Jorge", "Kira"], "speaks"], ["depositions", "are taken in a single day, one after another", ["the Lopez deposition", "the Moss deposition", "the Nair deposition", "the Ortiz deposition", "the Park deposition", "the Quinn deposition"], "is taken"],
    ["films", "are screened at a festival, one at a time", ["Argo Bay", "Blue Hour", "Cinder", "Driftwood", "Elegy", "Foxglove"], "is screened"], ["runners", "finish a race with no ties", ["Sato", "Tran", "Ueda", "Vance", "Webb", "Yates"], "finishes"],
    ["songs", "are recorded in one session, one at a time", ["Ransom", "Silt", "Tinder", "Umbra", "Velvet", "Wick"], "is recorded"], ["witnesses", "testify in a trial, one at a time", ["Abel", "Bianca", "Cyrus", "Dalia", "Emeka", "Fern"], "testifies"],
    ["trains", "leave a station, one at a time", ["the Amber", "the Bronze", "the Copper", "the Denim", "the Ebony", "the Flint"], "leaves"], ["paintings", "are auctioned, one at a time", ["Harvest", "Icarus", "Jubilee", "Kestrel", "Lantern", "Meridian"], "is auctioned"],
  ];
  const ORD = ["first", "second", "third", "fourth", "fifth", "sixth"];
  const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  const PERM = { 5: perms([0, 1, 2, 3, 4]), 6: perms([0, 1, 2, 3, 4, 5]) };
  function gGame() {
    const gi = ri(GAMES.length), [noun, verb, all, v] = GAMES[gi], n = 5 + ri(2), who = sample(all, n), at = (p, i) => p.indexOf(i);
    const N = (i) => cap(who[i]), M = (i) => who[i];
    const mk = () => {
      const [a, b, c] = sample([...Array(n).keys()], 3), k = ri(n);
      return pick([
        { k: `b${a}${b}`, t: `${N(a)} ${v} at some time before ${M(b)}.`, f: (p) => at(p, a) < at(p, b) }, { k: `b${a}${b}`, t: `${N(a)} ${v} at some time before ${M(b)}.`, f: (p) => at(p, a) < at(p, b) },
        { k: `n${a}${b}`, t: `${N(a)} ${v} immediately before ${M(b)}.`, f: (p) => at(p, a) + 1 === at(p, b) },
        { k: `x${a}${k}`, t: `${N(a)} is not ${ORD[k]}.`, f: (p) => at(p, a) !== k },
        { k: `e${a}${b}`, t: `${N(a)} is either first or last.`, f: (p) => at(p, a) === 0 || at(p, a) === n - 1 },
        { k: `g${a}${b}`, t: `Exactly one of the others comes between ${M(a)} and ${M(b)}.`, f: (p) => Math.abs(at(p, a) - at(p, b)) === 2 },
        { k: `t${a}${b}${c}`, t: `${N(a)} ${v} before both ${M(b)} and ${M(c)}.`, f: (p) => at(p, a) < at(p, b) && at(p, a) < at(p, c) },
      ]);
    };
    const rules = []; let S = PERM[n];
    for (let i = 0; i < 40 && rules.length < 4; i++) {
      const r = mk(); if (rules.some((q) => q.k === r.k)) continue;
      const T = S.filter(r.f); if (T.length >= 3 && T.length < S.length * 0.8) { rules.push(r); S = T; }
    }
    if (rules.length < 3 || S.length > 40) return null;
    const intro = `${["", "", "", "", "", "Five", "Six"][n]} ${noun} (${who.join(", ")}) ${verb}, in an order that meets these conditions:\n` + rules.map((r) => "• " + r.t).join("\n");
    const say = (p) => p.map(N).join(", "), key0 = gi + "n" + n + who.map((w) => all.indexOf(w)).join("") + rules.map((r) => r.k).sort().join();
    const mode = pick(["accept", "must", "could", "cannot"]);
    if (mode === "accept") {
      const right = pick(S), wrong = [];
      for (const r of [...rules, ...rules]) { // each wrong answer breaks a rule
        const c = pick(PERM[n].filter((p) => !r.f(p) && rules.filter((q) => !q.f(p)).length === 1)) || null;
        if (c && wrong.length < 4 && !wrong.some((w) => say(w) === say(c))) wrong.push(c);
      }
      if (wrong.length < 4) return null;
      return make("Logic game", key0 + "A" + right.join(""), "gameA" + gi, intro, "Which one of the following could be the order, from first to last?", say(right), wrong.map(say),
        "Take the rules one at a time and cross off any order that breaks one. " + wrong.map((w) => `"${say(w)}" breaks: ${rules.find((r) => !r.f(w)).t}`).join(" "));
    }
    let T = S, iff = "", ik = "";
    if (R() < 0.6) {
      const a = ri(n), k = ri(n), Z = S.filter((p) => p[k] === a);
      if (Z.length >= 2 && Z.length < S.length) { T = Z; iff = `If ${M(a)} is ${ORD[k]}, then `; ik = `if${a}${k}`; }
    }
    const st = [];
    for (let a = 0; a < n; a++) { for (let k = 0; k < n; k++) st.push({ k: `p${a}${k}`, t: `${N(a)} is ${ORD[k]}.`, f: (p) => p[k] === a }); for (let b = 0; b < n; b++) if (a !== b) st.push({ k: `b${a}${b}`, t: `${N(a)} ${v} at some time before ${M(b)}.`, f: (p) => at(p, a) < at(p, b) }); }
    const cnt = (s) => T.filter(s.f).length, trivially = (s) => rules.some((r) => PERM[n].filter(r.f).every(s.f)) || (ik && PERM[n].filter((p) => p[+ik[3]] === +ik[2]).every(s.f));
    const never = st.filter((s) => cnt(s) === 0), always = st.filter((s) => cnt(s) === T.length && !trivially(s)), may = st.filter((s) => cnt(s) > 0), maybe = may.filter((s) => cnt(s) < T.length), notAll = st.filter((s) => cnt(s) < T.length);
    const show = (l) => l.map((p) => say(p)).join("; ");
    const tail = T.length <= 4 ? ` The only orders that work are: ${show(T)}.` : ` For example, these both work: ${show(sample(T, 2))}.`;
    const Qs = {
      must: [always, [...sample(maybe, 3), ...shuffle(notAll)], "which one of the following must be true?", "holds in every order the rules allow, and each other choice fails in at least one."],
      could: [maybe, shuffle(never), "which one of the following could be true?", "holds in at least one allowed order, and each other choice holds in none."],
      cannot: [never, shuffle(may), "which one of the following CANNOT be true?", "holds in no allowed order, and each other choice holds in at least one."],
    }[mode];
    if (!Qs[0].length) return null;
    const right = pick(Qs[0]), wrong = [];
    for (const s of Qs[1]) if (wrong.length < 4 && !wrong.includes(s) && s !== right) wrong.push(s);
    if (wrong.length < 4) return null;
    return make("Logic game", key0 + ik + mode + right.k, "game" + mode + gi, intro, iff ? iff + Qs[2] : cap(Qs[2]), right.t, wrong.map((s) => s.t), `"${right.t.slice(0, -1)}" ${Qs[3]}${tail}`);
  }

  // ---------- picking the next question ----------
  const GENS = {
    written: { label: "Hand-written LR and short reading passages", w: 32 },
    inference: { label: "Must be true (conditional logic)", w: 11, g: gInference }, sufficient: { label: "Sufficient assumption", w: 11, g: gSufficient },
    quant: { label: "Some / most / all", w: 9, g: gQuant }, parallel: { label: "Parallel reasoning", w: 11, g: gParallel }, flaw: { label: "Flaw", w: 11, g: gFlaw },
    principle: { label: "Principle", w: 6, g: gPrinciple }, numbers: { label: "Numbers and percentages", w: 6, g: gNumbers }, game: { label: "Logic games (no longer on the LSAT)", w: 8, g: gGame },
  };

  function fromBank(seen) {
    const left = (root.LSAT_BANK || []).map((b, i) => ({ b, id: hash("bank|" + b.s.slice(0, 80)) })).filter((x) => !seen[x.id]);
    if (!left.length) return null;
    const { b, id } = pick(left), q = make(b.t, "", "", b.s, b.q, b.r, b.w, b.e);
    q.id = id; q.near = "bank" + b.t; return q;
  }

  /* hist = {seen: {id: 1}, near: {key: timesUsed}, last: [recent kinds]}
   * Never returns a question whose id is in hist.seen. Among unseen candidates it
   * takes the one whose topic and format have come up least. */
  function next(hist, enabled) {
    let kinds = Object.keys(GENS).filter((k) => !enabled || enabled[k] !== false);
    if (!kinds.length) kinds = Object.keys(GENS);
    const last = hist.last || [], fresh = kinds.filter((k) => k !== last[last.length - 1]);
    const tried = new Set();
    for (let round = 0; round < 60; round++) {
      let poolK = (fresh.length ? fresh : kinds).filter((k) => !tried.has(k)); if (!poolK.length) poolK = kinds;
      let x = R() * poolK.reduce((s, k) => s + GENS[k].w, 0), kind = poolK[poolK.length - 1];
      for (const k of poolK) if ((x -= GENS[k].w) < 0) { kind = k; break; }
      let best = null, score = Infinity;
      if (kind === "written") best = fromBank(hist.seen);
      else for (let i = 0, got = 0; i < 400 && got < 8; i++) {
        const q = GENS[kind].g(); if (!q || hist.seen[q.id] || new Set(q.opts).size < 5) continue;
        got++; const s = hist.near[q.near] || 0; if (s < score) { best = q; score = s; } if (!s) break;
      }
      if (best) { best.kind = kind; return best; }
      tried.add(kind);
    }
    return null;
  }

  root.LSAT = { next, hash, GENS, kinds: Object.fromEntries(Object.entries(GENS).map(([k, g]) => [k, g.label])) };
})(typeof globalThis !== "undefined" ? globalThis : this);
