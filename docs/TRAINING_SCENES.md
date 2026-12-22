# Training scenes

What plays when you coach a session. `src/render/training.js` is the people and what they do; `src/render/training-sets.js` is the places. It changes nothing about the session: the ratings and gains are settled before the scene starts.

## The show

| Time | What happens |
| --- | --- |
| 0 to 0.7 s | The camera pans in. The coach calls the cue. |
| 0.7 to 3.5 s | The athletes work. A meter counts the reps and each landing has its sound. |
| 3.8 s | The lights drop, ratings land one by one and the gains float up. A "Bomb!!" gets rays and confetti. |
| 4.9 s | If the session climbed a step, the upgrade banner. |

Tap to skip to the ratings. Reduce motion shows the finished picture once, with nothing moving.

## Places

There are eight: track, throwing field, lawn, gym, medicine-ball wall, indoor hall, lab and studio. They follow the club:

- the gym, hall and lab fill up with equipment as those buildings level up
- the stand behind the track and field grows with yours
- the track is the colour you chose
- outdoor scenes use today's weather and season
- teammates train in the background, and your mascot turns up for the ratings

## Exercises

`PLAN` gives each drill a place and an exercise for each of its five steps. Seven drills change exercise as they improve: Sandbag carries goes from bags to tyres, logs, farmer's walks and pulling a van. The other seven (throws, breathing, video review and the like) keep the same exercise.

Throwing drills use the real throwing motion from `throw-motion.js`, so each event looks like itself.

## Adding one

1. Add a line to `PLAN`: place, the word for a rep, and five `[exercise, reps, camera speed]` steps.
2. If the exercise is new, add it to `ACTS`. It is given how far through the rep it is and returns a pose, held items and an offset.
3. If it has an impact, add its moment and sound to `HITS`.

`tests/training-scene.test.js` plays every drill at every step, and every place in every sky and season.
