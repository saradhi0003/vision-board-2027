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

The whole site is one page and one camera. How far the page is scrolled is where you are in the story, so nothing cuts or fades to white. Every step is a photorealistic picture with real depth: near things pass the camera while far things clear, like mist, to the next place.

1. **The touch.** A man stands in a sunlit river and reaches for a small light. Touch it, and the camera moves forward past his shoulder.
2. **Over the water.** The valley opens. Five names stand on the moving water, one per pillar: Trust, Ship, Share, Presence, Compound.
3. **The pillars.** Five photorealistic places: a sea arch, a canoe on a mountain lake, a bridge across a waterfall, a coastal path at sunrise and terraces built one step at a time. Each has its own way in and out, and the small light leads from one to the next.
4. **Home.** The camera returns to him in the river, then the board arrives on the same page.

**Scroll** at your own pace, forwards or backwards, or let **Touch to begin**, **Next vision**, the five numbers or the Left/Right arrow keys travel for you. Scrolling or touching the screen always takes over from the automatic move. **Skip intro** goes to the first pillar, and **Open board** (or Escape) goes to the board.

**Sound** is off by default. When it is on, a small score made in the browser with the Web Audio API follows the camera: air when it moves, a low hit for each name on the water and a chord at each pillar.

Each chapter keeps its exact vision moment, Q1–Q4 milestone copy and daily habit. Each quarter is a functional native checkbox. A progress ring and a year-wide progress bar stay in step with the board. Completing a quarter gives a brief gold burst; completing four quarters or all 20 milestones gives a larger one.

**Without the 3D world** (Motion off, reduced motion, or a browser without WebGL) the same page reads from top to bottom with still pictures and every control still works. On slower devices the world lowers its own resolution to stay smooth.

## What's inside

- `index.html` — the opening, five chapters, the approval flow, collage, timeline and native details dialog, on one page.
- `styles.css` — responsive layout, 44px minimum button targets, visible focus states, reduced-motion rules, one-page A4 landscape print styles.
- `app.js` — the pillar copy, shared progress, the scroll journey, celebrations, read-only recommendation logic, explicit approval and wallpaper export.
- `world.js` — the 3D world, bundled with three.js. Its readable source is in `src/`.
- `assets/art-1.webp` to `art-5.webp` — the five pillar pictures. The `-large` files are the same pictures for bigger screens; `-depth` and `-back` files describe how far away each part is and what lies behind it.
- `assets/river.webp` — the opening picture. `river-empty.webp` is the same view without the man, `man.webp` is the man alone, and `valley.webp` is the valley ahead of him.
- `assets/offline.js` — a packed copy of the pictures, used only when `index.html` is opened straight from a folder, where browsers do not let 3D pages read image files.
- `assets/Fraunces-Regular.ttf` — display serif.
- `assets/social-preview.jpg` (1200 × 630) and `assets/cover.jpg` (1800 × 1200) — the shared-link picture and the cover.

## Licences

- Fraunces: SIL Open Font License, `assets/Fraunces-OFL.txt`.
- three.js: MIT, copyright 2010-2025 three.js authors.
- River and valley pictures: made with OpenAI.
- Pillar photographs (`art-1`, `art-2`, `art-3`, `art-5`): public domain (CC0) from Wikimedia Commons. Photographers and links are in `assets/THIRD-PARTY-LICENSES.txt`.
- Coastal path (`art-4`): the artwork from the first version of this board, brightened. It was made with another image tool, not OpenAI.

## Artwork and wording

The collage puts Trusted AI Architecture in a seven-column, two-row focal tile. Shipping Real Products and Open Source & Community are stacked beside it, while Health & Family Presence and Long-Term Compounding sit below in narrower and wider tiles respectively. Smaller screens use an art-led single-column layout. The title and a short excerpt of the moment appear over each photograph. The details dialog uses the original moment, every quarterly milestone and daily habit exactly as supplied. The timeline has separately authored two-to-four-word labels for compactness.

Behind the board, a quiet Canvas 2D scene renders a receding perspective grid, three orbital planes and depth-separated particles. A pointer steers the background; scroll moves through its perspective. The collage unfolds as artwork enters the viewport, with staggered transitions, art-only cursor parallax and gentle perspective tilt. The full-width mobile or two-column desktop detail folio exposes the vision, daily habit and milestones, with previous/next chapter navigation. The approval track pulses until a human confirms; the final connection appears only after approval. Milestone marks animate, and the timeline lights adjacent points.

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

Tested in Chromium at desktop and phone sizes, with software graphics:

- The whole journey by click, scroll, Next, Previous, numbers, arrow keys, Skip intro and Escape, forwards and backwards.
- Milestones, the approval step, the pinned step after a reload, the details drawer, filters and the 1080 × 1350 wallpaper.
- Motion off, reduced motion, no WebGL, and `index.html` opened straight from a folder.
- An automated accessibility scan (axe) of the opening, a pillar and the board, and page widths from 320 to 1440 pixels.
- Brightness measured frame by frame along the journey: no flashes.

Not tested: Safari, a physical phone, real graphics hardware, or the sound by ear.

## Credits

The board and the river and valley pictures were made with OpenAI. The 3D journey was made with OpenAI and other tools. Four pillar pictures are public-domain photographs, and the coastal path comes from the first version of the board.

### Renderer maintenance

No build is needed to use the site. To edit the renderer, use a temporary directory outside the repository for the development tools. From the repository root on macOS or Linux with Node 22.12+:

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" --no-audit --no-fund three@0.180.0 esbuild@0.25.12
NODE_PATH="$tools_dir/node_modules" "$tools_dir/node_modules/.bin/esbuild" src/world.js --bundle --minify --legal-comments=none --outfile=world.js
```

Commit the readable sources and regenerated bundle together. Keep the licence files in assets.
