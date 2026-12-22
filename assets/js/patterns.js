/* Patterns: a draggable web of pictures tied together by hand-drawn
   "reminds me of" threads. Positions you drag to are remembered in this browser. */
import { load, esc, src } from "./common.js";

const NS = "http://www.w3.org/2000/svg";
const W = 150, H = 150; // node frame size
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
};
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export async function mountPatterns(host) {
  const data = await load("patterns");
  const items = data.items || [];
  const byId = new Map(items.map((it) => [it.id, it]));
  const threads = (data.threads || []).filter((t) => byId.has(t.from) && byId.has(t.to));
  host.innerHTML = `
    ${data.intro ? `<p class="intro muted">${esc(data.intro)}</p>` : ""}
    <div class="toolbar"><button class="primary" id="wander">✶ Wander</button><button id="shuffle">Untangle</button><span class="label">drag pictures · drag background to pan · pinch or ctrl/⌘-scroll to zoom</span></div>
    <div id="web-wrap">
      <svg id="web" aria-label="A web of connected pattern pictures"><g id="pw"><g id="threads"></g><g id="notes"></g><g id="nodes"></g></g></svg>
      <div class="web-caption" id="cap" aria-live="polite"></div>
    </div>`;

  const svg = document.getElementById("web"), pw = document.getElementById("pw");
  const gT = document.getElementById("threads"), gNotes = document.getElementById("notes"), gN = document.getElementById("nodes");
  const cap = document.getElementById("cap");
  const STORE = "patterns:pos:v1";
  const saved = JSON.parse(localStorage.getItem(STORE) || "{}");

  // ---- layout: saved positions, else a quick force-directed settle ----
  const pos = new Map();
  function layout(fresh) {
    const n = items.length, R = 140 + n * 28;
    items.forEach((it, i) => {
      const s = !fresh && saved[it.id];
      pos.set(it.id, s ? { ...s } : { x: Math.cos((i / n) * Math.PI * 2) * R, y: Math.sin((i / n) * Math.PI * 2) * R * 0.7 });
    });
    if (!fresh && items.every((it) => saved[it.id])) return;
    for (let step = 0; step < 300; step++) {
      const f = new Map(items.map((it) => [it.id, { x: 0, y: 0 }]));
      for (const a of items) for (const b of items) {
        if (a === b) continue;
        const p = pos.get(a.id), q = pos.get(b.id);
        let dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
        const rep = 220000 / (d * d);
        f.get(a.id).x += (dx / d) * rep; f.get(a.id).y += (dy / d) * rep;
      }
      for (const t of threads) {
        const p = pos.get(t.from), q = pos.get(t.to);
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, k = (d - 340) * 0.05;
        f.get(t.from).x += (dx / d) * k; f.get(t.from).y += (dy / d) * k;
        f.get(t.to).x -= (dx / d) * k; f.get(t.to).y -= (dy / d) * k;
      }
      for (const it of items) { const p = pos.get(it.id), v = f.get(it.id); p.x += Math.max(-20, Math.min(20, v.x)); p.y += Math.max(-20, Math.min(20, v.y)); p.x *= 0.995; p.y *= 0.995; }
    }
  }
  layout(false);

  // ---- nodes ----
  const nodeEls = new Map();
  items.forEach((it, i) => {
    const g = el("g", { class: "pnode", tabindex: 0, role: "button", "aria-label": it.title || "picture" }, gN);
    const tilt = (rng(i + 3)() - 0.5) * 6;
    const inner = el("g", { transform: `rotate(${tilt})` }, g);
    el("rect", { class: "frame", x: -W / 2 - 6, y: -H / 2 - 6, width: W + 12, height: H + 30 }, inner);
    const pic = it.image || it.remote_image;
    if (pic) el("image", { href: src(pic), x: -W / 2, y: -H / 2, width: W, height: H, preserveAspectRatio: "xMidYMid slice" }, inner);
    else {
      el("rect", { class: "ph-fill", x: -W / 2, y: -H / 2, width: W, height: H }, inner);
      const t = el("text", { x: 0, y: 4, "text-anchor": "middle", fill: "var(--ink-soft)" }, inner); t.textContent = "image pending";
    }
    const label = el("text", { x: -W / 2, y: H / 2 + 16 }, inner);
    label.textContent = (it.title || "").length > 24 ? it.title.slice(0, 23) + "…" : it.title || "";
    nodeEls.set(it.id, g);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter") open(it); });
  });

  // ---- threads (each drawn twice, slightly off, for a pencil feel) ----
  const threadEls = threads.map((t, i) => {
    const color = t.color || "var(--ink-soft)";
    const a = el("path", { class: "thread", stroke: color }, gT);
    const b = el("path", { class: "thread", stroke: color, opacity: 0.35, "stroke-width": 1 }, gT);
    const hit = el("path", { class: "thread-hit" }, gT);
    const note = t.note ? el("text", { class: "thread-note", "text-anchor": "middle" }, gNotes) : null;
    if (note) note.textContent = t.note;
    hit.addEventListener("pointerenter", () => { light([t.from, t.to], [i]); cap.innerHTML = `<span class="label">thread</span><b>${esc(byId.get(t.from).title)}</b> ↔ <b>${esc(byId.get(t.to).title)}</b>${t.note ? `<br><i>${esc(t.note)}</i>` : ""}`; cap.classList.add("show"); });
    return { t, a, b, hit, note, r: rng(i * 31 + 5) };
  });

  function sketch(p, q, seed, off) {
    const r = rng(seed);
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    const sag = 25 + r() * 35 + off; // threads hang a little
    const c1 = { x: p.x + dx * 0.33 + nx * sag * (r() - 0.3), y: p.y + dy * 0.33 + sag };
    const c2 = { x: p.x + dx * 0.66 + nx * sag * (r() - 0.3), y: p.y + dy * 0.66 + sag };
    return { d: `M${p.x + off},${p.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${q.x - off},${q.y}`, mid: { x: (p.x + 3 * c1.x + 3 * c2.x + q.x) / 8, y: (p.y + 3 * c1.y + 3 * c2.y + q.y) / 8 } };
  }
  function redraw() {
    for (const [id, g] of nodeEls) { const p = pos.get(id); g.setAttribute("transform", `translate(${p.x},${p.y})`); }
    threadEls.forEach(({ t, a, b, hit, note }, i) => {
      const p = pos.get(t.from), q = pos.get(t.to);
      const s1 = sketch(p, q, i * 13 + 1, 0), s2 = sketch(p, q, i * 13 + 2, 2);
      a.setAttribute("d", s1.d); b.setAttribute("d", s2.d); hit.setAttribute("d", s1.d);
      if (note) { note.setAttribute("x", s1.mid.x); note.setAttribute("y", s1.mid.y); }
    });
  }
  redraw();

  // Click a picture: its threads and neighbours fade in.
  function open(it) {
    current = it.id;
    const near = [it.id], idx = [];
    threads.forEach((t, i) => {
      if (t.from !== it.id && t.to !== it.id) return;
      idx.push(i); near.push(t.from === it.id ? t.to : t.from);
    });
    light(near, idx);
    show(it);
  }

  function show(it) {
    const link = (url, text) => /^https?:/.test(url || "") ? `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>` : "";
    // Credit is always in view; caption and tags wait under "+ Read more".
    const more = [
      it.caption ? `<p style="white-space:pre-line">${esc(it.caption)}</p>` : "",
      it.tags?.length ? `<p class="muted">${it.tags.map((t) => "#" + esc(t)).join(" ")}</p>` : "",
      link(it.link, "see on Tumblr"),
    ].join("");
    cap.innerHTML = `<b>${esc(it.title || "")}</b>` +
      (it.credit ? `<br><small>${esc(it.credit)}</small>` : "") +
      (it.credit_link ? `<br><small>${link(it.credit_link, "original source")}</small>` : "") +
      (more ? `<details style="max-height:40vh;overflow:auto"><summary>+ Read more</summary>${more}</details>` : "");
    // "More like this" lights up pictures sharing a tag.
    const mine = new Set(it.tags || []);
    const alike = items.filter((o) => o.id !== it.id && (o.tags || []).some((t) => mine.has(t)));
    if (alike.length) {
      const more = document.createElement("button");
      more.textContent = "More like this";
      more.onclick = () => { stopWander(); light([it.id, ...alike.map((o) => o.id)]); };
      cap.append(document.createElement("br"), more);
    }
    cap.classList.add("show");
  }
  function light(ids = [], threadIdx = []) {
    for (const [id, g] of nodeEls) g.classList.toggle("lit", ids.includes(id));
    threadEls.forEach((te, i) => { const on = threadIdx.includes(i); te.a.classList.toggle("lit", on); for (const n of [te.a, te.b, te.hit, te.note]) n?.classList.toggle("shown", on); });
  }

  // ---- view: pan / zoom ----
  let view = { x: 0, y: 0, k: 1 };
  let raf = 0; // batch updates to one per frame so trackpads stay smooth
  const applyView = () => { raf ||= requestAnimationFrame(() => { raf = 0; pw.setAttribute("transform", `translate(${view.x},${view.y}) scale(${view.k})`); }); };
  const fit = () => {
    const b = pw.getBBox(), w = svg.clientWidth, h = svg.clientHeight;
    const k = Math.min(1.2, Math.min(w / (b.width + 80), h / (b.height + 80)));
    view = { k, x: w / 2 - (b.x + b.width / 2) * k, y: h / 2 - (b.y + b.height / 2) * k };
    applyView();
  };
  fit();
  const centerOn = (id, ms = 700) => {
    const p = pos.get(id), from = { ...view }, k = Math.max(view.k, 0.9);
    const to = { k, x: svg.clientWidth / 2 - p.x * k, y: svg.clientHeight / 2 - p.y * k };
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
      view = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k + (to.k - from.k) * e };
      applyView();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    if (!e.ctrlKey && !e.metaKey) { view.x -= e.deltaX; view.y -= e.deltaY; applyView(); return; }
    const k = Math.max(0.25, Math.min(4, view.k * Math.exp(-e.deltaY * 0.01)));
    view.x = px - ((px - view.x) * k) / view.k; view.y = py - ((py - view.y) * k) / view.k; view.k = k;
    applyView();
  }, { passive: false });

  let drag = null;
  svg.addEventListener("pointerdown", (e) => {
    const node = e.target.closest(".pnode");
    const id = node ? [...nodeEls].find(([, g]) => g === node)[0] : null;
    drag = { id, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
    svg.setPointerCapture(e.pointerId);
    stopWander();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.id) { const p = pos.get(drag.id); p.x += dx / view.k; p.y += dy / view.k; redraw(); }
    else { view.x += dx; view.y += dy; applyView(); }
  });
  const end = (e) => {
    // a press that barely moved is a click, not a drag
    if (drag && e.type === "pointerup" && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) {
      if (drag.id) open(byId.get(drag.id));
      else { light(); cap.classList.remove("show"); }
    }
    if (drag?.id) { const out = {}; for (const [id, p] of pos) out[id] = { x: Math.round(p.x), y: Math.round(p.y) }; localStorage.setItem(STORE, JSON.stringify(out)); }
    drag = null;
  };
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);

  document.getElementById("shuffle").onclick = () => { localStorage.removeItem(STORE); for (const k in saved) delete saved[k]; layout(true); redraw(); fit(); };

  // ---- wander: hop along random threads ----
  let timer = null, current = null;
  const btn = document.getElementById("wander");
  function hop() {
    const options = threadEls.map((te, i) => ({ te, i })).filter(({ te }) => te.t.from === current || te.t.to === current);
    if (!current || !options.length) {
      current = items[Math.floor(Math.random() * items.length)].id;
      light([current]); show(byId.get(current));
    } else {
      const { te, i } = options[Math.floor(Math.random() * options.length)];
      const next = te.t.from === current ? te.t.to : te.t.from;
      light([current, next], [i]);
      cap.innerHTML = `<span class="label">wandering…</span><b>${esc(byId.get(current).title)}</b> → <b>${esc(byId.get(next).title)}</b>${te.t.note ? `<br><i>“${esc(te.t.note)}”</i>` : ""}`;
      cap.classList.add("show");
      current = next;
    }
    centerOn(current);
  }
  function stopWander() { if (timer) { clearInterval(timer); timer = null; btn.textContent = "✶ Wander"; } }
  btn.onclick = () => {
    if (timer) return stopWander();
    if (!items.length) return;
    btn.textContent = "■ Stop";
    hop();
    timer = setInterval(hop, 2800);
  };

  // patterns.html#lichen focuses that picture (used by the homepage tree)
  const target = decodeURIComponent(location.hash.slice(1));
  if (byId.has(target)) { open(byId.get(target)); centerOn(target, 10); }
  window.addEventListener("resize", fit);
}
