/* About: the same card as on the homepage, full size. */
import { chrome, esc, src } from "./common.js";

(async () => {
  const site = await chrome();
  const a = site.about || {};
  document.getElementById("app").innerHTML = `
    <div style="max-width:560px;margin:2rem auto">
      <article class="card pinned about-card" style="position:static;width:auto;transform:rotate(-.6deg)">
        <div class="body" style="padding:1.6rem 1.8rem">
          <span class="label">Keeper of the collection</span>
          ${a.avatar ? `<img class="avatar" src="${esc(src(a.avatar))}" alt="" style="width:110px;height:110px">` : ""}
          <h1 style="font-size:2.2rem">${esc(a.name)}</h1>
          <p style="font-size:1.05rem">${esc(a.blurb)}</p>
          <div class="specimen-label links" style="gap:.5rem 1rem">
            ${a.email ? `<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>` : ""}
            ${(a.socials || []).map((s) => `<a href="${esc(s.url)}" rel="me noopener" target="_blank">${esc(s.label)}</a>`).join("")}
          </div>
        </div>
      </article>
    </div>`;
})();
