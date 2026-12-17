/* The homepage: an interactive tree of life whose branches are the site's sections.
   Drag to pan, wheel / pinch to zoom, click a label to follow the branch. */
import { load, chrome, esc } from "./common.js";

const NS = "http://www.w3.org/2000/svg";
const svg = document.getElementById("tree");
const world = document.getElementById("world");

// small seeded random so the tree grows the same way every visit
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
};

function wobblyPath(x1, y1, x2, y2, bend, r) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const dx = x2 - x1, dy = y2 - y1;
  const nx = -dy, ny = dx; // normal
  const c1x = x1 + dx * 0.25 + nx * bend + (r() - 0.5) * 20;
  const c1y = y1 + dy * 0.25 + ny * bend + (r() - 0.5) * 20;
  const c2x = mx + dx * 0.25 - nx * bend * 0.4 + (r() - 0.5) * 20;
  const c2y = my + dy * 0.25 - ny * bend * 0.4 + (r() - 0.5) * 20;
  return { d: `M${x1},${y1} C${c1x},${c1y} ${c2x},${c2y} ${x2},${y2}`, pt: (t) => bez(t, [x1, y1], [c1x, c1y], [c2x, c2y], [x2, y2]) };
}
function bez(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
}

function leaf(g, x, y, angle, size, cls, r) {
  el("ellipse", { cx: x, cy: y, rx: size, ry: size * 0.45, class: `leaf ${cls}`, transform: `rotate(${angle} ${x} ${y})` }, g);
  if (r() > 0.6) el("ellipse", { cx: x + 6, cy: y - 4, rx: size * 0.7, ry: size * 0.3, class: "leaf l2", transform: `rotate(${angle + 40} ${x + 6} ${y - 4})` }, g);
}

function labelCard(g, { x, y, title, cat, desc, href }) {
  const a = el("a", { href, class: "node", "data-href": href }, g);
  const w = Math.max(title.length * 11 + 36, (desc || "").length * 6.3 + 28, 150);
  const h = desc ? 70 : 52;
  el("line", { x1: x, y1: y, x2: x, y2: y + 18, class: "string" }, a);
  el("circle", { cx: x, cy: y, r: 3, fill: "var(--ink)" }, a);
  const gx = x - w / 2, gy = y + 18;
  el("rect", { x: gx, y: gy, width: w, height: h, rx: 3 }, a);
  el("circle", { cx: x, cy: gy + 8, r: 3, fill: "var(--paper)", stroke: "var(--ink)" }, a); // tag hole
  el("text", { x: gx + 12, y: gy + 22, class: "t-cat" }, a).textContent = cat || "";
  el("text", { x: gx + 12, y: gy + 46, class: "t-title" }, a).textContent = title;
  if (desc) el("text", { x: gx + 12, y: gy + 62, class: "t-desc" }, a).textContent = desc;
  return a;
}

function smallTag(g, { x, y, text, href }) {
  const a = el("a", { href, class: "node", "data-href": href }, g);
  const w = text.length * 6.6 + 16;
  el("line", { x1: x, y1: y, x2: x, y2: y + 10, class: "string" }, a);
  el("rect", { x: x - w / 2, y: y + 10, width: w, height: 20, rx: 2 }, a);
  el("text", { x: x - w / 2 + 8, y: y + 24, style: "font-size:10.5px" }, a).textContent = text;
}

async function build() {
  const site = await chrome();
  document.getElementById("intro-title").textContent = site.title;
  document.getElementById("intro-text").textContent = site.intro || "";
  renderAbout(site);

  // gather twig labels from the other sections (missing files are fine)
  const safe = (n) => load(n).catch(() => ({}));
  const [animals, rabbit, works, patterns] = await Promise.all(["animals", "rabbit-holes", "works", "patterns"].map(safe));
  const subs = {
    animals: [
      ["Animalia", "animals.html#kingdom=Animalia"],
      ["Plantae", "animals.html#kingdom=Plantae"],
      ["Fungi", "animals.html#kingdom=Fungi"],
    ],
    "rabbit-holes": (rabbit.dossiers || []).slice(0, 4).map((d) => [d.title, `dossier.html?d=${encodeURIComponent(d.slug)}`]),
    works: (works.projects || []).slice(0, 4).map((p) => [p.title, p.link || "works.html"]),
    patterns: (patterns.items || []).slice(0, 4).map((p) => [p.title, `patterns.html#${encodeURIComponent(p.id)}`]),
  };

  const r = rng(7);
  const gB = el("g", {}, world), gL = el("g", {}, world), gN = el("g", {}, world);

  // ground + trunk + roots
  el("line", { x1: -900, y1: 420, x2: 900, y2: 420, class: "ground" }, gB);
  el("path", { d: "M-34,430 C-26,300 -20,200 -6,90 L6,90 C20,200 26,300 34,430 Z", fill: "var(--ink)" }, gB);
  for (let i = 0; i < 5; i++) {
    const ang = -0.5 + i * 0.25;
    el("path", { d: `M0,420 q${ang * 120},${30 + r() * 20} ${ang * 260},${50 + r() * 40}`, class: "branch", "stroke-width": 3 - Math.abs(ang) * 2 }, gB);
  }
  const rootLabel = el("text", { x: 0, y: 540, "text-anchor": "middle", class: "root-label" }, gB);
  rootLabel.textContent = `${site.title} · root of everything`;

  const branches = site.branches || [];
  const n = branches.length;
  const origin = [0, 100];
  branches.forEach((b, i) => {
    // fan the branches between ~-165° and ~-15°
    const t = n === 1 ? 0.5 : i / (n - 1);
    const ang = (-165 + t * 150) * (Math.PI / 180);
    const R = 460 + (i % 2) * 110;
    const tip = [origin[0] + Math.cos(ang) * R * 1.35, origin[1] + Math.sin(ang) * R];
    const bend = (t - 0.5) * -0.35;
    const p = wobblyPath(origin[0], origin[1], tip[0], tip[1], bend, r);
    el("path", { d: p.d, class: "branch", "stroke-width": 9 }, gB);
    el("path", { d: p.d, class: "branch", "stroke-width": 9, stroke: "var(--paper)", "stroke-dasharray": "1 26", opacity: 0.35 }, gB); // bark texture

    // leaves along the branch
    for (let k = 0; k < 14; k++) {
      const tt = 0.25 + r() * 0.75;
      const [lx, ly] = p.pt(tt);
      leaf(gL, lx + (r() - 0.5) * 30, ly + (r() - 0.5) * 30, r() * 180, 7 + r() * 8, r() > 0.8 ? "l3" : "", r);
    }

    // twigs → sub-labels
    const twigs = subs[b.key] || [];
    twigs.forEach((s, j) => {
      const tt = 0.45 + (j / Math.max(twigs.length, 1)) * 0.45;
      const [sx, sy] = p.pt(tt);
      const side = j % 2 ? 1 : -1;
      const ex = sx + side * (90 + r() * 60) + Math.cos(ang) * 40;
      const ey = sy - 60 - r() * 50;
      const tp = wobblyPath(sx, sy, ex, ey, 0.15 * side, r);
      el("path", { d: tp.d, class: "branch", "stroke-width": 2.5 }, gB);
      leaf(gL, ex, ey - 4, r() * 180, 6, "l2", r);
      smallTag(gN, { x: ex, y: ey, text: s[0].length > 26 ? s[0].slice(0, 25) + "…" : s[0], href: s[1] });
    });

    labelCard(gN, { x: tip[0], y: tip[1], title: b.title, cat: b.catalog, desc: b.description, href: b.link });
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
    svg.setPointerCapture(e.pointerId);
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
    if (!a) return;
    e.preventDefault();
    if (e.detail !== 0 && moved > 6) return;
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
