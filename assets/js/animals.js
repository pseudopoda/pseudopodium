/* Animals (and plants, fungi…): specimen cards + an auto-built taxonomy tree.
   Each entry only needs a name; the full classification comes from GBIF. */
import { load, chrome, esc, picture, catno, pageHead, exif, src } from "./common.js";

const RANKS = ["kingdom", "phylum", "class", "order", "family", "genus", "species"];
const app = document.getElementById("app");
const wiki = (name) => `https://en.wikipedia.org/wiki/${encodeURIComponent(name.replace(/ /g, "_"))}`;

async function classify(name) {
  const key = `taxo:v1:${name.toLowerCase()}`;
  const hit = localStorage.getItem(key);
  if (hit) return JSON.parse(hit);
  try {
    const r = await fetch(`https://api.gbif.org/v1/species/match?verbose=false&name=${encodeURIComponent(name)}`);
    const j = await r.json();
    if (j.matchType === "NONE") return null;
    const t = { rank: (j.rank || "").toLowerCase(), key: j.usageKey };
    for (const rk of RANKS) if (j[rk]) t[rk] = j[rk];
    if (t.rank === "species" && j.canonicalName) t.species = j.canonicalName;
    localStorage.setItem(key, JSON.stringify(t));
    return t;
  } catch {
    return null; // offline: the card still shows, just without classification
  }
}

function card(s, i, exifData) {
  const t = s.taxo || {};
  const shown = RANKS.filter((rk) => t[rk]);
  const ex = exifData[src(s.image)] || null;
  const isSpecies = t.rank === "species";
  return `
  <article class="card specimen" id="sp-${i}">
    ${picture(s.image, s.common_name || s.name)}
    <div class="body">
      <div class="label"><span class="catno">${catno("AN", i)}</span> · ${esc(t.kingdom || "unsorted")}</div>
      <h3>${esc(s.common_name || s.name)}</h3>
      <div><i>${esc(s.name)}</i> ${s.unidentified ? '<span class="tag unid">unidentified</span>' : ""} ${!isSpecies && !s.unidentified && t.rank ? `<span class="tag">${esc(t.rank)} only</span>` : ""}</div>
      ${s.fun_fact ? `<div class="funfact">${esc(s.fun_fact)}</div>` : ""}
      ${s.notes ? `<p class="muted" style="font-size:.9rem;margin:.5rem 0 0">${esc(s.notes)}</p>` : ""}
      <div class="specimen-label">
        ${s.locality ? `<b>Loc.</b> ${esc(s.locality)}<br>` : ""}
        ${s.date || ex?.date ? `<b>Date</b> ${esc(s.date || ex.date)}<br>` : ""}
        ${ex?.camera ? `<b>Cam.</b> ${esc(ex.camera)}${ex.settings ? ` · ${esc(ex.settings)}` : ""}<br>` : ""}
        ${shown.length ? `<span class="taxo">${shown.map((rk) => `<a href="${wiki(t[rk])}" target="_blank" rel="noopener" title="${rk}">${esc(t[rk])}</a>`).join(" › ")}</span>` : '<span class="taxo">classification unavailable</span>'}
      </div>
    </div>
  </article>`;
}

function buildTree(specimens) {
  const root = { children: new Map(), items: [] };
  specimens.forEach((s, i) => {
    let node = root;
    for (const rk of RANKS) {
      const v = s.taxo?.[rk];
      if (!v) break;
      if (!node.children.has(v)) node.children.set(v, { name: v, rank: rk, children: new Map(), items: [] });
      node = node.children.get(v);
    }
    node.items.push({ s, i });
  });
  const count = (n) => n.items.length + [...n.children.values()].reduce((a, c) => a + count(c), 0);
  const render = (n, depth) => {
    const kids = [...n.children.values()].sort((a, b) => a.name.localeCompare(b.name));
    return `<ul>${kids
      .map((c) => {
        const leafOnly = c.rank === "species";
        const items = c.items.map(({ s, i }) => `<li class="sp">${esc(s.common_name || s.name)}${s.unidentified ? ' <span class="tag unid">unidentified</span>' : ""}<a class="jump" href="#sp-${i}">${catno("AN", i)}</a></li>`).join("");
        if (leafOnly)
          return `<li><span class="rank">sp.</span><a class="sp" href="${wiki(c.name)}" target="_blank" rel="noopener">${esc(c.name)}</a> ${c.items.map(({ s, i }) => `<a class="jump" href="#sp-${i}" style="font-family:var(--font-label);font-size:.65rem">${catno("AN", i)}</a>`).join(" ")}</li>`;
        return `<li><details ${depth < 2 ? "open" : ""}><summary><span class="rank">${c.rank}</span><a href="${wiki(c.name)}" target="_blank" rel="noopener">${esc(c.name)}</a> <span class="count">(${count(c)})</span></summary>${render(c, depth + 1)}${items ? `<ul>${items}</ul>` : ""}</details></li>`;
      })
      .join("")}</ul>`;
  };
  const unsorted = root.items.map(({ s, i }) => `<li class="sp">${esc(s.common_name || s.name)} <a class="jump" href="#sp-${i}">${catno("AN", i)}</a></li>`).join("");
  return render(root, 0) + (unsorted ? `<ul><li><span class="rank">unsorted</span><ul>${unsorted}</ul></li></ul>` : "");
}

async function main() {
  const site = await chrome();
  const data = await load("animals");
  const specimens = data.specimens || [];
  app.innerHTML = pageHead({ title: "Animals", intro: data.intro }) + `<p class="empty">Looking up classifications…</p>`;
  const [taxa, exifData] = await Promise.all([Promise.all(specimens.map((s) => classify(s.name))), exif()]);
  specimens.forEach((s, i) => (s.taxo = taxa[i]));

  const species = new Set(specimens.filter((s) => s.taxo?.rank === "species").map((s) => s.taxo.species));
  const kingdoms = [...new Set(specimens.map((s) => s.taxo?.kingdom).filter(Boolean))].sort();
  const stats = `<div class="stats">
    <div class="stat"><span class="n">${species.size}</span><span class="label">life list</span></div>
    <div class="stat"><span class="n">${specimens.length}</span><span class="label">specimens</span></div>
    <div class="stat"><span class="n">${specimens.filter((s) => s.unidentified).length}</span><span class="label">mysteries</span></div></div>`;

  app.innerHTML = `
    ${pageHead({ title: "Animals", intro: data.intro, drawer: stats })}
    <div class="toolbar">
      <input type="search" id="q" placeholder="Search names, places…" aria-label="Search specimens">
      <select id="kingdom" aria-label="Kingdom"><option value="">All kingdoms</option>${kingdoms.map((k) => `<option>${esc(k)}</option>`).join("")}</select>
      <label class="label"><input type="checkbox" id="unid"> only unidentified</label>
    </div>
    <div class="grid" id="cards"></div>
    <h2 style="margin-top:2.5rem">Taxonomy drawer</h2>
    <p class="muted" style="font-size:.95rem">Everything above, sorted into the tree of life. Names link to Wikipedia.</p>
    <div class="taxo-tree">${buildTree(specimens)}</div>
    ${site.inaturalist_username ? `<section class="inat"><h2>Recently on iNaturalist</h2><iframe title="iNaturalist observations" style="width:100%;height:420px;border:1px solid var(--rule);background:#fff" srcdoc='${esc(`<script src="https://www.inaturalist.org/observations/${encodeURIComponent(site.inaturalist_username)}.widget?layout=small&limit=12&order=desc&order_by=observed_on"><\/script>`)}'></iframe></section>` : ""}
  `;

  const q = document.getElementById("q"), ks = document.getElementById("kingdom"), un = document.getElementById("unid");
  const fromHash = new URLSearchParams(location.hash.slice(1)).get("kingdom");
  if (fromHash) ks.value = fromHash;
  const draw = () => {
    const term = q.value.trim().toLowerCase();
    const html = specimens
      .map((s, i) => [s, i])
      .filter(([s]) => (!ks.value || s.taxo?.kingdom === ks.value) && (!un.checked || s.unidentified))
      .filter(([s]) => !term || [s.name, s.common_name, s.locality, s.notes, ...RANKS.map((r) => s.taxo?.[r])].join(" ").toLowerCase().includes(term))
      .map(([s, i]) => card(s, i, exifData))
      .join("");
    document.getElementById("cards").innerHTML = html || `<p class="empty">Nothing in this drawer.</p>`;
  };
  [q, ks, un].forEach((x) => x.addEventListener("input", draw));
  draw();
}

main();
