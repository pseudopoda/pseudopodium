/* My Works: projects I've made. */
import { load, chrome, esc, picture, catno, pageHead } from "./common.js";

(async () => {
  await chrome();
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
    </div>`;
})();
