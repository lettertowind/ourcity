# Waterways Map 水脉地图

An interactive site about Hangzhou's water culture: one map, three seasonal routes, three events.

中文说明（more detailed, for the maintaining team）: [README.md](README.md)　｜　Attributions: [CREDITS.md](CREDITS.md)

## Pages

| Page | File | What it does |
|---|---|---|
| Map | `index.html` | Overview of the three routes, route filter, scenic-only / full round-trip switch, distance and time, itinerary, resupply and exit points, point stories, search, locate-me, GPX |
| 3D tour | `tour.html` | First-person 3D scenes at six West Lake nodes (Quyuan, Su Causeway, Three Pools, Huxinting, Pinghu Qiuyue, Broken Bridge): look around, walk, tap hotspots for stories, change weather, one signature interaction per node. Between nodes the view lifts onto an antique-tinted map and an ink brush races along the real route |
| Stories and films | `stories.html` | Progress toward 20 cultural points, cards, reading panel, plan for six short films |
| Events and outputs | `events.html` | Three events, attendance target, recaps and aggregated feedback, six project outputs |
| Route guide | `guide.html?route=snow` | Printable (or save-as-PDF) guide per route, generated from the data |

The site is fully static: no backend, no build step, no npm dependencies. Updating content means editing a few files in `data/`.

The look borrows from a mounted handscroll: silk ground (taken from Dong Bangda's *Ten Views of West Lake* scroll), Ming brocade borders, brush-script headings, Kai-style body text and cinnabar seals. Every painting, font, model, sky and sound is a downloaded, openly licensed asset — see [CREDITS.md](CREDITS.md).

## Run locally

**Do not double-click the HTML files.** Opened from `file://`, browsers block the page from reading its scene data, 3D models and sky images, so the 3D tour cannot start (the page says so). Instead:

- **Windows**: double-click `START-Windows.bat`. It starts a small local server with the built-in PowerShell and opens the browser; nothing to install. Close the console window to stop.
- **macOS**: double-click `START-macOS.command` (first time: right-click → Open if Gatekeeper complains). Needs Python 3.
- **Linux**: run `./START-Linux.sh`.
- **Command line**: `python3 -m http.server 8000` in the site folder, then open <http://localhost:8000/>.

Once deployed to a web server (https) none of this applies.

## Map service

The site uses **AMap (高德) JS API 2.0** — fast in mainland China, with base map and satellite imagery, and the project's existing coordinates are already in AMap's GCJ-02 system. All settings are in `js/config.js`.

1. Sign in at <https://console.amap.com> → create an app → add a key for platform **Web端 (JS API)**.
2. Put the **Key** and **security code** into `amap.key` and `amap.securityJsCode`.
3. Before going live, set a **domain whitelist** for the key in the console.
4. The key currently in the file is the one that came with the original `index.html`. Replace it with one owned by the team and check the quota.

Optionally, keep the security code off the front end by proxying through your own server and setting `amap.serviceHost` (Nginx snippet in the Chinese README).

If AMap fails to load, the map page falls back to an SVG route sketch and stays usable; the tour explains that it cannot start.

## Maintaining content

| To change | Edit |
|---|---|
| Stories, key points, sources, verification status | `data/pois.js` |
| Photo and 3D-model authors and licences | `data/media.js` |
| Route segments, stop order, dwell times, resupply / exits / alternatives | `data/routes.js` |
| Track coordinates (GCJ-02) | `data/tracks.js` |
| Films, events, outputs | `data/project.js` |
| Targets (20 / 6 / 3 / 30) and external links | `js/config.js` |

Each file starts with a field reference. After editing, run:

```bash
node tools/validate.mjs
```

It catches bad ids, missing files and unlicensed media, and prints current progress. Node is only needed for the tools, not for the site.

Other tools: `node tools/export-gpx.mjs` writes archive GPX files (converted to WGS-84) to `downloads/gpx/`; `tools/build-models.mjs` compresses downloaded glb models (usage in the file header).

Rules worth knowing:

- A point may only be marked `verified` once every source has an edition and page number. The validator enforces this. Everything is currently `draft`.
- After an event, enter only **aggregated** feedback. Do not put registration lists, attendance sheets or raw questionnaire responses in this repository — it is a public site.
- Field-recorded GPS tracks are WGS-84 and must be converted to GCJ-02 before going into `data/tracks.js` (`WM.geo.wgs2gcj` in `js/core.js`).
- Only use redistributable media (original, public domain, CC0, CC BY, CC BY-SA) and record author and licence.

In the tour, `__tour.next(3)` in the browser console jumps to the fourth node, and `__tour.engine.setWeather('night')` changes the weather.

**3D scenes.** Each node covers about 1.3 km square, baked by `tools/scenes/build.mjs` from AWS Terrain Tiles elevation and OpenStreetMap shorelines, bridges and building outlines into `assets/scenes/`. Node positions, hotspots and interactions live in `data/scenes.js`. The Chinese README has step-by-step instructions for moving or adding a node.

## Deploy

Upload the folder to any static host.

- For an audience in Hangzhou: a mainland object-storage static site (Aliyun OSS, Tencent COS) with CDN. A custom domain needs ICP filing; university web space also works.
- For internal previews: GitHub Pages, Cloudflare Pages, Vercel or Gitee Pages work but are unreliable from mainland China.
- Serve over **https** — the locate-me button needs it.
- Add the production domain to the AMap key whitelist.
- `tools/`, `legacy/`, `downloads/`, `docs/` and the READMEs need not be uploaded.

The repository is about 60 MB, mostly on-demand Chinese font slices, sky panoramas and 3D assets. A normal page loads about 2–3 MB; the 3D tour about 15–20 MB on first entry, then shares the cache across nodes.

## Current state and known limits

- **All stories are first drafts.** The 19 entries were drafted while building the site. Quotations, dates and names have not been checked against the books, and every source still lacks edition and page. They need the team's verification before publication.
- **Only the core West Lake line reuses the project's original geometry.** The Beishan Street leg, all campus approach and return rides, and the whole Longjing and springs/streams/river routes are drafts from AMap routing and have not been walked. Resupply and exit points are likewise unconfirmed.
- The tea-hill trail is a placeholder; the 20th cultural point is not chosen yet.
- **The 3D tour is a reconstruction, not real imagery.** Terrain, shorelines and bridge and building positions are real data; their appearance is procedural or generic (one stone-arch bridge design, white-wall/grey-tile buildings, a generic double-eaved pavilion). Elevation is 30 m resolution, so shores are occasionally off.
- **Seal-script glyphs and the guqin music were not downloaded**: Wikimedia Commons rate-limited this build environment. Seals use the brush font for now; the Chinese README explains how to add both.
- Photos come from Wikimedia Commons, not the team, and seasons vary. Two points have no photo yet.
- On browsers without WebGL the tour explains this on its opening screen and points back to the map.
- The interface is Chinese only, with English subtitles on headings.
