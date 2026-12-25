# Noah's Portfolio

![Maintained Badge](https://img.shields.io/badge/maintained-yes-brightgreen)
![Website Status](https://img.shields.io/badge/website-live-green)

Welcome to the repo containing my personal portfolio website/project.

## How the site is put together

Everything that ships lives in [`docs/`](docs/) (served by GitHub Pages at [noahhathout.com](https://noahhathout.com)).

The site is one page, `docs/index.html`, plus the game on `docs/play.html`. Plain HTML, CSS, and JavaScript: no build step and no outside scripts.

| File | What it does |
| --- | --- |
| `docs/index.html` | The page. All of its text is in the markup, so most edits happen here |
| `docs/play.html`, `game.js` | Atari [Course]out and its shared leaderboard |
| `docs/404.html` | "Level not found". One file on purpose: it answers for any address, so its styles and its drawing are inside it |
| `docs/pixel-kit.js` | Shared pixel-art palette, painter, and animation loop used by the drawn scenes |
| `docs/site.js` | Both pages: theme switch, small-screen menu, copy buttons, "Pause animations" (`data-still` on `<html>`), holding the page still behind a dialog, and clips that play only on screen (with a pause button) |
| `docs/home.js` | Where you are in the header, resume pop-up, search (Ctrl K or /), the note writer, the small icons, and the scroll effects |
| `docs/hero-art.js` | Landing page: the pixel me and the landscape. The robot follows the cursor and drives past the places I've lived (landmarks come from `aboutStops` in `about.js`) |
| `docs/guide.js` | "Let my robot show you around", the 60-second tour. `window.siteGuide.start()` and `.stop()` |
| `docs/world.js` | The strips of landscape between sections, and the small robot on the progress line |
| `docs/projects.js` | Project cards, their detail view (each project has its own address), and the filters |
| `docs/tabletop.js` | "Get in Pollux's way", a small cleaning-robot simulation that plans with A* on the map it builds |
| `docs/pixel3d.js`, `pixel-arm.js` | A tiny 3D renderer that draws pixel art, and the six-joint robot arm built on it |
| `docs/sorter.js` | "Give Trashformer something to sort", a small sorting simulation |
| `docs/nodes.js` | The blocks beside BROS2 that run a small drawn robot |
| `docs/timeline.js` | Experience and education: the chart, the icons, the rail, and the walker; also the awards |
| `docs/about-portrait.js`, `about.js` | The Fuji portrait and the places (`aboutStops`). The hobbies are markup in `index.html`; `arm.js` brings them to life |
| `docs/arm.js` | The robot arm that fetches a hobby |
| `docs/skills.js` | The skill list's links to where each tool was used, and the toolbox of cubes |
| `docs/contact.js`, `tv-channels.js` | The contact icons, the Boston riverbank (its sky follows Boston time) where the robot arrives with what the arm last fetched, and the TV's channels |
| `docs/locale.js` | Flag-emoji fallback for Windows and the Boston clock |
| `docs/assets/css/site.css` | Both pages: colours, the pixel frame (`.px`), header, footer, buttons |
| `docs/assets/css/home.css` | Landing page, short version, character sheet, contact, search |
| `docs/assets/css/` | One file per part for the rest: `projects`, `table`, `sorter`, `bros2`, `experience`, `about`, `arm`, `skills`, `world`, `guide`, `game`, `play` |
| `docs/assets/opt/` | Web-sized WebP/MP4 copies of the images and clips the pages load |

**After changing a script or a stylesheet:** raise the `?v=` at the end of its address in `index.html` (and `play.html`), so browsers fetch the new one.

**Adding a project:** copy an `<article class="card">` in `docs/index.html`. `data-project` is its name in links and search, `data-cats` sets the
filters, and `.card__more` holds the points that show when the card is opened. For a clip, `data-src` is the MP4 and `poster` a WebP still
(`data-poster` works too, and waits until the card is near the screen). To list it under a skill cube, add `p:<name>` to that skill's `uses` in `docs/skills.js`.

**Adding a product:** copy the `<article class="product">` under "What I'm building now". They stack by themselves.

**Adding a role or a school:** copy a `<li class="stop">`. `data-sprite` picks its icon from `timeline.js`, `data-kind` is `work` or `school`, and
`data-role` is its name in search and in `ROLES` in `docs/skills.js`.

**Changing the character sheet:** one `<div>` per row under `class="sheet"` in `docs/index.html`. `data-icon` picks a 9x9 icon from `ICONS` in `docs/home.js`.

**Search:** sections and actions are the two lists at the top of the search part of `docs/home.js`, each with hidden words that also find it. Projects and timeline stops add themselves.

**Swapping the resume:** replace `docs/assets/files/noah_hathout_resume.pdf` and keep the filename.

**Server (`server.js`, deployed on Render):** besides the game leaderboard it hosts the BROS2 early-access waitlist (the page doesn't call it right now): `GET /api/bros2/interest` (count), `POST /api/bros2/interest` (`{ email, role? }`), and `GET /api/bros2/interest/export`, which needs the header `x-admin-key` to match the `INTEREST_ADMIN_KEY` environment variable (export is off when it's unset). `DB_DIR` overrides the database folder (default `/data/db`) for local testing.

**PixelMe:** the sprite lives in `FACE` in `docs/hero-art.js`. The static copies (`assets/opt/PixelMe.webp`, `assets/images/pixelme-icon.png`, `pixelme-touch.png`, `PixelMe.png`, and the portrait on `assets/opt/og-card.jpg`, the 1200x630 picture that shows when the site is shared) are that sprite exported at whole-number scales, so re-export them if you change it.

**Adding images:** drop the original in `docs/assets/images/`, then save a web-sized copy (WebP, around 1000px wide for projects and 320px for logos) in `docs/assets/opt/` and point the page at that copy.

**Preview locally:** `cd docs && python -m http.server 8000`, then open http://localhost:8000.

## Starter Template

I also keep a starter template in [`portfolio-starter-template/`](portfolio-starter-template/) for people who want a simple portfolio template without copying my exact site, content, styling, resume files, or assets.

Best use: copy only the contents of `portfolio-starter-template/` into a new repo, edit `content.js`, and publish that new repo with GitHub Pages.

If this starter helps you, a repo star or source-code credit is much appreciated :)
