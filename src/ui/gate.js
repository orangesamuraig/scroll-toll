"use strict";
const $ = (id) => document.getElementById(id), send = (m) => browser.runtime.sendMessage(m);
const framed = window.top !== window;
let gate = null, busy = false, leaving = 0;
document.documentElement.classList.toggle("framed", framed);

// Which animation plays: enter, next, ok, no, exit. See gate.css.
function play(state) {
  const b = document.body; delete b.dataset.play; void b.offsetWidth; b.dataset.play = state;
}
function leave() { // roll up, lift the arm, then either vanish with the cover or show the tab's idle screen
  play("exit"); clearTimeout(leaving);
  leaving = setTimeout(() => { $("main").hidden = true; $("empty").hidden = framed; }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 640);
}

function render(g) {
  const was = gate; gate = g;
  if (!g) { if (was) leave(); else { $("main").hidden = true; $("empty").hidden = framed; } return; }
  clearTimeout(leaving); $("main").hidden = false; $("empty").hidden = true;
  const { q, result: r } = g, same = was && was.q.id === q.id;
  play(same ? (r ? (r.ok ? "ok" : "no") : "") : was ? "next" : "enter");
  $("main").className = r ? (r.ok ? "passed" : "held") : "";
  $("type").textContent = q.type; $("stim").textContent = q.stim; $("stem").textContent = q.stem;
  $("opts").replaceChildren(...q.opts.map((text, i) => {
    const l = document.createElement("label"), inp = document.createElement("input"), b = document.createElement("b"), s = document.createElement("span");
    l.style.setProperty("--i", i);
    l.className = "opt" + (r ? (i === q.answer ? " right" : i === r.choice ? " miss" : "") : "");
    inp.type = "radio"; inp.name = "a"; inp.value = i; inp.disabled = !!r;
    b.textContent = "ABCDE"[i]; s.textContent = text; l.append(inp, b, s); return l;
  }));
  document.body.classList.toggle("done", !!r);
  $("result").hidden = !r; $("go").textContent = "Submit"; $("go").disabled = true; $("hint").textContent = "Or press A to E, then Enter";
  if (r) {
    $("mark").setAttribute("d", r.ok ? "M4 13l5 5L20 6" : "M6 6l12 12M18 6L6 18");
    $("result").className = r.ok ? "ok" : "no";
    $("verdict").textContent = r.ok ? "Correct" : `Not quite. The answer is ${"ABCDE"[q.answer]}.`;
    $("why").textContent = q.why;
    $("go").textContent = r.again ? "Next question" : framed ? "Keep browsing" : "Finish";
    document.querySelector("footer").scrollIntoView({ block: "nearest" });
  } else $("panel").scrollTop = 0;
  tick();
}
function tick() {
  if (!gate) return;
  const r = gate.result;
  if (r) {
    const left = Math.ceil((r.until - Date.now()) / 1000), why = r.guess ? "That was too quick to count, so there's another one." : r.again ? "You need one right answer to continue." : "";
    $("go").disabled = left > 0; $("clock").textContent = "";
    $("hint").textContent = left > 0 ? `${why} Read this over: ${left}s`.trim() : why;
  } else {
    const s = Math.min(Math.floor((Date.now() - gate.at) / 1000), 5999);
    $("clock").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
}
setInterval(tick, 500);

$("opts").addEventListener("change", () => { $("go").disabled = false; });
async function act(m) { if (busy) return; busy = true; try { render(await send(m)); } finally { busy = false; } }
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!gate || $("go").disabled) return;
  if (gate.result) return act({ t: "done", id: gate.q.id });
  const c = document.querySelector("input:checked"); if (c) act({ t: "answer", id: gate.q.id, choice: +c.value });
});
$("more").addEventListener("click", () => act({ t: "practice" }));
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !gate) return;
  const i = "abcde".indexOf(e.key.toLowerCase());
  if (e.key.length === 1 && i >= 0 && !gate.result) { const inp = document.querySelectorAll("#opts input")[i]; inp.checked = true; inp.focus(); $("go").disabled = false; }
  else if (e.key === "Enter" && e.target.tagName !== "BUTTON") { e.preventDefault(); $("form").requestSubmit(); }
});
// another tab may answer it first
browser.storage.onChanged.addListener((c) => {
  if (!c.gate || busy) return;
  const n = c.gate.newValue || null;
  if ((n && n.q.id) !== (gate && gate.q.id) || (n && n.result && !gate.result)) render(n);
});
browser.storage.local.get("gate").then(async ({ gate: g }) => render(g || (framed ? null : await send({ t: "practice" }))));
