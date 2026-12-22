/* My Works: projects I've made, plus my iNaturalist feed. */
import { load, chrome, esc, picture, catno, pageHead } from "./common.js";

(async () => {
  const site = await chrome();
  const data = await load("works");
  const list = data.projects || [];
  document.getElementById("app").innerHTML = `
    ${pageHead({ title: "My Works", intro: data.intro })}
    <div class="grid works">
    ${list.map((p, i) => `
      <article class="card pinned">
        ${p.year ? `<span class="year">${esc(p.year)}</span>` : ""}
        ${picture(p.image, p.title)}
        <div class="body">
          <div class="label catno">${catno("MW", i)}</div>
          <h3>${p.link ? `<a href="${esc(p.link)}">${esc(p.title)}</a>` : esc(p.title)}</h3>
          <p style="font-size:.95rem">${esc(p.description)}</p>
          <div class="tags">${(p.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        </div>
      </article>`).join("") || `<p class="empty">Nothing here yet.</p>`}
    </div>
    <section class="inat" id="inaturalist">
      <h2>iNaturalist</h2>
      ${site.inaturalist_username
        ? `<p class="muted"><a href="https://www.inaturalist.org/people/${encodeURIComponent(site.inaturalist_username)}" target="_blank" rel="noopener">My observations on iNaturalist →</a></p>
           <iframe sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" title="iNaturalist observations" loading="lazy" style="width:100%;height:420px;border:1px solid var(--rule);background:#fff" srcdoc='${esc(`<script src="https://www.inaturalist.org/observations/${encodeURIComponent(site.inaturalist_username)}.widget?layout=small&limit=12&order=desc&order_by=observed_on"><\/script>`)}'></iframe>`
        : `<p class="empty">Add your iNaturalist username in the editor (Site, About &amp; Look) and your latest observations will show up here.</p>`}
    </section>`;
})();
