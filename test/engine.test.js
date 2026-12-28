// node test/engine.test.js [draws]   checks that a long run never repeats and is well formed
require("../src/bank.js"); require("../src/engine.js");
const N = +process.argv[2] || 3000, h = { seen: {}, near: {}, last: [] }, texts = new Set(), kinds = {}, pos = [0,0,0,0,0];
let slow = 0, longest = 0; const t0 = Date.now();
for (const b of LSAT_BANK) if (new Set([b.r, ...b.w]).size !== 5 || !b.t || !b.s || !b.q || !b.e) throw Error("bad bank entry: " + b.s);
for (let i = 0; i < N; i++) {
  const t = Date.now(), q = LSAT.next(h); slow = Math.max(slow, Date.now() - t);
  if (!q) throw Error("ran out at " + i);
  if (h.seen[q.id]) throw Error("repeat id " + q.id);
  const tx = q.stim + q.stem + q.opts.slice().sort().join(); if (texts.has(tx)) throw Error("repeat text"); texts.add(tx);
  if (q.opts.length !== 5 || new Set(q.opts).size !== 5 || q.answer < 0) throw Error("bad options " + JSON.stringify(q));
  if (/\b(undefined|NaN|null)\b/.test(JSON.stringify(q))) throw Error("bad text " + JSON.stringify(q));
  pos[q.answer]++; h.seen[q.id] = 1; h.near[q.near] = (h.near[q.near] || 0) + 1; h.last = [...h.last, q.kind].slice(-3); kinds[q.kind] = (kinds[q.kind] || 0) + 1;
}
console.log(`${N} questions, no repeats. slowest ${slow} ms, total ${Date.now() - t0} ms`, kinds, "answer positions", pos, "written", LSAT_BANK.length);
