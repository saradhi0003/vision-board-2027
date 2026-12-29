# 2027 Living Vision Board

**Five Pillars for a Deliberate Year**

An artwork-led living board built with OpenAI, opened by one continuous 3D journey. The board is private, works without a backend, and asks for explicit approval before pinning a suggestion.

## Run

Extract the ZIP and open `index.html` in a modern browser. All artwork, typefaces, styles and scripts are included. Nothing is fetched from another site: no external fonts, APIs, API keys, accounts, analytics or build step.

To test the image-based wallpaper locally over HTTP (recommended if your browser restricts canvas access to file URLs):

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000` in your browser. On GitHub Pages the relative same-origin image paths work without this local server. For a direct file open, if the browser prevents canvas image export, the board displays a clear message explaining how to open the hosted site or local HTTP version.

## The journey

The opening shortcut takes you straight to Draft my next step. It moves focus to the button and leaves the decision to you. Motion is remembered on this device when storage is available. System reduced motion always takes priority. The line under Skip intro tracks progress to the first pillar.


The whole site is one page and one camera. How far the page is scrolled is where you are in the story, so nothing cuts, fades to white or changes view: the camera only ever moves forward through a single world.

1. **The touch.** The opening is an original daylight still. A circular reveal expands from the light at his fingertip into the real-time scene.
2. **The hall.** A rigged 3D figure walks between golden rings in a sunlit river valley. The cliffs are a photographic backdrop. A water shader adds ripples and soft reflections. Five lights come on as he passes, one per pillar: Trust, Ship, Share, Presence, Compound.
3. **The gate.** The five lights go down, the gate opens on the first pillar and he walks through. The camera follows him in.
4. **The pillars.** Each artwork is a space with depth. To reach the next one, the camera flies between the golden shapes in front while the far parts of the picture give way to the next world. One small light leads the way from picture to picture.
5. **The room.** He stands in front of all five pictures. Keep scrolling and the board arrives on the same page.

**Scroll** at your own pace, forwards or backwards, or let **Touch to begin**, **Next vision**, the five numbers or the Left/Right arrow keys travel for you. Scrolling or touching the screen always takes over from the automatic move. He walks while you move and stands when you stop. **Skip intro** goes to the first pillar, and **Open board** (or Escape) goes to the board.

**Sound** is off by default. When it is on, a small score made in the browser with the Web Audio API follows the camera: air when it moves, a low hit for each light, his footsteps and a chord at each pillar.

Each chapter keeps its original artwork, exact vision moment, Q1–Q4 milestone copy and daily habit. Each quarter is a functional native checkbox. A progress ring and a year-wide progress bar stay in step with the board. Completing a quarter gives a brief gold burst; completing four quarters or all 20 milestones gives a larger one.

**Without the 3D world** (Motion off, reduced motion, or a browser without WebGL) the same page reads from top to bottom with still pictures and every control still works. On slower devices the world lowers its own resolution to stay smooth.

## What's inside

- `index.html` — the opening, five chapters, the approval flow, collage, timeline and native details dialog, on one page.
- `styles.css` — responsive layout, 44px minimum button targets, visible focus states, reduced-motion rules, one-page A4 landscape print styles.
- `app.js` — the pillar copy, shared progress, the scroll journey, celebrations, read-only recommendation logic, explicit approval and wallpaper export.
- `world.js` — the 3D world, bundled with three.js. Its readable source is in `src/`.
- `assets/art-1.webp` to `art-5.webp` — the five supplied artworks. The `-large` files are the same pictures for bigger screens; `-depth` and `-back` files describe how far away each part is and what lies behind it.
- `assets/river.webp` and `assets/valley.webp` — the opening and river environment. The older human images are retained for reference.
- `assets/man.glb` and `man-*.webp` — the walking figure.
- `assets/offline.js` — a packed copy of the pictures, used only when `index.html` is opened straight from a folder, where browsers do not let 3D pages read image files.
- `assets/Fraunces-Regular.ttf` — display serif.
- `assets/social-preview.jpg` (1200 × 630) and `assets/cover.jpg` (1800 × 1200) — earlier dark edition visuals. The current social image is `assets/river.webp`.

## Licences

- Fraunces: SIL Open Font License, `assets/Fraunces-OFL.txt`.
- three.js: MIT, copyright 2010-2025 three.js authors.
- Walking figure and recorded walk: Microsoft Rocketbox Avatar Library, MIT, copyright Microsoft Corporation. See `assets/THIRD-PARTY-LICENSES.txt`.

## Artwork and wording

The collage puts Trusted AI Architecture in a seven-column, two-row focal tile. Shipping Real Products and Open Source & Community are stacked beside it, while Health & Family Presence and Long-Term Compounding sit below in narrower and wider tiles respectively. Smaller screens use an art-led single-column layout. The title and a short excerpt of the supplied moment appear over each artwork. The details dialog uses the original moment, every quarterly milestone and daily habit exactly as supplied. The timeline has separately authored two-to-four-word labels for compactness.

The board opens on a daylight river scene with a cinematic title entrance. Behind the board, a responsive Canvas 2D scene renders a receding gold perspective grid, three orbital planes, subtle light and depth-separated particles. A pointer steers the background; scroll moves through its perspective. The collage unfolds as artwork enters the viewport, with staggered transitions, art-only cursor parallax and gentle perspective tilt. The full-width mobile or two-column desktop detail folio exposes the vision, daily habit and milestones, with previous/next chapter navigation. The approval track pulses until a human confirms; the final connection appears only after approval. Milestone marks animate, and the timeline lights adjacent points.

The board shows four small progress dots per tile and a count in the year section, not a readiness dashboard. Filters and Focus Mode remain available. The opening can always be bypassed using Open board, Skip intro, or reduced motion. Audio is disabled by default and is activated only by user interaction.

**Motion** is an accessible on/off control in the navigation. The motion layer honors the operating system’s reduced-motion preference, pauses its frame loop in background tabs, caps the canvas resolution, and keeps the artwork and every interactive control usable with motion off. The static graphical background remains visible. Scroll reveals are skipped for keyboard-focused content and disabled if IntersectionObserver is unavailable.

## The board asks before it writes

1. **Draft**: choose the eligible pillar with the fewest marked milestones and propose its first unfinished milestone. Equal counts follow the visible board's original pillar order. A reason explains the choice. Drafting only reads state.
2. **Rule**: one pinned step at a time. If a step is already pinned, a draft is blocked and no approval is offered.
3. **Your yes**: approve or decline explicitly. Focus stays on the Draft button after drafting, and repeated activation of Draft cannot approve. Decline writes nothing. The next draft excludes the declined step; if no different open step remains, the board explains why.
4. **Written**: approve checks the rule and candidate again just before writing. A pinned step can be marked done (which also marks the milestone) or unpinned without marking it. Approval closes the line's visible gap. The pinned step persists on reload.

The local script reads only the five pillar definitions and the user's saved board state. It does not call a language model. Where available, the Web Locks API serializes progress and pin updates between cooperating tabs. In browsers without Web Locks, a synchronous reread/check/write is used; one persisted pin is represented by one storage key, but the fallback is not a distributed transaction guarantee.

## Progress, privacy and accessibility

The milestone storage key remains `livingVisionBoard2027.checks`, preserving existing progress on the same browser/origin. The approved step has its own key, `livingVisionBoard2027.pinnedStep`. If storage is blocked, the board informs the user that changes are session-only. Nothing is uploaded or sent externally.

Native checkboxes in the timeline and details drawer synchronize immediately. Gold connections join adjacent marked milestones. Native modal dialog semantics, Escape, close buttons, focus restoration, screen-reader labels and status messages are provided. A reduced-motion media query and motion toggle disable the intro, parallax, perspective movement, reveals and other transitions.

**Print board** opens the browser print dialog. The print stylesheet hides controls and prints all five artwork tiles and the 20 milestone points, even when the board is filtered. It is laid out for a single A4 landscape page.

**Download wallpaper** creates a 1080 × 1350 PNG using all five artwork files, the same 7/5-column uneven arrangement, exact daily habits, subtle orbit artwork in the header and current four-dot milestone states, regardless of filtering.

## Deploy to GitHub Pages

1. Upload `index.html`, `styles.css`, `app.js`, `world.js`, README and the entire `assets/` folder to the repository root.
2. In GitHub Pages settings, choose **Deploy from a branch** and the repository root (`/ (root)`).
3. Open the published URL. No build or URL configuration is required for the website or wallpaper. The social preview image is linked with a relative path as requested; some external social-preview services may require the final absolute hosted image URL.

## Checks

Baseline checks before the daylight revision, in Chromium at desktop and phone sizes: the whole journey by click and by scroll, Next and Previous, the numbered tabs, arrow keys, Escape, Skip intro, taking over with the wheel, resizing on the way, Motion off, the reduced-motion setting and a browser without WebGL. Also checked: milestones, the approval steps, saving across reloads, the wallpaper download, the one-page print layout (saved as PDF), opening the page straight from a folder, page widths from 320 to 1440 pixels, and automated WCAG A/AA scans of the opening, a pillar and the board. Not tested: Safari, Firefox and physical phones.

The board was built with OpenAI. The original 3D journey was made with other tools. OpenAI created the daylight imagery and updated the renderer, movement and interactions.

## Reviewing cinematic movement

The river walk tracks the actor by distance along the path. The shoulder camera crosses the centre line before lifting toward the gate. A moving reflection follows the arches and the gate opens in concentric bands. Each artwork has its own set of light positions in `src/world.js`. Try scrolling backward through a transition. The camera and light should retrace the same path apart from the slow ambient drift.

The small gate between Your yes and Written reads the existing draft and pin state. Draft holds the light at Your yes. Decline returns it to the start. Only a pin opens the gate. Motion off shows the result immediately.

### Renderer maintenance

No build is needed to use the site. To edit the renderer, use a temporary directory outside the repository for the development tools. From the repository root on macOS or Linux with Node 22.12+:

```sh
node tests/stride.mjs
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" --no-audit --no-fund three@0.180.0 esbuild@0.25.12
NODE_PATH="$tools_dir/node_modules" "$tools_dir/node_modules/.bin/esbuild" src/world.js --bundle --minify --legal-comments=none --outfile=world.js
```

Commit the readable sources and regenerated bundle together. Keep the licence files in assets. The stride test checks simulated travel at 30, 60 and 120 updates per second, reverse scrubbing, stops and jumps. It does not measure rendering speed or verify foot contact on a physical device.
