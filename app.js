const CHECKS_KEY = "vision-board-2027-milestones";
const PIN_KEY = "vision-board-2027-next-step";

const THEMES = [
  {
    id: "trusted-ai",
    title: "Trusted AI Architecture",
    image: "assets/theme-1-trusted-ai.webp",
    alt: "Golden architectural lattice and glass blueprint arc in a dark studio",
    focal: [0.5, 0.5],
    moment: "A working approval-gated agent that drafts a recommendation, checks a hard rule, and waits for a human yes before it writes anything.",
    habit: "Before automating a step, ask who can stop it.",
    short: ["Define the decision", "Build the draft path", "Add the approval step", "Publish the demo"],
    milestones: [
      "Define the decision a person must approve, and write the rule that cannot be skipped.",
      "Build the read-only draft path and record what the agent was allowed to see.",
      "Add the approval step and prove the write never happens before approval.",
      "Publish a short demo and a written design note others can reuse.",
    ],
  },
  {
    id: "shipping",
    title: "Shipping Real Products",
    image: "assets/theme-2-shipping-products.webp",
    alt: "Floating obsidian glass cards and a brushed-gold compass on a dark desk",
    focal: [0.72, 0.5],
    moment: "A flagship personal app opened by real people in a normal week, not only in a demo.",
    habit: "Finish one small thing a user can touch today.",
    short: ["Choose the product", "Ship the daily loop", "Fix the friction", "Share the walkthrough"],
    milestones: [
      "Choose the one product to finish and list the smallest daily-use loop.",
      "Ship that loop end to end, with a clear empty state and a clear success state.",
      "Watch real use, fix the friction, and keep the scope narrow.",
      "Share a public walkthrough of what shipped and what was left out.",
    ],
  },
  {
    id: "opensource",
    title: "Open Source & Community",
    image: "assets/theme-3-open-source.webp",
    alt: "Interlocking brass bridges and glowing golden constellation nodes",
    focal: [0.5, 0.3],
    moment: "A merged upstream contribution, plus a short public note that helps the next builder avoid the same snag.",
    habit: "Leave one useful note where another builder will find it.",
    short: ["Pick two projects", "Open a pull request", "Land the change", "Publish a second piece"],
    milestones: [
      "Pick two upstream projects and read their contribution guidelines.",
      "Open one careful pull request with a reproduction and a test.",
      "Respond to review, land the change, and write what was learned.",
      "Publish a second contribution or a talk-length writeup for the community.",
    ],
  },
  {
    id: "health",
    title: "Health & Family Presence",
    image: "assets/theme-4-health-family.webp",
    alt: "Golden-hour coastal pine trail overlooking a calm ocean at sunrise",
    focal: [0.42, 0.5],
    moment: "A sunrise walk that starts the day, and evenings that are actually spent with family, phone down.",
    habit: "Step outside before the first screen.",
    short: ["Set the rhythm", "Hold it when busy", "One family day a month", "Keep what worked"],
    milestones: [
      "Set a morning movement rhythm and protect one device-free family hour.",
      "Keep the rhythm through a busy stretch without borrowing from sleep.",
      "Plan one unhurried family day each month and keep it.",
      "Look back at the year and keep only the habits that made the days feel present.",
    ],
  },
  {
    id: "compounding",
    title: "Long-Term Compounding",
    image: "assets/theme-5-compounding.webp",
    alt: "Golden-lit terraced stone steps and a golden botanical spiral",
    focal: [1, 0.35],
    moment: "A written long-term plan reviewed on a calm schedule, with no reactive changes after a noisy week.",
    habit: "Do the small repeated craft before checking the score.",
    short: ["Write the principles", "Set the review dates", "Re-read before changing", "Review the year"],
    milestones: [
      "Write the long-term principles in one page, including what not to do.",
      "Set a quarterly review date and ignore day-to-day noise between reviews.",
      "Re-read the principles before any change, and record the reason if something changes.",
      "Review the year against the principles, not against a single outcome.",
    ],
  },
];

const QUARTERS = [
  { name: "Q1", months: "Jan to Mar" },
  { name: "Q2", months: "Apr to Jun" },
  { name: "Q3", months: "Jul to Sep" },
  { name: "Q4", months: "Oct to Dec" },
];

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function el(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props || {});
  node.append(...children);
  return node;
}

/* ---------- Milestones and storage ---------- */

const MILESTONES = THEMES.flatMap((theme, t) =>
  theme.milestones.map((text, q) => ({
    id: theme.id + "-q" + (q + 1),
    theme,
    themeIndex: t,
    quarter: q,
    text,
    short: theme.short[q],
  }))
);
const findMilestone = (id) => MILESTONES.find((m) => m.id === id);
const milestonesOf = (themeId) => MILESTONES.filter((m) => m.theme.id === themeId);

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === "object" ? value : fallback;
  } catch (err) {
    return fallback;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    /* Storage is blocked or full: the board still works until the tab closes. */
  }
}

function readPin() {
  const saved = read(PIN_KEY, null);
  return saved && findMilestone(saved.id) ? saved : null;
}

let checks = read(CHECKS_KEY, {});
let pin = readPin();

function setCheck(id, on) {
  checks[id] = on;
  write(CHECKS_KEY, checks);
  if (on && pin && pin.id === id) clearPin();
  if (on && gate.draft && gate.draft.milestone.id === id) gate = { stage: "rest" };
  renderAll();
}

function clearPin() {
  pin = null;
  write(PIN_KEY, null);
}

/* ---------- The approval gate ----------
   draft -> rule -> a person's yes -> write.
   writePin() is the only place that adds a pin, and approve() is its only caller. */

let gate = { stage: "rest" };
let passedOver = [];
let gateRun = 0;

const RULE = "One step at a time";
const rulePasses = () => pin === null;

function draftNextStep() {
  const open = THEMES.map((theme) => {
    const all = milestonesOf(theme.id);
    return { theme, done: all.filter((m) => checks[m.id]).length, next: all.find((m) => !checks[m.id]) };
  }).filter((c) => c.next && !(pin && pin.id === c.next.id));
  if (!open.length) return null;

  let pool = open.filter((c) => !passedOver.includes(c.next.id));
  if (!pool.length) {
    passedOver = [];
    pool = open;
  }
  const pick = pool.reduce((best, c) => (c.done < best.done ? c : best));
  let reason = "it has the fewest milestones marked";
  if (passedOver.length) reason = "you passed on the last draft";
  else if (pick.done === 0) reason = "nothing is marked there yet";
  return { milestone: pick.next, reason };
}

function writePin(draft, approvedAt) {
  if (!approvedAt) throw new Error("A pin needs an approval.");
  pin = { id: draft.milestone.id, approvedAt };
  write(PIN_KEY, pin);
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, reducedMotion.matches ? 0 : ms));

async function requestDraft() {
  const run = ++gateRun;
  const draft = draftNextStep();
  if (!draft) return;
  gate = { stage: "drafted", draft };
  renderGate();
  $("gate-message").focus({ preventScroll: true });
  await pause(500);
  if (run !== gateRun || gate.draft !== draft) return;
  gate = { stage: rulePasses() ? "waiting" : "blocked", draft };
  renderGate();
}

function approve() {
  if (gate.stage !== "waiting") return;
  if (!rulePasses()) {
    gate = { stage: "blocked", draft: gate.draft };
  } else {
    writePin(gate.draft, new Date().toISOString());
    passedOver = [];
    gate = { stage: "rest" };
  }
  renderAll();
  $("gate-message").focus({ preventScroll: true });
}

function decline() {
  if (gate.stage !== "waiting") return;
  passedOver.push(gate.draft.milestone.id);
  gate = { stage: "declined" };
  renderGate();
  $("gate-message").focus({ preventScroll: true });
}

function rest(focus) {
  gate = { stage: "rest" };
  renderAll();
  if (focus) $("gate-message").focus({ preventScroll: true });
}

function formatApproval(iso) {
  const when = new Date(iso);
  if (isNaN(when)) return "";
  const day = when.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const time = when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return " on " + day + " at " + time;
}

function gateView() {
  const { stage, draft } = gate;
  const place = (m) => m.theme.title + ", " + QUARTERS[m.quarter].name;

  if (stage === "drafted") {
    return {
      track: ["on", "", "", ""],
      lead: draft.milestone.text,
      detail: "Checking the rule: " + RULE.toLowerCase() + ".",
      actions: [],
    };
  }
  if (stage === "waiting") {
    return {
      track: ["on", "on", "wait", ""],
      lead: draft.milestone.text,
      detail: place(draft.milestone) + ". Picked because " + draft.reason + ". Rule passed. Nothing is written yet.",
      actions: [["Approve and pin", approve, "primary"], ["Decline", decline]],
    };
  }
  if (stage === "blocked") {
    return {
      track: ["on", "stop", "", ""],
      lead: "Blocked by the rule. One step at a time.",
      detail: "“" + findMilestone(pin.id).short + "” is still pinned, so this draft never reached you for approval.",
      actions: [["Back to the pinned step", () => rest(true), "primary"]],
    };
  }
  if (stage === "declined") {
    return {
      track: ["on", "on", "stop", ""],
      lead: "Declined. Nothing was written.",
      detail: "The board is exactly as you left it.",
      actions: [["Draft a different step", requestDraft, "primary"], ["Stop here", () => rest(true)]],
    };
  }
  if (pin) {
    const m = findMilestone(pin.id);
    return {
      track: ["on", "on", "on", "on"],
      lead: m.text,
      detail: "Pinned to " + place(m) + ". You approved it" + formatApproval(pin.approvedAt) + ".",
      actions: [
        ["Mark done", () => { setCheck(m.id, true); $("gate-message").focus({ preventScroll: true }); }, "primary"],
        ...(draftNextStep() ? [["Draft another", requestDraft]] : []),
        ["Unpin", () => { clearPin(); rest(true); }],
      ],
    };
  }
  if (MILESTONES.every((m) => checks[m.id])) {
    return {
      track: ["", "", "", ""],
      lead: "All 20 milestones are marked.",
      detail: "There is nothing left to draft.",
      actions: [],
    };
  }
  return {
    track: ["", "", "", ""],
    lead: "Let the board draft your next step. It can’t write anything until you say yes.",
    detail: "A small script that reads only this board. No language model.",
    actions: [["Draft my next step", requestDraft, "primary"]],
  };
}

function renderGate() {
  const view = gateView();
  Array.from($("gate-track").children).forEach((li, i) => {
    li.className = view.track[i] ? "is-" + view.track[i] : "";
  });
  $("gate-lead").textContent = view.lead;
  $("gate-detail").textContent = view.detail;
  $("gate-actions").replaceChildren(
    ...view.actions.map(([label, onclick, kind]) =>
      el("button", { type: "button", className: kind === "primary" ? "chip chip-gold" : "chip", textContent: label, onclick })
    )
  );
}

/* ---------- Tiles, filters, focus ---------- */

const board = $("board");
const tiles = Array.from(board.querySelectorAll(".tile"));
let filter = "all";
let focusMode = false;
let selectedId = THEMES[0].id;

function markClass(m) {
  if (checks[m.id]) return "is-done";
  return pin && pin.id === m.id ? "is-pinned" : "";
}

function renderTiles() {
  tiles.forEach((tile) => {
    const all = milestonesOf(tile.dataset.id);
    const done = all.filter((m) => checks[m.id]).length;
    const pinned = all.some((m) => pin && pin.id === m.id);
    tile.querySelector(".marks").replaceChildren(
      ...all.map((m) => el("i", { className: markClass(m) })),
      el("span", { textContent: pinned ? "Next step pinned" : done + " of 4 marked" })
    );
    const on = focusMode && tile.dataset.id === selectedId;
    tile.classList.toggle("is-selected", on);
    if (on) tile.setAttribute("aria-current", "true");
    else tile.removeAttribute("aria-current");
  });
  board.classList.toggle("focus-on", focusMode);
  $("focus-toggle").setAttribute("aria-pressed", String(focusMode));
}

function applyFilter(next) {
  filter = next;
  tiles.forEach((tile) => {
    tile.hidden = filter !== "all" && tile.dataset.group !== filter;
  });
  document.querySelectorAll(".filters [data-filter]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.filter === filter));
  });
  const visible = tiles.filter((t) => !t.hidden);
  if (!visible.some((t) => t.dataset.id === selectedId)) selectedId = visible[0].dataset.id;
  renderTiles();
}

tiles.forEach((tile) => {
  tile.addEventListener("click", () => {
    /* In Focus Mode the first click moves the focus, the second opens the pillar. */
    if (focusMode && tile.dataset.id !== selectedId) {
      selectedId = tile.dataset.id;
      renderTiles();
      return;
    }
    openDrawer(tile.dataset.id);
  });
});

document.querySelectorAll(".filters [data-filter]").forEach((btn) => {
  btn.addEventListener("click", () => applyFilter(btn.dataset.filter));
});

$("focus-toggle").addEventListener("click", () => {
  focusMode = !focusMode;
  const pinned = pin && findMilestone(pin.id).theme.id;
  if (focusMode && pinned && tiles.some((t) => t.dataset.id === pinned && !t.hidden)) selectedId = pinned;
  renderTiles();
});

/* ---------- Year map ---------- */

function yearClock(now) {
  const start = new Date(2027, 0, 1);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((start - today) / 86400000);
  if (days > 1) return { text: "2027 begins in " + days + " days", quarter: -1 };
  if (days === 1) return { text: "2027 begins tomorrow", quarter: -1 };
  if (now.getFullYear() === 2027) {
    return { text: "Day " + (1 - days) + " of 365", quarter: Math.floor(now.getMonth() / 3) };
  }
  return { text: "2027 is complete", quarter: -1 };
}

function buildMap() {
  const { text, quarter } = yearClock(new Date());
  $("year-clock").textContent = text;

  const head = el("div", { className: "map-row map-head" }, el("span"));
  head.setAttribute("aria-hidden", "true");
  QUARTERS.forEach((q, i) => {
    head.append(el("span", { className: i === quarter ? "is-now" : "" }, el("strong", { textContent: q.name }), " " + q.months));
  });

  const rows = THEMES.map((theme) => {
    const name = el("button", { type: "button", className: "map-name", textContent: theme.title, onclick: () => openDrawer(theme.id) });
    const row = el("div", { className: "map-row" }, name);
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", theme.title);
    milestonesOf(theme.id).forEach((m) => {
      const input = el("input", { type: "checkbox", className: "star" });
      input.dataset.mid = m.id;
      input.addEventListener("change", () => setCheck(m.id, input.checked));
      const label = el("span", { className: "map-label" }, el("span", { className: "map-q", textContent: QUARTERS[m.quarter].name }), m.short);
      input.setAttribute("aria-label", QUARTERS[m.quarter].name + ": " + m.short);
      row.append(el("label", { className: "map-cell", title: m.text }, input, label));
    });
    return row;
  });
  $("map").replaceChildren(head, ...rows);
}

function renderChecks() {
  document.querySelectorAll("input[data-mid]").forEach((input) => {
    const m = findMilestone(input.dataset.mid);
    const nextInRow = MILESTONES.find((n) => n.theme === m.theme && n.quarter === m.quarter + 1);
    input.checked = Boolean(checks[m.id]);
    const cell = input.closest("label");
    cell.classList.toggle("is-pinned", markClass(m) === "is-pinned");
    cell.classList.toggle("is-linked", Boolean(checks[m.id] && nextInRow && checks[nextInRow.id]));
  });
  const done = MILESTONES.filter((m) => checks[m.id]).length;
  const note = Math.round((done / MILESTONES.length) * 100) + "%, " + done + " of " + MILESTONES.length + " milestones marked";
  if ($("readiness-note").textContent !== note) $("readiness-note").textContent = note;
}

/* ---------- Drawer ---------- */

const drawer = $("drawer");

function openDrawer(id) {
  const index = THEMES.findIndex((t) => t.id === id);
  const theme = THEMES[index];
  if (!theme) return;
  selectedId = id;

  $("drawer-image").src = theme.image;
  $("drawer-image").alt = theme.alt;
  $("drawer-image").style.objectPosition = theme.focal[0] * 100 + "% " + theme.focal[1] * 100 + "%";
  $("drawer-title").textContent = theme.title;
  $("drawer-moment").textContent = theme.moment;
  $("drawer-habit").textContent = theme.habit;
  $("drawer-try").hidden = theme.id !== "trusted-ai";

  $("drawer-milestones").replaceChildren(
    ...milestonesOf(id).map((m) => {
      const input = el("input", { type: "checkbox", className: "star" });
      input.dataset.mid = m.id;
      input.addEventListener("change", () => setCheck(m.id, input.checked));
      const q = el("span", { className: "q", textContent: QUARTERS[m.quarter].name });
      return el("li", {}, el("label", {}, input, el("span", {}, q, m.text)));
    })
  );

  const next = THEMES[(index + 1) % THEMES.length];
  $("drawer-next").textContent = "Next pillar: " + next.title;
  $("drawer-next").onclick = () => {
    openDrawer(next.id);
    $("drawer-title").focus({ preventScroll: true });
  };

  if (!drawer.open) drawer.showModal();
  drawer.scrollTop = 0;
  renderAll();
}

$("drawer-close").addEventListener("click", () => drawer.close());
drawer.addEventListener("click", (event) => {
  if (event.target === drawer) drawer.close();
});
$("drawer-try-btn").addEventListener("click", () => {
  drawer.close();
  $("gate").scrollIntoView({ block: "center", behavior: reducedMotion.matches ? "auto" : "smooth" });
  const button = $("gate-actions").querySelector("button");
  (button || $("gate-message")).focus({ preventScroll: true });
});

/* ---------- Wallpaper: 1080 x 1350, same layout as the board ---------- */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let line = "";
  text.split(" ").forEach((word) => {
    const next = line ? line + " " + word : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  });
  lines.push(line);
  return lines;
}

function drawTile(ctx, theme, img, [x, y, w, h], titleSize) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) * theme.focal[0];
  const sy = (img.height - sh) * theme.focal[1];

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  const shade = ctx.createLinearGradient(x, y, x, y + h);
  shade.addColorStop(0.3, "rgba(11,13,17,0)");
  shade.addColorStop(0.68, "rgba(11,13,17,0.72)");
  shade.addColorStop(1, "rgba(11,13,17,0.94)");
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  ctx.strokeStyle = "rgba(217,179,108,0.42)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.stroke();

  const pad = 22;
  let baseline = y + h - pad - 4;
  milestonesOf(theme.id).forEach((m, i) => {
    const cx = x + pad + 6 + i * 22;
    ctx.beginPath();
    ctx.arc(cx, baseline - 3, 5, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#D9B36C";
    ctx.fillStyle = "#D9B36C";
    if (checks[m.id]) ctx.fill();
    ctx.stroke();
  });

  baseline -= 32;
  ctx.fillStyle = "#e7dcc6";
  ctx.font = "italic 500 23px 'Cormorant Garamond', Georgia, serif";
  wrapText(ctx, theme.habit, w - pad * 2).reverse().forEach((line) => {
    ctx.fillText(line, x + pad, baseline);
    baseline -= 26;
  });

  baseline -= 6;
  ctx.fillStyle = "#F5F1E8";
  ctx.font = "600 " + titleSize + "px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText(theme.title, x + pad, baseline, w - pad * 2);
}

async function renderWallpaper() {
  await Promise.all(
    ["600 64px 'Cormorant Garamond'", "italic 500 32px 'Cormorant Garamond'"].map((f) => document.fonts.load(f).catch(() => {}))
  );
  const images = await Promise.all(THEMES.map((t) => loadImage(t.image)));
  const canvas = el("canvas", { width: 1080, height: 1350 });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0B0D11";
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.fillStyle = "#F5F1E8";
  ctx.font = "600 82px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText("2027 Living Vision Board", 52, 122, 976);
  ctx.fillStyle = "#D9B36C";
  ctx.font = "italic 500 34px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText("Five Pillars for a Deliberate Year", 54, 172);

  const gap = 14;
  const left = 52;
  const top = 208;
  const wide = 560;
  const slim = 976 - gap - wide;
  const half = 306;
  const upper = half * 2 + gap;
  const lowY = top + upper + gap;
  const lowH = 1350 - 52 - lowY;
  drawTile(ctx, THEMES[0], images[0], [left, top, wide, upper], 46);
  drawTile(ctx, THEMES[1], images[1], [left + wide + gap, top, slim, half], 32);
  drawTile(ctx, THEMES[2], images[2], [left + wide + gap, top + half + gap, slim, half], 32);
  drawTile(ctx, THEMES[3], images[3], [left, lowY, slim, lowH], 32);
  drawTile(ctx, THEMES[4], images[4], [left + slim + gap, lowY, wide, lowH], 38);
  return canvas;
}

const wallpaperBtn = $("wallpaper-btn");
const wallpaperLabel = Array.from(wallpaperBtn.childNodes);

wallpaperBtn.addEventListener("click", async () => {
  if (wallpaperBtn.getAttribute("aria-busy") === "true") return;
  wallpaperBtn.setAttribute("aria-busy", "true");
  wallpaperBtn.textContent = "Preparing wallpaper…";
  try {
    const canvas = await renderWallpaper();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: "2027-vision-board-wallpaper.png" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    wallpaperBtn.replaceChildren(...wallpaperLabel);
  } catch (err) {
    wallpaperBtn.textContent = "Artwork didn’t load. Try again";
  }
  wallpaperBtn.removeAttribute("aria-busy");
});

/* ---------- Print ---------- */

function buildPrintSheet() {
  $("print-sheet").replaceChildren(
    el("h1", { textContent: "2027 Living Vision Board" }),
    el("p", { className: "subtitle", textContent: "Five Pillars for a Deliberate Year" }),
    ...THEMES.map((theme) =>
      el("article", { className: "print-card" },
        el("img", { src: theme.image, alt: "" }),
        el("div", {},
          el("h2", { textContent: theme.title }),
          el("p", { textContent: theme.moment }),
          el("ul", {}, ...milestonesOf(theme.id).map((m) =>
            el("li", {}, el("strong", { textContent: (checks[m.id] ? "☑ " : "☐ ") + QUARTERS[m.quarter].name + ". " }), m.text)
          )),
          el("p", {}, el("em", { textContent: theme.habit }))
        )
      )
    )
  );
}
window.addEventListener("beforeprint", buildPrintSheet);
$("print-btn").addEventListener("click", () => window.print());

/* ---------- Start ---------- */

function renderAll() {
  renderGate();
  renderTiles();
  renderChecks();
}

/* Keep a second open tab in step with this one. */
window.addEventListener("storage", (event) => {
  if (event.key !== null && event.key !== CHECKS_KEY && event.key !== PIN_KEY) return;
  checks = read(CHECKS_KEY, {});
  pin = readPin();
  gate = { stage: "rest" };
  renderAll();
});

const now = new Date();
const dayNumber = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
$("today-cue").textContent = THEMES[dayNumber % THEMES.length].habit;

buildMap();
buildPrintSheet();
applyFilter("all");
renderAll();
