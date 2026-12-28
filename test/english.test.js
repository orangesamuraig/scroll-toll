// Second opinion on the answer keys: re-reads the finished English from scratch and
// re-solves it, sharing no logic with the generator. node test/english.test.js
require("../src/bank.js"); require("../src/engine.js");
const VERBS = new Map(); // turn "does not have X" / "has X" into [feature, true/false]
const lit = (s) => { s = s.trim(); let m;
  if ((m = s.match(/^is not (.*)/))) return ["is " + m[1], false];
  if ((m = s.match(/^does not (\S+)(.*)/))) { const v = m[1] === "have" ? "has" : /[^aeiou]y$/.test(m[1]) ? m[1].slice(0, -1) + "ies" : /(s|sh|ch|x|o)$/.test(m[1]) ? m[1] + "es" : m[1] + "s"; return [v + m[2], false]; }
  return [s, true]; };
const not = ([f, v]) => [f, !v];
const V = "(?:is|does not|has|[a-z]+s)";
function rule(s, noun) { let m; const a = "An? " + noun + " ";
  if ((m = s.match(RegExp(`^If an? ${noun} (.*), then it (.*)$`)))) return [lit(m[1]), lit(m[2])];
  if ((m = s.match(RegExp(`^${a}(.*) only if it (.*)$`)))) return [lit(m[1]), lit(m[2])];
  if ((m = s.match(RegExp(`^${a}(.*) unless it (.*)$`)))) return [not(lit(m[2])), lit(m[1])];
  if ((m = s.match(RegExp(`^(Every|Any|No) ${noun} that (.*)$`)))) {
    const body = m[2]; for (const f of FEATS) for (const p of [f, NEG[f]]) if (body.startsWith(p + " ")) { const r = body.slice(p.length + 1); if (ALL.has(r)) return [lit(p), m[1] === "No" ? not(lit(r)) : lit(r)]; } }
  return null; }
let FEATS = [], NEG = {}, ALL = new Set();
const fs = require("fs"), src = fs.readFileSync(__dirname + "/../src/engine.js", "utf8"), topics = {};
for (const m of src.matchAll(/\{ n: "([^"]+)", p: "[^"]+", names: (\[.*?\]), v: (\[.*?\]) \}/g)) topics[m[1]] = { names: JSON.parse(m[2]), v: JSON.parse(m[3]) };
const sing = (b) => { const [v, ...r] = b.split(" "); const t = r.join(" "); if (v === "be") return ["is " + t, "is not " + t]; return [lit("does not " + b)[0], "does not " + b]; };
const sents = (t) => t.split(/(?<=\.) (?=[A-Z])/).map((s) => s.replace(/\.$/, ""));
function solve(q) {
  let noun; for (const n in topics) if (RegExp(`\\b${n}\\b`, "i").test(q.stim) && topics[n].v.map(sing).filter(([a, b]) => q.stim.includes(a) || q.stim.includes(b)).length >= 3) noun = n;
  const T = topics[noun]; FEATS = T.v.map((b) => sing(b)[0]); NEG = Object.fromEntries(T.v.map((b) => sing(b))); ALL = new Set([...FEATS, ...Object.values(NEG)]);
  const parse = (s) => { s = s.replace(/^(Therefore, |It follows that |So )/, ""); s = s[0].toUpperCase() + s.slice(1);
    const r = rule(s, noun); if (r) return r;
    for (const n of T.names) { const N = n[0].toUpperCase() + n.slice(1); if (s.startsWith(N)) return [null, lit(s.slice(N.length).replace(RegExp(`^, an? ${noun},`), "").trim())]; }
    throw Error("unparsed: " + s); };
  const text = q.stim.replace("Rye & Co. ", "Rye & Co ").replace("Rye & Co.,", "Rye & Co,"); if (T.names.includes("Rye & Co.")) T.names = T.names.map((n) => n.replace("Co.", "Co"));
  const P = sents(text).map(parse), O = q.opts.map((o) => parse(sents(o.replace("Rye & Co. ", "Rye & Co "))[0]));
  const hold = (w, [a, b]) => (a && w[a[0]] !== a[1]) || w[b[0]] === b[1];
  const worlds = []; for (let k = 0; k < 128; k++) worlds.push(Object.fromEntries(FEATS.map((f, i) => [f, !!((k >> i) & 1)])));
  const follows = (ps, c) => worlds.filter((w) => ps.every((p) => hold(w, p))).every((w) => hold(w, c));
  if (q.kind === "sufficient") { const c = P.pop(); return O.map((o) => follows([...P, o], c)); }
  if (/EXCEPT/.test(q.stem)) return O.map((o) => follows(P, [null, not(o[1])]));
  return O.map((o) => follows(P, o));
}
const count = {}; let tries = 0;
for (const kind of ["inference", "sufficient"]) for (let i = 0; i < 4000; ) { const q = LSAT.GENS[kind].g(); if (!q) continue; i++; q.kind = kind;
  const ok = solve(q); if (ok.filter(Boolean).length !== 1 || !ok[q.answer]) { console.error(q, ok); process.exit(1); } count[kind] = i; }

// games: re-read the rules and list the orders again
const ORD = ["first", "second", "third", "fourth", "fifth", "sixth"], perm = (a) => (a.length ? a.flatMap((x) => perm(a.filter((y) => y !== x)).map((p) => [x, ...p])) : [[]]);
for (let i = 0; i < 2000; ) { const q = LSAT.GENS.game.g(); if (!q) continue; i++;
  const names = q.stim.match(/\((.*?)\)/)[1].split(", "), find = (s) => names.filter((n) => s.toLowerCase().includes(n.toLowerCase())).sort((a, b) => s.toLowerCase().indexOf(a.toLowerCase()) - s.toLowerCase().indexOf(b.toLowerCase()));
  const test = (s) => { const [a, b, c] = find(s), at = (p, x) => p.indexOf(x), k = ORD.findIndex((o) => RegExp(`\\b${o}\\b`).test(s));
    if (/Exactly one/.test(s)) return (p) => Math.abs(at(p, a) - at(p, b)) === 2; if (/either first or last/.test(s)) return (p) => [0, p.length - 1].includes(at(p, a));
    if (/before both/.test(s)) return (p) => at(p, a) < Math.min(at(p, b), at(p, c)); if (/immediately before/.test(s)) return (p) => at(p, b) - at(p, a) === 1;
    if (/some time before/.test(s)) return (p) => at(p, a) < at(p, b); if (/is not/.test(s)) return (p) => at(p, a) !== k; if (k >= 0) return (p) => at(p, a) === k; throw Error("unparsed rule " + s); };
  let S = perm(names); for (const l of q.stim.split("\n").slice(1)) S = S.filter(test(l)); const m = q.stem.match(/^If (.*?), then/); if (m) S = S.filter(test(m[1]));
  const ok = q.opts.map((o) => { if (/could be the order/.test(q.stem)) return S.some((p) => p.join(", ").toLowerCase() === o.toLowerCase()); const n = S.filter(test(o)).length; return /must/.test(q.stem) ? n === S.length : /CANNOT/.test(q.stem) ? n === 0 : n > 0; });
  if (!S.length || ok.filter(Boolean).length !== 1 || !ok[q.answer]) { console.error(q, ok); process.exit(1); } count.game = i; }
console.log("answer keys confirmed from the English:", count);
