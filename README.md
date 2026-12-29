# 2027 Living Vision Board

An interactive vision board of five pillars for a deliberate year: Trusted AI Architecture, Shipping Real Products, Open Source & Community, Health & Family Presence, and Long-Term Compounding.

Live: https://saradhi0003.github.io/vision-board-2027/

## The approval gate

The first pillar pictures an agent that drafts a recommendation, checks a hard rule, and waits for a human yes before it writes anything. The board works that way itself:

1. **Draft.** It picks the pillar with the fewest milestones marked and drafts its next open milestone.
2. **Rule.** One step at a time. If a step is already pinned, the draft is blocked and approval is never offered.
3. **Your yes.** It waits. Declining writes nothing.
4. **Written.** Only approval pins the step to the board. The rule is checked again at that moment.

It is a small script that reads only this board. There is no language model and nothing leaves the browser. In `app.js`, `writePin()` is the only function that adds a pin, and `approve()` is its only caller.

## Features

- Five pillars, each with a 2027 moment, Q1 to Q4 milestones, and a daily habit cue
- 2027 Readiness map: all 20 milestones by quarter, with a gold line joining the ones you complete
- Filters for All Pillars, Craft & Builders, and Life & Compounding
- Focus Mode: click a tile to move the focus, click it again to open it
- 4:5 wallpaper (1080×1350 PNG) with your habit cues and current progress
- One-page print / PDF layout with your marks
- Marks and pins saved in localStorage
- Keyboard and screen reader support, and reduced motion respected

## Open locally

```bash
python3 -m http.server 8080
```

Then visit http://localhost:8080

The page loads the `.webp` artwork. The `.png` files in `assets/` are the full-quality originals.
