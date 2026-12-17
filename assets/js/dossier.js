/* One Rabbit Hole dossier: base template + optional blocks
   (timeline, chart, map, fact sheet). Empty blocks simply don't appear. */
import { load, chrome, esc, picture, catno, src } from "./common.js";

function chart(c) {
  const bars = (c.bars || []).filter((b) => b.label !== "" && !isNaN(+b.value));
  if (!bars.length) return "";
  const max = Math.max(...bars.map((b) => +b.value)) || 1;
  const rowH = 30, labelW = 130, w = 640, h = bars.length * rowH + 10;
  return `<section class="chart"><h2>${esc(c.title || "Chart")}</h2>
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(c.title || "bar chart")}">
      <line class="axis" x1="${labelW}" y1="0" x2="${labelW}" y2="${h}"/>
      ${bars.map((b, i) => {
        const bw = ((w - labelW - 60) * +b.value) / max, y = i * rowH + 6;
        return `<text x="${labelW - 8}" y="${y + 15}" text-anchor="end">${esc(b.label)}</text>
          <rect class="bar" x="${labelW}" y="${y}" width="${bw}" height="${rowH - 10}"><title>${esc(b.label)}: ${esc(b.value)}</title></rect>
          <text class="val" x="${labelW + bw + 6}" y="${y + 15}">${esc(b.value)}</text>`;
      }).join("")}
    </svg></section>`;
}

function map(m) {
  if (m?.lat == null || m.lat === "" || m.lon == null || m.lon === "") return "";
  const lat = +m.lat, lon = +m.lon, z = +m.zoom || 14, d = 180 / Math.pow(2, z);
  const bbox = [lon - d, lat - d / 2, lon + d, lat + d / 2].join(",");
  return `<section class="mapbox"><h2>Map</h2>
    <iframe loading="lazy" title="Map" src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}"></iframe>
    <p class="label"><a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${z}/${lat}/${lon}" target="_blank" rel="noopener">open larger map</a></p></section>`;
}

(async () => {
  await chrome();
  const data = await load("rabbit-holes");
  const slug = new URLSearchParams(location.search).get("d");
  const list = data.dossiers || [];
  const i = list.findIndex((d) => d.slug === slug);
  const app = document.getElementById("app");
  if (i < 0) { app.innerHTML = `<p class="empty">That dossier isn't on file. <a href="rabbit-holes.html">Back to the shelf</a>.</p>`; return; }
  const d = list[i];
  document.title = `${d.title} · ${document.title.split(" · ").pop()}`;
  app.innerHTML = `
  <article class="dossier">
    <p class="label"><a href="rabbit-holes.html">← Rabbit Holes</a> · <span class="catno">${catno("RH", i)}</span></p>
    <h1>${esc(d.title)}</h1>
    <figure class="cover">${picture(d.cover, d.title)}</figure>
    ${d.summary ? `<p class="summary">${esc(d.summary)}</p>` : ""}
    ${d.facts?.length ? `<section><h2>Fact sheet</h2><table class="factsheet">${d.facts.map((f) => `<tr><th>${esc(f.key)}</th><td>${esc(f.value)}</td></tr>`).join("")}</table></section>` : ""}
    ${d.notes ? `<section><h2>Notes</h2><div class="notes">${esc(d.notes)}</div></section>` : ""}
    ${d.timeline?.length ? `<section><h2>Timeline</h2><ol class="timeline">${d.timeline.map((t) => `<li><div class="when">${esc(t.when)}</div>${esc(t.what)}</li>`).join("")}</ol></section>` : ""}
    ${chart(d.chart || {})}
    ${map(d.map)}
    ${d.gallery?.length ? `<section><h2>Gallery</h2><div class="gallery">${d.gallery.map((g) => `<figure>${g.image ? `<a href="${esc(src(g.image))}" target="_blank">${picture(g.image, g.caption)}</a>` : picture("", g.caption)}<figcaption>${esc(g.caption || "")}</figcaption></figure>`).join("")}</div></section>` : ""}
    ${d.sources?.length ? `<section><h2>Sources</h2><ol class="sources">${d.sources.map((s) => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>` : esc(s.title)}</li>`).join("")}</ol></section>` : ""}
  </article>`;
})();
