import { canvas, rect, px, poly, ellipse, line, tone, mix, hash } from "./pixel.js";
import { figure, athleteLook, shadow, runFrame, walkFrame, gripOf } from "./sprites.js";
import { throwMotion, throwReleasePoint, recoveryStyle } from "./throw-motion.js";
import { text, measure } from "./font.js";
import { mascot } from "./mascots.js";
import { STAT_SHORT, STAT_COLORS } from "../game-content.js";
import { SETS, SCENE_W, SCENE_H, FLOOR } from "./training-sets.js";
export { SCENE_W, SCENE_H } from "./training-sets.js";

// A little training stage, in the spirit of sports-sim training scenes: the athletes jog on, the
// coach blows the whistle, they work through the reps with the last one the biggest, then each gets
// a rating stamp and their gains float up. Drawn at 240×120 and scaled up crisp.
// The set comes from training-sets.js; this file is the people and what they do there. Each of a
// session's five steps has its own exercise, so climbing the ladder changes what you watch.
export const SCENE = { intro: 700, work: 3500, reveal: 3800, end: 5400 };
const COACH = { look: { skin: "#f0c6a0", hair: "#5a3a6a", style: 2 }, shirt: "#2f4e7a", collar: "#f2c94c", rank: 2 };
const QUALITY_COLOR = { good: "#8cc152", great: "#7cc8f0", excellent: "#f2c94c" };
const QUALITY_TEXT = { good: "SOLID", great: "STRONG!", excellent: "BOMB!!" };
// Coaching cues shouted mid-session, and on the way into the last rep.
const CUES = { sandbag: "LIFT WITH THE LEGS!", ladder: "QUICK FEET!", shadow: "FEEL THE POSITIONS", visualise: "BREATHE IN...", recovery: "NICE AND EASY", contest: "BEAT THAT!", lifting: "DRIVE!", acceleration: "PUSH! PUSH!", delivery: "HIPS FIRST!", review: "WATCH THE BLOCK", medicine: "SNAP IT!", indoor: "SMOOTH RELEASE!", peer: "WATCH THE RHYTHM", trial: "FEEL THE GRIP" };
const LAST = { visualise: "...AND OUT", recovery: "HOLD IT THERE", review: "THERE! SEE IT?", peer: "YOUR TURN!", contest: "LAST THROW!", trial: "THAT'S THE ONE" };
const IMPLEMENT = { shot: "#6a6e78", discus: "#d8b060", hammer: "#5a5e68", jav: "#e8e0c8" };
// Release angles worth knowing, chalked over the replay.
const ANGLE = { shot: 38, discus: 36, hammer: 42, jav: 34 };

// What a session looks like at each of its five steps: the exercise, how many reps, and for ones
// that cover ground how fast the camera runs with them (pixels a second).
const PLAN = {
  sandbag: { set: "lawn", unit: "REP", steps: [["bag", 4, 42], ["tyre", 3, 1], ["log", 4], ["farmers", 4, 54], ["truck", 4, 24]] },
  ladder: { set: "track", unit: "RUN", steps: [["ladder", 3], ["skips", 5, 84], ["hurdles", 5, 92], ["sprint", 4, 130], ["lightning", 4, 168]] },
  shadow: { set: "field", unit: "REP", steps: [["shadow", 2], ["towel", 2], ["mirror", 2], ["throws", 2], ["shadow", 2]] },
  visualise: { set: "lawn", unit: "BREATH", steps: [["breathe", 2], ["breathe", 2], ["breathe", 2], ["breathe", 2], ["breathe", 2]] },
  recovery: { set: "lawn", unit: "SET", steps: [["stretch", 3], ["yoga", 3], ["baths", 3], ["massage", 3], ["baths", 3]] },
  contest: { set: "field", unit: "ROUND", steps: [["throws", 2], ["throws", 2], ["throws", 2], ["throws", 2], ["throws", 2]] },
  indoor: { set: "hall", unit: "THROW", steps: [["net", 2], ["net", 2], ["net", 2], ["net", 2], ["net", 2]] },
  peer: { set: "studio", unit: "TURN", steps: [["peer", 3], ["peer", 3], ["peer", 3], ["peer", 3], ["peer", 3]] },
  trial: { set: "lab", unit: "TEST", steps: [["fitting", 2], ["fitting", 2], ["fitting", 2], ["fitting", 2], ["fitting", 2]] },
  lifting: { set: "gym", unit: "REP", steps: [["squat", 4], ["complex", 4], ["clean", 3], ["contrast", 4], ["clean", 3]] },
  acceleration: { set: "track", unit: "RUN", steps: [["skips", 5, 96], ["hill", 4, 88], ["sled", 4, 46], ["boxes", 3], ["sprint", 4, 158]] },
  delivery: { set: "field", unit: "THROW", steps: [["throws", 2], ["throws", 2], ["throws", 2], ["throws", 2], ["throws", 2]] },
  review: { set: "studio", unit: "CLIP", steps: [["review", 3], ["review", 3], ["review", 3], ["review", 3], ["review", 3]] },
  medicine: { set: "wall", unit: "REP", steps: [["wallball", 3], ["wallball", 3], ["slam", 4], ["circuit", 4], ["wallball", 4]] },
};
export function stagingOf(drill, tier = 1) {
  const plan = PLAN[drill], [act, reps, speed = 0] = plan.steps[Math.max(0, Math.min(4, tier - 1))];
  return { set: plan.set, unit: plan.unit, act, reps, speed };
}
const THROWS = ["throws", "net", "fitting", "shadow", "towel", "mirror"];
// Throwers start left with the sector open to their right; everyone else works centre stage. All
// line up in the middle for their ratings.
const slots = (act, n) => (THROWS.includes(act) || act === "wallball" || act === "circuit" ? [[86], [74, 128], [64, 106, 150]] : act === "review" ? [[76], [62, 100], [54, 86, 118]] : [[128], [100, 162], [84, 134, 186]])[n - 1],
  lineup = (n) => [[138], [110, 176], [98, 152, 206]][n - 1];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  lerp = (a, b, t) => a + (b - a) * clamp(t),
  ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)),
  frac = (v) => v - Math.floor(v),
  alpha = (g, a, paint) => { const was = g.globalAlpha; g.globalAlpha = was * clamp(a); paint(); g.globalAlpha = was; };

// ── Small effects ───────────────────────────────────────────────────────
// Everything is a function of the time since it happened, so a skipped or slow frame never matters.
function dust(g, x, y, ms, { n = 7, c = "#efe4cc", spread = 12, life = 480 } = {}) {
  if (ms < 0 || ms > life) return;
  const p = ms / life;
  for (let k = 0; k < n; k++) {
    const a = (k / (n - 1)) * Math.PI, d = spread * (0.4 + hash(k * 7) * 0.6) * Math.sqrt(p), r = p < 0.5 ? 2 : 1;
    alpha(g, 1 - p, () => rect(g, x + Math.cos(a) * d - r / 2, y - Math.sin(a) * d * 0.45 - p * 3, r, r, c));
  }
}
function sweat(g, x, y, t, i) {
  const s = frac((t + i * 97) / 520);
  rect(g, x - 7 - s * 6, y - 22 + s * 10, 1, 2, "#9fe0ff");
  rect(g, x + 8 + s * 5, y - 24 + s * 9, 1, 2, "#dff6ff");
}
function star(g, x, y, r, c = "#fff6c8") {
  rect(g, x - r, y, r * 2 + 1, 1, c); rect(g, x, y - r, 1, r * 2 + 1, c);
  if (r > 1) rect(g, x - 1, y - 1, 3, 3, c);
}
function implement(g, ev, x, y, a = 0, c = IMPLEMENT[ev] || IMPLEMENT.shot) {
  if (ev === "jav") { const dx = Math.cos(a) * 9, dy = Math.sin(a) * 9; line(g, x - dx, y - dy + 1, x + dx, y + dy + 1, "#6a5a40"); line(g, x - dx, y - dy, x + dx, y + dy, c); }
  else if (ev === "discus") { ellipse(g, x, y, 3, 1, c); rect(g, x - 2, y - 1, 3, 1, tone(c, 0.4)); }
  else {
    if (ev === "hammer") line(g, x, y, x - Math.cos(a) * 8, y - Math.sin(a) * 8, "#d8d8d0");
    ellipse(g, x, y, 2, 2, c); px(g, x - 1, y - 1, tone(c, 0.5));
  }
}
function bubble(g, x, y, str, { color = "#3a2a24", pop = 1 } = {}) {
  const w = measure(str) + 8, tail = x, hop = Math.round((1 - clamp(pop)) * 4);
  // Keep long calls inside the scene; the tail stays over the speaker.
  x = clamp(x, w / 2 + 2, SCENE_W - w / 2 - 2); y += hop;
  const l = Math.round(x - w / 2);
  rect(g, l + 1, y - 1, w - 2, 13, "#2a2420"); rect(g, l, y, w, 11, "#2a2420"); rect(g, l + 1, y, w - 2, 11, "#fffaf0"); rect(g, l + 1, y + 10, w - 2, 1, "#e2d8bc");
  rect(g, tail - 2, y + 11, 5, 2, "#2a2420"); rect(g, tail - 1, y + 10, 3, 3, "#fffaf0"); px(g, tail, y + 13, "#2a2420");
  text(g, str, x, y + 2, { color, outline: null, align: "center" });
}
// A heavy tyre at an angle: flat on the ground at 0, standing at a quarter turn, flat again beyond.
function tyre(g, pivot, y, turn) {
  const a = turn * Math.PI, cx = pivot - Math.cos(a) * 11, w = Math.round(Math.abs(Math.cos(a)) * 11 + Math.sin(a) * 3), h = Math.round(Math.sin(a) * 10 + Math.abs(Math.cos(a)) * 4), cy = y - h;
  rect(g, cx - w, y, w * 2, 2, "rgba(26,32,66,.3)");
  ellipse(g, cx, cy, w, h, "#23272b"); ellipse(g, cx - 1, cy - 1, Math.max(1, w - 1), Math.max(1, h - 1), "#3b4147");
  if (h > 5 && w > 5) { ellipse(g, cx, cy, w - 4, h - 4, "#6a7278"); ellipse(g, cx, cy, Math.max(1, w - 5), Math.max(1, h - 5), "#23272b"); }
  else if (w > 5) { ellipse(g, cx, cy - 1, w - 4, 2, "#23272b"); for (let k = -w + 2; k < w - 1; k += 3) px(g, cx + k, cy + 2, "#5b636a"); }
}

// ── What the athletes do ────────────────────────────────────────────────
// Each returns the pose to draw plus any props under (`under`) or over (`over`) the athlete.
// c: { i, n, t, ms (since the work began), p (reps done), r, u (through this rep), last, D (ground
// covered), x, y, ev, form, style, tier, repMs, colors }. `hit` is the point in a rep that lands,
// where the sound, dust and camera shake go.
const step = (u, keys) => { let v = keys[0][1]; for (const [at, f] of keys) if (u >= at) v = f; return v; };
const heavy = (hit, sound = "thud") => ({ hit, sound });
const HITS = {
  tyre: heavy(0.55), log: heavy(0.86, "step"), squat: heavy(0.62, "step"), complex: heavy(0.86), clean: heavy(0.88), contrast: heavy(0.86), slam: heavy(0.5, "slam"), circuit: heavy(0.5, "slam"),
  wallball: heavy(0.6, "slam"), boxes: heavy(0.42, "step"), skips: heavy(0.92, "step"), hurdles: heavy(0.75, "step"), throws: heavy(0.95, "land"), net: heavy(0.8, "net"), fitting: heavy(0.8, "net"), ladder: heavy(0.5, "step"),
  truck: heavy(0.4, "step"), sled: heavy(0.4, "step"), bag: heavy(0.5, "step"), farmers: heavy(0.5, "step"), sprint: heavy(0.5, "step"), lightning: heavy(0.5, "step"), hill: heavy(0.5, "step"),
};
const releaseAt = 0.5;
// One throw at the athlete's own form and finish, with the last held to the end of its follow-through.
function delivery(c, { empty = false } = {}) {
  const { ev, u, form, style } = c, R = releaseAt,
    [phase, p] = u < 0.1 ? ["ready", u / 0.1] : u < R ? ["technique", (u - 0.1) / (R - 0.1)] : u < R + 0.07 ? ["release", (u - R) / 0.07] : ["follow", Math.min(1, (u - R - 0.07) / 0.3)],
    m = throwMotion(ev, form, phase, p, { style });
  const level = ev === "jav" ? Math.round(-m.dx * 0.1) : 0;
  return { pose: m.pose || (m.run ? "carry" : "throw"), event: ev, frame: m.frame, flip: m.flip, blend: m.blend, released: empty || m.released, dx: m.dx / 2, dy: (m.dy - level) / 2, ball: !empty && m.ball && { dx: m.ball.dx / 2, dy: m.ball.dy / 2, behind: m.ball.behind }, sweat: phase === "technique", since: (u - R) / (1 - R) };
}
const landingOf = (c, r) => [clamp(c.home + 96 + r * 14 + c.i * 4 + hash(c.i * 5 + r) * 10, 0, SCENE_W - 12), 84 + c.i * 6 + r * 3];
function flight(g, c, q, to, high) {
  const [rx, ry] = throwReleasePoint(c.ev, c.form), x0 = c.home + rx / 2, y0 = c.y + ry / 2, at = (v) => [lerp(x0, to[0], v), y0 + (to[1] - y0) * v - Math.sin(v * Math.PI) * high];
  const [x, y] = at(q), [bx, by] = at(Math.max(0, q - 0.04));
  // A short trail, then the implement along its path, with its shadow running over the grass.
  for (let k = 1; k < 5; k++) { const [tx, ty] = at(Math.max(0, q - k * 0.035)); alpha(g, 0.5 - k * 0.1, () => rect(g, tx, ty, 2, 1, "#fff6dc")); }
  alpha(g, 0.3, () => rect(g, x - 2, lerp(c.y, to[1], q) + 1, 4, 1, "#1a2042"));
  implement(g, c.ev, x, y, Math.atan2(y - by, x - bx), c.tint);
}
const ACTS = {
  // Sandbags, tyres, logs and a van: old-school strength in the park.
  bag: (c) => ({ pose: "haul", frame: walkFrame(c.D * 0.8), dy: Math.round(Math.abs(Math.sin(c.D / 4)) * -1), sweat: true, puff: true, over: (g, x, y) => { ellipse(g, x + 1, y - 9, 8, 4, "#7a5f3a"); ellipse(g, x + 1, y - 10, 7, 4, "#b89a68"); rect(g, x - 5, y - 12, 9, 1, "#d8bd8a"); rect(g, x - 7, y - 10, 2, 2, "#8a6d42"); rect(g, x + 7, y - 10, 2, 2, "#8a6d42"); } }),
  tyre: (c) => {
    const turn = c.u < 0.55 ? ease(c.u / 0.55) : 1, walking = c.u > 0.62;
    return { pose: walking ? "walk" : "heave", frame: walking ? walkFrame(c.D) : turn < 0.3 ? 0 : 1, dx: walking ? 0 : Math.min(7, turn * 9), sweat: !walking, dirt: true, hitX: c.x + 38, under: turn < 0.5 ? null : (g) => tyre(g, c.world + 26, c.y + 1, turn), over: turn < 0.5 ? (g) => tyre(g, c.world + 26, c.y + 1, turn) : null };
  },
  log: (c) => { const f = step(c.u, [[0, 1], [0.3, 0], [0.82, 1]]); return { pose: "lift", item: "log", frame: f, dy: f ? 0 : -1, sweat: f === 0 }; },
  farmers: (c) => ({ pose: "haul", frame: walkFrame(c.D * 0.8), sweat: true, puff: true, over: (g, x, y) => { for (const s of [-10, 7]) { rect(g, x + s, y - 9, 5, 8, "#33393f"); rect(g, x + s, y - 9, 5, 1, "#6a7278"); rect(g, x + s, y - 6, 5, 2, c.colors.primary); rect(g, x + s + 1, y - 11, 3, 1, "#aeb6bc"); } } }),
  truck: (c) => ({ pose: "push", frame: Math.floor(c.D / 6) % 2, sweat: true, puff: true, under: (g, x, y) => { const back = c.i ? c.x - (c.homes[c.i] - c.homes[c.i - 1]) + 5 : 50; line(g, back, y - 8, x - 4, y - 9, "#d8c48a"); } }),
  // Footwork on the track.
  ladder: (c) => {
    const back = c.u >= 0.5, k = back ? 1 - (c.u - 0.5) * 2 : c.u * 2, x = -27 + k * 54;
    return { pose: "run", frame: Math.floor(c.ms / 55) % 6, dx: x, flip: back, puff: true, quick: true };
  },
  skips: (c) => { const h = Math.sin(clamp(c.u / 0.9) * Math.PI); return { pose: "run", frame: h > 0.35 ? 2 : runFrame(c.D), dy: -h * 11, land: c.u > 0.9, shadow: 6 - h * 3 }; },
  hurdles: (c) => { const h = Math.sin(clamp((c.u - 0.25) / 0.5) * Math.PI) * (c.u > 0.25 && c.u < 0.75 ? 1 : 0); return { pose: "run", frame: h > 0.2 ? 2 : runFrame(c.D), dy: -h * 12, puff: h < 0.1, shadow: 6 - h * 3 }; },
  sprint: (c) => ({ pose: "run", frame: runFrame(c.D), dx: Math.sin(c.ms / 420 + c.i * 2.3) * 7 + (c.lead ? 8 * clamp(c.p / c.reps) : 0), puff: true, streaks: c.speed > 120, sweat: true }),
  lightning: (c) => ({ pose: "run", frame: runFrame(c.D), dx: Math.sin(c.ms / 360 + c.i * 2.3) * 7, puff: true, streaks: true, after: true }),
  hill: (c) => ({ pose: "run", frame: runFrame(c.D), dx: Math.sin(c.ms / 460 + c.i * 2.3) * 5, climb: true, puff: true, sweat: true }),
  sled: (c) => ({ pose: "push", frame: Math.floor(c.D / 7) % 2, sweat: true, puff: true, over: (g, x, y) => { rect(g, x + 9, y, 24, 2, "rgba(26,32,66,.3)"); rect(g, x + 10, y - 1, 22, 2, "#4a545c"); rect(g, x + 10, y - 1, 22, 1, "#8b979f"); for (const s of [11, 27]) rect(g, x + s, y - 14, 1, 13, "#7b868c"); for (let k = 0; k <= Math.min(3, 1 + Math.floor(c.p)); k++) { const col = ["#c8503a", "#3f74c0", "#e2b04a", "#4a9a5a"][k]; rect(g, x + 14, y - 4 - k * 3, 11, 3, col); rect(g, x + 14, y - 4 - k * 3, 11, 1, tone(col, 0.35)); } } }),
  boxes: (c) => {
    const { u } = c, up = u > 0.42 && u < 0.8, air = clamp((u - 0.2) / 0.22), h = 13, back = clamp((u - 0.8) / 0.14);
    const y = u < 0.2 ? 0 : u < 0.42 ? -(air * h + Math.sin(air * Math.PI) * 9) : up ? -h : -(1 - back) * h - Math.sin(back * Math.PI) * 4;
    return { pose: "jump", frame: u < 0.2 || (u > 0.42 && u < 0.5) || u > 0.94 ? 0 : u < 0.42 || u < 0.8 ? 1 : 0, dy: y, dx: u < 0.2 ? 0 : u < 0.42 ? air * 17 : up ? 17 : 17 * (1 - back), shadow: 0, sweat: u < 0.2, under: (g) => { const x = c.home + 9; rect(g, x + 1, c.y + 1, 19, 2, "rgba(26,32,66,.3)"); rect(g, x, c.y - h, 18, h + 1, "#c89a5e"); rect(g, x, c.y - h, 18, 2, "#e8c48a"); rect(g, x + 15, c.y - h + 2, 3, h - 1, "#9a7040"); text(g, "60", x + 8, c.y - h + 4, { color: "#7a5228", outline: null, align: "center" }); } };
  },
  // The weights room.
  squat: (c) => { const f = step(c.u, [[0, 2], [0.12, 1], [0.24, 0], [0.62, 1], [0.76, 2]]); return { pose: "squat", frame: f, load: c.load, sweat: f === 0, platform: true }; },
  complex: (c) => (c.r % 2 ? ACTS.pull(c) : ACTS.squat(c)),
  pull: (c) => { const f = step(c.u, [[0, 0], [0.34, 1], [0.48, 2], [0.86, 0]]); return { pose: "deadlift", frame: f, load: c.load, sweat: f < 2, platform: true, drop: true }; },
  clean: (c) => { const f = step(c.u, [[0, 0], [0.26, 1], [0.36, 2], [0.54, 3], [0.88, 0]]); return { pose: "clean", frame: f, load: c.load, sweat: f !== 3, platform: true, drop: true, dy: c.u > 0.54 && c.u < 0.6 ? -2 : 0, glow: c.last && f === 3 }; },
  contrast: (c) => {
    if (c.r % 2 === 0) return ACTS.squat(c);
    const h = Math.sin(clamp((c.u - 0.3) / 0.5) * Math.PI) * (c.u > 0.3 && c.u < 0.8 ? 1 : 0);
    return { pose: "jump", frame: h > 0.1 ? 1 : 0, dy: -h * 18, shadow: 6 - h * 3, platform: true, drop: true, under: (g, x, y) => { rect(g, c.home - 13, y + 2, 26, 1, "#8a8e96"); for (const s of [-15, 12]) ellipse(g, c.home + s, y + 1, 2, 3, "#c8503a"); } };
  },
  // Medicine balls: into the target wall, or straight into the floor.
  wallball: (c) => {
    const { u } = c, out = clamp((u - 0.32) / 0.28), back = clamp((u - 0.6) / 0.34), target = [222, 44 + c.i * 8], hand = [c.home + 9, c.y - 15];
    return { pose: u < 0.32 ? "slam" : u < 0.62 ? "point" : "clap", frame: u < 0.32 ? 0 : 1, sweat: u < 0.32, hitX: 222, noDust: true,
      over: (g) => { const [x, y] = u < 0.32 ? [c.home + 1, c.y - 27] : u < 0.6 ? [lerp(hand[0], target[0], out), lerp(hand[1], target[1], out) - Math.sin(out * Math.PI) * 9] : [lerp(target[0], hand[0], back), lerp(target[1], hand[1], back) + (back < 0.55 ? Math.sin((back / 0.55) * Math.PI) * -6 : Math.sin(((back - 0.55) / 0.45) * Math.PI) * -12)]; ball(g, x, y, u); } };
  },
  slam: (c) => { const { u } = c, up = u < 0.36, y = up ? c.y - 27 : u < 0.5 ? lerp(c.y - 27, c.y - 2, (u - 0.36) / 0.14) : c.y - 2 - Math.sin(clamp((u - 0.5) / 0.4) * Math.PI) * 13; return { pose: "slam", frame: up ? 0 : 1, dy: up ? -Math.sin((u / 0.36) * Math.PI) * 3 : 0, sweat: true, over: (g) => ball(g, c.home + (up ? 1 : 7), y, u) }; },
  circuit: (c) => ((c.r + c.i) % 2 ? ACTS.slam(c) : ACTS.wallball(c)),
  // Throwing: outdoors down the sector, into the net, or with nothing in the hand at all.
  throws: (c) => { const m = delivery(c), to = landingOf(c, c.r); return { ...m, noDust: true, far: (g) => { for (let k = 0; k < c.r + (m.since > 0.9 ? 1 : 0); k++) lying(g, c, k); if (m.since > 0 && m.since <= 0.9) flight(g, c, m.since / 0.9, to, 30); dust(g, to[0], to[1], (m.since - 0.9) * (1 - releaseAt) * c.repMs, { spread: 9 }); } }; },
  net: (c) => { const m = delivery(c), to = [216, 58 + c.i * 7]; return { ...m, noDust: true, far: (g) => { if (m.since > 0 && m.since < 0.6) flight(g, c, m.since / 0.6, to, 9); else if (m.since >= 0.6) { const q = clamp((m.since - 0.6) / 0.4); implement(g, c.ev, 213 - q * 5, lerp(to[1], 96 + c.i * 5, q * q), 1.2, c.tint); } for (let k = 0; k < c.r; k++) implement(g, c.ev, 206 - k * 9 - c.i * 4, 97 + c.i * 5, 0, c.tint); } }; },
  fitting: (c) => { const tint = ["#c8503a", "#5a8ad0", "#e2b04a", "#4a9a5a"][(c.r + c.i) % 4], m = ACTS.net({ ...c, tint }); return { ...m, scan: true }; },
  shadow: (c) => { const m = delivery(c, { empty: true }); return { ...m, echo: c.tier >= 3 }; },
  towel: (c) => { const m = delivery(c, { empty: true }); return { ...m, towel: true }; },
  mirror: (c) => { const m = delivery(c, { empty: true }); return { ...m, mirror: true }; },
  // Quiet work.
  breathe: (c) => { const inhale = 0.5 - 0.5 * Math.cos(c.u * Math.PI * 2), float = c.tier >= 5 ? 5 : c.tier >= 4 ? 2 : 0; return { pose: "meditate", frame: inhale > 0.5 ? 1 : 0, dy: -float * ease(c.p) - (float ? Math.sin(c.ms / 500) : 0), mat: true, thought: c.u, breath: inhale }; },
  stretch: (c) => ({ pose: "stretch", frame: step(c.u, [[0, 0], [0.33, 1], [0.66, 2]]), mat: true }),
  yoga: (c) => { const f = step(c.u, [[0, 2], [0.4, 0], [0.7, 1]]); return { pose: "stretch", frame: f, mat: true, breath: 0.5 - 0.5 * Math.cos(c.u * Math.PI * 2) }; },
  baths: (c) => ({ pose: "sit", frame: c.u > 0.6 ? 1 : 0, dy: -5 + Math.sin(c.ms / 420 + c.i) * 1, shadow: 0, over: (g, x, y) => tub(g, x, y, c, (c.r + c.i) % 2 === 0) }),
  massage: (c) => ({ pose: "sit", frame: 1, dy: -4, shadow: 0, under: (g, x, y) => { rect(g, x - 13, y - 3, 28, 3, "#f4efe2"); rect(g, x - 13, y - 3, 28, 1, "#ffffff"); rect(g, x - 13, y, 28, 1, c.colors.primary); for (const s of [-11, 11]) rect(g, x + s, y, 2, 5, "#7a8890"); figure(g, { look: { skin: "#c98a5e", hair: "#2a2028", style: 3 }, shirt: "#f4f7f8", collar: "#5ab0a0", pose: "clap", frame: Math.floor(c.ms / 240) % 2 }, x - 9, y - 4); } }),
  // The film room: everyone studies the screen, then tries it on.
  review: (c) => (c.u > 0.62 ? { ...delivery({ ...c, u: ((c.u - 0.62) / 0.38) * 0.85 }, { empty: true }), dx: 0, dy: 0 } : { pose: "study", frame: Math.floor(c.ms / 700 + c.i) % 2, idea: c.u > 0.5 }),
  peer: (c) => (c.r % c.n === c.i ? { ...delivery(c, { empty: true }), spot: true } : { pose: c.u > 0.66 ? "clap" : c.u > 0.4 ? "point" : "study", frame: Math.floor(c.ms / 220 + c.i) % 2, flip: c.homes[c.r % c.n] < c.home, idea: c.u > 0.3 && c.u < 0.42 }),
};
function lying(g, c, k) {
  const [x, y] = landingOf(c, k);
  rect(g, x - 4, y + 1, 7, 1, "rgba(80,60,40,.45)");
  if (c.ev === "jav") { line(g, x, y, x - 6, y - 7, "#e8e0c8"); px(g, x - 3, y - 4, "#b0503a"); } else implement(g, c.ev, x, y - 1, 0.2);
}
function ball(g, x, y, u) {
  ellipse(g, x, y, 4, 4, "#5e3a26"); ellipse(g, x, y, 3, 3, "#a8683f"); rect(g, x - 2, y - 2, 2, 1, "#d8a070");
  rect(g, x - 3 + ((u * 40) % 6), y, 1, 2, "#5e3a26");
}
function tub(g, x, y, c, cold) {
  const w = cold ? "#a8dcf0" : "#e8a878";
  rect(g, x - 13, y + 3, 27, 2, "rgba(26,32,66,.3)");
  rect(g, x - 13, y - 8, 27, 11, "#8a5f3c"); for (let k = -12; k < 13; k += 5) rect(g, x + k, y - 7, 1, 10, "#6e4a2e"); rect(g, x - 13, y - 6, 27, 1, "#c8ced0"); rect(g, x - 13, y, 27, 1, "#9aa4a8");
  rect(g, x - 12, y - 9, 25, 2, w); rect(g, x - 12, y - 9, 25, 1, tone(w, 0.4));
  for (let k = 0; k < 4; k++) {
    if (cold) { const s = Math.round(Math.sin(c.ms / 380 + k * 2)); rect(g, x - 10 + k * 6 + s, y - 10, 3, 2, "#f2fbff"); }
    else { const p = frac(c.ms / 1500 + k / 4); alpha(g, 0.6 * (1 - p), () => rect(g, x - 9 + k * 6 + Math.sin(c.ms / 300 + k) * 2, y - 11 - p * 20, 2, 2, "#ffffff")); }
  }
  text(g, cold ? "COLD" : "HOT", x + 0.5, y - 5, { color: "#f4efe2", outline: null, align: "center" });
}
// What someone breathing with their eyes shut is thinking about: their implement, flying.
function thought(g, x, y, u, ev, ms) {
  const grow = clamp(Math.min(u * 5, (1 - u) * 6));
  if (grow <= 0) return;
  px(g, x + 6, y - 24, "#ffffff"); rect(g, x + 8, y - 28, 2, 2, "#ffffff");
  const cx = x + 13, cy = y - 38, w = Math.round(17 * grow), h = Math.round(8 * grow);
  ellipse(g, cx, cy, w + 1, h + 1, "#6a7fa0"); ellipse(g, cx, cy, w, h, "#f6fbff");
  if (grow < 1) return;
  rect(g, cx - 12, cy + 4, 24, 1, "#78b05a");
  const q = frac(ms / 900);
  implement(g, ev, cx - 10 + q * 20, cy + 2 - Math.sin(q * Math.PI) * 7, Math.cos(q * Math.PI) * -0.6);
}
// The club van on the end of a rope, its nose in the harness and the handbrake off.
function truck(g, right, y, D, colors) {
  const c = colors.primary, x = Math.round(right) - 50, spin = (D / 5) % (Math.PI / 2);
  rect(g, x + 1, y, 50, 2, "rgba(26,32,66,.3)");
  rect(g, x, y - 29, 38, 25, c); rect(g, x, y - 29, 38, 1, tone(c, 0.4)); rect(g, x, y - 28, 1, 23, tone(c, 0.25)); rect(g, x, y - 13, 38, 3, colors.secondary); rect(g, x, y - 8, 38, 4, tone(c, -0.3));
  poly(g, [[x + 38, y - 26], [x + 43, y - 26], [x + 48, y - 15], [x + 50, y - 14], [x + 50, y - 4], [x + 38, y - 4]], tone(c, 0.08)); poly(g, [[x + 39, y - 24], [x + 43, y - 24], [x + 47, y - 15], [x + 39, y - 15]], "#a9cfd8"); line(g, x + 41, y - 23, x + 43, y - 17, "#e6f4f6");
  text(g, "CLUB", x + 19, y - 24, { color: "#fff6dc", outline: null, align: "center" });
  rect(g, x + 38, y - 25, 1, 21, tone(c, -0.35)); rect(g, x + 48, y - 12, 2, 3, "#ffe9a8"); rect(g, x + 47, y - 6, 4, 2, "#5a646a");
  for (const wx of [x + 9, x + 40]) { ellipse(g, wx, y - 4, 6, 6, "#23272b"); ellipse(g, wx, y - 4, 3, 3, "#aeb6bc"); for (const a of [spin, spin + Math.PI / 2]) line(g, wx - Math.cos(a) * 2, y - 4 - Math.sin(a) * 2, wx + Math.cos(a) * 2, y - 4 + Math.sin(a) * 2, "#5a646a"); }
}
// The replay screen: the athlete's own throw, frame by frame, with the lines a coach draws on it.
function screen(g, c, t, now) {
  const x = 134, y = 19, w = 96, h = 58;
  // The projector's beam from the back of the room.
  alpha(g, 0.07 + 0.015 * Math.sin(now / 70), () => poly(g, [[4, 100], [4, 104], [x, y + h], [x, y]], "#cfe6ff"));
  for (let k = 0; k < 10; k++) { const p = frac(now * 0.00005 + hash(k * 3)); alpha(g, 0.5, () => px(g, 20 + p * 110, 92 - p * 40 + Math.sin(now / 900 + k) * 6, "#dfeeff")); }
  rect(g, x - 3, y - 3, w + 6, h + 6, "#10121c"); rect(g, x - 3, y - 3, w + 6, 1, "#555c78");
  for (let k = 0; k < 6; k++) rect(g, x, y + k * 6, w, 6, mix("#5a9cc8", "#cfe6ee", k / 5)); rect(g, x, y + 36, w, 22, "#5f9a52"); rect(g, x, y + 36, w, 1, "#86bb70");
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  // The clip runs, sticks on the release, then runs on.
  const loop = frac(t / 1900), u = loop < 0.45 ? loop / 0.45 * 0.5 : loop < 0.75 ? 0.52 : 0.52 + (loop - 0.75) / 0.25 * 0.4, m = delivery({ ...c, u }), held = loop >= 0.45 && loop < 0.75, fx = x + 30, fy = y + 53;
  ellipse(g, fx, fy + 1, 20, 4, "#d8d2c4");
  figure(g, { ...athleteLook(c.a, c.colors), pose: m.pose, event: m.event, frame: m.frame, flip: m.flip, blend: m.blend, released: m.released }, fx + m.dx * 2, fy + m.dy * 2, 2);
  if (m.since > 0) { const [rx, ry] = throwReleasePoint(c.ev, c.form); implement(g, c.ev, fx + rx + m.since * 90, fy + ry - Math.sin(Math.min(1, m.since) * 1.8) * 16, -0.6); }
  if (held) {
    const [rx, ry] = throwReleasePoint(c.ev, c.form), a = (ANGLE[c.ev] * Math.PI) / 180, ox = fx + rx, oy = fy + ry, on = clamp((loop - 0.45) / 0.08);
    line(g, ox, oy, ox + 34 * on, oy - Math.tan(a) * 34 * on, "#f2c94c"); for (let k = 0; k < 34 * on; k += 3) px(g, ox + k, oy, "#ffffff");
    line(g, fx + 2, fy, fx - 1, fy - 24, "#ff6a5a"); star(g, ox, oy, 2);
    if (on >= 1) text(g, String(ANGLE[c.ev]), x + w - 18, y + 25, { color: "#f2c94c" }), rect(g, x + w - 4, y + 25, 2, 2, "#f2c94c");
  }
  for (let k = 0; k < h; k += 3) rect(g, x, y + k, w, 1, "rgba(10,16,34,.07)");
  g.restore();
  rect(g, x, y + h - 3, w, 3, "#10121c"); rect(g, x + 1, y + h - 2, Math.round((w - 2) * loop), 1, held ? "#ff6a5a" : "#f2c94c");
  text(g, held ? "PAUSE" : "REPLAY", x + 3, y + 2, { color: held ? "#ff9a8a" : "#f2c94c" });
  // Its light falls on the carpet.
  alpha(g, 0.1, () => ellipse(g, 160, 100, 78, 12, "#a8d4f4"));
}
function net(g, hits, now) {
  rect(g, 208, 26, 2, 84, "#4a565c"); rect(g, 236, 22, 2, 92, "#4a565c"); line(g, 208, 27, 237, 23, "#7b8a90");
  const push = (y) => hits.reduce((s, [hy, ms]) => s + (ms < 0 || ms > 900 ? 0 : Math.exp(-((y - hy) ** 2) / 130) * 9 * Math.cos(ms / 80) * (1 - ms / 900)), 0);
  for (let y = 30; y < 108; y += 4) { const d = push(y), sag = Math.sin(now / 900 + y / 14) * 0.6; for (let k = 0; k < 28; k += 2) px(g, 210 + k + Math.sin((k / 28) * Math.PI) * d + sag, y + (k >> 3), "rgba(240,246,244,.8)"); }
  for (let k = 0; k < 28; k += 5) for (let y = 30; y < 108; y += 2) px(g, 210 + k + Math.sin((k / 28) * Math.PI) * push(y), y, "rgba(240,246,244,.55)");
}
function target(g, ms) {
  const shake = ms >= 0 && ms < 260 ? Math.round(Math.sin(ms / 22) * 2 * (1 - ms / 260)) : 0, x = 212 + shake, lit = ms >= 0 && ms < 320;
  rect(g, x - 2, 16, 28, 66, "#8a6a48"); rect(g, x, 18, 24, 62, "#e8dcc0"); rect(g, x, 18, 24, 1, "#fff6e8"); for (let k = 0; k < 5; k++) rect(g, x, 30 + k * 12, 24, 1, "#d0c2a2");
  for (const [r, c] of [[11, "#d0503a"], [8, "#fff6dc"], [5, "#d0503a"], [2, lit ? "#fff2a0" : "#fff6dc"]]) ellipse(g, x + 12, 48, Math.round(r * 0.85), r, lit && r === 11 ? "#f2784c" : c);
  dust(g, 214, 50, ms, { n: 9, spread: 16, c: "#fff6e4", life: 420 });
}
function cage(g, x, ev, ms) {
  if (ev === "jav") { rect(g, x - 52, FLOOR - 3, 62, 8, "#b8654c"); rect(g, x - 52, FLOOR - 3, 62, 1, "#d88a6c"); rect(g, x - 52, FLOOR + 4, 62, 1, "#8a4636"); rect(g, x + 9, FLOOR - 4, 2, 10, "#fff6e8"); return; }
  ellipse(g, x, FLOOR + 2, 16, 5, "#8a8478"); ellipse(g, x, FLOOR + 1, 16, 5, "#ece6d6"); ellipse(g, x, FLOOR + 1, 14, 4, "#a8a294"); ellipse(g, x - 3, FLOOR, 7, 2, "#b8b2a4");
  if (ev === "shot") { rect(g, x + 13, FLOOR - 1, 2, 5, "#fff6e8"); return; }
  // The cage stands behind and to the left, its net stirring when a turn goes past.
  const sway = Math.sin(ms / 260) * 0.7;
  for (let y = FLOOR - 46; y < FLOOR - 4; y += 3) for (let k = 0; k < 24; k += 3) px(g, x - 26 + k + sway * Math.sin((y - FLOOR) / 12), y + ((k / 3) % 2), "rgba(255,255,255,.42)");
  for (const k of [-27, -15, -3]) { rect(g, x + k, FLOOR - 48 + (k + 27) / 8, 2, 46, "#5a666c"); rect(g, x + k, FLOOR - 48 + (k + 27) / 8, 1, 46, "#9aa8ae"); } line(g, x - 27, FLOOR - 48, x - 2, FLOOR - 45, "#5a666c");
}

// ── Player ──────────────────────────────────────────────────────────────
// opts: { drill, athletes: [{ a, quality, gains, event, form }], colors, ctx, reduced, chemistry,
// upgrade, onReveal, onChemistry, onBeat }. ctx: { tier, gymLevel, indoor, testing, stands,
// trackColor, season, sky, crew: [figure looks], mascot }.
export function playTraining(cv, opts) {
  const g = cv.getContext("2d"),
    off = canvas(SCENE_W, SCENE_H),
    o = off.getContext("2d"),
    n = opts.athletes.length,
    ctx = { season: 1, sky: "clear", crew: [], stands: 1, tier: 1, ...opts.ctx, colors: opts.colors },
    plan = stagingOf(opts.drill, ctx.tier),
    set = SETS[plan.set](ctx),
    homes = slots(plan.act, n),
    ends = lineup(n),
    WORK = SCENE.work - SCENE.intro,
    repMs = WORK / plan.reps,
    hit = HITS[plan.act],
    travels = plan.speed > 0,
    star3 = opts.athletes.some((r) => r.quality === "excellent"),
    best = opts.athletes.reduce((b, r, i) => (["good", "great", "excellent"].indexOf(r.quality) > ["good", "great", "excellent"].indexOf(opts.athletes[b].quality) ? i : b), 0);
  g.imageSmoothingEnabled = o.imageSmoothingEnabled = false;
  let t0 = performance.now() - (opts.reduced ? SCENE.end : 0),
    raf = 0,
    stopped = false,
    revealed = false,
    chemShown = false,
    beats = opts.reduced ? Infinity : 0;

  // Athletes who work side by side go a beat apart; anyone moving with the camera keeps its time.
  const lag = (i) => (travels ? 0 : i * Math.min(170, repMs * 0.16));
  const repsDone = (i, t) => clamp((t - SCENE.intro - lag(i)) / (WORK - lag(n - 1))) * plan.reps;
  // Ground covered by a session on the move: a short pull away, a steady pace, then easing up.
  function covered(t) {
    if (!travels) return 0;
    if (plan.act === "tyre") { const p = Math.min(plan.reps, repsDone(0, t)), u = frac(p); return 22 * (Math.floor(p) + (p >= plan.reps ? 0 : ease((u - 0.62) / 0.38))); }
    const s = plan.speed / 1000, a = 450, b = 350, w = clamp(t - SCENE.intro, 0, WORK), late = clamp(t - SCENE.work, 0, b);
    return s * (w < a ? (w * w) / (2 * a) : w - a / 2) + s * (late - (late * late) / (2 * b));
  }
  const finish = covered(SCENE.end);
  function contextOf(r, i, t) {
    const p = repsDone(i, t), rep = Math.min(plan.reps - 1, Math.floor(p)), D = covered(t), lane = travels && n > 1 ? [0, -9, 8][i] : 0;
    return {
      a: r.a, i, n, t, ms: Math.max(0, t - SCENE.intro), p, r: rep, u: p >= plan.reps ? 0.9999 : frac(p), last: rep === plan.reps - 1, reps: plan.reps, D, speed: plan.speed, homes, home: homes[i], x: homes[i], y: FLOOR + lane,
      world: homes[i] + 22 * rep - D, ev: r.event, form: r.form ?? 1, style: recoveryStyle(r.a), tier: ctx.tier, repMs, colors: opts.colors, load: Math.min(3, 1 + Math.floor((ctx.tier || 1) / 2)), lead: i === best,
    };
  }

  function draw(t, now) {
    const working = t >= SCENE.intro && t < SCENE.work,
      reveal = t >= SCENE.reveal,
      joy = reveal && opts.athletes.some((r) => r.quality !== "good"),
      D = covered(t),
      // The camera pans in with the athletes, breathes while they work and settles for the ratings.
      pan = Math.round((1 - ease(t / (SCENE.intro + 200))) * -26 + (t < SCENE.work ? Math.sin(t / 1500) * 2 : 0)),
      cam = D + pan,
      cs = opts.athletes.map((r, i) => contextOf(r, i, t)),
      acts = cs.map((c) => (working ? ACTS[plan.act](c) : null));
    // How long ago the last heavy moment landed, for the shake and the dust.
    const since = (c) => (hit ? (c.p - (Math.floor(c.p - hit.hit) + hit.hit)) * repMs : Infinity), landed = (c) => working && hit && c.p >= hit.hit;
    let shake = 0;
    if (working && hit && ["thud", "slam", "land"].includes(hit.sound)) for (const c of cs) if (landed(c) && since(c) < 160) shake = Math.max(shake, (1 - since(c) / 160) * (c.last ? 3 : 1.5));
    const pop = t - SCENE.reveal - best * 260;
    if (star3 && pop > 0 && pop < 260) shake = 4 * (1 - pop / 260);
    if (opts.reduced) shake = 0;

    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, SCENE_W, SCENE_H);
    set.back(o, cam, now, joy);
    o.setTransform(1, 0, 0, 1, Math.round(Math.sin(now / 17) * shake) - pan, Math.round(Math.cos(now / 13) * shake * 0.7));

    // Fixed equipment for this exercise.
    const hits = cs.map((c) => [58 + c.i * 7, landed(c) ? since(c) : Infinity]);
    if (THROWS.includes(plan.act)) opts.athletes.forEach((r, i) => cage(o, homes[i], r.event, now + i * 400));
    if (plan.act === "ladder") homes.forEach((x) => { for (const y of [-6, 4]) rect(o, x - 30, FLOOR + y, 61, 1, "#fff2c8"); for (let k = -30; k <= 30; k += 6) { rect(o, x + k, FLOOR - 6, 1, 11, "#fff2c8"); rect(o, x + k + 1, FLOOR + 5, 1, 1, "rgba(26,32,66,.3)"); } });
    if (plan.act === "wallball" || plan.act === "circuit") target(o, Math.min(...cs.map((c) => (landed(c) && (plan.act === "wallball" || (Math.floor(c.p) + c.i) % 2 === 0) ? since(c) : Infinity))));
    if (["net", "fitting"].includes(plan.act)) net(o, hits, now);
    if (plan.act === "hill") hillside(D);
    if (plan.act === "truck") truck(o, 50 - Math.max(0, SCENE.intro - t) * 0.12, FLOOR + 2, D, opts.colors);
    // Hurdles sit at the top of each jump, so they arrive exactly when the athletes leave the ground.
    if (plan.act === "hurdles") cs.forEach((c) => { for (let k = 0; k < plan.reps; k++) { const x = Math.round(c.home + covered(SCENE.intro + (k + 0.5) * repMs) - D) - 1; if (x < -20 || x > SCENE_W + 20) continue; for (const [dx, dy] of [[0, 0], [5, -5]]) { rect(o, x + dx, c.y - 10 + dy, 1, 11, "#4a545c"); rect(o, x + dx - 3, c.y + dy + 1, 5, 1, "#33393f"); } for (let q = 0; q < 6; q++) rect(o, x + q, c.y - 10 - q, 1, 3, q % 4 < 2 ? "#fff6e8" : "#c8503a"); } });
    if (plan.act === "mirror") homes.forEach((x) => { rect(o, x + 9, FLOOR - 43, 27, 41, "#6a5a48"); rect(o, x + 11, FLOOR - 41, 23, 36, "#c4dbe4"); rect(o, x + 11, FLOOR - 41, 23, 1, "#f2fafc"); for (const s of [11, 31]) rect(o, x + s, FLOOR - 3, 3, 4, "#3a3e46"); });
    if (travels && ["sprint", "lightning", "skips"].includes(plan.act)) {
      // The finish comes up with the last strides, tape and all.
      const x = ends[n - 1] + 30 + (finish - D);
      if (x < SCENE_W + 30) { for (const y of [FLOOR - 40, FLOOR - 28]) rect(o, x + (y < 70 ? 6 : 0), y, 2, 36, "#e8ecee"); rect(o, x - 2, FLOOR - 44, 14, 8, opts.colors.primary); rect(o, x - 2, FLOOR - 44, 14, 1, tone(opts.colors.primary, 0.3)); for (let k = 0; k < 12; k++) rect(o, x + 3, FLOOR - 22 + k * 3, 3, 3, k % 2 ? "#2a2e34" : "#fff6e8"); }
    }
    if (plan.set === "studio") screen(o, cs[0], Math.max(0, t), now);
    if (opts.drill === "contest") scoreboard(t);

    const cast = [];
    drawCoach(cast, t, now, cs, reveal, joy, D);
    opts.athletes.forEach((r, i) => {
      const c = cs[i], a = acts[i];
      let x = c.home, y = c.y, look, dx = 0, dy = 0;
      if (t < SCENE.intro) {
        // Jog in from the left, one behind the other, clapping hands ready.
        const p = clamp((t - i * 60) / (SCENE.intro - 130)), from = -24 - (n - i) * 16;
        x = lerp(from, c.home, p); look = p < 1 ? { pose: "run", frame: runFrame(x - from) } : { pose: "clap", frame: Math.floor(t / 90) % 2 };
      } else if (working) { look = a; dx = a.dx || 0; dy = a.dy || 0; }
      else {
        // Easing up into line, then whatever the rating deserves.
        const p = ease((t - SCENE.work) / 420), rt = t - SCENE.reveal - i * 260;
        x = lerp(c.home, ends[i], p); y = lerp(c.y, FLOOR, p);
        if (p < 1) look = { pose: "run", frame: runFrame(x - c.home + D), flip: ends[i] < c.home - 4 && !travels };
        else if (rt < 0) look = { pose: "idle", frame: Math.floor(now / 300) % 2 };
        else if (r.quality === "good") look = { pose: rt < 1500 ? "clap" : "idle", frame: Math.floor(now / 320 + i) % 2, face: "happy" };
        else { const hop = r.quality === "excellent" && rt < 1500 ? Math.abs(Math.sin(rt / 150)) * 9 : rt < 900 ? Math.abs(Math.sin(rt / 170)) * 4 : 0; dy = -hop; look = { pose: rt > 2600 && Math.floor(now / 1700 + i) % 2 ? "wave" : "cheer", frame: Math.floor(now / 200 + i) % 2 }; }
      }
      const climb = a?.climb ? -Math.round((x + dx - 30) * 0.13) : 0;
      cast.push({ y, draw: () => actor(r, i, c, a, look, x, y, dx, dy + climb, t, now, landed(c) ? since(c) : Infinity) });
    });
    const visitor = ctx.mascot && (opts.drill === "contest" || (star3 && reveal));
    if (visitor) { const rt = t - SCENE.reveal, y = FLOOR - (n > 2 ? 18 : 12), x = opts.drill === "contest" ? 226 : lerp(270, 228, ease(rt / 500)); cast.push({ y, draw: () => { shadow(o, x, y + 1, 6); mascot(o, ctx.mascot, opts.colors, x, y - (reveal ? Math.abs(Math.sin(now / 160)) * 5 : 0), { pose: reveal ? "cheer" : "clap", frame: Math.floor(now / 200) % 2, scale: 1 }); } }); }
    // Throws are painted over the field but under whoever stands in front of them.
    acts.forEach((a) => a?.far?.(o));
    if (THROWS.includes(plan.act) && plan.act === "throws" && !working && t >= SCENE.work) cs.forEach((c) => { for (let k = 0; k < plan.reps; k++) lying(o, c, k); });
    if (reveal && star3) spotlight(ends[best], pop, now);
    cast.sort((p, q) => p.y - q.y).forEach((d) => d.draw());
    set.front?.(o, cam, now);
    if (reveal) opts.athletes.forEach((r, i) => rating(r, ends[i], t - SCENE.reveal - i * 260, now, i));
    chemistry(t, working, cs);

    // Titles sit still while everything else moves.
    o.setTransform(1, 0, 0, 1, 0, 0);
    if (star3 && pop > 0 && pop < 90 && !opts.reduced) alpha(o, 0.6 * (1 - pop / 90), () => rect(o, 0, 0, SCENE_W, SCENE_H, "#fff6dc"));
    if (reveal && star3) confetti(pop, now);
    calls(t, cs, reveal);
    if (!reveal) meter(t, cs[0]);
    upgraded(t);
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(off, 0, 0, cv.width, cv.height);
  }

  function actor(r, i, c, a, look, x, y, dx, dy, t, now, ms) {
    const { flip = false } = look, X = Math.round(x + dx), Y = Math.round(y + dy),
      sprite = athleteLook(r.a, opts.colors, { pose: look.pose, frame: look.frame, event: look.event, face: look.face, flip, blend: look.blend, released: look.released, item: look.item, load: look.load });
    if (plan.set === "gym" && (a?.platform || t < SCENE.intro)) { rect(o, c.home - 19, FLOOR - 3, 38, 8, "#3a4046"); rect(o, c.home - 19, FLOOR - 3, 38, 1, "#5f686f"); rect(o, c.home - 11, FLOOR - 2, 22, 6, "#b98850"); rect(o, c.home - 11, FLOOR - 2, 22, 1, "#d8aa72"); rect(o, c.home - 19, FLOOR + 5, 38, 1, "rgba(26,32,66,.35)"); }
    if (a?.mat) { rect(o, x - 14, y - 1, 29, 5, opts.colors.primary); rect(o, x - 14, y - 1, 29, 1, tone(opts.colors.primary, 0.35)); rect(o, x + 10, y - 1, 3, 5, opts.colors.secondary); rect(o, x - 14, y + 4, 29, 1, "rgba(26,32,66,.35)"); }
    if (a?.spot) alpha(o, 0.16, () => poly(o, [[x - 5, 0], [x + 5, 0], [x + 17, y + 4], [x - 17, y + 4]], "#fff6d0"));
    if (a?.breath != null) for (let k = 0; k < 2; k++) alpha(o, 0.3 * (1 - k * 0.4), () => { const R = 9 + a.breath * 7 + k * 6; for (let q = 0; q < 30; q++) { const w = (q / 30) * Math.PI * 2 + now / 2600; px(o, x + Math.cos(w) * R, y - 9 + Math.sin(w) * R * 0.7, c.tier >= 5 ? "#c8f4ff" : "#fff2b8"); } });
    // An afterimage of the last stride, or of a faster way to do it.
    if (a?.after || a?.echo) for (let k = 2; k > 0; k--) alpha(o, 0.16 * (3 - k), () => figure(o, sprite, X - k * (a.after ? 8 : -5), Y));
    if (a?.mirror) figureIn(sprite, c.home);
    if (a?.under) a.under(o, X, Y);
    const s = a?.shadow ?? 7;
    if (s > 0) shadow(o, X, (a?.climb ? Y : y) + 1, Math.round(s));
    const chain = () => { const [gx, gy] = gripOf(sprite); line(o, X + gx, Y + gy, X + a.ball.dx, Y + a.ball.dy, "#e0e0d8"); ellipse(o, X + a.ball.dx, Y + a.ball.dy, 2, 2, IMPLEMENT.hammer); px(o, X + a.ball.dx - 1, Y + a.ball.dy - 1, "#aab0b8"); };
    if (a?.glow) for (let k = 0; k < 8; k++) { const w = (k / 8) * Math.PI * 2 + now / 500; line(o, X + Math.cos(w) * 15, y - 16 + Math.sin(w) * 13, X + Math.cos(w) * 21, y - 16 + Math.sin(w) * 18, "#ffe48a"); }
    if (a?.ball?.behind) chain();
    figure(o, sprite, X, Y);
    if (a?.ball && !a.ball.behind) chain();
    if (a?.towel) { const [gx, gy] = gripOf(sprite), k = a.since > 0 && a.since < 0.3 ? 1 : -1; line(o, X + gx, Y + gy, X + gx + k * 9, Y + gy + (k > 0 ? -1 : 6), "#fff6e8", 2); rect(o, X + gx + k * 9, Y + gy + (k > 0 ? -1 : 6), 2, 2, opts.colors.primary); if (k > 0) for (let q = 0; q < 3; q++) rect(o, X + gx + 12 + q * 3, Y + gy - 3 + q * 2, 2, 1, "#fff6dc"); }
    if (a?.scan) { rect(o, 30, FLOOR + 4, 1, 9, "#3a3e46"); rect(o, 26, FLOOR + 1, 9, 4, "#2f3d48"); alpha(o, 0.6, () => line(o, 35, FLOOR + 2, X - 6, Y - 10 + Math.sin(now / 180) * 8, "#ff6a5a")); }
    if (a?.over) a.over(o, X, Y);
    if (a?.thought != null) thought(o, x, Y, a.thought, r.event, now);
    if (a?.sweat) sweat(o, X, Y, t, i);
    if (a?.puff) for (let k = 0; k < 4; k++) { const p = frac(t / 340 + k / 4), back = flip ? 1 : -1; alpha(o, 1 - p, () => rect(o, X + back * (6 + p * 14), Y - p * 5 + (k % 2), p < 0.4 ? 2 : 1, 1, ctx.season === 3 && set.outdoors ? "#ffffff" : "#efdcc0")); }
    if (a?.streaks) for (let k = 0; k < 4; k++) rect(o, X - 16 - k * 9 - frac(now / 120 + k * 0.3) * 8, Y - 6 - k * 5, 9, 1, "rgba(255,250,230,.55)");
    if (a?.after) { const zig = Math.floor(now / 70) % 3; line(o, X - 11, Y - 18 + zig, X - 17, Y - 12, "#ffe45a"); line(o, X - 17, Y - 12, X - 13, Y - 10 + zig, "#ffe45a"); line(o, X - 13, Y - 10, X - 21, Y - 3, "#fff6c0"); }
    if (a?.land) dust(o, X, y, 80, { spread: 8 });
    if (a?.idea) { const hop = Math.abs(Math.sin(now / 160)) * 2; rect(o, X + 6, Y - 33 - hop, 5, 5, "#ffe48a"); rect(o, X + 7, Y - 34 - hop, 3, 1, "#fff6c8"); rect(o, X + 7, Y - 28 - hop, 3, 2, "#8a8e96"); }
    // Where a rep lands: chalk and dust off the floor, bigger on the last one.
    if (a && hit && ms < 480 && !a.noDust && hit.sound !== "step") dust(o, a.hitX ?? X, y + 1, ms, { n: c.last ? 12 : 7, spread: c.last ? 22 : 14, c: a.dirt ? "#d8c49a" : "#f4ecdc" });
  }
  function figureIn(sprite, x) {
    o.save(); o.beginPath(); o.rect(x + 11, FLOOR - 41, 23, 36); o.clip();
    alpha(o, 0.75, () => figure(o, { ...sprite, flip: !sprite.flip, blend: sprite.blend && { ...sprite.blend, flip: !sprite.blend.flip } }, x + 22, FLOOR - 5));
    alpha(o, 0.3, () => poly(o, [[x + 14, FLOOR - 5], [x + 18, FLOOR - 5], [x + 30, FLOOR - 41], [x + 26, FLOOR - 41]], "#ffffff"));
    o.restore();
  }
  function hillside(D) {
    const c = ["#84bb62", "#72ac56", "#a3a65a", "#dbe4e0"][ctx.season], y = (x) => FLOOR + 6 - (x - 30) * 0.13;
    poly(o, [[-30, y(-30)], [270, y(270)], [270, 126], [-30, 126]], c);
    line(o, -30, y(-30), 270, y(270), tone(c, 0.35)); line(o, -30, y(-30) + 1, 270, y(270) + 1, tone(c, 0.15));
    for (let k = 0; k < 24; k++) { const x = ((hash(k * 3) * 300 - D) % 300 + 300) % 300 - 30, q = y(x) + 5 + hash(k * 7) * 26; rect(o, x, q, 3, 1, tone(c, -0.16)); if (k % 4 === 0) rect(o, x + 2, q - 2, 1, 2, tone(c, -0.25)); }
  }
  // The coach runs the session on foot: whistle, a walk along the line, a word in the last rep, and
  // the first to react when the ratings land.
  function coachAt(t, cs) {
    if (t < SCENE.intro + 300) return 24;
    if (plan.act === "truck") return 66;
    if (travels || plan.set === "studio") return 22;
    const stops = [24, ...homes.map((x) => x - 20)], p = clamp((t - SCENE.intro - 300) / (WORK - 900)) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(p)), x = lerp(stops[k], stops[k + 1], ease((p - k) * 1.6));
    return t < SCENE.work ? x : lerp(stops.at(-1), 30, ease((t - SCENE.work) / 600));
  }
  let coachX = 24;
  function drawCoach(cast, t, now, cs, reveal, joy, D) {
    coachX = coachAt(t, cs);
    const moving = Math.abs(coachAt(t + 40, cs) - coachX) > 0.3, y = travels ? FLOOR - 13 : FLOOR - 7, back = coachAt(t + 40, cs) < coachX;
    let look = { pose: "folded", frame: Math.floor(now / 1100) % 6 === 0 ? 1 : 0 }, dy = 0;
    if (travels && t > SCENE.intro && t < SCENE.work + 300) look = plan.speed > 60 ? { pose: "run", frame: runFrame(D) } : { pose: "walk", frame: walkFrame(D) };
    else if (reveal) (look = { pose: joy ? "cheer" : "clap", frame: Math.floor(now / 220) % 2 }), (dy = star3 && t < SCENE.end ? -Math.abs(Math.sin(now / 140)) * 6 : 0);
    else if (moving) look = { pose: "walk", frame: walkFrame(coachX), flip: back };
    else if (t < SCENE.intro + 300) look = { pose: "wave", frame: Math.floor(now / 160) % 2 };
    else if (t > SCENE.work - repMs) look = { pose: "clap", frame: Math.floor(now / 130) % 2 };
    else if (Math.floor(now / 900) % 3 === 1) look = { pose: "point", frame: Math.floor(now / 200) % 2 };
    cast.push({ y, draw: () => { shadow(o, coachX, y + 1, 6); figure(o, { ...COACH, ...look }, coachX, y + dy); if (t > 160 && t < 520) for (let k = 0; k < 3; k++) rect(o, coachX + 9 + k * 4 + (t / 40) % 3, y - 17 - k, 2, 1, "#ffffff"); } });
  }
  function calls(t, cs, reveal) {
    const at = coachX + 2, y = (travels ? FLOOR - 13 : FLOOR - 7) - 42, lastRep = SCENE.work - repMs * (plan.reps > 2 ? 1 : 0.9);
    const say = (from, to, str) => t >= from && t < to && bubble(o, at, y, str, { pop: (t - from) / 90 });
    if (opts.chemistry && t > 1200 && t < 2300) return;
    say(120, 900, "TWEET!");
    say(SCENE.intro + 500, Math.min(lastRep - 60, SCENE.intro + 1700), CUES[opts.drill]);
    say(lastRep, SCENE.work - 60, LAST[opts.drill] || (travels ? "ALL THE WAY!" : "ONE MORE!"));
    if (reveal && t < SCENE.end + 2600) say(SCENE.reveal + 150, SCENE.end + 2600, star3 ? "WHAT A BOMB!" : opts.athletes.some((r) => r.quality === "great") ? "NOW THAT'S IT!" : "NICE WORK!");
  }
  // Reps across the top, each segment filling and catching light, with the last in club colours.
  function meter(t, c) {
    const w = 104, x = 68, y = 3, k = plan.reps, seg = (w - 4) / k, done = repsDone(0, t);
    rect(o, x, y, w, 13, "#14261e"); rect(o, x + 1, y, w - 2, 1, "#3d5a4c"); rect(o, x + 1, y + 12, w - 2, 1, "#0a1611");
    for (let q = 0; q < k; q++) {
      const p = clamp(done - q), sx = Math.round(x + 2 + q * seg), sw = Math.round(seg) - 1, col = q === k - 1 ? "#f08a3a" : ["#5fae5a", "#a8b84a", "#e2b04a", "#e89a3a"][Math.min(3, Math.floor((q / k) * 4))];
      rect(o, sx, y + 9, sw, 2, "#2c4238"); if (p > 0) { rect(o, sx, y + 9, Math.max(1, Math.round(sw * p)), 2, col); rect(o, sx, y + 9, Math.max(1, Math.round(sw * p)), 1, tone(col, 0.4)); if (p < 1) star(o, sx + Math.round(sw * p), y + 9, 1); }
    }
    const last = done > k - 1;
    text(o, t < SCENE.intro ? "GET SET" : `${plan.unit} ${Math.min(k, Math.floor(done) + 1)}/${k}`, SCENE_W / 2, y + 1, { color: last && Math.floor(t / 120) % 2 ? "#ffcf5a" : "#fff6dc", outline: null, align: "center" });
  }
  function scoreboard(t) {
    // Bars climb with every throw; the best rating of the day tops the board.
    const rows = opts.athletes.length, x = 160, y = 20, h = 9 + rows * 8, rank = { good: 0.62, great: 0.8, excellent: 1 };
    for (const s of [x + 8, x + 60]) rect(o, s, y + h, 3, 74 - y - h, "#4a545c");
    rect(o, x, y, 72, h, "#12241c"); rect(o, x, y, 72, 1, "#4a6a5a"); text(o, "THROW-OFF", x + 36, y + 1, { color: "#f2c94c", outline: null, align: "center" });
    opts.athletes.forEach((r, i) => { const v = clamp(repsDone(i, t) / plan.reps - 0.25) / 0.75 * rank[r.quality]; text(o, r.a.name.split(" ")[0].slice(0, 5), x + 2, y + 9 + i * 8, { color: "#e8f0e6", outline: null }); rect(o, x + 34, y + 11 + i * 8, 35, 4, "#274036"); rect(o, x + 34, y + 11 + i * 8, Math.round(35 * v), 4, t >= SCENE.reveal ? QUALITY_COLOR[r.quality] : "#8cc152"); });
  }
  function spotlight(x, ms, now) {
    const a = clamp(ms / 200);
    alpha(o, 0.34 * a, () => rect(o, -20, -10, SCENE_W + 40, SCENE_H + 20, "#141c3a"));
    // Slow rays turning behind the best of the session.
    for (let k = 0; k < 10; k++) { const w = (k / 10) * Math.PI * 2 + now / 2600, v = w + 0.17, R = 74 * a; alpha(o, 0.2, () => poly(o, [[x, FLOOR - 14], [x + Math.cos(w) * R, FLOOR - 14 + Math.sin(w) * R], [x + Math.cos(v) * R, FLOOR - 14 + Math.sin(v) * R]], "#ffe48a")); }
    alpha(o, 0.35 * a, () => ellipse(o, x, FLOOR + 1, 22, 5, "#fff2b0"));
  }
  function rating(r, x, rt, now, i) {
    if (rt < 0) return;
    const color = QUALITY_COLOR[r.quality], label = QUALITY_TEXT[r.quality], w = measure(label) + 8, drop = rt < 130 ? (1 - rt / 130) * 26 : 0, squash = rt >= 130 && rt < 200 ? 1 : 0, y = Math.round(FLOOR - 43 - drop + squash);
    // The stamp slams down on a plate, then the gains stack up over it one at a time.
    if (rt >= 130) dust(o, x, y + 8, rt - 130, { n: 9, spread: 26, c: color, life: 340 });
    if (r.quality === "excellent") for (let k = 0; k < 14; k++) { const p = (rt - 130) / 900; if (p > 0 && p < 1) { const a = (k / 14) * Math.PI * 2, d = 12 + p * 34 * (0.7 + hash(k) * 0.6); alpha(o, 1 - p, () => star(o, x + Math.cos(a) * d, FLOOR - 24 + Math.sin(a) * d * 0.8, k % 3 ? 1 : 2, ["#ffe48a", "#fff6dc", "#9fe0ff"][k % 3])); } }
    rect(o, x - w / 2, y - 1, w, 12, "#14261e"); rect(o, x - w / 2 + 1, y - 2, w - 2, 14, "#14261e"); rect(o, x - w / 2 + 1, y - 1, w - 2, 1, color); rect(o, x - w / 2 + 1, y + 10, w - 2, 1, color);
    text(o, label, x, y + 2, { color: r.quality === "excellent" && Math.floor(now / 140) % 2 ? "#fff6dc" : color, outline: null, align: "center" });
    let order = 0;
    r.gains.forEach((v, k) => {
      if (v <= 0.05) return;
      const gt = rt - 380 - order * 170, gy = FLOOR - 56 - order * 9; order++;
      if (gt < 0) return;
      const str = "+" + v.toFixed(1) + " " + STAT_SHORT[k], q = clamp(gt / 220), sw = measure(str) + 4, Y = Math.round(gy + (1 - q) * 9 - (q < 1 ? Math.sin(q * Math.PI) * 4 : 0));
      if (Y < 1) return;
      rect(o, x - sw / 2, Y - 1, sw, 9, "rgba(16,28,24,.78)"); rect(o, x - sw / 2, Y - 1, 1, 9, STAT_COLORS[k]);
      text(o, str, x + 0.5, Y, { color: gt < 160 ? "#ffffff" : tone(STAT_COLORS[k], 0.25), outline: null, align: "center" });
    });
    // Neighbours who both had a good day meet in the middle.
    const next = opts.athletes[i + 1];
    if (next && r.quality !== "good" && next.quality !== "good" && rt > 900 && rt < 1200) star(o, (x + ends[i + 1]) / 2, FLOOR - 26, 3 - Math.floor((rt - 900) / 110), "#fff6c8");
  }
  function confetti(ms, now) {
    if (ms < 0 || ms > 3600) return;
    for (let k = 0; k < 44; k++) { const y = (ms * (0.032 + hash(k) * 0.03)) - 10 - hash(k * 3) * 50, x = hash(k * 7) * SCENE_W + Math.sin(ms / 260 + k) * 7; if (y > 0 && y < 116) rect(o, x, y, Math.floor(now / 120 + k) % 2 ? 2 : 1, 2, [opts.colors.primary, opts.colors.secondary, "#fff6dc", "#e86a5a"][k % 4]); }
  }
  // Chemistry: sparks pass between the group mid-session, then its name pops up.
  function chemistry(t, working, cs) {
    if (!opts.chemistry || !working || t <= 1200) return;
    if (!chemShown) (chemShown = true), opts.onChemistry?.();
    for (let i = 0; i + 1 < homes.length; i++) for (let k = 0; k < 6; k++) { const p = frac((t + k * 160) / 960), x = lerp(homes[i], homes[i + 1], p); star(o, x, Math.min(cs[i].y, cs[i + 1].y) - 30 - Math.sin(p * Math.PI) * 9, k % 2, ["#ffd45a", "#f0a8e0", "#fff6dc"][k % 3]); }
    if (t > 2500) return;
    const pop = clamp((t - 1200) / 160), a = opts.chemistry.discovered ? "NEW CHEMISTRY!" : "CHEMISTRY!", b = opts.chemistry.name.toUpperCase(), w = Math.max(measure(a), measure(b)) + 12, y = 19 - (1 - pop) * 8;
    rect(o, SCENE_W / 2 - w / 2, y, w, 21, "#3a2148"); rect(o, SCENE_W / 2 - w / 2, y, w, 1, "#f0a8e0"); rect(o, SCENE_W / 2 - w / 2, y + 20, w, 1, "#f0a8e0");
    text(o, a, SCENE_W / 2, y + 3, { color: "#f0a8e0", outline: null, align: "center" }); text(o, b, SCENE_W / 2, y + 12, { color: "#fff6dc", outline: null, align: "center" });
  }
  // A drill that climbs a step gets its own stamp once the ratings land.
  function upgraded(t) {
    if (!opts.upgrade || t <= SCENE.reveal + 1100) return;
    const ut = t - SCENE.reveal - 1100, y = Math.round(SCENE_H - 23 + Math.max(0, 24 - ut / 8));
    rect(o, 16, y, SCENE_W - 32, 21, "#14261e"); rect(o, 16, y, SCENE_W - 32, 1, "#f2c94c"); rect(o, 16, y + 20, SCENE_W - 32, 1, "#f2c94c");
    alpha(o, 0.35, () => { const s = ((ut / 9) % 340) - 40; poly(o, [[clamp(16 + s, 16, 224), y + 1], [clamp(28 + s, 16, 224), y + 1], [clamp(20 + s, 16, 224), y + 20], [clamp(8 + s, 16, 224), y + 20]], "#fff6dc"); });
    text(o, "TRAINING UPGRADED!", SCENE_W / 2, y + 3, { color: Math.floor(ut / 200) % 2 ? "#f2c94c" : "#fff6dc", outline: null, align: "center" });
    text(o, opts.upgrade.toUpperCase(), SCENE_W / 2, y + 12, { color: "#fff6dc", outline: null, align: "center" });
  }

  function frame(now) {
    if (stopped) return;
    // rAF timestamps can trail performance.now() by a frame; never run time backwards.
    const t = Math.max(0, now - t0);
    draw(t, now);
    // One sound per landing, from whoever is furthest through the session.
    if (hit && t < SCENE.work) { const count = Math.floor(repsDone(0, t) - hit.hit + 1); if (count > beats) opts.onBeat?.(hit.sound); beats = Math.max(beats, count); }
    if (t >= SCENE.reveal && !revealed) {
      revealed = true;
      opts.onReveal?.();
    }
    raf = requestAnimationFrame(frame);
  }
  if (opts.reduced) {
    // Reduced motion: the finished picture, once, with nothing moving in it.
    draw(SCENE.end, SCENE.end);
    raf = requestAnimationFrame(() => stopped || opts.onReveal?.());
  } else raf = requestAnimationFrame(frame);
  return {
    skip() {
      const now = performance.now();
      if (!opts.reduced && now - t0 < SCENE.reveal) t0 = now - SCENE.reveal;
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
    },
  };
}
