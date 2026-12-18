/* The homepage: a colourful phylogenetic tree. Each section is a clade with a
   straight, thick branch. Hover (or tap) a clade and its side branches appear,
   each ending in an arrow pointing at a labelled thumbnail.
   Drag or two-finger scroll to move; pinch or ctrl/⌘ + scroll to zoom. */
import { load, chrome, esc, src } from "./common.js";

const NS = "http://www.w3.org/2000/svg";
const viewport = document.getElementById("viewport");
const stage = document.getElementById("stage");
const svg = document.getElementById("tree");
const world = document.getElementById("world");

const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
};
const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/* thick straight branch with an arrowhead at (x2, y2) */
function arrow(g, x1, y1, x2, y2, color, w) {
  const a = Math.atan2(y2 - y1, x2 - x1), head = w * 2.2;
  const bx = x2 - Math.cos(a) * head, by = y2 - Math.sin(a) * head;
  el("line", { x1, y1, x2: bx, y2: by, stroke: color, "stroke-width": w, "stroke-linecap": "round" }, g);
  const px = Math.cos(a + Math.PI / 2) * head * 0.75, py = Math.sin(a + Math.PI / 2) * head * 0.75;
  el("path", { d: `M${x2},${y2} L${bx + px},${by + py} L${bx - px},${by - py} Z`, fill: color }, g);
}

/* thumbnail + white label, centred on (x, y) */
function thumb(g, { x, y, text, href, image }) {
  const W = 120, H = 90, L = 26;
  const a = el("a", { href, class: "node thumb", "data-href": href }, g);
  el("rect", { x: x - W / 2 - 4, y: y - H / 2 - 4, width: W + 8, height: H + L + 8, class: "thumb-bg" }, a);
  if (image) el("image", { href: src(image), x: x - W / 2, y: y - H / 2, width: W, height: H, preserveAspectRatio: "xMidYMid slice" }, a);
  else {
    el("rect", { x: x - W / 2, y: y - H / 2, width: W, height: H, class: "thumb-ph" }, a);
    el("text", { x, y: y + 4, "text-anchor": "middle", class: "thumb-ph-t" }, a).textContent = "image pending";
  }
  el("text", { x, y: y + H / 2 + 18, "text-anchor": "middle", class: "thumb-label" }, a).textContent = trunc(text, 18);
}

/* the clade's name box with a little arrow pointing down at the branch */
function header(g, { x, y, title, desc, href, color }) {
  const a = el("a", { href, class: "node main", "data-href": href }, g);
  const w = Math.max(title.length * 13 + 40, (desc || "").length * 6.6 + 30, 170), h = desc ? 62 : 46;
  el("rect", { x: x - w / 2, y: y - h - 34, width: w, height: h, fill: color, class: "head" }, a);
  el("text", { x, y: y - h - 34 + 28, "text-anchor": "middle", class: "t-title" }, a).textContent = title;
  if (desc) el("text", { x, y: y - h - 34 + 47, "text-anchor": "middle", class: "t-desc" }, a).textContent = desc;
  el("path", { d: `M${x - 8},${y - 34} L${x + 8},${y - 34} L${x + 8},${y - 22} L${x + 16},${y - 22} L${x},${y - 6} L${x - 16},${y - 22} L${x - 8},${y - 22} Z`, fill: color }, a);
}

const sections = [];
function openSection(sec, on) {
  for (const s of sections) if (s !== sec) s.classList.remove("open");
  sec?.classList.toggle("open", on);
  if (on && sec && sec.parentNode.lastChild !== sec) sec.parentNode.appendChild(sec); // bring to front
}

async function build() {
  const site = await chrome();
  document.getElementById("intro-title").textContent = site.title;
  document.getElementById("intro-text").textContent = site.intro || "";
  renderAbout(site);

  const safe = (n) => load(n).catch(() => ({}));
  const [animals, collected, patterns, spirals, works] = await Promise.all(["animals", "collected", "patterns", "rabbit-holes", "works"].map(safe));
  const kids = {
    critters: (animals.specimens || []).map((s, i) => ({ text: s.common_name || s.name, href: `critters.html#sp-${i}`, image: s.image })),
    collected: (collected.images || []).map((c) => ({ text: c.title || c.source || "image", href: "collected.html", image: c.image })),
    patterns: (patterns.items || []).map((p) => ({ text: p.title, href: `patterns.html#${encodeURIComponent(p.id)}`, image: p.image })),
    spirals: (spirals.dossiers || []).map((d) => ({ text: d.title, href: `dossier.html?d=${encodeURIComponent(d.slug)}`, image: d.cover })),
    works: [
      ...(works.projects || []).map((p) => ({ text: p.title, href: p.link || "works.html", image: p.image })),
      { text: "iNaturalist", href: "works.html#inaturalist", image: "" },
    ],
  };

  const branches = site.branches || [];
  const palette = ["#9fdcb3", "#aab4f2", "#f2b8c6", "#f0d38a", "#b9e3ef", "#d9c2f0"];
  const trunkColor = "#aab4f2";

  // trunk
  const gTrunk = el("g", {}, world);
  el("rect", { x: -28, y: 0, width: 56, height: 160, fill: trunkColor }, gTrunk);

  const gSec = el("g", {}, world);
  const gStems = el("g", {}, world); // shared family stems sit under everything else
  world.insertBefore(gStems, gSec);

  // neighbouring branches with the same `family` share one stem and fork near the top
  const slots = [];
  branches.forEach((b, i) => {
    const last = slots[slots.length - 1];
    if (b.family && last && last.family === b.family) last.members.push({ b, i });
    else slots.push({ family: b.family, members: [{ b, i }] });
  });
  const L = 980;
  slots.forEach((slot, si) => {
    const t = slots.length === 1 ? 0.5 : si / (slots.length - 1);
    const ang = ((-165 + t * 150) * Math.PI) / 180; // fan from upper-left to upper-right
    const color0 = slot.members[0].b.color || palette[slot.members[0].i % palette.length];
    if (slot.members.length === 1) return clade(slot.members[0], 0, 0, ang, L, color0);
    // family: a shared stem to a fork, then one sister branch per member
    const fx = Math.cos(ang) * L * 0.38, fy = Math.sin(ang) * L * 0.38;
    el("line", { x1: 0, y1: 0, x2: fx, y2: fy, stroke: color0, "stroke-width": 22, "stroke-linecap": "round" }, gStems);
    el("circle", { cx: fx, cy: fy, r: 15, fill: color0 }, gStems);
    if (slot.family) {
      const lx = fx + Math.cos(ang + Math.PI / 2) * 40, ly = fy + Math.sin(ang + Math.PI / 2) * 40 + 4;
      const lbl = el("text", { x: lx, y: ly, "text-anchor": lx < fx ? "end" : "start", class: "family-label" }, gStems);
      lbl.textContent = slot.family;
    }
    const m = slot.members.length, spread = 0.62; // radians between sisters
    slot.members.forEach((mem, k) => {
      const a2 = ang + (k - (m - 1) / 2) * spread;
      clade(mem, fx, fy, a2, L * 0.75, mem.b.color || color0);
    });
  });

  function clade({ b }, ox, oy, ang, len, color) {
    const ex = ox + Math.cos(ang) * len, ey = oy + Math.sin(ang) * len;
    const sec = el("g", { class: "section", "data-key": b.key }, gSec);
    const gSide = el("g", { class: "subs" }, sec);
    el("line", { x1: ox, y1: oy, x2: ex, y2: ey, stroke: color, "stroke-width": 18, "stroke-linecap": "round", class: "stem" }, sec);
    header(sec, { x: ex, y: ey, title: b.title, desc: b.description, href: b.link, color });

    // side branches: alternate sides along the clade, each ending in an arrow → thumbnail
    const items = (kids[b.key] || []).slice(0, 6);
    if (items.length) {
      items.forEach((it, j) => {
        const tt = 0.2 + (items.length === 1 ? 0.4 : (j / (items.length - 1)) * 0.58);
        const sx = ox + (ex - ox) * tt, sy = oy + (ey - oy) * tt;
        const side = j % 2 ? 1 : -1;
        const sa = ang + side * (Math.PI / 3.2);
        const tx = sx + Math.cos(sa) * 140, ty = sy + Math.sin(sa) * 140;
        arrow(gSide, sx, sy, tx, ty, color, 10);
        el("circle", { cx: sx, cy: sy, r: 9, fill: color }, gSide);
        thumb(gSide, { x: tx + Math.cos(sa) * 72, y: ty + Math.sin(sa) * 62, ...it });
      });
    }
    sections.push(sec);
    let closeTimer;
    sec.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { clearTimeout(closeTimer); openSection(sec, true); } });
    sec.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") closeTimer = setTimeout(() => sec.classList.remove("open"), 350); });
    sec.addEventListener("focusin", () => openSection(sec, true));
    sec.addEventListener("focusout", (e) => { if (!sec.contains(e.relatedTarget)) sec.classList.remove("open"); });
  }

  el("text", { x: 0, y: 200, "text-anchor": "middle", class: "root-label" }, gTrunk).textContent = `${site.title} · root of everything`;

  // size the svg to its drawing; from here on only the CSS transform of #stage changes
  const bb = world.getBBox(), pad = 40;
  svg.setAttribute("viewBox", `${bb.x - pad} ${bb.y - pad} ${bb.width + pad * 2} ${bb.height + pad * 2}`);
  svg.setAttribute("width", bb.width + pad * 2);
  svg.setAttribute("height", bb.height + pad * 2);
  setupPanZoom(bb.width + pad * 2, bb.height + pad * 2);
}

function renderAbout(site) {
  const a = site.about || {};
  const card = document.getElementById("about-card");
  card.innerHTML = `
    <button class="close" aria-label="Hide about card" title="Hide">×</button>
    <div class="body">
      <span class="label">Keeper of the collection</span>
      ${a.avatar ? `<img class="avatar" src="${esc(src(a.avatar))}" alt="">` : ""}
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

/* ---------- pan / zoom ----------
   The tree is drawn once; moving and zooming only change a CSS transform on
   #stage, batched to one update per frame, so the browser can do it on the GPU. */
function setupPanZoom(W, H) {
  let view = { x: 0, y: 0, k: 1 }, raf = 0, idle = 0;
  const apply = () => {
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      stage.style.transform = `translate3d(${view.x}px,${view.y}px,0) scale(${view.k})`;
    });
    // keep a GPU layer while moving; drop it when idle so the text re-renders sharp
    stage.style.willChange = "transform";
    clearTimeout(idle);
    idle = setTimeout(() => (stage.style.willChange = "auto"), 180);
  };
  const fitView = () => {
    const w = viewport.clientWidth, h = viewport.clientHeight - 70; // leave room for the buttons
    const k = Math.min(w / W, h / H) * 0.96;
    return { k, x: (w - W * k) / 2, y: (h - H * k) / 2 };
  };
  const animateTo = (target, ms = 380) =>
    new Promise((res) => {
      const from = { ...view }, t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
        view = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, k: from.k + (target.k - from.k) * e };
        apply();
        t < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });
  const zoomAt = (px, py, factor) => {
    const k = Math.max(0.15, Math.min(5, view.k * factor));
    view.x = px - ((px - view.x) * k) / view.k;
    view.y = py - ((py - view.y) * k) / view.k;
    view.k = k;
    apply();
  };
  view = fitView(); apply();
  window.addEventListener("resize", () => { view = fitView(); apply(); });

  // trackpad: two-finger scroll pans, pinch (sent as ctrl+wheel) zooms. Mouse: ctrl/⌘+wheel zooms.
  viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) {
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * 0.01));
    } else {
      view.x -= e.deltaX; view.y -= e.deltaY; apply();
    }
  }, { passive: false });
  // Safari's own pinch gesture events
  let gStart = 1;
  viewport.addEventListener("gesturestart", (e) => { e.preventDefault(); gStart = view.k; });
  viewport.addEventListener("gesturechange", (e) => {
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, (gStart * e.scale) / view.k);
  });

  const pointers = new Map();
  let moved = 0, pinchDist = 0;
  viewport.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, .about-card")) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    moved = 0;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  viewport.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const [px, py] = pointers.get(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) {
      const dx = e.clientX - px, dy = e.clientY - py;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 4) { viewport.classList.add("dragging"); if (!viewport.hasPointerCapture(e.pointerId)) viewport.setPointerCapture(e.pointerId); }
      view.x += dx; view.y += dy; apply();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const r = viewport.getBoundingClientRect();
      zoomAt((a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, d / (pinchDist || d));
      pinchDist = d; moved += 10;
    }
  });
  const up = (e) => { pointers.delete(e.pointerId); if (!pointers.size) viewport.classList.remove("dragging"); };
  viewport.addEventListener("pointerup", up);
  viewport.addEventListener("pointercancel", up);

  svg.addEventListener("click", async (e) => {
    const a = e.target.closest(".node");
    if (!a) { if (moved <= 4) openSection(null, false); return; }
    e.preventDefault();
    if (e.detail !== 0 && moved > 4) return;
    // touch screens: first tap on a clade's name shows its branches, second tap goes in
    const sec = a.closest(".section");
    if (a.classList.contains("main") && sec?.querySelector(".subs a") && !sec.classList.contains("open")) { openSection(sec, true); return; }
    const b = a.getBoundingClientRect(), r = viewport.getBoundingClientRect();
    const cx = b.left + b.width / 2 - r.left, cy = b.top + b.height / 2 - r.top;
    const k = Math.min(5, view.k * 1.8);
    await animateTo({ k, x: r.width / 2 - ((cx - view.x) / view.k) * k, y: r.height / 2 - ((cy - view.y) / view.k) * k }, 320);
    location.href = a.getAttribute("data-href");
  });

  document.getElementById("zoom-in").onclick = () => zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, 1.35);
  document.getElementById("zoom-out").onclick = () => zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, 1 / 1.35);
  document.getElementById("zoom-reset").onclick = () => animateTo(fitView());
}

build();
