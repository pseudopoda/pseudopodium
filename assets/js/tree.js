/* The homepage: a black, curly tree of life that unfurls when the page loads.
   Each section is a wavy clade ending in a curl and a catalog label. Hover a
   label and tiny previews sprout from it; click it and the tree zooms in while
   new branches unfurl from the label, each growing a picture. Click a picture
   (or the label again) to open it.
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
let PS = 1; // phone scale: labels, lines and previews are drawn bigger on tall screens
const SLOW = 2.2; // stretch every grow-in delay so the tree grows in slowly
const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/* A wavy line: a run of smooth quadratic curves that sway from side to side. */
function wave(x1, y1, x2, y2, amp, wavelength = 220, flip = 1) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const segs = Math.max(1, Math.round(len / wavelength));
  const nx = -dy / len, ny = dx / len;
  let d = `M${x1.toFixed(1)},${y1.toFixed(1)}`;
  for (let i = 1; i <= segs; i++) {
    const px = x1 + (dx * i) / segs, py = y1 + (dy * i) / segs;
    if (i === 1) {
      const mx = x1 + (dx * 0.5) / segs, my = y1 + (dy * 0.5) / segs;
      d += ` Q${(mx + nx * amp * flip).toFixed(1)},${(my + ny * amp * flip).toFixed(1)} ${px.toFixed(1)},${py.toFixed(1)}`;
    } else d += ` T${px.toFixed(1)},${py.toFixed(1)}`; // T mirrors the last bend, so it keeps swaying
  }
  return d;
}

/* A curl: a spiral that leaves (x, y) heading along angle `rot` and winds inward. */
function curl(x, y, r0, rot, dir = 1, turns = 1.4) {
  const cx = x + r0 * Math.cos(rot + (dir * Math.PI) / 2), cy = y + r0 * Math.sin(rot + (dir * Math.PI) / 2);
  const start = rot - (dir * Math.PI) / 2;
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, r = r0 * (1 - 0.8 * t), a = start + dir * t * turns * Math.PI * 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")}`;
}

/* a branch stroke that draws itself in: `delay` seconds after load */
function ink(g, d, w, delay, cls = "") {
  return el("path", { d, "stroke-width": w * PS, class: `ink draw ${cls}`, pathLength: 1, style: `animation-delay:${(delay * SLOW).toFixed(2)}s` }, g);
}

/* tiny preview on hover: a little framed picture, no caption */
function tinyThumb(g, { x, y, text, href, image, delay = 0 }) {
  const W = 30, H = 23;
  const a = el("a", { href, class: "node thumb tiny", "data-href": href, style: `--d:${delay}s` }, g);
  el("title", {}, a).textContent = text;
  el("rect", { x: x - W / 2 - 2, y: y - H / 2 - 2, width: W + 4, height: H + 4, class: "thumb-bg" }, a);
  if (image) el("image", { href: src(image), x: x - W / 2, y: y - H / 2, width: W, height: H, preserveAspectRatio: "xMidYMid slice" }, a);
  else el("rect", { x: x - W / 2, y: y - H / 2, width: W, height: H, class: "thumb-ph" }, a);
}

/* picture that grows on a new branch once you click into a clade */
function grownThumb(g, { x, y, text, href, image, delay }) {
  const W = 66, H = 50;
  const a = el("a", { href, class: "node thumb pop", "data-href": href, style: `--d:${delay}s;transform-origin:${x}px ${y}px` }, g);
  el("rect", { x: x - W / 2 - 3, y: y - H / 2 - 3, width: W + 6, height: H + 20, class: "thumb-bg" }, a);
  if (image) el("image", { href: src(image), x: x - W / 2, y: y - H / 2, width: W, height: H, preserveAspectRatio: "xMidYMid slice" }, a);
  else {
    el("rect", { x: x - W / 2, y: y - H / 2, width: W, height: H, class: "thumb-ph" }, a);
    el("text", { x, y: y + 3, "text-anchor": "middle", class: "thumb-ph-t" }, a).textContent = "pending";
  }
  el("text", { x, y: y + H / 2 + 12, "text-anchor": "middle", class: "thumb-label" }, a).textContent = trunc(text, 14);
}

/* the clade's catalog label, hanging above the curl at the branch tip */
function header(g, { x, y, title, cat, desc, href, delay }) {
  const a = el("a", { href, class: "node main fade", "data-href": href, style: `animation-delay:${(delay * SLOW).toFixed(2)}s` }, g);
  const inner = el("g", { transform: `translate(${x},${y}) scale(${PS}) translate(${-x},${-y})` }, a);
  const w = Math.max(title.length * 13 + 40, (desc || "").length * 6.6 + 30, 170), h = desc ? 66 : 50;
  const top = y - h - 26;
  el("line", { x1: x, y1: y, x2: x, y2: top + h, class: "string" }, inner);
  el("rect", { x: x - w / 2, y: top, width: w, height: h, class: "head" }, inner);
  el("text", { x, y: top + 17, "text-anchor": "middle", class: "t-cat" }, inner).textContent = cat || "";
  el("text", { x, y: top + 40, "text-anchor": "middle", class: "t-title" }, inner).textContent = title;
  if (desc) el("text", { x, y: top + 57, "text-anchor": "middle", class: "t-desc" }, inner).textContent = desc;
  return { left: x - (w / 2) * PS, top: y - (y - top) * PS, w: w * PS, h: h * PS };
}

const sections = [];
let focused = null; // the clade you clicked and zoomed into
function openSection(sec, on) {
  for (const s of sections) if (s !== sec && s !== focused) s.classList.remove("open");
  if (!sec) return;
  sec.classList.toggle("open", on);
}
// keep each clade's previews (drawn on a top layer) in step with its open state
new MutationObserver((muts) => {
  for (const m of muts) {
    const sec = m.target;
    if (!sec.subs) continue;
    const isFocused = sec.classList.contains("focused");
    sec.subs.classList.toggle("open", sec.classList.contains("open") && !isFocused);
    sec.grove.classList.toggle("on", isFocused);
  }
}).observe(world, { subtree: true, attributes: true, attributeFilter: ["class"] });

async function build() {
  const site = await chrome();
  document.getElementById("intro-text").textContent = site.intro || "";
  renderAbout(site);

  const safe = (n) => load(n).catch(() => ({}));
  const [animals, collected, patterns, spirals, works] = await Promise.all(["animals", "collected", "patterns", "rabbit-holes", "works"].map(safe));
  const kids = {
    critters: (animals.specimens || []).map((s, i) => ({ text: s.common_name || s.name, href: `critters.html#sp-${i}`, image: s.image })),
    collected: (collected.images || []).map((c) => ({ text: c.title || c.source || "image", href: "collected.html", image: c.image })),
    patterns: (patterns.items || []).map((p) => ({ text: p.title, href: `patterns.html#${encodeURIComponent(p.id)}`, image: p.image || p.remote_image })),
    spirals: (spirals.dossiers || []).map((d) => ({ text: d.title, href: `dossier.html?d=${encodeURIComponent(d.slug)}`, image: d.cover })),
    works: [
      ...(works.projects || []).map((p) => ({ text: p.title, href: p.link || "works.html", image: p.image })),
      { text: "iNaturalist", href: "works.html#inaturalist", image: "" },
    ],
  };
  const branches = site.branches || [];

  // ---- trunk: two wavy strokes twisting around each other, with root curls ----
  const gTrunk = el("g", {}, world);
  ink(gTrunk, wave(0, 230, 0, 0, 10, 115, 1), 14, 0);
  ink(gTrunk, wave(0, 230, 0, 0, 10, 115, -1), 8, 0.1);
  ink(gTrunk, `M0,228 Q-50,236 -80,224` + curl(-80, 224, 16, Math.PI * 1.1, 1).replace("M", " L"), 5, 0.2);
  ink(gTrunk, `M0,228 Q50,236 80,224` + curl(80, 224, 16, -Math.PI * 0.1, -1).replace("M", " L"), 5, 0.2);
  el("text", { x: 0, y: 280, "text-anchor": "middle", class: "root-label fade", style: "animation-delay:1s" }, gTrunk).textContent = `${site.title} · root of everything`;

  const gStems = el("g", {}, world);
  const gSec = el("g", {}, world);
  const gSubsLayer = el("g", {}, world); // previews sit above every branch

  // neighbouring branches with the same `family` share one stem and fork near the top
  const slots = [];
  branches.forEach((b) => {
    const last = slots[slots.length - 1];
    if (b.family && last && last.family === b.family) last.members.push(b);
    else slots.push({ family: b.family, members: [b] });
  });
  const portrait = viewport.clientHeight > viewport.clientWidth;
  PS = portrait ? 1.8 : 1;
  const L = 900;
  slots.forEach((slot, si) => {
    const t = slots.length === 1 ? 0.5 : si / (slots.length - 1);
    // fan from upper-left to upper-right; narrower on tall (phone) screens so the tree fills them
    const ang = ((portrait ? -122 + t * 64 : -160 + t * 140) * Math.PI) / 180;
    const len = portrait ? (si % 2 ? 1500 : 1050) : L; // phones: tips at staggered heights so labels don't collide
    const flip = si % 2 ? 1 : -1;
    if (slot.members.length === 1) return clade(slot.members[0], 0, 0, ang, len, flip, 0.5);
    const fx = Math.cos(ang) * len * 0.38, fy = Math.sin(ang) * len * 0.38;
    ink(gStems, wave(0, 0, fx, fy, 16, 200, flip), 12, 0.5);
    if (slot.family) {
      const lx = fx + Math.cos(ang + Math.PI / 2) * 44, ly = fy + Math.sin(ang + Math.PI / 2) * 44 + 4;
      el("text", { x: lx, y: ly, "text-anchor": lx < fx ? "end" : "start", class: "family-label fade", style: "animation-delay:2.8s" }, gStems).textContent = slot.family;
    }
    const m = slot.members.length;
    slot.members.forEach((b, k) => clade(b, fx, fy, ang + (k - (m - 1) / 2) * (portrait ? 0.3 : 0.62), len * (portrait ? 0.62 + k * 0.38 : 0.72), k % 2 ? 1 : -1, 1.1));
  });

  function clade(b, ox, oy, ang, len, flip, delay) {
    const ex = ox + Math.cos(ang) * len, ey = oy + Math.sin(ang) * len;
    const sec = el("g", { class: "section", "data-key": b.key }, gSec);
    const gSide = el("g", { class: "subs" }, gSubsLayer); // tiny previews (hover)
    const gGrove = el("g", { class: "grove" }, gSubsLayer); // branches that grow on click
    sec.subs = gSide; sec.grove = gGrove;
    const stem = ink(sec, wave(ox, oy, ex, ey, 22, 210, flip), 9, delay, "stem");
    // a pair of curls at the tip, like a fern unrolling
    ink(sec, curl(ex, ey, 14, ang - 0.6, -1), 4, delay + 0.6);
    ink(sec, curl(ex, ey, 11, ang + 0.6, 1), 3.5, delay + 0.65);
    const box = header(sec, { x: ex, y: ey - 6, title: b.title, cat: b.catalog, desc: b.description, href: b.link, delay: delay + 0.8 });

    const items = kids[b.key] || [];
    const cx = box.left + box.w / 2, top = box.top, bw = box.w / PS;
    // previews are laid out at normal size, then scaled up with the label on phones
    for (const g of [gSide, gGrove]) g.setAttribute("transform", `translate(${cx},${top}) scale(${PS}) translate(${-cx},${-top})`);

    // hover: tiny previews on little curly twigs sprouting from the top of the label box
    const few = items.slice(0, 6);
    few.forEach((it, j) => {
      const t = few.length === 1 ? 0.5 : j / (few.length - 1);
      const ox = cx - bw / 2 + 14 + t * (bw - 28);
      const a = ((-150 + t * 120) * Math.PI) / 180;
      const tx = ox + Math.cos(a) * 26, ty = top + Math.sin(a) * 30;
      el("path", { d: wave(ox, top, tx, ty, 4, 20, j % 2 ? 1 : -1), "stroke-width": 1.6, class: "ink grow", pathLength: 1, style: `--d:${j * 0.12}s` }, gSide);
      tinyThumb(gSide, { x: tx + Math.cos(a) * 16, y: ty + Math.sin(a) * 14 - 2, delay: 0.5 + j * 0.12, ...it });
    });

    // click: new branches unfurl out of the box, each growing a picture at its tip
    const many = items.slice(0, 10);
    many.forEach((it, j) => {
      const t = many.length === 1 ? 0.5 : j / (many.length - 1);
      const a = ((-168 + t * 156) * Math.PI) / 180;
      const r = j % 2 ? 210 : 140;
      const ox = cx + Math.cos(a) * bw * 0.3, oy = top;
      const tx = cx + Math.cos(a) * r * 1.25, ty = top + Math.sin(a) * r;
      const side = j % 2 ? 1 : -1;
      const delay = 0.6 + j * 0.22;
      const ang2 = Math.atan2(ty - oy, tx - ox);
      el("path", { d: wave(ox, oy, tx, ty, 9, 60, side) + curl(tx, ty, 6, ang2, side).replace("M", " L"), "stroke-width": 2.6, class: "ink grow2", pathLength: 1, style: `--d:${delay}s` }, gGrove);
      grownThumb(gGrove, { x: tx + Math.cos(ang2) * 40, y: ty + Math.sin(ang2) * 34 - 6, delay: delay + 1.1, ...it });
    });
    sections.push(sec);
    let closeTimer;
    for (const g of [sec, gSide]) {
      g.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") { clearTimeout(closeTimer); openSection(sec, true); } });
      g.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && sec !== focused) closeTimer = setTimeout(() => sec.classList.remove("open"), 350); });
      g.addEventListener("focusin", () => { clearTimeout(closeTimer); openSection(sec, true); });
      g.addEventListener("focusout", (e) => { if (!sec.contains(e.relatedTarget) && !gSide.contains(e.relatedTarget) && sec !== focused) sec.classList.remove("open"); });
    }
  }

  // size the svg to its drawing; from here on only the CSS transform of #stage changes
  const bb = world.getBBox(), pad = 40;
  // the view fits the tree itself, not the hidden previews around it
  const boxes = [gTrunk, gStems, gSec].map((g) => g.getBBox()).filter((b) => b.width);
  const mx = Math.min(...boxes.map((b) => b.x)), my = Math.min(...boxes.map((b) => b.y));
  const fitBox = { x: mx - (bb.x - pad), y: my - (bb.y - pad), w: Math.max(...boxes.map((b) => b.x + b.width)) - mx, h: Math.max(...boxes.map((b) => b.y + b.height)) - my };
  svg.setAttribute("viewBox", `${bb.x - pad} ${bb.y - pad} ${bb.width + pad * 2} ${bb.height + pad * 2}`);
  svg.setAttribute("width", bb.width + pad * 2);
  svg.setAttribute("height", bb.height + pad * 2);
  svg.classList.add("unfurl");
  setupPanZoom(fitBox);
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
  if (matchMedia("(max-width: 700px)").matches) card.classList.add("hidden"); // phones: tucked away behind the About button
  card.querySelector(".close").onclick = () => card.classList.add("hidden");
  document.getElementById("about-toggle").onclick = () => card.classList.toggle("hidden");
}

/* ---------- pan / zoom ----------
   The tree is drawn once; moving and zooming only change a CSS transform on
   #stage, batched to one update per frame, so the browser can do it on the GPU. */
function setupPanZoom(fit) {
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
    const k = Math.min(w / fit.w, h / fit.h) * 0.94;
    return { k, x: (w - fit.w * k) / 2 - fit.x * k, y: (h - fit.h * k) / 2 - fit.y * k };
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
    const k = Math.max(0.15, Math.min(6, view.k * factor));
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

  // zoom so a client-space rectangle fills the view
  const zoomToRect = (b, fill = 0.88, ms = 650) => {
    const r = viewport.getBoundingClientRect();
    const wx = (b.left - r.left - view.x) / view.k, wy = (b.top - r.top - view.y) / view.k;
    const ww = b.width / view.k, wh = b.height / view.k;
    const k = Math.min(5, Math.min(r.width / ww, (r.height - 70) / wh) * fill);
    return animateTo({ k, x: r.width / 2 - (wx + ww / 2) * k, y: (r.height - 70) / 2 - (wy + wh / 2) * k }, ms);
  };
  const unfocus = () => { if (!focused) return; const f = focused; focused = null; f.classList.remove("open", "focused"); animateTo(fitView(), 600); };

  svg.addEventListener("click", async (e) => {
    const a = e.target.closest(".node");
    if (!a) { if (moved <= 4) { openSection(null, false); unfocus(); } return; }
    e.preventDefault();
    if (e.detail !== 0 && moved > 4) return;
    // first click on a clade's label zooms the tree in on that branch; the next click opens it
    const sec = a.closest(".section");
    if (a.classList.contains("main") && sec && sec !== focused && sec.grove.querySelector("a")) {
      const prev = focused; focused = sec;
      prev?.classList.remove("open", "focused");
      openSection(sec, true);
      // zoom onto the label and the space its new branches will grow into
      const r1 = a.getBoundingClientRect(), r2 = sec.grove.getBoundingClientRect();
      const left = Math.min(r1.left, r2.left), top = Math.min(r1.top, r2.top);
      sec.classList.add("focused"); // starts the branches growing (with a delay while we zoom)
      await zoomToRect({ left, top, width: Math.max(r1.right, r2.right) - left, height: Math.max(r1.bottom, r2.bottom) - top }, 0.78, 600);
      return;
    }
    const b = a.getBoundingClientRect(), r = viewport.getBoundingClientRect();
    const cx = b.left + b.width / 2 - r.left, cy = b.top + b.height / 2 - r.top;
    const k = Math.min(6, view.k * 1.6);
    await animateTo({ k, x: r.width / 2 - ((cx - view.x) / view.k) * k, y: r.height / 2 - ((cy - view.y) / view.k) * k }, 300);
    location.href = a.getAttribute("data-href");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") unfocus(); });

  document.getElementById("zoom-in").onclick = () => zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, 1.35);
  document.getElementById("zoom-out").onclick = () => zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, 1 / 1.35);
  document.getElementById("zoom-reset").onclick = () => { if (focused) unfocus(); else animateTo(fitView()); };
}

build();
