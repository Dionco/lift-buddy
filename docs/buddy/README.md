# A buddy in Lift Buddy

An exploration from December 2026. Nothing of it is in the app yet.

Open `index.html` in a browser to see six buddies in the app's own screens. The training data there is made up.

## Advice

Build **Kilroy**: the head from the logo, on the right end of the black button at the bottom. It sinks when a rest starts and comes up as the time runs out. On a new best it stands at the loaded bar, and that picture is the logo.

It is silent, asks for nothing, and never reacts to your check-in, time away or a falling lift.

Two AI reviewers, one briefed as a coach and one as a brand designer, both put Kilroy first without being told this advice. The coach would use Spot for technique pictures in the Guide. That is a good second step.

## The six

| Buddy | Idea | Weak point | File |
|---|---|---|---|
| Kilroy | The logo itself, alive | Can't show technique | `buddies/peek.js` |
| Spot | A small lifter with correct technique | Too detailed when small | `buddies/lifter.js` |
| Bumper | A plate with eyes, and four pieces of gear | Needs a second figure to show a lift | `buddies/gear.js` |
| Ton | A body that your training log builds | Most weeks you see no change | `buddies/grow.js` |
| Moss | Choose one of five animals | Five faces next to one logo | `buddies/crew.js` |
| Echo | You, next to your last session | Two small faces, one of them pale | `buddies/echo.js` |

## When it shows what

The first row that fits wins. This follows `research/behaviour.md`. The table in `research/tech.md` is older.

| The app knows | Buddy | Where |
|---|---|---|
| Session done, and a lift has a new best | `best` | On the first loaded bar with a new best |
| Session done, no new best | nothing | |
| Workout running, last set logged as missed, rest running | `hard` | Rest bar |
| Workout running, a set was just logged | `done`, then `rest` | Rest bar |
| Workout running, rest running | `rest`, higher as the time passes | Rest bar |
| Workout running, rest is over | `go`, and `idle` after ten minutes | Rest bar |
| Workout running, no rest | nothing, or `idle` when minimised | Bar above the menu |
| A session ended today, or today is a rest day | `off` | Button on Train |
| Anything else | `idle` | Button on Train |

`lift` is only for the Guide. Nobody looks at the phone during a set.

## How to build it

- One drawing component with CSS keyframes, and one pure function that picks the state. About 350 lines, no new package, 3 to 8 kB extra to download.
- Store only the setting: Off, At moments or Present.
- Motion ends within five seconds. Only a blink stays. Moving parts inside a drawing cost a lot of battery in Safari's engine, so check this on a real iPhone.
- `aria-hidden`, and still drawings when the phone asks for less motion.

## Open choices for the owner

1. Which buddy?
2. May it stand on Session done, which was made calmer on purpose?
3. Every new best, or only from 2 kg? The advice is from 2 kg, about three times per program.
4. On from the start, or off?

If it gets built, it needs one sentence in ADR-0008 (the 2 kg limit) and a new ADR: "The buddy shows training state. It never reacts to readiness, absence or a falling lift."

## Not checked

- Nothing ran on a real iPhone.
- The smallest drawings (`mini`) have no version for a black background yet. The Dynamic Island needs one.
- Most studies in `research/companions.md` were read as abstracts or search summaries, not in full.
- The technique cues on Spot's cards are not in `docs/powerlifting-knowledge.md`. Add them there before they go in the Guide.
