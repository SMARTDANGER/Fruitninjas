# 🍉 Fruit Slash — 3D Multitouch Ninja

A Fruit Ninja–style game built with **Three.js**. Slice procedurally-modelled 3D
fruit with glowing blade trails — using **as many fingers as you like** at once.

![play](https://img.shields.io/badge/play-in%20browser-ffd23d)

## Features

- **Real 3D fruit** — watermelon, orange, lemon, apple, lime and plum, each
  modelled from primitives with proper rind/flesh shading. Slice them and they
  split into two juicy halves that tumble apart along the cut.
- **True multitouch** — every finger gets its own independent glowing blade
  trail via Pointer Events, so you can slash with all ten at once.
- **Juicy game-feel** — particle splashes coloured per-fruit, combo system,
  floating score pops, screen shake & flash on bombs.
- **Bombs** 💣 — slice one and it's game over.
- **3 lives** — let three fruit fall and the run ends.
- **Synthesized audio** — all sound effects are generated with the WebAudio API,
  so there are zero asset files to download.
- **Mobile-first** — fullscreen, gesture-locked, safe-area aware, retina-crisp
  blade rendering.

## Deploy to Vercel

It's a **static site with no build step**, so deployment is instant:

1. Push this repo to GitHub (already done on your branch).
2. In Vercel → **Add New… → Project → Import** this repo.
3. Framework Preset: **Other** · Build Command: *(leave empty)* · Output
   Directory: *(leave empty / root)*.
4. **Deploy** — that's it.

The included `vercel.json` enables clean URLs and sane caching. Or from the CLI:

```bash
npm i -g vercel
vercel        # preview
vercel --prod # production
```

> Three.js is loaded from a CDN via an `importmap`, so the deployed page fetches
> it from the visitor's browser — no bundling required.

## Run it locally

Any static server works — you just need `http(s)`, not `file://` (ES module
import maps don't work from the filesystem):

```bash
# Python
python3 -m http.server 8000

# or Node
npx serve .
```

Then open <http://localhost:8000> and tap **PLAY**.

## How to play

- **Swipe** across fruit to slice it. Faster, longer swipes feel best.
- Slice several fruit in quick succession to build a **combo** for bonus points.
- **Don't** touch the bombs.
- Don't let fruit fall — you have **three** lives.

## Project layout

```
index.html        # page + HUD + import map
src/
  main.js         # scene, game loop, spawning, slicing, scoring
  fruits.js       # procedural 3D fruit & bomb models + halves
  blades.js       # multitouch pointer trails + swipe segments
  particles.js    # pooled juice-droplet bursts
  audio.js        # WebAudio sound synthesis
  styles.css      # HUD & menus
```

Built with [Three.js](https://threejs.org/).
