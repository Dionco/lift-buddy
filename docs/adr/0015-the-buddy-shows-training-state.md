# The buddy shows training state, and nothing else

The head from the logo sits on the right end of the black button and shows where the lifter is in their training. It takes its pose from logged sets, the rest timer, saved Sessions and the program cursor. It never reacts to **Readiness**, to days away, or to a falling lift.

| The app knows | Pose |
|---|---|
| A rest is running | Low at first, higher as the time passes |
| That rest follows a missed lift | The same height, eyes open, leaning towards the lifter |
| The rest is over | Standing, for at most ten minutes |
| Today is a rest day, or a Session ended today | Asleep |
| The Session has a new best of 2 kg or more | Standing at the loaded bar on the Session Summary, with Bumper, the clay plate, on the floor next to it |
| Anything else | Awake |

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
