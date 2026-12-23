# Noah's Portfolio

![Maintained Badge](https://img.shields.io/badge/maintained-yes-brightgreen)
![Website Status](https://img.shields.io/badge/website-live-green)

Welcome to the repo containing my personal portfolio website/project.

## How the site is put together

Everything that ships lives in [`docs/`](docs/) (served by GitHub Pages at [noahhathout.com](https://noahhathout.com)).

The site is one page, `docs/index.html`, plus the game on `docs/play.html`. Plain HTML, CSS, and JavaScript: no build step and no outside scripts.

| File | What it does |
| --- | --- |
| `docs/index.html` | The page. All of its text is in the markup, so every edit happens here |
| `docs/play.html`, `game.js` | Atari [Course]out and its shared leaderboard |
| `docs/site.js` | Both pages: theme switch, small-screen menu, copy buttons, and clips that play only on screen (with a pause button) |
| `docs/home.js` | Resume pop-up, project details, filters, search (Ctrl K), the note writer, and the scroll effects |
| `docs/pixel-kit.js` | Shared pixel-art palette + painter used by all the drawn scenes |
| `docs/hero-art.js` | Landing page: the pixel me and the landscape. The robot follows the cursor and drives past the places I've lived (landmarks come from `aboutStops` in `about.js`) |
| `docs/tabletop.js` | "Get in Pollux's way", a small cleaning-robot simulation |
| `docs/nodes.js` | The draggable block diagram beside BROS2 |
| `docs/timeline.js` | The timeline's icons, rail, and walker |
| `docs/about-portrait.js`, `about.js` | The Fuji portrait, places (`aboutStops`), and hobbies (`aboutQuests`) |
| `docs/skills.js` | The skill cubes and where each tool was used |
| `docs/contact.js`, `tv-channels.js` | The contact icons, the Boston skyline (its sky follows Boston time), and the TV's channels |
| `docs/locale.js` | Flag-emoji fallback for Windows and the Boston clock |
| `docs/assets/css/site.css` | Both pages: colours, the pixel frame (`.px`), header, footer, buttons |
| `docs/assets/css/` | One file per part: `home`, `about`, `skills`, `game`, `play` |
| `docs/assets/opt/` | Web-sized WebP/MP4 copies of the images and clips the pages load |

**Adding a project:** copy an `<article class="card">` in `docs/index.html`. `data-project` is its name in links and search, `data-cats` sets the
filters, and `.card__more` holds the points that show when the card is opened. For a clip, `data-src` is the MP4 and `poster` a WebP still.

**Adding a product:** copy the `<article class="product">` under "What I'm building now". They stack by themselves.

**Adding a role or a school:** copy a `<li class="stop">`. `data-sprite` picks its icon from `timeline.js`, `data-kind` is `work` or `school`.

**Swapping the resume:** replace `docs/assets/files/noah_hathout_resume.pdf` and keep the filename.

**Server (`server.js`, deployed on Render):** besides the game leaderboard it hosts the BROS2 early-access waitlist (the page doesn't call it right now): `GET /api/bros2/interest` (count), `POST /api/bros2/interest` (`{ email, role? }`), and `GET /api/bros2/interest/export`, which needs the header `x-admin-key` to match the `INTEREST_ADMIN_KEY` environment variable (export is off when it's unset). `DB_DIR` overrides the database folder (default `/data/db`) for local testing.

**PixelMe:** the sprite lives in `FACE` in `docs/hero-art.js`. The static copies (`assets/opt/PixelMe.webp`, `assets/images/pixelme-icon.png`, `pixelme-touch.png`, `PixelMe.png`, and the portrait on `assets/opt/og-card.jpg`) are that sprite exported at whole-number scales, so re-export them if you change it.

**Adding images:** drop the original in `docs/assets/images/`, then save a web-sized copy (WebP, around 1000px wide for projects and 320px for logos) in `docs/assets/opt/` and point the page at that copy.

**Preview locally:** `cd docs && python -m http.server 8000`, then open http://localhost:8000.

## Starter Template

I also keep a starter template in [`portfolio-starter-template/`](portfolio-starter-template/) for people who want a simple portfolio template without copying my exact site, content, styling, resume files, or assets.

Best use: copy only the contents of `portfolio-starter-template/` into a new repo, edit `content.js`, and publish that new repo with GitHub Pages.

If this starter helps you, a repo star or source-code credit is much appreciated :)
