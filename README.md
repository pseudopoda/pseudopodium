# pseudopodium

A personal cabinet of curiosities, laid out as one big interactive tree of life.
Plain HTML/CSS/JS, no build step, hosted on GitHub Pages.

## Sections

| Page | What it is | Content file |
| --- | --- | --- |
| `index.html` | The tree: one coloured clade per section, hover to see its pictures, click to go in. About card pinned on top. | `content/site.json` |
| `critters.html` | Specimen cards, life list, taxonomy drawer. Only a name is needed per entry; the classification is fetched from GBIF. | `content/animals.json` |
| `collected.html` | Moodboard of saved images with source links. | `content/collected.json` |
| `patterns.html` | Draggable web of pictures with "reminds me of" threads and a Wander button. Shares a stem with Collected on the tree. | `content/patterns.json` |
| `spirals.html` / `dossier.html?d=slug` | Research dossiers with optional timeline, chart, map and fact sheet. | `content/rabbit-holes.json` |
| `works.html` | Projects, plus the iNaturalist feed. | `content/works.json` |

Images go in `media/`. When photos are pushed there, `.github/workflows/photo-metadata.yml`
strips GPS data and writes camera/date info to `media/exif.json`.

## Editing

Go to `/admin` on the live site, or straight to <https://app.pagescms.org>, sign in with GitHub
and pick this repo. The editor's fields are defined in `.pages.yml`. Colours live under
"Site, About & Look"; deeper styling is in `assets/css/site.css`.

## Running locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```
(Opening the HTML files directly won't work, because the pages fetch their JSON.)

## Publishing

Repository Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
