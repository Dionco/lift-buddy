# How a buddy behaves in Lift Buddy

**Answer.** Silent, and always in one place: the right end of the black pill at the bottom. It sits while you rest, stands up when the rest is over, and lies down once you have trained today. One big moment: on a new best it stands on the loaded bar. Eight moments get a yes. Default level: Present.

Three findings that change the plan:

- `lift` has no place in daily use: nobody watches the phone during a set. Only the Guide could use it, later.
- The program has one rest day in 30, and the app cannot know your other rest days. So `off` mostly means "you trained today".
- A new best is not that rare: 4 to 5 of 29 sessions in a simulation with the app's own code (200 runs, lifter gains 3% per program). A third are under 2 kg, which the app itself calls noise. See 5.

## 1. Moment map

**Where it stands.** 44 px, 34 px in from the pill's right end. I laid a placeholder over the real screens (393 × 852). On Train, text sits behind it on 1 of 30 program days (7 on a small 375 × 667 phone), never at the end of the page. On the rest bar, the fade above must grow from 32 to 48 px, or a row shows through. Nothing else moves. Use the full drawing, not the mini: the mini has no `hard`.

### Yes

|Moment|Lifter|Trigger|State, place, time|Why|
|-|-|-|-|-|
|1. Before the session|Checks the weights|No `activeSession` (`Index.tsx:134`)|`idle` on Start session, while the screen is open|Gives `off` its meaning. Same pose after 1 day or 30|
|2. Rest runs|Out of breath, glances|`restEndsAt` (`RestBar.tsx:8`)|`done` once, then `rest`, on the rest bar|Progress follows from the last set's `timestamp`. No new data|
|3. Rest is over, also 6 minutes ago|Loads plates, or talks|`over` (`RestBar.tsx:19`)|`go`: stands up once, holds still. After 10 minutes `idle`|Never more urgent. Also covers a workout left open overnight|
|4. Missed lift|Annoyed, maybe shaken|"Log as missed", reps 0 (`SetSheets.tsx:78`)|`hard` instead of `rest`, that one rest|Only what the lifter calls a miss|
|5. Session minimised|Looks something up|`minimized` (`Index.tsx:41`)|As 2 to 4, else `idle`, on "Back to your workout"|Useful: that bar does not show the rest now|
|6. New best|Tired, proud|`isBest` (`SessionSummary.tsx:193`)|`best`, 88 px, on the bar left of the plates (94 × 83 px is free). Plays once, then holds|First lift with a best only. No bar drawn: right of the weight|
|7. Trained today|Done, puts the phone away|`sessions[0].endTime` is today (`isSameCalendarDay`)|`off` on Start session, until midnight|True, kind, needs no words|
|8. Planned rest day|Nothing to do|`restDay` (`Index.tsx:99`)|`off`, 96 px, on "Go to the next day"|The screen is empty anyway|

### No, or later

|Moment|Trigger|Verdict|
|-|-|-|
|First launch|No `sessions`, no `trainingMaxes`|No. `idle` on the pill is the introduction|
|Maxes missing|`maxesMissing` (`TrainTab.tsx:58`)|No. It is a form|
|Check-in|`pending` (`Index.tsx:163`)|Never. A face next to "Energy: Flat" is advice|
|During a set|None exists|No. The phone is on the floor|
|Last set of the day|No rest starts (`ActiveWorkout.tsx:115`)|No. Finish is next|
|Max-rep tests, week 5|`reps: 'MR'`|No. Extra attention is pressure|
|Week 5 done|`testsDone` (`TrainTab.tsx:60`)|No. Paperwork|
|Fewer reps than planned|`short` (`sessionReview.ts:107`)|No. Often a choice|
|Falling lift|`falling` (`TrainTab.tsx:61`)|No. Fired in 3 of 29 simulated sessions of a lifter who got stronger|
|Session done, no best|No `isBest`|No. A consolation pose is worse than nobody|
|Block done|`blockDone` (`SessionSummary.tsx:171`)|No. A pose would steer the choice|
|Program done|`programComplete` (`SessionSummary.tsx:97`)|Later: `done` beside the title|
|Empty workout|No `slots` (`ActiveWorkout.tsx:197`)|No. One clear next step already|
|Stop or discard|`FinishSheet` (`ActiveWorkout.tsx:533`)|Never. A sad buddy is pressure to stay|
|Back after 3 weeks|Age of `sessions[0]`|Never. Any greeting proves you were counted|
|Empty History|`HistoryTab.tsx:78`|No. Seen once, the sentence is enough|
|Empty Progress|`ProgressTab.tsx:85`|No. The rows say when they fill|
|Guide|"The three lifts" (`GuideTab.tsx:263`)|Later: `lift` as technique pictures|
|Backup restored|`BackupSection.tsx:65`|No. Plain words build trust|
|Lock screen|`restEndsAt`|Later, with the Live Activity|

## 2. Presence

|Level|Shows|
|-|-|
|Off|Nothing|
|At moments|6, 7, 8: once per training day, plus new bests|
|**Present** (default)|All eight, so also about 7 rests per session|
|Chatty|Present, plus one line at 4, 7 and program done|

Present, because a buddy that pops up when the rest ends interrupts you. One that already sits there and gets up does not. If the owner switches to At moments within two weeks, make that the default.

Motion: it moves only when its state changes; a rare blink is the only loop. The app does not keep the screen on, so most looks are a fresh unlock: every state must read as a still, and a late look shows the held pose without a replay. Reduced motion shows stills only.

Setting: one row, "Buddy", under Backup in History: Off, At moments, Present. I would not build Chatty.

## 3. Voice

**Silent.** One program has about 200 rests. No set of lines survives that, and the app already says what is needed.

|Moment|Silent|App's own words|Own character|
|-|-|-|-|
|Before|Stands, blinks|Nothing|"Squats first. Good."|
|Rest runs|Sits|Nothing, the clock says it|"I'm sitting too."|
|Rest over|Stands up|"Rest is over" (exists)|"Ready when you are."|
|Missed|Sits closer|"Take the full rest."|"Heavy one. Sit down first."|
|New best|Stands on the bar|"Squat, new best" (exists)|"That is your best squat so far."|
|Trained today|Lies down|"Done for today. This is your next session."|"I'm done too."|
|Rest day|Lies down|"Nothing is planned today." (exists)|"Nothing today. I like these."|
|First launch|Stands|"First, set your training maxes" (exists)|"Hi. I rest when you rest."|
|Max-rep test|As always|"Stop at RPE 10." (exists)|"Take your time with this one."|
|Falling lift|As always|"Consider an easier week." (exists)|"An easier week is fine by me."|
|Program done|As always|"Six weeks done. Consider an easy week before you start again."|"Six weeks. Let's go easy for one."|
|After 3 weeks|As always|Nothing|"Same place as last time."|

Own character is pleasant once, but "Ready when you are" would come 200 times. Two app lines are worth adding even without a buddy: "Done for today" and "Six weeks done".

**Repetition.** Silence solves it. If words ever come: one per session at most, only at moments rarer than daily, facts instead of moods, no line twice in 14 days, silence when they run out.

**Never:** "You got this." "Where were you?" "Don't lose your streak." "You look tired. Skip today?" "So close." "One more set?" "You're getting weaker." "I missed you." "Crushed it."

## 4. Interaction

- **Tap:** nothing during a workout; the tap goes through to the list. It is not a button and must not act like one.
- **Naming it:** no. A silent buddy never uses its name.
- **Easter eggs:** (1) On Train, tap it and it looks at you. (2) On test day (`label: 'Opener'`) it wears a belt. (3) Tap +15 as it is getting up and it sits down again; this follows from the progress by itself.
- **Not:** sounds, vibration, notifications, petting, levels, health, outfits to earn, holiday hats.

## 5. Conflicts

- **ADR-0002:** fits, if the code that picks the state never sees `readiness`. So `hard` cannot mean "an off day", only a logged miss.
- **ADR-0008:** already allows a flourish for a new best on the summary, so not mid-workout, where a set can still be corrected. Open choice: show the buddy only from 2 kg (`NOISE_KG`), about 3 times per program; smaller ones keep the words. I advise yes. That needs one added sentence.
- **ADR-0014:** fits. Skip removes the bar and the buddy.
- **Calmer Session done** (`225d46e`): "the loaded bar is the only big element". The buddy stands on it, adds no block, and is absent on ordinary days. The owner should agree to this one.
- **Colour:** solid clay means now or a new best. So clay only in `best`; the logo's clay barbell stays out of `idle`, `rest`, `hard` and `off`.
- **One black pill:** an ink buddy on an ink pill reads as one shape, like the logo. Its body stands against white, so this plan does not need the `dark` version.
- **New ADR-0015, if built:** "The buddy shows training state. It never reacts to readiness, absence or a falling lift."
