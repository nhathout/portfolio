# Noah's Portfolio

![Maintained Badge](https://img.shields.io/badge/maintained-yes-brightgreen)
![Website Status](https://img.shields.io/badge/website-live-green)

Welcome to the repo containing my personal portfolio website/project.

## How the site is put together

Everything that ships lives in [`docs/`](docs/) (served by GitHub Pages at [noahhathout.com](https://noahhathout.com)).

There are two pages: `docs/index.html` (everything important, with a drawn robot arm that travels down the page) and
`docs/beyond.html` ("Play": the course game, places and hobbies in pixel art, and a small TV). No build step and no outside scripts.

| File | What it does |
| --- | --- |
| `docs/index.html` | First page. All of its text is in the markup, so every edit happens here |
| `docs/arm.css` | Both pages: fonts, colours, header, buttons; and everything on the first page |
| `docs/arm-page.js` | First page, apart from the arm: theme, menu, clips, full view, skills, project list, note form, skyline |
| `docs/arm-tour.js` | First page: the moving boxes (places) and the hobby list |
| `docs/arm-find.js` | First page: search (Ctrl K). It reads its list from the page |
| `docs/arm.js` | The robot arm: one canvas that moves between the parts of the page |
| `docs/arm-robot.js`, `arm-things.js` | The arm's shape and inverse kinematics, and the small objects it handles |
| `docs/arm-soft.js` | Draws the same scene in browsers without WebGL |
| `docs/about-portrait.js` | First page: the Fuji portrait, with dusk/night palettes that follow the theme |
| `docs/pixel-kit.js` | Shared pixel-art palette + painter used by all the pixel scenes |
| `docs/beyond.html`, `play.css`, `beyond.js` | Second page: markup, styles, and theme/menu/clock |
| `docs/game.js` | Second page: Atari [Course]out and its shared leaderboard |
| `docs/about.js` | Second page: places (`aboutStops`) and hobbies (`aboutQuests`) in pixel art |
| `docs/tv-channels.js`, `hills.js`, `pixel-me.js` | Second page: the TV's channels, the landscape behind it, and PixelMe |
| `docs/assets/opt/` | Web-sized WebP/MP4 copies of the images and clips the pages load |

**Adding a robotics project:** copy an `<article class="step">` in the Robotics projects section of `docs/index.html`, and add a tab
above it. The panel holds a video (`data-src` is the MP4, `poster` a WebP still) or a photo; `--w` and `--h` are its size.

**Adding a smaller project:** add an `<li class="row">` at the top of "All projects". `data-cats` drives the filter buttons.

**Swapping the resume:** replace `docs/assets/files/noah_hathout_resume.pdf` and keep the filename.

**Server (`server.js`, deployed on Render):** besides the game leaderboard it hosts the BROS2 early-access waitlist (the page doesn't call it right now): `GET /api/bros2/interest` (count), `POST /api/bros2/interest` (`{ email, role? }`), and `GET /api/bros2/interest/export`, which needs the header `x-admin-key` to match the `INTEREST_ADMIN_KEY` environment variable (export is off when it's unset). `DB_DIR` overrides the database folder (default `/data/db`) for local testing.

**PixelMe:** the sprite lives in `FACE` in `docs/pixel-me.js`. The static copies (`assets/opt/PixelMe.webp`, `assets/images/pixelme-icon.png`, `pixelme-touch.png`, `PixelMe.png`, and the portrait on `assets/opt/og-card.jpg`) are that sprite exported at whole-number scales, so re-export them if you change it.

**Adding images:** drop the original in `docs/assets/images/`, then save a web-sized copy (WebP, around 1000px wide for projects and 320px for logos) in `docs/assets/opt/` and point the page at that copy.

**Preview locally:** `cd docs && python -m http.server 8000`, then open http://localhost:8000.

## Starter Template

I also keep a starter template in [`portfolio-starter-template/`](portfolio-starter-template/) for people who want a simple portfolio template without copying my exact site, content, styling, resume files, or assets.

Best use: copy only the contents of `portfolio-starter-template/` into a new repo, edit `content.js`, and publish that new repo with GitHub Pages.

If this starter helps you, a repo star or source-code credit is much appreciated :)
