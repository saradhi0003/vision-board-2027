const STORAGE_KEY = "vision-board-2027-milestones";

const THEMES = [
  {
    id: "trusted-ai",
    group: "craft",
    eyebrow: "Craft · 01",
    title: "Trusted AI Architecture",
    image: "assets/theme-1-trusted-ai.png",
    moment: "A working approval-gated agent that drafts a recommendation, checks a hard rule, and waits for a human yes before it writes anything.",
    habit: "Before automating a step, ask who can stop it.",
    milestones: [
      "Define the decision a person must approve, and write the rule that cannot be skipped.",
      "Build the read-only draft path and record what the agent was allowed to see.",
      "Add the approval step and prove the write never happens before approval.",
      "Publish a short demo and a written design note others can reuse.",
    ],
  },
  {
    id: "shipping",
    group: "craft",
    eyebrow: "Build · 02",
    title: "Shipping Real Products",
    image: "assets/theme-2-shipping-products.png",
    moment: "A flagship personal app opened by real people in a normal week, not only in a demo.",
    habit: "Finish one small thing a user can touch today.",
    milestones: [
      "Choose the one product to finish and list the smallest daily-use loop.",
      "Ship that loop end to end, with a clear empty state and a clear success state.",
      "Watch real use, fix the friction, and keep the scope narrow.",
      "Share a public walkthrough of what shipped and what was left out.",
    ],
  },
  {
    id: "opensource",
    group: "craft",
    eyebrow: "Community · 03",
    title: "Open Source & Community",
    image: "assets/theme-3-open-source.png",
    moment: "A merged upstream contribution, plus a short public note that helps the next builder avoid the same snag.",
    habit: "Leave one useful note where another builder will find it.",
    milestones: [
      "Pick two upstream projects and read their contribution guidelines.",
      "Open one careful pull request with a reproduction and a test.",
      "Respond to review, land the change, and write what was learned.",
      "Publish a second contribution or a talk-length writeup for the community.",
    ],
  },
  {
    id: "health",
    group: "life",
    eyebrow: "Life · 04",
    title: "Health & Family Presence",
    image: "assets/theme-4-health-family.png",
    moment: "A sunrise walk that starts the day, and evenings that are actually spent with family, phone down.",
    habit: "Step outside before the first screen.",
    milestones: [
      "Set a morning movement rhythm and protect one device-free family hour.",
      "Keep the rhythm through a busy stretch without borrowing from sleep.",
      "Plan one unhurried family day each month and keep it.",
      "Look back at the year and keep only the habits that made the days feel present.",
    ],
  },
  {
    id: "compounding",
    group: "life",
    eyebrow: "Patience · 05",
    title: "Long-Term Compounding",
    image: "assets/theme-5-compounding.png",
    moment: "A written long-term plan reviewed on a calm schedule, with no reactive changes after a noisy week.",
    habit: "Do the small repeated craft before checking the score.",
    milestones: [
      "Write the long-term principles in one page, including what not to do.",
      "Set a quarterly review date and ignore day-to-day noise between reviews.",
      "Re-read the principles before any change, and record the reason if something changes.",
      "Review the year against the principles, not against a single outcome.",
    ],
  },
];

const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];

const board = document.getElementById("board");
const tiles = Array.from(document.querySelectorAll(".tile"));
const drawerRoot = document.getElementById("drawer-root");
const drawerClose = document.getElementById("drawer-close");
const focusToggle = document.getElementById("focus-toggle");

let checks = loadChecks();
let filter = "all";
let focusMode = false;
let selectedId = THEMES[0].id;
let lastTrigger = null;

function loadChecks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    return {};
  }
}

function saveChecks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(checks));
}

function milestoneId(themeId, index) {
  return themeId + "-q" + (index + 1);
}

function allMilestoneIds() {
  const ids = [];
  THEMES.forEach((theme) => {
    theme.milestones.forEach((_, i) => ids.push(milestoneId(theme.id, i)));
  });
  return ids;
}

function updateReadiness() {
  const ids = allMilestoneIds();
  const done = ids.filter((id) => checks[id]).length;
  const pct = Math.round((done / ids.length) * 100);
  document.getElementById("readiness-bar").style.width = pct + "%";
  document.getElementById("readiness-value").textContent = pct + "%";
  document.getElementById("readiness-note").textContent = done + " of " + ids.length + " milestones marked";
  const progress = document.getElementById("readiness-progress");
  progress.setAttribute("aria-valuenow", String(pct));
}

function applyFilter() {
  tiles.forEach((tile) => {
    const show = filter === "all" || tile.dataset.group === filter;
    tile.classList.toggle("is-hidden", !show);
  });
  const visible = tiles.filter((t) => !t.classList.contains("is-hidden"));
  if (!visible.some((t) => t.dataset.id === selectedId) && visible[0]) {
    selectedId = visible[0].dataset.id;
  }
  applyFocus();
}

function applyFocus() {
  board.classList.toggle("focus-on", focusMode);
  tiles.forEach((tile) => {
    tile.classList.toggle("is-selected", focusMode && tile.dataset.id === selectedId);
  });
  focusToggle.setAttribute("aria-pressed", focusMode ? "true" : "false");
  focusToggle.classList.toggle("is-active", focusMode);
}

function openDrawer(id, trigger) {
  const theme = THEMES.find((t) => t.id === id);
  if (!theme) return;
  selectedId = id;
  lastTrigger = trigger || null;
  applyFocus();

  document.getElementById("drawer-image").src = theme.image;
  document.getElementById("drawer-image").alt = theme.title;
  document.getElementById("drawer-eyebrow").textContent = theme.eyebrow;
  document.getElementById("drawer-title").textContent = theme.title;
  document.getElementById("drawer-moment").textContent = theme.moment;
  document.getElementById("drawer-habit").textContent = theme.habit;

  const list = document.getElementById("drawer-milestones");
  list.innerHTML = "";
  theme.milestones.forEach((text, i) => {
    const mid = milestoneId(theme.id, i);
    const li = document.createElement("li");
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(checks[mid]);
    input.dataset.mid = mid;
    input.addEventListener("change", () => {
      checks[mid] = input.checked;
      saveChecks();
      updateReadiness();
    });
    const span = document.createElement("span");
    const q = document.createElement("span");
    q.className = "q";
    q.textContent = QUARTERS[i];
    span.appendChild(q);
    span.appendChild(document.createTextNode(text));
    label.appendChild(input);
    label.appendChild(span);
    li.appendChild(label);
    list.appendChild(li);
  });

  drawerRoot.hidden = false;
  document.body.style.overflow = "hidden";
  drawerClose.focus();
}

function closeDrawer() {
  if (drawerRoot.hidden) return;
  drawerRoot.hidden = true;
  document.body.style.overflow = "";
  if (lastTrigger) lastTrigger.focus();
}

tiles.forEach((tile) => {
  tile.addEventListener("click", () => openDrawer(tile.dataset.id, tile));
});

document.querySelectorAll("[data-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    filter = btn.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((b) => {
      const on = b === btn;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    applyFilter();
  });
});

focusToggle.addEventListener("click", () => {
  focusMode = !focusMode;
  applyFocus();
});

drawerClose.addEventListener("click", closeDrawer);
drawerRoot.addEventListener("click", (event) => {
  if (event.target.dataset.close === "true") closeDrawer();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeDrawer();
});

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCover(ctx, img, x, y, w, h) {
  const ir = img.width / img.height;
  const r = w / h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (ir > r) {
    sw = img.height * r;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / r;
    sy = (img.height - sh) / 2;
  }
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0.45, "rgba(11,13,17,0)");
  g.addColorStop(1, "rgba(11,13,17,0.82)");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "rgba(217,179,108,0.45)";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function caption(ctx, text, x, y, maxWidth) {
  ctx.fillStyle = "#F5F1E8";
  ctx.font = "600 28px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText(text, x, y, maxWidth);
}

async function downloadWallpaper() {
  const btn = document.getElementById("wallpaper-btn");
  const original = btn.textContent;
  btn.textContent = "Preparing wallpaper…";
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const images = await Promise.all(THEMES.map((t) => loadImage(t.image)));
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0B0D11";
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.strokeStyle = "rgba(217,179,108,0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, 1024, 1294);
    ctx.strokeStyle = "rgba(217,179,108,0.22)";
    ctx.strokeRect(38, 38, 1004, 1274);

    ctx.fillStyle = "#D9B36C";
    ctx.font = "500 18px Inter, sans-serif";
    ctx.fillText("A LIVING BOARD FOR THE YEAR AHEAD", 64, 92);

    ctx.fillStyle = "#F5F1E8";
    ctx.font = "600 64px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText("2027 Living Vision Board", 64, 162);

    ctx.fillStyle = "#e7dcc6";
    ctx.font = "italic 500 32px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText("Five Pillars for a Deliberate Year", 64, 206);

    const gap = 16;
    const left = 64;
    const top = 236;
    const contentW = 952;
    const heroW = (contentW - gap) / 2;
    const heroH = 470;
    const lowW = (contentW - gap * 2) / 3;
    const lowH = 430;
    const lowY = top + heroH + gap;

    drawCover(ctx, images[0], left, top, heroW, heroH);
    drawCover(ctx, images[1], left + heroW + gap, top, heroW, heroH);
    drawCover(ctx, images[2], left, lowY, lowW, lowH);
    drawCover(ctx, images[3], left + lowW + gap, lowY, lowW, lowH);
    drawCover(ctx, images[4], left + (lowW + gap) * 2, lowY, lowW, lowH);

    caption(ctx, THEMES[0].title, left + 18, top + heroH - 24, heroW - 36);
    caption(ctx, THEMES[1].title, left + heroW + gap + 18, top + heroH - 24, heroW - 36);
    caption(ctx, "Open Source", left + 16, lowY + lowH - 24, lowW - 28);
    caption(ctx, "Health & Family", left + lowW + gap + 16, lowY + lowH - 24, lowW - 28);
    caption(ctx, "Compounding", left + (lowW + gap) * 2 + 16, lowY + lowH - 24, lowW - 28);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "2027-vision-board-wallpaper.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } finally {
    btn.textContent = original;
  }
}

function buildPrintSheet() {
  const sheet = document.getElementById("print-sheet");
  const cards = THEMES.map((theme) => {
    const items = theme.milestones.map((m, i) => "<li><strong>" + QUARTERS[i] + ".</strong> " + m + "</li>").join("");
    return (
      '<article class="print-card">' +
      '<img src="' + theme.image + '" alt="" />' +
      "<div><h2>" + theme.title + "</h2>" +
      "<p>" + theme.moment + "</p>" +
      "<ul>" + items + "</ul>" +
      "<p><em>" + theme.habit + "</em></p></div></article>"
    );
  }).join("");
  sheet.innerHTML =
    "<h1>2027 Living Vision Board</h1>" +
    '<p class="subtitle">Five Pillars for a Deliberate Year</p>' +
    cards;
}

document.getElementById("wallpaper-btn").addEventListener("click", downloadWallpaper);
document.getElementById("print-btn").addEventListener("click", () => {
  buildPrintSheet();
  window.print();
});

buildPrintSheet();
updateReadiness();
applyFilter();
