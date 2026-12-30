# Plan dates are worked out, not stored

The Plan tab (week, month and list) and "Coming up" on Train show a date for every Day that is still to come. No date is saved anywhere. `planWeeks` works them out each time, from three things: the date of the last programmed Session, the cursor, and `restDaysAfter` on each Day of the program (2 days on, 1 off, 3 on, 1 off).

- The next workout comes after the last Session plus the days off in between, but never before today.
- Every later Day follows the one before it in the same way. Train a day later, and the whole plan moves along by a day, days off included.
- A Day without exercises can lie in the past. A rest day is over by itself.
- A Day is ticked off when it has a Session from this Round, not because the cursor is past it. `programStartedAt` marks where the Round began, because every Round has the same Day ids.

In the week and the month, a date without a workout says "Rest" when it is still to come. In the past it stays empty: the app can't know whether it was a day off or a skipped workout, so it doesn't claim either. A skipped workout has no date, so it is not on the calendar; the list says "Not done". Days that are done show what was lifted, not what was planned.

"Month" is a calendar month, and you page from one to the next, up to the month of the last Day. It used to run from last week to the last Day of the program, so that all that was coming fitted on one screen. The lifter preferred plain months. At the end of a month there is little left to see in it; the next one is a tap or a swipe away, and the list has the whole program.

## Why

- ADR-0005: the program moves on by what was done, not by the calendar. Stored dates would turn into deadlines, and would need repair after every change.
- ADR-0015: the app never comments on days away. A plan that moves along has nothing to call late or missed.
- The lifter can train on any day of the week, so the rhythm of work and rest matters and the weekday does not. The program leaves three to four days between its two squat days, and that stays so after a delay.

## Considered alternatives

**Fixed training weekdays, chosen by the lifter.** After a delay the days off no longer fall where the program puts them, after day 2 and day 5, and it needs a setting. Worth another look if the lifter ever has days on which they can't train.

**Catching up within the week.** Rejected: it takes away the days off just when the lifter is behind.

## Consequences

- After a delay, a program week no longer starts on a Monday.
- At a block boundary the dates assume that the lifter goes on. Repeating a block or taking an easy week moves the rest when it happens.
- Exporting the dates to a calendar would give copies that go stale. Don't add it without a way to update them.
- A new program needs `restDaysAfter` on its Days. Without it, the plan has no days off.
