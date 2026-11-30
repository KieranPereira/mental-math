# Ballpark Mental Math: handover

Context file for continuing this project in Claude Code. Read this first.

## What it is

A mobile-first estimation mental math drill, built as a replacement for ConsMath (iOS only). You answer arithmetic problems approximately. An answer counts if it is within a tolerance of the exact value. Each round has a target: get N answers right before the time limit runs out.

Originally built and hosted as a Claude artifact. This folder is the same app packaged as an installable, offline-capable web app (PWA) for GitHub Pages.

## Files

| File | Purpose |
|---|---|
| `index.html` | The whole app: markup, CSS and JS in one file. No build step, no dependencies. |
| `manifest.webmanifest` | PWA manifest: name, icons, standalone display, colors. |
| `sw.js` | Service worker. Precaches the app shell, caches Google Fonts at runtime, works offline. |
| `icons/` | `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (Android adaptive), `apple-touch-icon.png` (180px). |
| `HANDOVER.md` | This file. |

## Deploy to GitHub Pages

```bash
cd ballpark-pwa
git init && git add . && git commit -m "Ballpark v1"
gh repo create ballpark --public --source=. --push
gh api -X POST repos/{owner}/ballpark/pages -f "source[branch]=main" -f "source[path]=/"
```

Or in the GitHub UI: Settings > Pages > Deploy from branch > `main` / root.

The site goes live at `https://<username>.github.io/ballpark/` within a minute or two. All paths are relative, so it works under a repo subpath with no changes.

Install on Android: open the URL in Chrome, then tap Install app (or the menu, then Add to Home screen). It opens full screen with its own icon and works offline after the first load.

Note: GitHub Pages on a free account needs a public repo. A private repo needs a paid plan, or use Cloudflare Pages / Netlify (also free).

## Local testing

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

The service worker only registers on https or localhost. Opening `index.html` via `file://` works but has no offline support.

## Shipping updates

1. Edit `index.html`.
2. Bump `VERSION` in `sw.js` (for example `ballpark-v1` to `ballpark-v2`). Without this, installed phones keep serving the cached copy.
3. Commit and push. Phones pick up the new version on the next launch while online (navigation is network-first).

## How the app works

### Game rules
- Setup screen: Easy / Medium / Hard presets, or Custom via four sliders.
  - Number size 1 to 5, Tolerance ±5 to ±25% (step 5), Target 5 to 30, Time limit 0:30 to 5:00 (step 15s).
  - Presets: Easy = size 1, ±20%, 10 in 2:30. Medium (default) = size 2, ±15%, 10 in 2:00. Hard = size 3, ±10%, 12 in 2:00.
  - Shows pace needed (seconds per correct answer).
- Problem types (toggle chips): Multiply, Divide, Percent (both "p% of n" and "x of y as %"), Chain (a × b ÷ c).
- A hit means `|answer - exact| / exact <= tolerance`. Misses don't end the round, they cost time.
- The round ends on target reached (Cleared, time recorded), time out (Time's up), or End pressed.
- Results screen: verdict, time or hits, accuracy, average error, best streak, seconds per answer, full review list, and a next-round suggestion.
  - Cleared with 30% or more of the time left: suggests harder (size up, then tolerance down, then target up, then time down). One tap starts that round.
  - Fewer than 70% of target hit: suggests easier (more time, then looser tolerance, then smaller numbers, then lower target).

### Number sizes (generators in `GEN`)
| Size | Example | Display |
|---|---|---|
| 1 | 759 × 6, 3-digit ÷ 1-digit | full numbers |
| 2 | 759 × 46, 4-digit ÷ 2-digit | full numbers |
| 3 | 7,594 × 46 or 3-digit × 3-digit | full numbers |
| 4 | 4.7M × 380 | K/M/B compact |
| 5 | 3.82B × 467, decimal percents | K/M/B compact |

Operands at sizes 4 and 5 are rounded to 2 or 3 significant figures, so the compact display shows the exact value used.

### Input
Custom keypad (phone layout 1-2-3 on top) with K, M, B suffix keys, decimal point, delete and GO. Physical keyboard: digits, `.`, `k/m/b`, Backspace, Enter to submit, Tab to skip, Escape to end. Enter starts a round from setup or results.

### State and storage
- `localStorage` keys (all wrapped in try/catch):
  - `ballpark:v2:settings` holds the current settings.
  - `ballpark:v2:best:<size>:<tol>:<target>:<time>:<ops>` holds the fastest clear in ms for that exact config.
- Best times are stored per origin. Moving from the claude.ai artifact to GitHub Pages starts them fresh.

### Design
- Concept: slide rule. The timer is a ruler scale with a red hairline cursor that sweeps across. Slider thumbs reuse the same red hairline. A tolerance meter after each answer shows where you landed versus the green zone.
- Fonts: Martian Mono (numbers, display) and Instrument Sans (body) from Google Fonts, with system fallbacks.
- Color tokens live in `:root` with a full dark theme via `prefers-color-scheme` and `[data-theme="dark"]`.
- One-screen layout, `max-width: 460px`, keypad pinned to the bottom. Reduced motion respected.
- Style rule: no em dashes in UI copy.

## Ideas for next iterations
- Optional miss limit (for example 3 strikes) for interview-style pressure.
- Weak-spot stats: average error by problem type, plus a mode that drills your worst type.
- History chart of clear times per config.
- Market-sizing / case-context word problems (ConsMath had these).
- Daily practice reminder (needs a native wrapper or push notifications).
- Play Store: wrap the hosted URL with PWABuilder (Trusted Web Activity). Google Play developer fee is $25 one-time.
