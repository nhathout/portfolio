# Noah's Portfolio

![Maintained Badge](https://img.shields.io/badge/maintained-yes-brightgreen)
![Website Status](https://img.shields.io/badge/website-live-green)

Welcome to the repo containing my personal portfolio website/project.

## How the site is put together

Everything that ships lives in [`docs/`](docs/) (served by GitHub Pages at [noahhathout.com](https://noahhathout.com)).

There are two pages: `docs/index.html` (robots, products, experience, the pixel portrait, places, hobbies, skills, contact) and
`docs/beyond.html`, called Play in the menu (the course game, the moves and hobbies in pixel art, and the TV). No build step and no outside scripts.

| File | What it does |
| --- | --- |
| `docs/index.html` | Home page. All of its text is in the markup, so every edit happens here |
| `docs/graph.css` | Both pages: fonts, colours, header, buttons, blocks, and everything on the home page |
| `docs/graph.js` | Home page: theme, search, the opening graph and its tour, the wire down the page, clips, the table simulation, the BROS2 plug, the timeline, and the skill wires |
| `docs/graph-places.js` | Home page: the map and the route under "Where I've lived" |
| `docs/graph-toys.js` | Home page: the hobbies you plug in |
| `docs/graph-parts.js` | Home page: the roots wires, the game preview, the project filter, the quick note, and the Boston skyline |
| `docs/about-portrait.js` | Home page: the Fuji portrait, painted in small steps once it is near the screen |
| `docs/pixel-kit.js` | Both pages: the pixel-art palette and painter |
| `docs/beyond.html`, `docs/graph-play.css` | Second page and its styles |
| `docs/beyond.js` | Second page: theme, menu, flag-emoji fallback for Windows, and the Boston clock |
| `docs/game.js` | Second page: Atari [Course]out and its shared leaderboard |
| `docs/about.js` | Second page: moves (`aboutStops`) and hobbies (`aboutQuests`) |
| `docs/tv-channels.js` | Second page: the TV's channels |
| `docs/assets/opt/` | Web-sized WebP/MP4 copies of the images and clips the pages load |

**The opening graph:** each project is an `<a class="gn gn--proj">` in `docs/index.html`. `data-from` lists what it uses (see, learn, plan, build)
and the wires follow from that. The order in the list is the order on the page and in the tour.

**Adding a robotics project:** copy an `<article class="block card">` in the Robotics projects section of `docs/index.html`. For a clip,
use the `.clip` box (`data-src` is the MP4, `poster` is a WebP still). For a photo, put an `<img>` in the same box.

**Adding a product:** copy the `<article class="block bros">` under "What I'm building now".

**Adding a smaller project:** add an `<li>` to the list in "Software and other projects".

**Swapping the resume:** replace `docs/assets/files/noah_hathout_resume.pdf` and keep the filename.

**Server (`server.js`, deployed on Render):** besides the game leaderboard it hosts the BROS2 early-access waitlist (the page doesn't call it right now): `GET /api/bros2/interest` (count), `POST /api/bros2/interest` (`{ email, role? }`), and `GET /api/bros2/interest/export`, which needs the header `x-admin-key` to match the `INTEREST_ADMIN_KEY` environment variable (export is off when it's unset). `DB_DIR` overrides the database folder (default `/data/db`) for local testing.

**PixelMe:** the sprite lives in `FACE` in `docs/hero-art.js`. The static copies (`assets/opt/PixelMe.webp`, `assets/images/pixelme-icon.png`, `pixelme-touch.png`, `PixelMe.png`, and the portrait on `assets/opt/og-card.jpg`) are that sprite exported at whole-number scales, so re-export them if you change it.

**Adding images:** drop the original in `docs/assets/images/`, then save a web-sized copy (WebP, around 1000px wide for projects and 320px for logos) in `docs/assets/opt/` and point the page at that copy.

**Preview locally:** `cd docs && python -m http.server 8000`, then open http://localhost:8000.

## Starter Template

I also keep a starter template in [`portfolio-starter-template/`](portfolio-starter-template/) for people who want a simple portfolio template without copying my exact site, content, styling, resume files, or assets.

Best use: copy only the contents of `portfolio-starter-template/` into a new repo, edit `content.js`, and publish that new repo with GitHub Pages.

If this starter helps you, a repo star or source-code credit is much appreciated :)
