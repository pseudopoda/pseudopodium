/* Shared helpers for every page: loads content JSON, applies the
   theme from content/site.json, and draws the header & footer. */

const NAV = [
  ["index.html", "Tree"],
  ["animals.html", "Animals"],
  ["patterns.html", "Patterns"],
  ["collected.html", "Collected"],
  ["rabbit-holes.html", "Rabbit Holes"],
  ["works.html", "Works"],
  ["about.html", "About"],
];

const cache = {};
export async function load(name) {
  if (!cache[name]) {
    cache[name] = fetch(`content/${name}.json`, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(`Could not load content/${name}.json`);
      return r.json();
    });
  }
  return cache[name];
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* Paths saved by the CMS start with "/media/…". Make them relative so the
   site also works when served from a sub-path (user.github.io/repo/). */
export function src(path) {
  if (!path) return "";
  if (/^(https?:)?\/\//.test(path) || path.startsWith("data:")) return path;
  return path.replace(/^\//, "");
}

/* An <img>, or a hatched "photo pending" box when there's no image yet. */
export function picture(path, alt = "", cls = "photo", style = "") {
  if (path) return `<img class="${cls}" src="${esc(src(path))}" alt="${esc(alt)}" loading="lazy" ${style ? `style="${style}"` : ""}>`;
  return `<div class="ph" ${style ? `style="${style}"` : ""}><span>${esc(alt || "image pending")}</span></div>`;
}

export function catno(prefix, i) {
  return `${prefix}.${String(i + 1).padStart(3, "0")}`;
}

export function applyTheme(site) {
  const t = site.theme || {};
  const root = document.documentElement.style;
  const map = { paper: "--paper", card: "--card", ink: "--ink", accent: "--accent", accent_2: "--accent-2", accent_3: "--accent-3" };
  for (const [k, v] of Object.entries(map)) if (t[k]) root.setProperty(v, t[k]);
  if (t.paper) root.setProperty("--paper-2", `color-mix(in srgb, ${t.paper} 88%, #b9a57a)`);
}

export async function chrome() {
  const site = await load("site");
  applyTheme(site);
  const here = location.pathname.split("/").pop() || "index.html";
  const header = document.createElement("header");
  header.className = "site-header";
  header.innerHTML = `
    <a class="brand" href="index.html">${esc(site.title)}<small>${esc(site.tagline || "")}</small></a>
    <nav aria-label="Sections">${NAV.map(([href, label]) => `<a href="${href}" ${href === here || (here === "dossier.html" && href === "rabbit-holes.html") ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
  document.body.prepend(header);
  if (!document.body.classList.contains("home")) {
    const footer = document.createElement("footer");
    footer.className = "site-footer";
    footer.innerHTML = `${esc(site.title)} · catalogued by ${esc(site.about?.name || "")} · <a href="admin/">edit</a>`;
    document.body.append(footer);
  }
  document.title = document.title ? `${document.title} · ${site.title}` : site.title;
  return site;
}

export function pageHead({ title, intro, drawer = "" }) {
  return `<div class="page-head"><div><h1>${esc(title)}</h1>${intro ? `<p class="intro">${esc(intro)}</p>` : ""}</div><div class="drawer">${drawer}</div></div>`;
}

/* Camera info written by the GitHub Action (media/exif.json); GPS is never kept. */
let exifPromise;
export function exif() {
  exifPromise ??= fetch("media/exif.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return exifPromise;
}
