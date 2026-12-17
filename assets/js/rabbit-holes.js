/* Rabbit Holes: a shelf of research dossiers. */
import { load, chrome, esc, picture, catno, pageHead } from "./common.js";

(async () => {
  await chrome();
  const data = await load("rabbit-holes");
  const list = data.dossiers || [];
  const extras = (d) => [d.timeline?.length && "timeline", d.chart?.bars?.length && "chart", d.map?.lat != null && d.map?.lat !== "" && "map", d.facts?.length && "fact sheet", d.gallery?.length && `${d.gallery.length} pictures`].filter(Boolean);
  document.getElementById("app").innerHTML = `
    ${pageHead({ title: "Rabbit Holes", intro: data.intro, drawer: `<span class="label">${list.length} dossiers on file</span>` })}
    <div class="dossier-list" style="display:grid;gap:2rem">
    ${list.map((d, i) => `
      <article class="card">
        <span class="folder-tab">${catno("RH", i)}</span>
        ${picture(d.cover, d.title)}
        <div class="body">
          <h2><a href="dossier.html?d=${encodeURIComponent(d.slug)}">${esc(d.title)}</a></h2>
          <p>${esc(d.summary)}</p>
          <div class="label">${extras(d).map((x) => `<span class="tag">${esc(x)}</span>`).join(" ")}</div>
        </div>
      </article>`).join("") || `<p class="empty">No dossiers yet.</p>`}
    </div>`;
})();
