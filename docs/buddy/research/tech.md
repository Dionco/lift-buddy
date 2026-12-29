# How to build the buddy

**Build it as one inline SVG React component with CSS keyframes, driven by a pure `buddyState(store, now)`.** No new package. About 1 kB gzip plus a few kB of drawing. It works offline and in both shells as they are. Every alternative downloads at least 30 times more.

One warning: on iPhone, moving parts *inside* an SVG is not free, so motion must end quickly.

## Measured

Added to the real production build (now 840.85 kB JS, 250 kB gzip):

| Option | Code, gzip | Also downloads | Offline as configured | Follows data, rest timer | Claude can author |
|---|---|---|---|---|---|
| a. SVG + CSS | **+1.2 kB** | nothing | yes | yes | yes |
| b. motion, LazyMotion | +38.2 kB | nothing | yes | yes | yes |
| b. motion, full | +59.7 kB | nothing | yes | yes | yes |
| c. Rive lite | +69.5 kB | wasm 393 kB gzip | no | yes | partly |
| c. Rive canvas | +106.0 kB | wasm 1,030 kB | no | yes | partly |
| c. Rive webgl2 | +111.5 kB | wasm 1,201 kB | no | yes | partly |
| d. lottie-web light | +50.7 kB | nothing | yes | clips only | clumsy |
| d. dotLottie | +35.9 kB | wasm 494 kB | no | mostly clips | clumsy |
| e. animated WebP | +0.3 kB | 2.4 MB, 10 clips | no | no | from (a) |
| f. three.js alone | +134.0 kB | nothing | yes | yes | much code |
| f. react-three-fiber | +240.6 kB | nothing | yes | yes | yes |

**How:** a copy of the repo, one small buddy per option imported in `main.tsx`, built with the repo's own Vite config, all JS and CSS gzipped and compared. (a) and (b) draw the same 8 states; the others are minimal. The .riv file is not counted. The current design drafts are 6 to 13 kB gzip with their demo panels, so expect +3 to 8 kB for a finished buddy.

- **Offline:** `vite.config.ts` does not precache wasm, .riv or WebP, so that buddy vanishes in a gym without signal. Rive and dotLottie fetch their wasm from public CDNs by default. Self-hosting works, but precaching Rive canvas makes the build *fail*: 2.44 MB is over Workbox's 2 MiB limit.
- **Vercel and WKWebView:** no problem without wasm. Wasm on `capacitor://` is untested.
- **Rive changed:** its new [CLI](https://rive.app/docs/cli/overview) compiles a text format, so Claude could write files without the editor. [Free exports show a splash screen](https://rive.app/pricing). Still not worth 460 kB.
- **Reduced motion:** one media query in (a), `MotionConfig` in (b), own code elsewhere.
- **Maintenance:** all MIT. lottie-web last changed in May 2025; dotLottie is pre-1.0. react-three-fiber 9 needs React 19; this app is on 18, so it is stuck on 8.18.

## Battery and smoothness

Main-thread ms per second, 240 px buddy:

| | Chrome | WebKit |
|---|---|---|
| Breathing and blinking parts | 1.5 | **34** |
| Breathing on the whole `<svg>` | 1.1 | 4 |
| Blink, normal keyframes | 0.1 | 18 |
| Blink with `step-end` | 0.1 | 0 |
| Breathing in a minimised (`invisible`) workout | 0.1 | **30** |
| Paused | 0.1 | 0 |
| Squat loop: CSS / motion / Lottie | 1 / 38 / 42 | 35 / 51 / 39 |

This is WebKitGTK 2.52 on Linux, **not an iPhone**: read the ratios. Safari's newer SVG engine fixes it (1 to 4 ms with the flag on) but was [not the default in October 2026](https://blogs.igalia.com/nzimmermann/posts/2026-10-21-lbse-performance/). `will-change` did not help.

1. Loops end by themselves: a breath or two, under 5 s, then still. Only the blink stays, with `step-end`.
2. Whole-body motion goes on the `<svg>`. Parts move only in one-shots (`done`, `best`).
3. `.invisible .bd * { animation-play-state: paused }`, because a minimised workout stays mounted.

## Architecture

Store nothing except the off switch. The length of a rest is not in the store, but its start is the last set's `timestamp`, so progress can be derived.

| File | Lines |
|---|---|
| `src/lib/buddyState.ts` | 50, written |
| `src/test/buddyState.test.ts` | 48, written, passes |
| `src/components/Buddy.tsx` (`state, progress, dark, size`) | 120 to 180 |
| `src/components/buddy.css` | 60 to 90 |
| `RestBar`, `TrainTab`, `SessionSummary` | 15 |
| `showBuddy` in the store, switch next to Backup | 15 |

About 350 lines. The drafts are not in this repository. No migration needed.

First match wins. **Replaced by the table in `../README.md`**, which follows the behaviour report:

| Input | State |
|---|---|
| No session, no exercises today | `off` |
| No session | `idle` |
| Set logged under 5 s ago, 0 reps | `hard` |
| Under 5 s ago, first set this session to beat the all-time max of a main lift | `best` |
| Under 2 s ago | `done` |
| `restEndsAt` null | `idle` |
| `restEndsAt` ≤ now | `go` |
| Otherwise | `rest`, progress = (now − set time) / (`restEndsAt` − set time) |

`SessionSummary` already knows `isBest` and passes `best` itself. Never derive `hard` from readiness (ADR-0002) or a falling lift.

**`lift` has no trigger.** The store knows when a set is logged, not when it starts, and the rest bar is gone by then. Use it as a picture (Guide, Train tab) or leave it out of version 1.

**Steps:** state and tests; component with `idle, rest, go, done`; rest bar; Train tab and summary with `off, best, hard`; switch; one check on a real iPhone.

**Leave out:** state library, context, stored moods or XP (growth can be read from `sessions`), buddy picker, lazy loading, IntersectionObserver, sound (lifters have music on).

## Accessibility

- `aria-hidden="true"`: the text beside it says the same, and "Rest is over" is already a `role="status"`.
- [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide): motion that starts by itself, lasts over 5 s and sits beside other content needs a pause, stop or hide control. Rule 1 avoids most of it; the switch covers the blink.
- Reduced motion: no animation; pose and rest fill still show the state.

## Haptics

- PWA on iOS: none. [WebKit has no Vibration API](https://w3c.github.io/vibration/reports/implementation.html), and the hidden-switch trick was [reportedly closed in iOS 26.5](https://unpkg.com/ios-haptics@3.1.1/README.md).
- iOS shell: `@capacitor/haptics@6` (the app is on Capacitor 6, latest is 9), +4.6 kB. A light tap on `done`, a success on `best`. Only while the app is open.

## Dynamic Island and widget

Neither exists yet: `ios/` has one target and no plugin. The PWA can have neither.

**Free Personal Team** ([capabilities](https://developer.apple.com/help/account/reference/supported-capabilities-ios/), [limits](https://developer.apple.com/support/compare-memberships/)):

- Live Activity: needs an Info.plist key, not a listed capability. No Apple page names the free tier, so try this first.
- App Groups (a widget needs them to read training data): ticked for free accounts, though [some projects report signing errors](https://github.com/BaamAhmed/system2.0).
- Push: not available, so only the app can update the Island.
- Stops after 7 days until reinstalled.

**Animation:** [at most 2 seconds, on data changes, never on the Always-On display](https://developer.apple.com/documentation/widgetkit/animating-data-updates-in-widgets-and-live-activities). So no blinking or breathing, only still poses that cross-fade. The countdown runs by itself.

**Reuse:** a 20-line script renders the small SVGs from `Buddy.tsx` into the extension's asset catalog. About 40 lines on top of the planned Live Activity. [Oversized images can stop it from starting](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities).

**Check the existing spec:** it swaps rest to "go" with `TimelineView`, which one developer [saw run only twice](https://developer.apple.com/forums/thread/766932). Also set `staleDate` to `restEndsAt` and read `isStale`, Apple's documented way.

**Home screen widget: skip.** [40 to 70 refreshes a day](https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date), its own bridge to the web view's data, dead every 7 days.

*Igalia, Rive, W3C, unpkg, GitHub and the forum thread were read only as search excerpts.*
