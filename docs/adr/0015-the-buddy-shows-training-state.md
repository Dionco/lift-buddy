# The buddy shows training state, and nothing else

The head from the logo shows where the lifter is in their training. Its home is the right end of the black button. It takes its pose from logged sets, the rest timer, saved Sessions and the program cursor. It never reacts to **Readiness**, to days away, or to a falling lift.

| The app knows | Pose |
|---|---|
| A rest is running | Low at first, higher as the time passes |
| That rest follows a missed lift | The same height, eyes open, leaning towards the lifter |
| The rest is over | Standing, for at most ten minutes |
| Today is a rest day, or a Session ended today | Asleep |
| The Session has a new best of 2 kg or more | On the Session Summary it puts the plates on the bar with its hands, one by one: a heavy plate takes both hands and a push, a small one it throws. Then it somersaults over them, lands next to them and holds on to the bar. Bumper, the clay plate, rolls in on the floor if there is room |
| Anything else | Awake |

It also turns up in a few other places. There it stands still, because nothing is happening at that moment. Only at the end of a block does it come up once. There is one buddy at a time: while a workout runs it is on the bar of that workout and not on the week bar, and when it looks over a sheet it has left the loaded bar behind it. The Guide is the exception, because it explains the four heights.

| Place | What it shows |
|---|---|
| Week bar in Progress and View program | It stands on this week |
| "What do you want to do next?" at the end of a block | It looks over the edge of the sheet |
| New training maxes at the end of the program | Bumper next to each one that went up. Nothing next to the others |
| A past Session with a new best of 2 kg or more | The same loaded bar as on the Session Summary |
| The Guide, under Resting | What its height means |
| The picture of a new best, behind Share | The loaded bar, with the characters if the best is 2 kg or more. Only the lift, the weight and the reps are on it |

It has hands only at the loaded bar, where there is something to hold. The logo, the button and all other places show the head alone.

It stays away from the check-in, from everything that throws work away (discard, restart), and from the sheets for weight and RPE, where speed counts.

It says nothing, asks for nothing and has no points, levels or moods. The lifter can switch it off in History. Everything it shows is also there in words or numbers.

## Why

- A face next to "Energy: Flat" is advice, and ADR-0002 keeps Readiness out of that.
- Any greeting after a break shows that the days were counted. A sad face after a bad session, or when a lift goes down, is pressure.
- A character that speaks up during a workout gets switched off. One that sits still in one place and carries information, the height for the rest, can stay.

The research and the designs that were not chosen are in `docs/buddy/`.

## Consequences

- `src/lib/buddyPose.ts` works out the pose. It is pure and uses no Readiness, no trends, and of earlier Sessions only whether one ended today. Using more than that means revisiting this ADR.
- Nothing about the buddy is stored except `showBuddy`. The start of a rest is the time of the last logged Set, so no new field is needed next to `restEndsAt` (ADR-0014).
- Moving parts inside an SVG cost battery in Safari. Every movement ends within five seconds, and the only thing that repeats is the blink, in steps instead of a smooth movement.
