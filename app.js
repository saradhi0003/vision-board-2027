(() => {
  "use strict";
  const pillars = {
  "ai": {
    "title": "Trusted AI Architecture",
    "category": "career",
    "moment": "A working approval-gated agent that drafts a recommendation, checks a hard rule, and waits for a human yes before it writes anything.",
    "shortMoment": "A working approval-gated agent",
    "milestones": [
      "Define the decision a person must approve, and write the rule that cannot be skipped.",
      "Build the read-only draft path and record what the agent was allowed to see.",
      "Add the approval step and prove the write never happens before approval.",
      "Publish a short demo and a written design note others can reuse."
    ],
    "labels": [
      "Define decision",
      "Build draft path",
      "Prove approval gate",
      "Publish design note"
    ],
    "habit": "Before automating a step, ask who can stop it.",
    "art": "assets/art-1.webp",
    "focal": [
      0.5,
      0.48
    ]
  },
  "products": {
    "title": "Shipping Real Products",
    "category": "career",
    "moment": "A flagship personal app opened by real people in a normal week, not only in a demo.",
    "shortMoment": "A flagship personal app opened by real people",
    "milestones": [
      "Choose the one product to finish and list the smallest daily-use loop.",
      "Ship that loop end to end, with a clear empty state and a clear success state.",
      "Watch real use, fix the friction, and keep the scope narrow.",
      "Share a public walkthrough of what shipped and what was left out."
    ],
    "labels": [
      "Choose product",
      "Ship daily loop",
      "Fix the friction",
      "Share public walkthrough"
    ],
    "habit": "Finish one small thing a user can touch today.",
    "art": "assets/art-2.webp",
    "focal": [
      0.5,
      0.46
    ]
  },
  "community": {
    "title": "Open Source & Community",
    "category": "career",
    "moment": "A merged upstream contribution, plus a short public note that helps the next builder avoid the same snag.",
    "shortMoment": "A merged upstream contribution",
    "milestones": [
      "Pick two upstream projects and read their contribution guidelines.",
      "Open one careful pull request with a reproduction and a test.",
      "Respond to review, land the change, and write what was learned.",
      "Publish a second contribution or a talk-length writeup for the community."
    ],
    "labels": [
      "Read contribution guidelines",
      "Open pull request",
      "Land the change",
      "Publish second contribution"
    ],
    "habit": "Leave one useful note where another builder will find it.",
    "art": "assets/art-3.webp",
    "focal": [
      0.5,
      0.43
    ]
  },
  "health": {
    "title": "Health & Family Presence",
    "category": "life",
    "moment": "A sunrise walk that starts the day, and evenings that are actually spent with family, phone down.",
    "shortMoment": "A sunrise walk that starts the day",
    "milestones": [
      "Set a morning movement rhythm and protect one device-free family hour.",
      "Keep the rhythm through a busy stretch without borrowing from sleep.",
      "Plan one unhurried family day each month and keep it.",
      "Look back at the year and keep only the habits that made the days feel present."
    ],
    "labels": [
      "Protect family hour",
      "Keep the rhythm",
      "Plan family days",
      "Keep present habits"
    ],
    "habit": "Step outside before the first screen.",
    "art": "assets/art-4.webp",
    "focal": [
      0.47,
      0.48
    ]
  },
  "compounding": {
    "title": "Long-Term Compounding",
    "category": "life",
    "moment": "A written long-term plan reviewed on a calm schedule, with no reactive changes after a noisy week.",
    "shortMoment": "A written long-term plan reviewed on a calm schedule",
    "milestones": [
      "Write the long-term principles in one page, including what not to do.",
      "Set a quarterly review date and ignore day-to-day noise between reviews.",
      "Re-read the principles before any change, and record the reason if something changes.",
      "Review the year against the principles, not against a single outcome."
    ],
    "labels": [
      "Write guiding principles",
      "Set review dates",
      "Record change reasons",
      "Review the year"
    ],
    "habit": "Do the small repeated craft before checking the score.",
    "art": "assets/art-5.webp",
    "focal": [
      0.78,
      0.16
    ]
  }
};
  const CHECKS_KEY = "livingVisionBoard2027.checks";
  const PIN_KEY = "livingVisionBoard2027.pinnedStep";
  const LOCK_NAME = "livingVisionBoard2027.board";
  const $ = selector => document.querySelector(selector);
  const keys = Object.keys(pillars);
  const total = 20;
  const dialog = $("#pillar-drawer");
  const grid = $("#pillars");
  const cardRefs = new Map();
  const yearRefs = new Map();
  let storageAvailable = true;
  let checks = emptyChecks();
  let pin = null;
  let draft = null;
  let lastDeclined = null;
  let writePending = false;
  let filter = "all";
  let focusMode = false;
  let focusedKey = keys[0];
  let activeKey = null;
  let opener = null;
  let journeyIndex = -1, soundEnabled = false;
  const journeyTabs = new Map();
  const chapterRefs = new Map();
  const shortNames = ["Trust", "Ship", "Share", "Presence", "Compound"];
  const motionEnabled = () => document.body.classList.contains("motion-on");


  function emptyChecks() {
    return Object.fromEntries(keys.map(key => [key, [false, false, false, false]]));
  }
  function parse(raw, fallback) {
    try { return JSON.parse(raw) ?? fallback; } catch { return fallback; }
  }
  function normalizedChecks(raw) {
    return Object.fromEntries(keys.map(key => [
      key, pillars[key].milestones.map((_, i) => Array.isArray(raw?.[key]) && raw[key][i] === true)
    ]));
  }
  function validStep(step) {
    return !!step && keys.includes(step.key) && Number.isInteger(step.index) && step.index >= 0 && step.index < 4;
  }
  function sameStep(a, b) { return !!a && !!b && a.key === b.key && a.index === b.index; }
  function refreshFromStorage() {
    if (!storageAvailable) return;
    try {
      checks = normalizedChecks(parse(localStorage.getItem(CHECKS_KEY), {}));
      const stored = parse(localStorage.getItem(PIN_KEY), null);
      pin = validStep(stored) && !checks[stored.key][stored.index] ? {key:stored.key,index:stored.index} : null;
    } catch { storageAvailable = false; }
  }
  // Neither drafting nor declining calls this function. Pin writes are allowed
  // only after explicit approval or when a user completes/unpins an existing step.
  function persist(key, value) {
    if (!storageAvailable) return;
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { storageAvailable = false; }
  }
  // Web Locks serialize cooperating tabs when supported by the browser. The
  // fallback still re-reads the board immediately before its synchronous write.
  async function withBoardLock(action) {
    if (typeof navigator !== "undefined" && navigator.locks?.request) {
      let entered = false;
      try {
        return await navigator.locks.request(LOCK_NAME, () => {
          entered = true;
          return action();
        });
      } catch (error) {
        if (entered) throw error;
      }
    }
    return action();
  }
  function count(key) { return checks[key].filter(Boolean).length; }
  function doneCount() { return keys.reduce((sum, key) => sum + count(key), 0); }
  function firstOpen(key) { return checks[key].findIndex(value => !value); }
  function status(message) { $("#gate-status").textContent = message; }
  function updateStorageNote() {
    $("#storage-note").textContent = storageAvailable
      ? "Progress and approved steps are saved on this device."
      : "Browser storage is unavailable. Progress and approvals are temporary; they may be lost when you reload.";
    $("#drawer-storage-note").textContent = storageAvailable ? "Progress saves automatically." : "Progress is temporary.";
  }
  function create(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function makeCard(key) {
    const pillar = pillars[key];
    const card = create("button", "pillar-card");
    card.type = "button";
    card.dataset.pillar = key;
    card.dataset.category = pillar.category;
    card.setAttribute("aria-haspopup", "dialog");
    card.style.setProperty("--focus-x", pillar.focal[0] * 100 + "%");
    card.style.setProperty("--focus-y", pillar.focal[1] * 100 + "%");
    const image = create("img", "pillar-art");
    image.src = pillar.art;
    image.alt = "";
    image.width = 1152;
    image.height = 864;
    image.decoding = "async";
    if (key === "ai") image.fetchPriority = "high";
    card.append(image);
    const caption = create("span", "pillar-caption");
    caption.append(create("span", "pillar-title", pillar.title));
    caption.append(create("span", "pillar-moment", pillar.shortMoment));
    const progress = create("span","tile-progress");
    const dots = create("span","tile-dots");
    dots.setAttribute("aria-hidden","true");
    for (let i = 0; i < 4; i++) dots.append(create("span","tile-dot"));
    const number = create("span","tile-number");
    progress.append(dots,number);
    caption.append(progress);
    const arrow = create("span","card-arrow","↗");
    arrow.setAttribute("aria-hidden","true");
    card.append(arrow,caption);
    card.addEventListener("click", () => {
      if (focusMode) {
        focusedKey = key;
        applyFocus();
      }
      openDrawer(key,card);
    });
    grid.append(card);
    cardRefs.set(key,{ card,dots,number });
  }
  function makeTimeline() {
    const root = $("#year-grid");
    const quarters = create("div","year-row year-quarters");
    quarters.append(create("span","year-pillar","Pillar"));
    for (let i = 1; i <= 4; i++) quarters.append(create("span","quarter-label","Q"+i));
    quarters.setAttribute("aria-hidden","true");
    root.append(quarters);
    for (const key of keys) {
      const p = pillars[key];
      const row = create("div","year-row");
      row.dataset.pillar = key;
      row.append(create("h3","year-pillar",p.title));
      const entries = [];
      p.milestones.forEach((full,index) => {
        const label = create("label","point");
        const input = create("input","point-check");
        input.type = "checkbox";
        input.setAttribute("aria-label", p.title + ", Q" + (index + 1) + ": " + full);
        const visual = create("span","point-dot");
        visual.setAttribute("aria-hidden","true");
        const quarter = create("span","point-quarter","Q"+(index+1));
        quarter.setAttribute("aria-hidden","true");
        const short = create("span","point-label",p.labels[index]);
        label.append(input,visual,quarter,short);
        input.addEventListener("change",() => setMilestone(key,index,input.checked));
        row.append(label);
        entries.push({label,input});
      });
      root.append(row);
      yearRefs.set(key,entries);
    }
  }
  function updateProgress() {
    const done = doneCount();
    $("#year-count").textContent = done + " of " + total + " milestones marked";
    for (const key of keys) {
      const {card,dots,number} = cardRefs.get(key);
      number.textContent = count(key) + " of 4";
      [...dots.children].forEach((dot,i) => dot.classList.toggle("done",checks[key][i]));
      card.setAttribute("aria-label",pillars[key].title + ". " + pillars[key].shortMoment + ". " + count(key) + " of 4 milestones marked. Open pillar details.");
      yearRefs.get(key).forEach(({label,input},i) => {
        input.checked = checks[key][i];
        label.classList.toggle("done", checks[key][i]);
        label.classList.toggle("connected", i > 0 && checks[key][i-1] && checks[key][i]);
      });
    }
    if (activeKey) {
      $("#pillar-progress").textContent = count(activeKey) + " of 4 marked";
      [...$("#milestone-list").querySelectorAll("input")].forEach((input,i) => {
        input.checked = checks[activeKey][i];
        input.closest("label").classList.toggle("done",input.checked);
      });
    }
    updateJourneyProgress();
    updateStorageNote();
  }
  function renderGate() {
    if (pin) draft = null;
    const proposal = $("#gate-proposal");
    const pinned = $("#gate-pinned");
    proposal.hidden = !draft || !!pin;
    pinned.hidden = !pin;
    const stages = [...$("#gate-track").children];
    stages.forEach((node,i) => {
      node.classList.toggle("complete", !!pin || (!!draft && i < 2));
      node.classList.toggle("current", !pin && (draft ? i === 2 : i === 0));
      if (!pin && (draft ? i === 2 : i === 0)) node.setAttribute("aria-current","step");
      else node.removeAttribute("aria-current");
    });
    const track = $("#gate-track");
    track.classList.toggle("written", !!pin);
    track.classList.toggle("awaiting", !!draft && !pin);
    $("#approve-button").disabled = !draft || !!pin || writePending;
    $("#decline-button").disabled = !draft || writePending;
    $("#done-button").disabled = !pin || writePending;
    $("#unpin-button").disabled = !pin || writePending;
    if (draft && !pin) {
      const p = pillars[draft.key];
      $("#proposal-title").textContent = p.title + " · Q" + (draft.index+1);
      $("#proposal-step").textContent = p.milestones[draft.index];
      $("#proposal-reason").textContent = draft.reason;
    }
    if (pin) {
      $("#pinned-title").textContent = "Pinned · " + pillars[pin.key].title + " · Q" + (pin.index+1);
      $("#pinned-step").textContent = pillars[pin.key].milestones[pin.index];
    }
  }
  function redraw() { updateProgress(); renderGate(); }
  function draftNext() {
    refreshFromStorage();
    if (pin) {
      draft = null;
      status("Rule blocked: one step is already pinned. Mark it done or unpin it before drafting.");
      redraw();
      return;
    }
    if (draft) {
      status("The draft is waiting for your explicit approval or decline.");
      redraw();
      return; // repeated Enter on Draft never approves
    }
    const candidates = keys.map(key => ({key,index:firstOpen(key),finished:count(key)}))
      .filter(step => step.index !== -1);
    if (!candidates.length) {
      status("Every milestone is marked. There is no next open step.");
      redraw();
      return;
    }
    const alternatives = candidates.filter(step => !sameStep(step,lastDeclined));
    if (!alternatives.length) {
      status("There is no different open step. Reopen a milestone to create another option.");
      redraw();
      return;
    }
    alternatives.sort((a,b) => a.finished-b.finished || keys.indexOf(a.key)-keys.indexOf(b.key));
    const chosen = alternatives[0];
    const tied = alternatives.filter(step => step.finished === chosen.finished).length > 1;
    draft = {
      key:chosen.key,index:chosen.index,
      reason:"Why this step: " + pillars[chosen.key].title + " has " + chosen.finished +
        " of 4 milestones marked, the fewest among " + (lastDeclined ? "the different eligible pillars" : "the eligible pillars") +
        (tied ? " (ties follow board order)." : ".") + " This is its first unfinished milestone."
    };
    status("Draft ready. Approve or decline when you are ready.");
    redraw();
    // Intentionally do not move focus onto approval.
  }
  function decline() {
    if (!draft || writePending) return;
    lastDeclined = {key:draft.key,index:draft.index};
    draft = null;
    status("Declined. Nothing was saved. The next draft will be different.");
    renderGate();
    $("#draft-button").focus();
  }
  async function approve() {
    if (!draft || pin || writePending) return;
    const proposal = draft;
    writePending = true;
    renderGate();
    let approved = false;
    try {
      await withBoardLock(() => {
        refreshFromStorage();
        if (pin) {
          draft = null;
          status("Rule blocked: another step is already pinned. Nothing new was written.");
          return;
        }
        if (!sameStep(draft,proposal) || !validStep(proposal) || checks[proposal.key][proposal.index] || firstOpen(proposal.key) !== proposal.index) {
          draft = null;
          status("The board changed before approval. Nothing was written. Draft again.");
          return;
        }
        // The sole path that creates a pin, after the human's explicit yes and second rule check.
        pin = {key:proposal.key,index:proposal.index};
        persist(PIN_KEY,pin);
        draft = null;
        lastDeclined = null;
        approved = true;
        status(storageAvailable ? "Approved and pinned. The approved step is saved." : "Approved and pinned for this session. Browser storage is unavailable.");
      });
    } finally {
      writePending = false;
      redraw();
      if (approved) $("#pinned-title").focus();
      else $("#draft-button").focus();
    }
  }
  async function setMilestone(key,index,value) {
    await withBoardLock(() => {
      refreshFromStorage();
      const newlyDone = !checks[key][index] && !!value;
      checks[key][index] = !!value;
      persist(CHECKS_KEY,checks);
      if (pin && sameStep(pin,{key,index}) && value) {
        pin = null;
        persist(PIN_KEY,null);
        status("Pinned step marked done. You can draft your next step.");
      }
      if (draft && sameStep(draft,{key,index}) && value) {
        draft = null;
        status("That draft is already marked done. Nothing was pinned.");
      }
      redraw();
      if (activeKey) $("#drawer-announcement").textContent = count(activeKey) + " of 4 milestones marked.";
      if (newlyDone) celebrateMilestone(key,index);
    });
  }
  async function clearPin(markDone) {
    if (!pin || writePending) return;
    const target = pin;
    writePending = true;
    renderGate();
    try {
      await withBoardLock(() => {
        refreshFromStorage();
        if (!sameStep(pin,target)) {
          status("The pinned step changed in another tab. No new change was made.");
          return;
        }
        if (markDone) {
          checks[target.key][target.index] = true;
          persist(CHECKS_KEY,checks);
          celebrateMilestone(target.key,target.index);
        }
        pin = null;
        persist(PIN_KEY,null);
        status(markDone ? "Step marked done. You can draft your next step." : "Step unpinned. Its milestone is unchanged.");
      });
    } finally {
      writePending = false;
      redraw();
      $("#draft-button").focus();
    }
  }
  function visibleKeys() { return keys.filter(key => filter === "all" || pillars[key].category === filter); }
  function applyFocus() {
    const visible = visibleKeys();
    if (!visible.includes(focusedKey)) focusedKey = visible[0];
    grid.dataset.filter = filter;
    for (const [key,{card}] of cardRefs) {
      card.hidden = !visible.includes(key);
      card.classList.toggle("is-focused",focusMode && key === focusedKey);
      card.classList.toggle("is-muted",focusMode && key !== focusedKey);
    }
    const select = $("#focus-pillar");
    select.replaceChildren(...visible.map(key => {
      const option = create("option","",pillars[key].title);
      option.value = key;
      return option;
    }));
    select.value = focusedKey;
  }
  function setFilter(value) {
    filter = value;
    document.querySelectorAll(".filter-chip").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.filter === filter)));
    applyFocus();
  }
  function setFocusMode(value) {
    focusMode = value;
    $("#focus-toggle").setAttribute("aria-pressed",String(value));
    $("#focus-picker").hidden = !value;
    applyFocus();
    if (value) $("#focus-pillar").focus();
  }
  function openDrawer(key,trigger) {
    if (dialog.open) return;
    opener = trigger;
    renderDrawer(key);
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.classList.add("drawer-open");
    $("#close-drawer").focus();
  }
  function renderDrawer(key) {
    activeKey = key;
    const p = pillars[key];
    $("#drawer-image").src = p.art;
    $("#drawer-image").style.objectPosition = (p.focal[0]*100) + "% " + (p.focal[1]*100) + "%";
    $("#drawer-title").textContent = p.title;
    $("#drawer-moment").textContent = p.moment;
    $("#drawer-habit").textContent = p.habit;
    const list = $("#milestone-list");
    list.replaceChildren();
    p.milestones.forEach((milestone,index) => {
      const label = create("label","milestone-item");
      const input = create("input","milestone-check");
      input.type = "checkbox";
      input.checked = checks[key][index];
      const words = create("span","milestone-text");
      words.append(create("strong","", "Q" + (index+1)),document.createTextNode(milestone));
      label.append(input,words);
      label.classList.toggle("done",input.checked);
      input.addEventListener("change",() => setMilestone(key,index,input.checked));
      list.append(label);
    });
    $("#drawer-announcement").textContent = "";
    updateProgress();
    const index = keys.indexOf(key);
    $("#chapter-position").textContent = (index + 1) + " / " + keys.length;
    $("#previous-pillar").disabled = index === 0;
    $("#next-pillar").disabled = index === keys.length - 1;
  }
  function navigateDrawer(delta) {
    if (!dialog.open || !activeKey) return;
    const index = keys.indexOf(activeKey) + delta;
    if (index < 0 || index >= keys.length) return;
    renderDrawer(keys[index]);
    dialog.scrollTop = 0;
    $("#close-drawer").focus();
    const content = $("#drawer-content");
    if (typeof content.animate === "function" && document.body.classList.contains("motion-on")) {
      content.animate([{opacity:0,transform:"translateX("+ (delta * 28) +"px)"},{opacity:1,transform:"none"}],{duration:480,easing:"cubic-bezier(.2,.8,.2,1)"});
    }
  }
  function closeDrawer() { if (dialog.open) dialog.close(); }

  /* The cinematic journey is another view of the same board, not a separate tracker. */
  function makeJourneyTabs() {
    keys.forEach((key,index) => {
      const button = create("button","chapter-tab");
      button.type = "button";
      button.setAttribute("aria-label",(index+1) + " " + shortNames[index] + ": " + pillars[key].title);
      button.append(create("span","tab-number",String(index+1))," ",create("span","tab-label",shortNames[index]));
      button.addEventListener("click",() => goToChapter(index));
      $("#chapter-tabs").append(button);
      journeyTabs.set(key,button);
    });
    const route=create("span","route-line");route.setAttribute("aria-hidden","true");
    route.append(create("span","route-done"),create("span","route-light"));
    $("#chapter-tabs").append(route);
  }
  function makeChapter(key,index) {
    const p=pillars[key],section=create("section","journey-chapter"),panel=create("div","chapter-panel");
    section.id="chapter-"+key;section.setAttribute("aria-labelledby","chapter-title-"+key);
    const still=create("img","chapter-still");still.alt="";still.loading="lazy";still.width=1152;still.height=864;still.src=p.art;
    const copy=create("div","chapter-copy"),title=create("h2","",p.title);
    title.id="chapter-title-"+key;title.tabIndex=-1;
    copy.append(create("p","journey-eyebrow","Pillar "+(index+1)+" of "+keys.length+" · "+(p.category==="career"?"Career":"Life")),title,create("p","journey-moment",p.moment));
    const plan=create("div","chapter-roadmap"),head=create("div","roadmap-heading"),words=create("div");
    words.append(create("p","journey-eyebrow","The path forward"),create("h3","","2027 Roadmap"));
    const ring=create("div","chapter-ring");ring.setAttribute("role","img");
    ring.innerHTML='<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" class="ring-track"/><circle cx="32" cy="32" r="28" class="ring-value" pathLength="100"/></svg><span></span>';
    head.append(words,ring);
    const list=create("ol","journey-roadmap");list.setAttribute("aria-label","Quarterly milestones for "+p.title);
    const rows=p.milestones.map((milestone,i)=>{
      const row=create("li","roadmap-stop"),label=create("label"),quarter=create("span","roadmap-quarter","Q"+(i+1));
      const text=create("span","roadmap-text");
      text.append(create("span","roadmap-label",p.labels[i]),create("span","roadmap-detail",milestone));
      const check=create("span","roadmap-check"),input=create("input");input.type="checkbox";input.checked=checks[key][i];
      const drawn=create("span","roadmap-drawn-check");
      drawn.setAttribute("aria-hidden","true");
      drawn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
      check.append(input,drawn);label.append(quarter,text,check);row.append(label);list.append(row);
      input.addEventListener("change",()=>setMilestone(key,i,input.checked));
      return {row,input};
    });
    const habit=create("div","journey-habit");habit.append(create("p","journey-eyebrow","Daily habit"),create("p","",p.habit));
    const complete=create("p","chapter-complete");complete.setAttribute("role","status");complete.hidden=true;
    plan.append(head,list,habit,complete);panel.append(still,copy,plan);section.append(panel);$("#chapters").append(section);
    chapterRefs.set(key,{gate:1,section,panel,title,ring,rows,complete});
  }
  function updateJourneyProgress() {
    $("#journey-overall").textContent = doneCount() + " of 20 milestones marked";
    $("#journey-progress-fill").style.setProperty("transform","scaleX("+doneCount()/total+")");
    for(const key of keys) {
      const completed=count(key),tab=journeyTabs.get(key),ref=chapterRefs.get(key);
      if(tab) tab.classList.toggle("complete",completed===4);
      if(!ref) continue;
      ref.ring.querySelector("span").textContent=completed+"/4";
      ref.ring.querySelector(".ring-value").style.setProperty("stroke-dasharray",(completed*25)+" 100");
      ref.ring.setAttribute("aria-label",completed+" of 4 milestones marked");
      ref.rows.forEach(({row,input},i)=>{input.checked=checks[key][i];row.classList.toggle("done",input.checked);});
      ref.complete.hidden=completed!==4;
      ref.complete.textContent=completed!==4 ? "" : doneCount()===20 ? "All five visions achieved. Your 2027 is complete." : "Vision achieved. All four quarters complete.";
    }
  }
  function setSound(enabled) {
    soundEnabled = Boolean(enabled);
    const button = $("#journey-sound");
    button.classList.toggle("on",soundEnabled);
    button.querySelector("span").textContent=soundEnabled?"Sound on":"Sound off";
    window.VisionWorld?.setSound(soundEnabled);
  }

  // The journey is one page and one camera. How far the page is scrolled is where we are in the story:
  //   0 the touch, 1 the hall, 2 the gate, 3 to 7 the pillars, 8 to 9 the room with all five.
  // Buttons do not cut to another view; they travel along the same line.
  const HOLD = .34;
  const span=(v,a,b)=>Math.max(0,Math.min(1,(v-a)/(b-a))), ease=t=>t*t*(3-2*t);
  let marks=[[0,0],[1,9]], boardTop=1, travelling=null, inWorld=false, worldReady=null, phone=false, followed=0;
  const pageHeight=()=>document.documentElement.clientHeight||window.innerHeight;
  const offset=el=>el.getBoundingClientRect().top+window.scrollY;
  function along(from,to,value) {
    if(value<=marks[0][from])return marks[0][to];
    for(let i=1;i<marks.length;i++) if(value<=marks[i][from]) {
      const a=marks[i-1],b=marks[i];return b[from]===a[from]?b[to]:a[to]+(b[to]-a[to])*(value-a[from])/(b[from]-a[from]);
    }
    return marks[marks.length-1][to];
  }
  const storyAt=y=>along(0,1,y), scrollFor=s=>along(1,0,s);
  const story=()=>travelling?travelling.s:storyAt(window.scrollY);
  function jump(y) {window.scrollTo({top:y,left:0,behavior:"instant"});}
  function measure() {
    const h=pageHeight();phone=window.matchMedia("(max-width:760px)").matches;
    for(const {section,panel} of chapterRefs.values()) {
      if(!inWorld){section.style.height="";panel.style.top="";continue;}
      const tall=Math.max(h,panel.offsetHeight);
      // Words taller than the screen scroll to their end first, then rest there like the others.
      panel.style.top=Math.min(0,h-tall)+"px";section.style.height=Math.round(tall+h*(phone?.16:.4))+"px";
    }
    boardTop=offset($("#board-shell"));
    if(inWorld) {
      const run=offset(chapterRefs.get(keys[0]).section);
      marks=[[0,0],[run*.28,1],[run*.7,2]];
      keys.forEach((key,i)=>{const s=chapterRefs.get(key).section,top=offset(s);marks.push([top,3+i],[top+s.offsetHeight-h,3+i+HOLD]);});
      const last=$("#journey-finale"),top=offset(last);marks.push([top,8],[top+last.offsetHeight-h,9]);
      window.VisionWorld.resize();
    }
    placeTouchTarget();
    const nav=$("#chapter-tabs"),middle=key=>{const n=journeyTabs.get(key).querySelector(".tab-number").getBoundingClientRect();return n.left+n.width/2-nav.getBoundingClientRect().left;};
    const a=middle(keys[0]),b=middle(keys[keys.length-1]);
    if(b>a){nav.style.setProperty("--route-start",a+"px");nav.style.setProperty("--route-length",(b-a)+"px");}
  }
  const PHOTO=1.04;
  function placeTouchTarget() {
    const space=$("#human-frame");if(!space.width)return;
    const k=Math.max(space.width/1672,space.height/941)*PHOTO,w=1672*k,h=941*k,panel=$("#opening-panel");
    panel.style.setProperty("--touch-x",(w*.781+(space.width-w)*.695)+"px");panel.style.setProperty("--touch-y",(h*.331+(space.height-h)*.5)+"px");
  }
  function show(el,amount) {
    const v=Math.round(amount*100)/100;if(el.shown===v)return;el.shown=v;
    el.style.opacity=v;el.style.visibility=v<=0?"hidden":"inherit";
  }
  // Everything on top of the picture follows the camera's own position, so words and world always move together.
  function follow(s) {
    const now=inWorld?s:staticStory(),active=window.scrollY<boardTop-pageHeight()*.45;
    document.body.classList.toggle("experience-active",active);
    show($("#journey-topbar"),active?1:0);
    show($("#journey-dock"),active?ease(span(now,2.82,3))*(1-ease(span(now,7.42,7.8))):0);
    show($("#chapter-tabs"),ease(span(now,2.7,3)));
    if(inWorld&&active&&now<3)$("#film-skip").style.setProperty("--progress",Math.min(1,now/3));
    show($("#film-skip"),inWorld&&active?ease(span(now,.12,.4))*(1-ease(span(now,2.55,2.8))):0);
    // The photograph stays sharp at rest. Match the sun to the opening in the arches.
    const panel=$("#opening-panel"), reveal=inWorld?ease(span(s,.015,.68)):0;
    if(panel.reveal!==reveal){
      panel.reveal=reveal;
      panel.style.setProperty("--iris",reveal*125+"vmax");
      panel.style.setProperty("--push",1+reveal*.19);
      panel.classList.toggle("through",reveal===1);
    }
    let veil=0,cover=0;
    const time=performance.now(),dt=Math.min(.1,(time-followed)/1000),worldOn=document.body.classList.contains("world-on");followed=time;
    if(inWorld) {
      const gone=ease(span(s,.015,.26)),words=$("#opening-words");
      show(words,1-gone);words.style.transform=gone?"translate3d("+(-46*gone)+"px,0,0)":"";
      keys.forEach((key,i)=>{
        // While the page travels by itself the words step aside at once and only the destination speaks,
        // so nobody watches a whole roadmap rush past.
        const ref=chapterRefs.get(key),t=s-3-i,goal=!travelling||travelling.to===undefined?1:travelling.to===3+i?1-span(Math.abs(t),.04,.3):0;
        ref.gate=worldOn?ref.gate+Math.max(-dt/.32,Math.min(dt/.32,goal-ref.gate)):1;
        const v=ease(span(t,-.3,-.05))*(1-ease(span(t,HOLD+.01,HOLD+.24)))*ease(ref.gate);
        show(ref.panel,v);veil=Math.max(veil,v);
        // The page underneath scrolls fast; the words being left stay where they were read, and the words
        // being reached are already where they will rest.
        const pin=travelling&&v>0?(travelling.from===i?travelling.top:travelling.to===3+i&&t>0?0:null):null;
        if(pin!==null||ref.shift){
          const top=ref.panel.getBoundingClientRect().top-(ref.shift||0);ref.shift=pin===null?0:pin-top;
          ref.panel.style.transform=ref.shift?"translate3d(0,"+ref.shift.toFixed(1)+"px,0)":"";
        }
        if(phone&&v>0)cover=Math.max(cover,v*(1-span(ref.title.getBoundingClientRect().top,112,190)));
      });
      show($("#finale-panel"),ease(span(s,8,8.4)));
    }
    show($("#veil"),veil);$("#journey-topbar").style.setProperty("--cover",cover.toFixed(2));
    const index=now<2.5?-1:Math.min(keys.length,Math.floor(now-3+.5));
    $("#chapter-tabs").style.setProperty("--route-share",String(span(now,3,7)));
    if(index===journeyIndex)return;
    journeyIndex=index;
    journeyTabs.forEach((button,k)=>{if(k===keys[index])button.setAttribute("aria-current","step");else button.removeAttribute("aria-current");});
    $("#journey-prev").disabled=index<=0;
    $("#journey-next-label").textContent=index===keys.length-1?"See all five":"Next vision";
  }
  // Without the 3D world the same page is simply read from top to bottom.
  function staticStory() {
    const line=window.scrollY+pageHeight()*.45;let at=0;
    keys.forEach((key,i)=>{if(line>=offset(chapterRefs.get(key).section))at=3+i;});
    return line>=offset($("#journey-finale"))?8:at;
  }
  let openingRequest=0;
  function halt() {travelling=null;openingRequest++;}
  // legs: [seconds, story] pairs. One smooth curve runs through all of them.
  function travel(legs,done) {
    const first=story();travelling={s:first,at:null,to:legs[legs.length-1][1]};const me=travelling,at=Math.floor(first-3);
    if(at>=0&&at<keys.length&&inWorld){me.from=at;me.top=chapterRefs.get(keys[at]).panel.getBoundingClientRect().top;}
    const points=[[0,first],...legs],n=points.length;
    const slope=points.map((p,i)=>i===0||i===n-1?0:null),d=[];
    for(let i=0;i<n-1;i++)d.push((points[i+1][1]-points[i][1])/(points[i+1][0]-points[i][0]));
    for(let i=1;i<n-1;i++)slope[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);
    const step=now=>{
      if(travelling!==me)return;
      // Anchor travel to elapsed time even when rendering misses frames.
      if(me.at===null)me.at=now;
      const t=Math.min((now-me.at)/1000,points[n-1][0]);let i=0;while(i<n-2&&t>points[i+1][0])i++;
      const w=points[i+1][0]-points[i][0],u=(t-points[i][0])/w,u2=u*u,u3=u2*u;
      me.s=(2*u3-3*u2+1)*points[i][1]+(u3-2*u2+u)*w*slope[i]+(3*u2-2*u3)*points[i+1][1]+(u3-u2)*w*slope[i+1];
      jump(scrollFor(me.s));
      if(t<points[n-1][0])requestAnimationFrame(step);
      else{travelling=null;jump(scrollFor(points[n-1][1]));if(done)done();}
    };
    requestAnimationFrame(step);
  }
  // Hidden words cannot take focus, so wait for the camera to bring them back.
  const land=el=>()=>{
    let tries=90;const go=()=>{el.focus({preventScroll:true});if(document.activeElement!==el&&--tries&&!travelling)requestAnimationFrame(go);};go();
  };
  // Going forward, the camera leaves at once instead of sitting out the rest of this pillar's stop.
  function route(target) {
    const s=story(),i=Math.floor(s-3),t=s-3-i,legs=[];let from=s,time=0;
    if(target>s&&i>=0&&t<HOLD){from=3+i+HOLD;time=.12+.34*(1-t/HOLD);legs.push([time,from]);}
    legs.push([time+Math.min(4.6,1.45+Math.abs(target-from)*1.05),target]);return legs;
  }
  function goToChapter(index) {
    if(index<0)return;
    if(index>=keys.length){goToFinale();return;}
    const ref=chapterRefs.get(keys[index]);
    if(!inWorld){halt();ref.section.scrollIntoView({behavior:"instant"});land(ref.title)();return;}
    travel(route(3+index),land(ref.title));
  }
  function goToFinale() {
    if(!inWorld){halt();$("#journey-finale").scrollIntoView({behavior:"instant"});land($("#finale-title"))();return;}
    travel(route(8.6),land($("#finale-title")));
  }
  async function beginJourney() {
    if(travelling||story()>.5&&inWorld)return;
    $("#film-status").textContent="Entering 2027. "+shortNames.join(", ")+".";
    if(inWorld&&!document.body.classList.contains("world-on")) {
      const request=++openingRequest;
      $("#opening-panel").classList.add("waiting");
      // A prepared world is usable before its two-frame visual reveal.
      const ready=await Promise.race([worldReady,new Promise(done=>setTimeout(()=>done(false),6000))]);
      $("#opening-panel").classList.remove("waiting");
      if(request!==openingRequest)return;
      if(!ready)useWorld(false);
    }
    if(!inWorld){goToChapter(0);return;}
    // The touch, five lights, the gate, and through.
    travel([[2.3,1],[7.3,2],[10.2,3]],land(chapterRefs.get(keys[0]).title));
  }
  function showOpening() {halt();jump(0);follow(0);land($("#begin-journey"))();}
  function showBoard() {halt();measure();jump(boardTop);$("#board-title").focus({preventScroll:true});}
  function descendToBoard() {
    halt();if(!motionEnabled()){showBoard();return;}
    const from=window.scrollY,to=boardTop,me=travelling={s:9,at:null};let begun=null;
    const step=now=>{
      if(travelling!==me)return;if(begun===null)begun=now;const t=Math.min(1,(now-begun)/1300);
      jump(from+(to-from)*ease(t));if(t<1)requestAnimationFrame(step);else{travelling=null;land($("#board-title"))();}
    };
    me.s=story();requestAnimationFrame(step);
  }
  // Switching the 3D world on or off keeps the reader at the same chapter.
  function useWorld(on) {
    const here=journeyIndex,wasBoard=window.scrollY>=boardTop-2&&boardTop>2;
    halt();inWorld=on;document.body.classList.toggle("journey-3d",on);
    if(!on){
      document.body.classList.remove("world-on");window.VisionWorld?.stop();
      for(const el of [$("#opening-words"),$("#finale-panel"),...[...chapterRefs.values()].map(r=>r.panel)]){el.shown=undefined;el.style.opacity="";el.style.visibility="";el.style.transform="";}
      chapterRefs.forEach(r=>{r.shift=0;r.gate=1;});
    }
    measure();
    if(wasBoard)jump(boardTop);
    else if(here>=0)jump(offset(here>=keys.length?$("#journey-finale"):chapterRefs.get(keys[here]).section));
    follow(story());
    if(!on||!window.VisionWorld)return;
    worldReady=window.VisionWorld.prepare({
      canvas:$("#world"),names:shortNames,story,onFrame:follow,
      visible:()=>window.scrollY<boardTop,
      onLost:()=>{if(inWorld)useWorld(false);}
    }).then(ok=>{
      if(!ok||!inWorld)return ok;
      window.VisionWorld.setSound(soundEnabled);window.VisionWorld.start();
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(inWorld)document.body.classList.add("world-on");}));
      return ok;
    });
  }
  function startJourney() {
    if("scrollRestoration" in history)history.scrollRestoration="manual";
    $("#journey-sound").addEventListener("click",()=>setSound(!soundEnabled));
    $("#film-skip").addEventListener("click",()=>travel([[1.5,3]],land(chapterRefs.get(keys[0]).title)));
    $("#opening-panel").addEventListener("click",event=>{if(!event.target.closest("a"))beginJourney();});
    $("#skip-journey").addEventListener("click",showBoard);
    $("#try-step").addEventListener("click",event=>{
      event.preventDefault();
      showBoard();
      const draft=$("#draft-button");
      draft.scrollIntoView({block:"center",behavior:"instant"});
      draft.focus({preventScroll:true});
    });
    $("#finale-board").addEventListener("click",descendToBoard);
    $("#journey-home").addEventListener("click",showOpening);
    $("#replay-journey").addEventListener("click",showOpening);
    $("#journey-prev").addEventListener("click",()=>goToChapter(journeyIndex-1));
    $("#journey-next").addEventListener("click",()=>goToChapter(journeyIndex+1));
    window.addEventListener("keydown",event=>{
      if([" ","PageDown","PageUp","Home","End","ArrowUp","ArrowDown","Tab"].includes(event.key))halt();
      if(!document.body.classList.contains("experience-active")||dialog.open||event.altKey||event.ctrlKey||event.metaKey)return;
      if(event.key==="Escape"){event.preventDefault();showBoard();return;}
      if(event.target.closest("input,select,textarea"))return;
      if(event.key==="ArrowRight"){event.preventDefault();if(journeyIndex<0)beginJourney();else goToChapter(journeyIndex+1);}
      if(event.key==="ArrowLeft"&&journeyIndex>0){event.preventDefault();goToChapter(journeyIndex-1);}
    });
    // A hand on the wheel or the screen always takes over from the autopilot.
    for(const type of ["wheel","touchstart"])window.addEventListener(type,halt,{passive:true});
    window.addEventListener("scroll",()=>{if(!inWorld||!document.body.classList.contains("world-on"))follow(story());},{passive:true});
    window.addEventListener("pointermove",event=>{
      if(event.pointerType==="mouse")window.VisionWorld?.look((event.clientX/window.innerWidth-.5)*2,(event.clientY/window.innerHeight-.5)*2);
    },{passive:true});
    let width=0,height=0;
    window.addEventListener("resize",()=>{
      const w=window.innerWidth,h=window.innerHeight;
      // Phones resize the page when the address bar slides away; that is not a new layout.
      if(w===width&&Math.abs(h-height)<130&&phone)return;
      width=w;height=h;const s=story();halt();measure();if(inWorld&&window.scrollY<boardTop-2)jump(scrollFor(s));follow(story());
    },{passive:true});
    window.addEventListener("vision-motion",()=>{
      const want=motionEnabled()&&Boolean(window.VisionWorld);if(want!==inWorld)useWorld(want);
    });
    measure();follow(0);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{const s=story();measure();if(inWorld&&!travelling&&s>0&&s<9)jump(scrollFor(s));});
    if(!location.hash)jump(0);
  }
  function celebrateMilestone(key,index) {
    const finished=count(key)===4,all=doneCount()===total;
    const message=all ? "All 20 milestones complete. Your 2027 vision is achieved!" : finished ? pillars[key].title+" complete. All four quarters marked." : "Q"+(index+1)+" marked complete.";
    $("#celebration-status").textContent=message;
    if (!motionEnabled())return;
    let x=50,y=52;
    const inChapter=document.body.classList.contains("experience-active") && journeyIndex>=0 && keys[journeyIndex]===key;
    if(inChapter){
      const row=chapterRefs.get(key).rows[index].row;
      const bound=row.getBoundingClientRect();
      if(typeof window.innerWidth==="number" && typeof window.innerHeight==="number"){
        x=Math.max(10,Math.min(90,(bound.right-35)/window.innerWidth*100));
        y=Math.max(12,Math.min(88,(bound.top+bound.height/2)/window.innerHeight*100));
      }
      row.classList.remove("just-completed");void row.offsetWidth;row.classList.add("just-completed");
    }
    const layer=$("#celebration-layer");
    layer.replaceChildren();
    const size=all?90:finished?55:12;
    const colors=["#e8c875","#f1db9c","#c39b35","#fff2ce"];
    for(let i=0;i<size;i++){
      const p=create("span","gold-particle");
      const angle=Math.random()*Math.PI*2;
      const range=finished ? 70+Math.random()*320 : 30+Math.random()*85;
      p.style.setProperty("--start-x",x+"%");p.style.setProperty("--start-y",y+"%");
      p.style.setProperty("--dx",Math.cos(angle)*range+"px");
      p.style.setProperty("--dy",(Math.sin(angle)*range+(finished?110:24))+"px");
      p.style.setProperty("--size",(3+Math.random()*(finished?6:3))+"px");
      p.style.setProperty("--color",colors[i%colors.length]);
      p.style.setProperty("--turn",Math.random()*640-320+"deg");
      p.style.setProperty("--duration",finished?"1500ms":"650ms");
      layer.append(p);
      setTimeout(()=>p.remove(),finished?1550:700);
    }
  }

  function drawCover(ctx,img,x,y,w,h,focal) {
    const ratio = Math.max(w/img.width,h/img.height);
    const sw=w/ratio,sh=h/ratio;
    const sx=Math.max(0,Math.min(img.width-sw,(img.width-sw)*focal[0]));
    const sy=Math.max(0,Math.min(img.height-sh,(img.height-sh)*focal[1]));
    ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);
  }
  function textLines(ctx,text,maxWidth) {
    const lines=[];
    let line="";
    for (const word of text.split(/\s+/)) {
      const attempt=line?line+" "+word:word;
      if (line && ctx.measureText(attempt).width>maxWidth) {lines.push(line);line=word;}
      else line=attempt;
    }
    if(line)lines.push(line);
    return lines;
  }
  function writeLines(ctx,lines,x,y,step) {
    lines.forEach((line,i)=>ctx.fillText(line,x,y+i*step));
  }
  function drawWallpaper(ctx,images) {
    const w=1080,h=1350,margin=28,gap=12,inner=w-margin*2;
    ctx.fillStyle="#f5f6ef";ctx.fillRect(0,0,w,h);
    const halo=ctx.createRadialGradient(w*.85,24,0,w*.85,24,w*.8);
    halo.addColorStop(0,"rgba(183,137,55,.2)");halo.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle=halo;ctx.fillRect(0,0,w,130);
    ctx.strokeStyle="rgba(234,214,158,.18)";ctx.lineWidth=1;
    for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(930,30,145+i*64,40+i*23,-.38,0,Math.PI*2);ctx.stroke();}
    ctx.fillStyle="#103934";ctx.font='47px "Fraunces Local", Georgia';
    ctx.fillText("2027 Living Vision Board",margin,64);
    ctx.fillStyle="#36554f";ctx.font="21px Arial";ctx.fillText("Five Pillars for a Deliberate Year",margin,100);
    ctx.fillStyle="#c9a227";ctx.fillRect(margin,117,inner,1);
    const top=132,row=315,lowerY=top+row*2+gap*2,lowerH=h-lowerY-margin;
    const left=Math.round((inner-gap)*7/12),right=inner-gap-left;
    const rects=[
      {x:margin,y:top,w:left,h:row*2+gap},
      {x:margin+left+gap,y:top,w:right,h:row},
      {x:margin+left+gap,y:top+row+gap,w:right,h:row},
      {x:margin,y:lowerY,w:right,h:lowerH},
      {x:margin+right+gap,y:lowerY,w:left,h:lowerH}
    ];
    keys.forEach((key,i)=>{
      const p=pillars[key],r=rects[i],img=images[i];
      ctx.save();
      ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();
      drawCover(ctx,img,r.x,r.y,r.w,r.h,p.focal);
      const fade=ctx.createLinearGradient(0,r.y+r.h*.40,0,r.y+r.h);
      fade.addColorStop(0,"rgba(0,0,0,0)");fade.addColorStop(.48,"rgba(0,0,0,.64)");fade.addColorStop(1,"rgba(0,0,0,.97)");
      ctx.fillStyle=fade;ctx.fillRect(r.x,r.y,r.w,r.h);
      const x=r.x+20,max=r.w-40;
      const titleFont=i===0?39:27,titleStep=i===0?44:31;
      ctx.font=titleFont+'px "Fraunces Local", Georgia';
      const title=textLines(ctx,p.title,max);
      ctx.font=(i===0?21:18)+"px Arial";
      const habit=textLines(ctx,p.habit,max);
      const habitStep=i===0?26:23;
      const base=r.y+r.h-52-(habit.length-1)*habitStep;
      ctx.fillStyle="#e3d9c8";writeLines(ctx,habit,x,base,habitStep);
      ctx.font=titleFont+'px "Fraunces Local", Georgia';ctx.fillStyle="#fff9ed";
      writeLines(ctx,title,x,base-14-titleStep-(title.length-1)*titleStep,titleStep);
      const dy=r.y+r.h-23;
      for(let j=0;j<4;j++){
        ctx.beginPath();ctx.arc(x+5+j*17,dy,4.5,0,Math.PI*2);
        ctx.fillStyle=checks[key][j]?"#e2bd54":"#5f5a4d";ctx.fill();
        ctx.strokeStyle=checks[key][j]?"#e2bd54":"#a89d84";ctx.lineWidth=1;ctx.stroke();
      }
      ctx.font="14px Arial";ctx.fillStyle="#e2d7c4";ctx.fillText(count(key)+" of 4",x+75,dy+5);
      ctx.restore();
      ctx.strokeStyle="rgba(223,186,111,.45)";ctx.lineWidth=1;ctx.strokeRect(r.x+.5,r.y+.5,r.w-1,r.h-1);
    });
  }
  async function downloadWallpaper() {
    const button=$("#download-wallpaper");
    button.disabled=true;
    const label=$("#export-status");
    label.textContent="Preparing your wallpaper…";
    try {
      if(document.fonts?.ready)await document.fonts.ready;
      const images=await Promise.all(keys.map(key=>new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("Artwork unavailable"));
        img.src=pillars[key].art;
      })));
      const canvas=document.createElement("canvas");
      canvas.width=1080;canvas.height=1350;
      const ctx=canvas.getContext("2d");
      if(!ctx)throw new Error("Canvas unavailable");
      drawWallpaper(ctx,images);
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Export unavailable")),"image/png"));
      const url=URL.createObjectURL(blob);
      const link=create("a");
      link.download="2027-living-vision-board.png";link.href=url;
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
      label.textContent="Wallpaper ready · 1080 × 1350 PNG";
    } catch {
      label.textContent=location.protocol==="file:"
        ? "Your browser blocked local artwork export. Open the hosted GitHub Pages site (or use a local HTTP server) and try again."
        : "Wallpaper export could not finish. Check that all five artwork files loaded, then try again.";
    } finally {button.disabled=false;}
  }

  refreshFromStorage();
  keys.forEach(makeCard);
  makeTimeline();
  makeJourneyTabs();
  keys.forEach(makeChapter);
  applyFocus();
  redraw();
  if (pin) status("Your previously approved step is pinned.");
  document.querySelectorAll(".filter-chip").forEach(button=>button.addEventListener("click",()=>setFilter(button.dataset.filter)));
  startJourney();
  $("#focus-toggle").addEventListener("click",()=>setFocusMode(!focusMode));
  $("#focus-pillar").addEventListener("change",()=>{focusedKey=$("#focus-pillar").value;applyFocus();});
  $("#draft-button").addEventListener("click",draftNext);
  $("#decline-button").addEventListener("click",decline);
  $("#approve-button").addEventListener("click",approve);
  $("#done-button").addEventListener("click",()=>clearPin(true));
  $("#unpin-button").addEventListener("click",()=>clearPin(false));
  $("#hero-art").addEventListener("click",()=>openDrawer("ai",$("#hero-art")));
  $("#previous-pillar").addEventListener("click",()=>navigateDrawer(-1));
  $("#next-pillar").addEventListener("click",()=>navigateDrawer(1));
  $("#close-drawer").addEventListener("click",closeDrawer);
  $("#drawer-done").addEventListener("click",closeDrawer);
  $("#download-wallpaper").addEventListener("click",downloadWallpaper);
  $("#print-board").addEventListener("click",()=>window.print());
  dialog.addEventListener("click",event=>{
    if(event.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeDrawer();
    }
  });
  dialog.addEventListener("close",()=>{
    document.body.classList.remove("drawer-open");
    activeKey=null;
    if(opener)opener.focus();
    opener=null;
  });
  window.addEventListener("storage",event=>{
    if(event.key===CHECKS_KEY||event.key===PIN_KEY||event.key===null){
      const previous=pin;
      refreshFromStorage();
      if(pin && !sameStep(pin,previous))status("Another tab has pinned a step. The one-step rule is active.");
      if (draft && checks[draft.key][draft.index]) {draft=null;status("The draft milestone was marked in another tab. Draft again.");}
      redraw();
    }
  });
})();

/* Motion is progressive enhancement, never a requirement for the board or approval. */
(() => {
  "use strict";
  if (typeof window.matchMedia !== "function") return;
  const body = document.body;
  const canvas = document.querySelector("#depth-scene");
  const toggle = document.querySelector("#motion-toggle");
  const extraToggles = [document.querySelector("#journey-motion")].filter(Boolean);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(pointer: fine) and (hover: hover)");
  const cards = [...document.querySelectorAll(".pillar-card")];
  const reveals = [...cards, ...document.querySelectorAll(".year-row:not(.year-quarters)")];
  const hero = document.querySelector(".hero-art");
  const motionKey = "livingVisionBoard2027.motion";
  let optedOut = false;
  try { optedOut = localStorage.getItem(motionKey) === "off"; } catch {}
  let motion = !reduced.matches && !optedOut, frame = 0, observer = null;
  let w = 0, h = 0, dpr = 1, scroll = 0, targetScroll = 0;
  let pointerX = 0, pointerY = 0, targetX = 0, targetY = 0;
  let lastTime = 0, elapsed = 0, ctx = null;
  try { ctx = canvas.getContext("2d", {alpha:true}); } catch (_) {}
  const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
  const tau = Math.PI * 2;
  // Stable seed: the constellation is the same across reloads, with gentle motion.
  let seed = 2027;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const stars = Array.from({length:68},()=>({x:rand(),y:rand(),r:.45+rand()*1.1,p:rand()*tau,a:.05+rand()*.18,z:.15+rand()*.85}));
  const rings = [
    {rx:.38,ry:.17,tilt:-.36,shift:.15},
    {rx:.55,ry:.28,tilt:.22,shift:.07},
    {rx:.69,ry:.36,tilt:-.16,shift:-.06}
  ];
  function resizeScene() {
    w = Math.max(1,innerWidth); h = Math.max(1,innerHeight);
    dpr = Math.min(devicePixelRatio || 1,1.5,Math.sqrt(1800000/(w*h)));
    canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
    if (ctx) ctx.setTransform(dpr,0,0,dpr,0,0);
    if (!motion || document.hidden) drawScene(0);
  }
  function line(x1,y1,x2,y2,alpha) {
    ctx.strokeStyle = "rgba(219,181,96,"+alpha+")";
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  }
  function drawScene(t) {
    if (!ctx) return;
    ctx.clearRect(0,0,w,h);
    const vanX = w*.59 + pointerX*34;
    const vanY = h*.35 + pointerY*17 - Math.sin(scroll*.001)*24;
    const glow = ctx.createRadialGradient(vanX,vanY,0,vanX,vanY,Math.max(w,h)*.74);
    glow.addColorStop(0,"rgba(166,117,44,.13)");
    glow.addColorStop(.5,"rgba(109,74,25,.045)");
    glow.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    // A moving perspective floor: receding rails and evenly spaced depth planes.
    ctx.lineWidth=.7;
    for(let i=-9;i<=9;i++) line(vanX,vanY,vanX+i*w*.155,h+70,.065+Math.abs(i)*.003);
    const travel=(t*.065+scroll*.0007)%1;
    for(let i=0;i<13;i++){
      const depth=((i+travel)/13);
      const y=vanY+Math.pow(depth,2.7)*(h-vanY+50);
      line(0,y,w,y,.03+depth*.13);
    }
    // Spaced architectural orbital planes, all rotating at different rates.
    const unit=Math.max(w,h*.85);
    rings.forEach((r,j)=>{
      const cx=vanX+unit*r.shift+pointerX*(j+1)*9;
      const cy=h*.31+pointerY*16+Math.sin(t*.16+j)*11;
      const rotation=r.tilt+Math.sin(t*.11+j)*.055;
      const rx=unit*r.rx,ry=unit*r.ry;
      ctx.strokeStyle="rgba(224,188,108,"+(.105-j*.022)+")";
      ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,rotation,0,tau);ctx.stroke();
      const a=t*(.12+j*.034)+j*2;
      const x=cx+rx*Math.cos(a)*Math.cos(rotation)-ry*Math.sin(a)*Math.sin(rotation);
      const y=cy+rx*Math.cos(a)*Math.sin(rotation)+ry*Math.sin(a)*Math.cos(rotation);
      ctx.beginPath();ctx.arc(x,y,2.5-j*.4,0,tau);
      ctx.fillStyle="rgba(245,215,150,.36)";ctx.fill();
    });
    // Far and near particles drift at different speeds to make the background spatial.
    for (const s of stars) {
      const x=((s.x*w+pointerX*30*s.z+w)%w);
      const y=((s.y*h-scroll*.024*s.z+Math.sin(t*.22+s.p)*9*s.z)%h+h)%h;
      const a=s.a*(.8+.2*Math.sin(t*.6+s.p));
      ctx.fillStyle="rgba(239,211,153,"+a+")";
      ctx.beginPath();ctx.arc(x,y,s.r,0,tau);ctx.fill();
    }
  }
  function tick(now) {
    frame = 0;
    if (!motion || document.hidden) {lastTime=0;return;}
    const delta=lastTime?Math.min((now-lastTime)/1000,.05):0;
    lastTime=now; elapsed+=delta;
    pointerX+=(targetX-pointerX)*.065;pointerY+=(targetY-pointerY)*.065;
    scroll+=(targetScroll-scroll)*.07;
    if (hero) {
      hero.style.setProperty("--scene-x",(pointerX*11).toFixed(2)+"px");
      hero.style.setProperty("--scene-y",clamp(pointerY*9+scroll*.014,-13,13).toFixed(2)+"px");
    }
    // The ambient grid rests while the journey covers it.
    if(!body.classList.contains("experience-active"))drawScene(elapsed);
    frame=requestAnimationFrame(tick);
  }
  function start() {
    if (motion && !frame && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function stop() {
    if(frame)cancelAnimationFrame(frame);
    frame=0;lastTime=0;
  }
  function clearRevealState() {
    if(observer)observer.disconnect();
    observer=null;
    reveals.forEach(el=>{el.classList.remove("reveal-pending","reveal-in");});
  }
  function setupReveals() {
    if (!("IntersectionObserver" in window)) return;
    clearRevealState();
    observer=new IntersectionObserver(entries=>{
      let shown=0;
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        const el=entry.target;
        el.classList.remove("reveal-pending");
        el.style.setProperty("--reveal-delay",Math.min(shown++*100,300)+"ms");
        el.classList.add("reveal-in");
        observer.unobserve(el);
      }
    },{rootMargin:"0px 0px 30px 0px",threshold:.06});
    for(const el of reveals){
      const rect=el.getBoundingClientRect();
      if(rect.bottom < 0 || (rect.top < innerHeight && !el.hidden))continue;
      el.classList.add("reveal-pending");observer.observe(el);
    }
  }
  for(const el of reveals){
    el.addEventListener("animationend",e=>{
      if(e.animationName==="gallery-open")el.classList.remove("reveal-in");
    });
    // Never wait on a reveal when the keyboard enters the card/timeline row.
    el.addEventListener("focusin",()=>{
      el.classList.remove("reveal-pending","reveal-in");
      if(observer)observer.unobserve(el);
    });
  }
  function setMotion(value,initial=false) {
    motion=Boolean(value)&&!reduced.matches;
    body.classList.toggle("motion-on",motion);
    for (const button of [toggle,...extraToggles]) {
      button.setAttribute("aria-pressed",String(motion));
      button.disabled=reduced.matches;
      button.setAttribute("aria-label",reduced.matches?"Motion off because reduced motion is enabled":"Toggle ambient motion");
    }
    if(motion){if(initial)setupReveals();start();}
    else{
      stop();clearRevealState();
      pointerX=pointerY=targetX=targetY=scroll=targetScroll=0;
      if(hero){hero.style.setProperty("--scene-x","0px");hero.style.setProperty("--scene-y","0px");}
      cards.forEach(card=>{card.style.setProperty("--art-x","0px");card.style.setProperty("--art-y","0px");card.style.setProperty("--tilt-x","0deg");card.style.setProperty("--tilt-y","0deg");});
      drawScene(0);
    }
    if(typeof window.dispatchEvent==="function" && typeof Event==="function")window.dispatchEvent(new Event("vision-motion"));
  }
  for (const button of [toggle,...extraToggles]) {
    button.hidden=false;
    button.addEventListener("click",()=>{
      optedOut=motion;
      try { localStorage.setItem(motionKey, optedOut?"off":"on"); } catch {}
      setMotion(!optedOut);
    });
  }
  const onPreference=()=>setMotion(!reduced.matches&&!optedOut);
  if(reduced.addEventListener)reduced.addEventListener("change",onPreference);
  else if(reduced.addListener)reduced.addListener(onPreference);
  window.addEventListener("resize",resizeScene,{passive:true});
  window.addEventListener("scroll",()=>{targetScroll=window.scrollY||0;},{passive:true});
  window.addEventListener("pointermove",e=>{
    if(!motion||!fine.matches)return;
    targetX=clamp((e.clientX/w-.5)*2,-1,1);targetY=clamp((e.clientY/h-.5)*2,-1,1);
  },{passive:true});
  window.addEventListener("pointerout",e=>{if(!e.relatedTarget)targetX=targetY=0;},{passive:true});
  for(const card of cards){
    card.addEventListener("pointermove",e=>{
      if(!motion||!fine.matches)return;
      const r=card.getBoundingClientRect();
      const px=clamp((e.clientX-r.left)/r.width-.5,-.5,.5);
      const py=clamp((e.clientY-r.top)/r.height-.5,-.5,.5);
      card.style.setProperty("--art-x",px*16+"px");
      card.style.setProperty("--art-y",py*16+"px");
      card.style.setProperty("--tilt-x",(-py*5)+"deg");
      card.style.setProperty("--tilt-y",(px*5)+"deg");
    },{passive:true});
    card.addEventListener("pointerleave",()=>{
      card.style.setProperty("--art-x","0px");card.style.setProperty("--art-y","0px");
      card.style.setProperty("--tilt-x","0deg");card.style.setProperty("--tilt-y","0deg");
    });
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else start();});
  document.addEventListener("click",e=>{
    // Don't replay an entrance transition just because filter visibility changes.
    if(e.target.closest(".filter-chip") && motion && observer) {
      requestAnimationFrame(()=>{
        for(const card of cards){
          if(!card.hidden && card.getBoundingClientRect().top < innerHeight) {
            card.classList.remove("reveal-pending");observer.unobserve(card);
          }
        }
      });
    }
  });
  resizeScene();
  setMotion(motion,true);
})();
