import { playbackRate } from "../platform/pacing.js";
import { EVENTS, EVENT_IDS } from "../game-content.js";
import { METRE_PX } from "./meet-geometry.js";

// Animation speed and reading time are separate: highlights may shorten the
// delivery, but never flash a result past the coach.
export const CUTIN_MS = 1000;
export const SETUP_MS = 700;
export const RESULT_MS = 3200;
export const HIGHLIGHT_MS = 4000;
export const ROUTINE_MS = RESULT_MS;
// The landing holds on the mark this long; a celebration then gets its own time on top.
export const LANDING_HOLD_MS = 1400;
export const CELEBRATION_MS = 2200;

export function isHighlight(beat) {
  return beat?.type === "throw" && !!(beat.worldRecord || beat.signature || beat.roar || beat.divisionRecord || beat.passedRival ||
    (beat.newPb && beat.previousPb > 0) ||
    (beat.attempt > 0 && (beat.scoringSwing > 0 || beat.tookLead || beat.qualified)));
}
// Your own big moments earn a celebration: a world record, a PB, making the final, reaching the
// championship standard or taking the lead with a later throw.
export function celebrates(beat) {
  return beat?.type === "throw" && beat.side === "home" && beat.mark != null && !!(beat.worldRecord || beat.divisionRecord || beat.passedRival ||
    (beat.newPb && beat.previousPb > 0) || beat.qualified || beat.madeStandard || (beat.attempt > 0 && beat.tookLead));
}
export function hasCutIn(beat) {
  return beat?.type === "throw" && !!beat.activations?.length && isHighlight(beat);
}
// The crowd's slow handclap: nine claps, closing up until the implement goes. It answers a Crowd
// Roar and any last throw by your side. Times are ms into the throw.
export const CLAPS = 9;
export const clapsFor = beat => beat?.type === "throw" && beat.side === "home" && !!(beat.roar || beat.lastAttempt);
export const clapTimes = releaseAt => Array.from({ length: CLAPS }, (_, k) => releaseAt * (Math.sqrt(9 + 28 * (k + 1)) - 3) / 14);
export const throwOffset = beat => SETUP_MS + (hasCutIn(beat) ? CUTIN_MS : 0);

// Short techniques drop the standing start a full event window would leave them, so every thrower
// gets going within a moment of stepping up. Ms trimmed, by form.
const TECHNIQUE_TRIM = { shot: [400, 250, 200, 0], jav: [1000, 75, 165, 235], discus: [800, 500, 0, 0] };
export const techniqueTrim = (event, form) => TECHNIQUE_TRIM[event]?.[form] ?? 0;
// The meet's javelin runway is long enough for a real approach, and the camera runs with it. A
// full approach adds carry strides ahead of the compact technique's three, more as form improves
// (13–17 contacts is typical at elite level): the ms each extra stride takes, slowest from the
// standing start. Club practice keeps the compact run-up that fits its short runway.
const RUNUP_STRIDES = { jav: [[], [265, 250], [275, 262, 252, 245], [285, 272, 262, 252, 245, 240]] };
export const runupStrides = (event, form) => RUNUP_STRIDES[event]?.[form] ?? [];
export const runupMs = (event, form) => runupStrides(event, form).reduce((a, b) => a + b, 0);
// Meet throws that recorded the thrower's form run the full runway; older saved throws keep the
// compact window they were timed with.
export const usesRunway = beat => beat?.type === "throw" && beat.form != null;
// Give the delivery time to build speed. Flight depends on the actual mark,
// rather than stretching a short put across the same time as a long javelin.
export function throwTiming(beat = {}) {
  const event = EVENTS[beat?.event] ? beat.event : EVENT_IDS[beat?.eventIndex] || "shot";
  const measured = Number.isFinite(beat?.mark) && beat.mark > 0 ? beat.mark : beat?.flightDistance;
  const distance = Number.isFinite(measured) && measured > 0 ? measured : EVENTS[event].min;
  const runup = usesRunway(beat) ? runupMs(event, beat.form) : 0,
    releaseAt = { shot: 2000, discus: 2400, hammer: 3000, jav: 2600 }[event] - techniqueTrim(event, beat?.form) + runup;
  // A ballistic flight from about shoulder height, at a typical release angle for each event.
  // This is presentation only: the measured mark still comes from the meet simulation.
  // About 1.3 s for a 9 m put, 3.2 s for a 70 m javelin, 3.7 s for a 70 m hammer.
  const angle = { shot: 37, discus: 35, hammer: 42, jav: 34 }[event] * Math.PI / 180,
    flightSeconds = Math.sqrt(2 * (2 + distance * Math.tan(angle)) / 9.81),
    flightMs = Math.round(flightSeconds * 1000);
  return {
    readyMs: 300, releaseAt, runupMs: runup, releaseMs: event === "hammer" || event === "jav" ? 120 : 180,
    recoveryMs: 900, flightMs, landAt: releaseAt + flightMs, distance,
    arcHeight: 9.81 * flightSeconds * flightSeconds / 8 * METRE_PX,
  };
}

export function throwPhase(timing, elapsed) {
  if (elapsed < timing.readyMs) return ["ready", Math.max(0, elapsed) / timing.readyMs];
  if (elapsed < timing.releaseAt) return ["technique", (elapsed - timing.readyMs) / (timing.releaseAt - timing.readyMs)];
  if (elapsed < timing.releaseAt + timing.releaseMs) return ["release", (elapsed - timing.releaseAt) / timing.releaseMs];
  return ["follow", Math.min(1, (elapsed - timing.releaseAt - timing.releaseMs) / timing.recoveryMs)];
}

// Constant downward acceleration gives the implement weight, including at impact.
export function flightPoint(start, end, progress, height) {
  const p = Math.max(0, Math.min(1, progress));
  return [start[0] + (end[0] - start[0]) * p, start[1] + (end[1] - start[1]) * p - 4 * p * (1 - p) * height];
}

export function beatDuration(beat) {
  if (!beat) return 0;
  if (beat.type === "throw") {
    const timing = throwTiming(beat),
      // After a long chase, leave enough time to pull back and read the full measured span.
      overviewMs = Math.min(3600, Math.max(0, timing.distance - 25) * 50);
    return throwOffset(beat) + timing.landAt + (isHighlight(beat) ? HIGHLIGHT_MS : RESULT_MS) + overviewMs + (celebrates(beat) ? CELEBRATION_MS : 0);
  }
  return { meetStart: 3200, eventStart: 2800, eventEnd: 4000, complete: 0, decide: 0 }[beat.type] ?? 1000;
}

// Highlight preferences never secretly accelerate routine throws at 1×.
export function advanceBeatClock(beat, elapsed, dt, speed = 1, settings = {}) {
  return elapsed + dt * playbackRate(speed);
}

// The gauge reading for a throw the wind got hold of: "Headwind 2.3 m/s".
export const windReading = (wind, speed) => !wind || wind === "calm" || !speed ? "" :
  ({ headwind: "Headwind", tailwind: "Tailwind", crosswind: "Crosswind" }[wind] || "Wind") + " " + speed.toFixed(1) + " m/s";
const lastName = (name = "") => name.split(" ").slice(1).join(" ") || name;
const placeName = n => n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
export function throwResult(beat) {
  if (beat?.type !== "throw") return null;
  const headline = beat.worldRecord ? "World record!" : beat.divisionRecord ? "Division record!" : beat.newPb && beat.previousPb > 0 ? "Personal best!" :
    beat.foul ? "Foul" : beat.qualified && beat.finalistLimit ? "Into the final!" : beat.madeStandard ? "Championship standard!" : beat.tookLead ? "Into the lead!" : beat.passedRival ? `Past rival ${lastName(beat.passedRival)}!` : beat.place && (!beat.previousPlace || beat.place < beat.previousPlace) ? `Up to ${placeName(beat.place)}` :
    beat.seasonBest ? "Season's best!" : beat.improvement > 0 ? "Series best" : beat.ownBest === beat.mark ? "Mark on the board" : "Best mark stands";
  const detail = [];
  if (beat.foul) detail.push(beat.ownBest == null ? "Still needs a legal mark" : `${beat.ownBest.toFixed(2)} m still counts`);
  if (beat.place) detail.push(`${placeName(beat.place)} place`);
  if (beat.scoringSwing > 0) detail.push(`+${beat.scoringSwing} team-point swing`);
  if (beat.qualified) detail.push(beat.finalistLimit ? "Inside the top " + beat.finalistLimit + " final cut" : "Into the top four");
  if (beat.madeStandard) detail.push("Qualified for the championship");
  if (beat.divisionRecord) detail.push(`Record was ${beat.previousDivisionRecord.toFixed(2)} m`);
  if (beat.passedRival && !headline.startsWith("Past rival")) detail.push(`Past rival ${lastName(beat.passedRival)}`);
  if (beat.newPb && beat.previousPb > 0) detail.push(`PB +${beat.pbDelta.toFixed(2)} m`);
  else if (beat.seasonBest) detail.push("Season's best");
  else if (beat.improvement > 0) detail.push(`Improved by ${beat.improvement.toFixed(2)} m`);
  if (!detail.length) detail.push(beat.foul ? (beat.ownBest == null ? "Still needs a legal mark" : `${beat.ownBest.toFixed(2)} m still counts`) : `${beat.ownBest.toFixed(2)} m still counts`);
  if (beat.roar) detail.push("Crowd Roar");
  if (beat.windSpeed) detail.push(windReading(beat.wind, beat.windSpeed));
  return { headline, detail: detail.join(" · ") };
}
