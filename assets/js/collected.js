/* Collected Images: a moodboard of saved pictures, credited back to the source. */
import { load, chrome, esc, picture, pageHead } from "./common.js";

(async () => {
  await chrome();
  const data = await load("collected");
  const imgs = data.images || [];
  const sources = [...new Set(imgs.map((i) => i.source).filter(Boolean))];
  const app = document.getElementById("app");
  app.innerHTML = `
    ${pageHead({ title: "Collected Images", intro: data.intro, drawer: `<span class="label">${imgs.length} pinned</span>` })}
    <div class="toolbar"><select id="src" aria-label="Source"><option value="">All sources</option>${sources.map((s) => `<option>${esc(s)}</option>`).join("")}</select></div>
    <div class="mood" id="mood"></div>`;
  const sel = document.getElementById("src");
  const draw = () => {
    document.getElementById("mood").innerHTML = imgs
      .filter((i) => !sel.value || i.source === sel.value)
      .map((i) => `<figure>${picture(i.image, i.title, "", i.image ? "" : `--ar:${esc(i.aspect || "3/4")}`)}
        <figcaption><span>${esc(i.title || "")}</span>${i.source_url ? `<a href="${esc(i.source_url)}" target="_blank" rel="noopener">${esc(i.source || "source")}</a>` : `<span>${esc(i.source || "")}</span>`}</figcaption></figure>`)
      .join("") || `<p class="empty">The board is empty.</p>`;
  };
  sel.oninput = draw;
  draw();
})();
