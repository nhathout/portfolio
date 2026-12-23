# Noah's Portfolio

![Maintained Badge](https://img.shields.io/badge/maintained-yes-brightgreen)
![Website Status](https://img.shields.io/badge/website-live-green)

Welcome to the repo containing my personal portfolio website/project.

## How the site is put together

Everything that ships lives in [`docs/`](docs/) (served by GitHub Pages at [noahhathout.com](https://noahhathout.com)).

There are two pages: `docs/index.html` (work: robotics projects, products, experience, skills, contact) and
`docs/beyond.html` (everything else: the pixel portrait, places, hobbies, and the game). No build step and no outside scripts.

| File | What it does |
| --- | --- |
| `docs/index.html` | Home page. All of its text is in the markup, so every edit happens here |
| `docs/beyond.html` | Second page |
| `docs/site.js` | Both pages: theme switch, small-screen menu, copy-email button, and clips that play only on screen (with a pause button) |
| `docs/contact.js` | The Boston skyline at the bottom of the home page (its sky follows Boston time) |
| `docs/pixel-kit.js` | Shared pixel-art palette + painter used by all the drawn scenes |
| `docs/beyond.js` | Second page: flag-emoji fallback for Windows and the Boston clock |
| `docs/hero-art.js` | Second page: the landscape behind the title (the robot follows the cursor) |
| `docs/about-portrait.js` | Second page: the Fuji portrait, with dusk/night palettes that follow the theme |
| `docs/about.js` | Second page: places (`aboutStops`) and hobbies (`aboutQuests`) |
| `docs/tv-channels.js` | Second page: the TV's channels |
| `docs/game.js` | Second page: Atari [Course]out and its shared leaderboard |
| `docs/assets/css/site.css` | Both pages: fonts, colours, header, footer, buttons |
| `docs/assets/css/home.css` | Home page |
| `docs/assets/css/beyond*.css`, `about.css`, `game.css` | Second page. `beyond-base` and `beyond-theme` are what is left of the older theme |
| `docs/assets/opt/` | Web-sized WebP/MP4 copies of the images and clips the pages load |

**Adding a robotics project:** copy an `<article class="project">` in the Robotics projects section of `docs/index.html`. For a clip,
use the `.clip` box (`data-src` is the MP4, `poster` is a WebP still). For a photo, use `.shot`.

**Adding a product:** copy the `<article class="product">` under "What I'm building now". Two products sit side by side by themselves.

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
