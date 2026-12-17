/* The homepage: a wrought-iron phylogenetic tree whose tips are the site's sections.
   Only the section names show at first; hover (or tap) one and its own little
   branches curl out of it. Drag to pan, wheel / pinch to zoom. */
import { load, chrome, esc } from "./common.js";

const NS = "http://www.w3.org/2000/svg";
const svg = document.getElementById("tree");
const world = document.getElementById("world");

const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
};
const iron = (g, d, w = 3, cls = "iron") => el("path", { d, class: cls, "stroke-width": w, pathLength: 1 }, g);

/* A volute: a spiral that starts at (x, y) heading out at angle `rot` (radians)
   and curls inward. dir = 1 curls clockwise, -1 counter-clockwise. */
function scroll(x, y, r0, rot, dir = 1, turns = 1.6) {
  const cx = x - r0 * Math.cos(rot), cy = y - r0 * Math.sin(rot);
  const pts = [];
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const t = i / N, r = r0 * (1 - 0.85 * t), a = rot + dir * t * turns * Math.PI * 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")}`;
}
/* a C-scroll pair hanging under a junction, like a gate bracket */
function bracket(g, x, y, size, w = 2) {
  iron(g, `M${x},${y} q${-size * 0.2},${size * 0.9} ${-size},${size * 0.9}` + scroll(x - size, y + size * 0.9, size * 0.38, Math.PI, 1).replace("M", " L"), w);
  iron(g, `M${x},${y} q${size * 0.2},${size * 0.9} ${size},${size * 0.9}` + scroll(x + size, y + size * 0.9, size * 0.38, 0, -1).replace("M", " L"), w);
  el("circle", { cx: x, cy: y, r: w + 2.5, class: "rivet" }, g);
}

function labelCard(g, { x, y, title, cat, desc, href }) {
  const a = el("a", { href, class: "node main", "data-href": href }, g);
  const w = Math.max(title.length * 11 + 36, (desc || "").length * 6.3 + 28, 150);
  const h = desc ? 70 : 52;
  const gx = x - w / 2, gy = y - h - 14;
  el("line", { x1: x, y1: y, x2: x, y2: gy + h, class: "string" }, a);
  el("rect", { x: gx, y: gy, width: w, height: h, rx: 3 }, a);
  el("text", { x: gx + 12, y: gy + 20, class: "t-cat" }, a).textContent = cat || "";
  el("text", { x: gx + 12, y: gy + 44, class: "t-title" }, a).textContent = title;
  if (desc) el("text", { x: gx + 12, y: gy + 60, class: "t-desc" }, a).textContent = desc;
  return { top: gy, w };
}

function smallTag(g, { x, y, text, href }) {
  const a = el("a", { href, class: "node", "data-href": href }, g);
  const w = text.length * 7.3 + 20;
  el("rect", { x: x - w / 2, y: y - 26, width: w, height: 24, rx: 2 }, a);
  el("text", { x: x - w / 2 + 9, y: y - 9, style: "font-size:12px" }, a).textContent = text;
}

/* Balanced binary clades over the sections, drawn as a cladogram. */
function clade(lo, hi, xs, tipY, step) {
  if (lo === hi) return { x: xs[lo], y: tipY, tip: lo, kids: [] };
  const mid = Math.floor((lo + hi) / 2);
  const kids = [clade(lo, mid, xs, tipY, step), clade(mid + 1, hi, xs, tipY, step)];
  return { x: (kids[0].x + kids[1].x) / 2, y: Math.max(...kids.map((k) => k.y)) + step, kids };
}

function drawClade(g, node, depth) {
  for (const k of node.kids) {
    const w = Math.max(2.2, 5.5 - depth * 1.1);
    const rise = Math.min(70, node.y - k.y);
    // leave the junction sideways, sweep up into a straight stem
    iron(g, `M${node.x},${node.y} Q${k.x},${node.y} ${k.x},${node.y - rise} L${k.x},${k.y}`, w);
    // a little curl tucked into the elbow
    const side = k.x < node.x ? 1 : -1;
    iron(g, scroll(k.x, node.y - rise - 6, 11, side > 0 ? 0 : Math.PI, side > 0 ? -1 : 1, 1.3), 1.6);
    drawClade(g, k, depth + 1);
  }
  if (node.kids.length) bracket(g, node.x, node.y, 26 - depth * 3, 1.8);
}

const sections = new Map(); // key → <g class="section">
function openSection(sec, on) {
  for (const s of sections.values()) if (s !== sec) s.classList.remove("open");
  sec?.classList.toggle("open", on);
}

async function build() {
  const site = await chrome();
  document.getElementById("intro-title").textContent = site.title;
  document.getElementById("intro-text").textContent = site.intro || "";
  renderAbout(site);

  const safe = (n) => load(n).catch(() => ({}));
  const [rabbit, works, patterns, collected] = await Promise.all(["rabbit-holes", "works", "patterns", "collected"].map(safe));
  const subs = {
    animals: [["Animalia", "animals.html#kingdom=Animalia"], ["Plantae", "animals.html#kingdom=Plantae"], ["Fungi", "animals.html#kingdom=Fungi"]],
    "rabbit-holes": (rabbit.dossiers || []).slice(0, 6).map((d) => [d.title, `dossier.html?d=${encodeURIComponent(d.slug)}`]),
    works: (works.projects || []).slice(0, 6).map((p) => [p.title, p.link || "works.html"]),
    patterns: (patterns.items || []).slice(0, 6).map((p) => [p.title, `patterns.html#${encodeURIComponent(p.id)}`]),
    collected: [...new Set((collected.images || []).map((i) => i.source).filter(Boolean))].map((s) => [s, "collected.html"]),
  };

  const branches = site.branches || [];
  const n = branches.length;
  const gap = 300, tipY = -260;
  const xs = branches.map((_, i) => (i - (n - 1) / 2) * gap);
  const gIron = el("g", {}, world), gSec = el("g", {}, world);

  // ---- ground, trunk and base scrolls ----
  const groundY = 400;
  el("line", { x1: -n * gap * 0.6, y1: groundY + 4, x2: n * gap * 0.6, y2: groundY + 4, class: "ground" }, gIron);
  if (n) {
    const root = clade(0, n - 1, xs, tipY, 105);
    iron(gIron, `M${root.x - 5},${groundY} L${root.x - 5},${root.y + 6}`, 3.2);
    iron(gIron, `M${root.x + 5},${groundY} L${root.x + 5},${root.y + 6}`, 3.2);
    for (let y = root.y + 60; y < groundY - 40; y += 70) {
      el("rect", { x: root.x - 9, y: y - 3, width: 18, height: 6, class: "collar" }, gIron);
      iron(gIron, scroll(root.x - 9, y, 14, Math.PI, -1), 1.6);
      iron(gIron, scroll(root.x + 9, y, 14, 0, 1), 1.6);
    }
    // big volutes at the foot, like a gate's base
    iron(gIron, `M${root.x - 5},${groundY} Q${root.x - 60},${groundY} ${root.x - 90},${groundY - 30}` + scroll(root.x - 90, groundY - 30, 26, Math.PI * 1.25, 1, 1.4).replace("M", " L"), 3);
    iron(gIron, `M${root.x + 5},${groundY} Q${root.x + 60},${groundY} ${root.x + 90},${groundY - 30}` + scroll(root.x + 90, groundY - 30, 26, -Math.PI * 0.25, -1, 1.4).replace("M", " L"), 3);
    drawClade(gIron, root, 0);
    el("text", { x: root.x, y: groundY + 40, "text-anchor": "middle", class: "root-label" }, gIron).textContent = `${site.title} · root of everything`;
  }

  // ---- sections: a tip, a label, and hidden branches that curl out on hover ----
  branches.forEach((b, i) => {
    const x = xs[i];
    const sec = el("g", { class: "section", "data-key": b.key }, gSec);
    const gSubs = el("g", { class: "subs" }, sec);
    // finial: two tiny curls where the stem meets the label
    iron(sec, scroll(x, tipY, 9, Math.PI, -1, 1.2), 1.6);
    iron(sec, scroll(x, tipY, 9, 0, 1, 1.2), 1.6);
    const { top } = labelCard(sec, { x, y: tipY, title: b.title, cat: b.catalog, desc: b.description, href: b.link });

    const items = subs[b.key] || [];
    if (items.length) {
      el("circle", { cx: x, cy: top - 120, r: 270, class: "hover-zone" }, gSubs);
      items.forEach(([text, href], j) => {
        const t = items.length === 1 ? 0.5 : j / (items.length - 1);
        const ang = (-160 + t * 140) * (Math.PI / 180);
        const R = 160 + (j % 2) * 70;
        const ex = x + Math.cos(ang) * R * 1.15, ey = top + Math.sin(ang) * R;
        const side = ex < x ? -1 : 1;
        // stem leaves the card going up, then leans out to its tag, with a curl on the way
        iron(gSubs, `M${x},${top} C${x},${top - 40} ${ex},${ey + 50} ${ex},${ey}`, 1.8, "iron grow");
        const mx = (x + ex) / 2, my = (top + ey) / 2 + 10;
        iron(gSubs, scroll(mx, my, 9, side > 0 ? Math.PI : 0, side > 0 ? 1 : -1, 1.3), 1.3, "iron grow");
        smallTag(gSubs, { x: ex, y: ey, text: text.length > 26 ? text.slice(0, 25) + "…" : text, href });
      });
    }
    sections.set(b.key, sec);
    let closeTimer;
    sec.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { clearTimeout(closeTimer); openSection(sec, true); } });
    sec.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") closeTimer = setTimeout(() => sec.classList.remove("open"), 250); });
    sec.addEventListener("focusin", () => openSection(sec, true));
    sec.addEventListener("focusout", (e) => { if (!sec.contains(e.relatedTarget)) sec.classList.remove("open"); });
  });

  setupPanZoom();
}

function renderAbout(site) {
  const a = site.about || {};
  const card = document.getElementById("about-card");
  card.innerHTML = `
    <button class="close" aria-label="Hide about card" title="Hide">×</button>
    <div class="body">
      <span class="label">Keeper of the collection</span>
      ${a.avatar ? `<img class="avatar" src="${esc(a.avatar.replace(/^\//, ""))}" alt="">` : ""}
      <h2>${esc(a.name)}</h2>
      <p>${esc(a.blurb)}</p>
      <div class="links">
        ${a.email ? `<a href="mailto:${esc(a.email)}">Email</a>` : ""}
        ${(a.socials || []).map((s) => `<a href="${esc(s.url)}" rel="me noopener" target="_blank">${esc(s.label)}</a>`).join("")}
      </div>
    </div>`;
  card.querySelector(".close").onclick = () => card.classList.add("hidden");
  document.getElementById("about-toggle").onclick = () => card.classList.toggle("hidden");
}

/* ---------- pan / zoom ---------- */
function setupPanZoom() {
  const bbox = world.getBBox();
  let view = { x: 0, y: 0, k: 1 };
  const apply = () => world.setAttribute("transform", `translate(${view.x},${view.y}) scale(${view.k})`);
  const fit = () => {
    const W = svg.clientWidth, H = svg.clientHeight;
    const k = Math.min(W / (bbox.width + 120), H / (bbox.height + 120));
    view = { k, x: W / 2 - (bbox.x + bbox.width / 2) * k, y: H / 2 - (bbox.y + bbox.height / 2) * k + 20 };
  };
  const animateTo = (target, ms = 450) =>
    new Promise((res) => {
      const from = { ...view }, t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        view = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, k: from.k + (target.k - from.k) * e };
        apply();
        t < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });
  const zoomAt = (px, py, factor) => {
    const k = Math.max(0.2, Math.min(6, view.k * factor));
    view.x = px - ((px - view.x) * k) / view.k;
    view.y = py - ((py - view.y) * k) / view.k;
    view.k = k;
    apply();
  };
  fit(); apply();
  window.addEventListener("resize", () => { fit(); apply(); });

  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = svg.getBoundingClientRect();
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  const pointers = new Map();
  let moved = 0, pinchDist = 0;
  svg.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" && !e.target.closest(".node")) svg.setPointerCapture(e.pointerId);
    if (e.pointerType === "touch") svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    moved = 0;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    svg.classList.add("dragging");
  });
  svg.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const [px, py] = pointers.get(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) {
      view.x += e.clientX - px; view.y += e.clientY - py;
      moved += Math.abs(e.clientX - px) + Math.abs(e.clientY - py);
      apply();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const rect = svg.getBoundingClientRect();
      zoomAt((a[0] + b[0]) / 2 - rect.left, (a[1] + b[1]) / 2 - rect.top, d / (pinchDist || d));
      pinchDist = d; moved += 10;
    }
  });
  const up = (e) => { pointers.delete(e.pointerId); if (!pointers.size) svg.classList.remove("dragging"); };
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", up);

  // clicking a label zooms into it, then follows the link (unless you were dragging)
  svg.addEventListener("click", async (e) => {
    const a = e.target.closest(".node");
    if (!a) { if (moved <= 6) openSection(null, false); return; }
    e.preventDefault();
    if (e.detail !== 0 && moved > 6) return;
    // on touch screens, the first tap on a section opens its branches; the second follows it
    const sec = a.closest(".section");
    if (a.classList.contains("main") && sec && sec.querySelector(".subs a") && !sec.classList.contains("open")) { openSection(sec, true); return; }
    const href = a.getAttribute("data-href");
    const b = a.getBBox();
    const W = svg.clientWidth, H = svg.clientHeight, k = Math.min(4, view.k * 2.6);
    await animateTo({ k, x: W / 2 - (b.x + b.width / 2) * k, y: H / 2 - (b.y + b.height / 2) * k }, 420);
    location.href = href;
  });

  document.getElementById("zoom-in").onclick = () => zoomAt(svg.clientWidth / 2, svg.clientHeight / 2, 1.3);
  document.getElementById("zoom-out").onclick = () => zoomAt(svg.clientWidth / 2, svg.clientHeight / 2, 1 / 1.3);
  document.getElementById("zoom-reset").onclick = () => { const save = { ...view }; fit(); const t = { ...view }; view = save; animateTo(t); };
}

build();
