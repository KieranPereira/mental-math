# Ballpark Mental Math: handover

Context file for continuing this project in Claude Code. Read this first.

## What it is

A mobile-first mental math drill, built as a replacement for ConsMath (iOS only). The app opens on a home screen with two modes:

- **Quick**: 3 questions for a spare minute. Add, subtract, multiply, divide and percent, no op selection. Easy / Medium / Hard presets and an Estimation toggle.
- **Advanced**: the original timed estimation drill. An answer counts if it is within a tolerance of the exact value. Each round has a target: get N answers right before the time limit runs out.

Originally built and hosted as a Claude artifact, now packaged as an installable, offline-capable web app (PWA) on GitHub Pages: https://kieranpereira.github.io/mental-math/ (repo `KieranPereira/mental-math`, Pages serves `main` / root).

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
2. Bump `VERSION` in `sw.js` (for example `ballpark-v2` to `ballpark-v3`). Page loads are network-first, so `index.html` changes reach phones anyway; the bump is what refreshes the cache-first files (manifest, icons) and clears the old cache.
3. Commit and push. Phones pick up the new version on the next launch while online, once the Pages CDN cache expires (about 10 minutes). No reinstall needed. If the app is still open in the background, swipe it away and reopen.

## How the app works

### Screens
`home` (mode picker plus weak spots, shown on every launch), `quick` (Quick setup), `setup` (Advanced setup), `prefs` (settings and reminder), `play` and `done` (shared by both modes; `S.cfg.mode` is `'quick'` or `'advanced'`, and `S.cfg.drill` is set for a weak-spot drill). Back buttons and Escape return to home from the setup and settings screens.

### Tips after mistakes
- Every miss or skip shows a "Tip:" line under the answer during play, and again in the results review.
- `exactTip` (Quick exact problems) gives an exact method: round-and-adjust for add/sub, split into tens and ones for multiply/divide, 10% and 1% steps for percent, near-10 for times tables.
- `estTip` (everything else) gives an estimation method: leading digits and powers of ten for multiply/divide/squares, rounding for add/sub, 10%-steps for percent, divide-first for chain, unit fractions for fractions, and the step-by-step chain for market sizing.
- Every tip ends on its result. A node fuzz test (generate problems, parse the last number of each tip) confirmed exact tips equal the answer and estimation tips land within 10% (most within 5%). Keep that property when editing tips.

### Weak spots and drills
- Every answer and skip is counted per operation (`p.op`, not `p.kind`, so "x of y as %" counts as percent) in `ballpark:v2:stats`.
- Home lists accuracy per type, weakest first. Once a type has 5 attempts, "Drill <type>" starts 3 questions of the weakest type at the Quick difficulty. Types without an exact generator (chain, squares, fractions, market) always drill in estimation mode.
- Settings has a two-tap reset.

### Retry on a miss (Quick only)
A wrong answer on a scored question queues one unscored retry of the same type (kicker shows "Retry · ..."). Retries don't count toward the 3, the score or the track, and a missed retry doesn't queue another. `S.scored` counts scored questions only and drives question order, the track and the end of the round.

### Haptics
`navigator.vibrate`: 15 ms for right, double buzz for wrong, a longer pattern for a perfect or cleared round. Toggle in Settings (on by default). Android only; iOS ignores it.

### Daily reminder (best effort, no server)
- Settings toggle asks for notification permission, then registers Periodic Background Sync (`ballpark-reminder`). Chrome on Android only, and only for the installed app. Chrome decides when to wake the service worker (engagement-based, roughly daily at best), so timing is approximate.
- The page writes `{reminder, remindAt, lastPlayed}` to Cache Storage (`ballpark-meta`, key `./__meta`) because the service worker can't read localStorage. `activate` keeps that cache across version bumps.
- On each wake, `shouldRemind` in `sw.js` notifies if reminders are on, you haven't played or been reminded today, and either the chosen time has passed or you also skipped yesterday. Tapping the notification opens or focuses the app.
- Reliable alternative in the same screen: "Google Calendar" opens a daily repeating event template, "Other (.ics)" downloads a daily event with an alarm.
- Real push at an exact time would need a push server (for example a Cloudflare Worker with a cron trigger and VAPID keys).

### Quick mode
- 3 questions per round. Each round picks 3 different operations at random from add, subtract, multiply, divide, percent.
- Easy / Medium / Hard map to levels 1 to 3.
- Estimation off (default): exact answers only, generators in `QX` use clean numbers so every answer is a positive whole number.
  - Easy: 2-digit + 2-digit, 12 × 12 tables, 10/20/25/50/75% of round numbers.
  - Medium: 3-digit add/sub, 2-digit × 1-digit, 3-digit ÷ 1-digit, multiples of 5% of multiples of 20.
  - Hard: 4-digit add/sub, 2-digit × 2-digit, ÷ 11 to 29, any non-round % that gives a whole answer.
- Estimation on: within ±10% counts. Generators in `QE`: add/sub at 3, 4 and 5 digits (subtraction keeps the difference at least 30% of the larger number), and multiply/divide/percent reuse `GEN` at sizes 1 to 3.
- No time limit. The clock counts up and the scale hairline tracks questions done. Wrong answers and skips move on.
- Results show X/3, time, and the review list. A perfect 3/3 saves the fastest time per level and mode.

### Advanced mode: game rules
- Setup screen: Easy / Medium / Hard presets, or Custom via four sliders.
  - Number size 1 to 5, Tolerance ±5 to ±25% (step 5), Target 5 to 30, Time limit 0:30 to 5:00 (step 15s).
  - Presets: Easy = size 1, ±20%, 10 in 2:30. Medium (default) = size 2, ±15%, 10 in 2:00. Hard = size 3, ±10%, 12 in 2:00.
  - Shows pace needed (seconds per correct answer).
- Problem types (toggle chips): Multiply, Divide, Percent (both "p% of n" and "x of y as %"), Chain (a × b ÷ c), Squares (n², 2-digit up to millions), Fractions ("a/b of n" and "a/b as %", denominators get uglier with size), Market (word problems from `MARKET` templates: gym, dog food, smartphones, coffee, gas, streaming, diapers; given numbers get messier with size).
- Miss limit: Off / 3 / 5 wrong answers end the round ("Out of misses"). Skips don't count. A limit is part of the best-time key (`:x3`), so best times with no limit are unchanged.
- A hit means `|answer - exact| / exact <= tolerance`. Without a miss limit, misses don't end the round, they cost time.
- The round ends on target reached (Cleared, time recorded), time out (Time's up), miss limit, or End pressed.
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
  - `ballpark:v2:quick` holds the Quick level and estimation toggle.
  - `ballpark:v2:quickbest:<level>:<exact|est>` holds the fastest perfect Quick round in ms.
  - `ballpark:v2:stats` holds `{op: {n, hit}}` for weak spots.
  - `ballpark:v2:prefs` holds vibration, reminder on/off and reminder time.
  - `ballpark:v2:lastPlayed` holds the last day a round was played.
- Best times are stored per origin. Moving from the claude.ai artifact to GitHub Pages starts them fresh.

### Design
- Concept: slide rule. The timer is a ruler scale with a red hairline cursor that sweeps across. Slider thumbs reuse the same red hairline. A tolerance meter after each answer shows where you landed versus the green zone.
- Fonts: Martian Mono (numbers, display) and Instrument Sans (body) from Google Fonts, with system fallbacks.
- Color tokens live in `:root` with a full dark theme via `prefers-color-scheme` and `[data-theme="dark"]`.
- One-screen layout, `max-width: 460px`, keypad pinned to the bottom. Reduced motion respected.
- Style rule: no em dashes in UI copy.

## Ideas for next iterations
- Streak counter and daily goal on Home.
- History chart of clear times per config.
- Open-ended market sizing where you supply the assumptions (current problems give all the numbers).
- Exact-time reminders via a push server, or the Play Store wrapper below.
- Play Store: wrap the hosted URL with PWABuilder (Trusted Web Activity). Google Play developer fee is $25 one-time.
