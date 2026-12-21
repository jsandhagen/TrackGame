import { rect, px, poly, line, ellipse, hash, tone } from "./pixel.js";
import { text } from "./font.js";
import { figure, shadow, walkFrame } from "./sprites.js";
import { windowRects } from "./facility-scene.js";
import { SKINS, HAIRS, HELPER_LOOK, SHOPKEEPER } from "../game-content.js";

// The people and small goings-on at each club building. The buildings themselves are baked scenery
// (facility-scene.js); this is what moves around them, drawn live and sorted with everyone else on
// the map. Nothing here is saved or rolled: it is all a function of the clock and the plot, so it
// never touches the game's own randomness.
//
// Each building has staff who belong there, does something different at each level, and has callers
// walking in and out, more of them when the club is busy. People go indoors after dark and in the
// rain, when the windows come on instead.
const frac = (v) => v - Math.floor(v), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const fade = (g, a, paint) => { const was = g.globalAlpha; g.globalAlpha = was * clamp(a); paint(); g.globalAlpha = was; };
const STREETWEAR = ["#e07a5a", "#5a8ad0", "#f0c060", "#9a6ad0", "#4aa07a", "#e05a8a", "#f4efe2"];
const local = (seed, colors) => ({ look: { skin: SKINS[Math.floor(hash(seed + 1) * SKINS.length)], hair: HAIRS[Math.floor(hash(seed + 2) * HAIRS.length)], style: Math.floor(hash(seed + 3) * 6) }, shirt: hash(seed + 4) < 0.3 ? colors.primary : STREETWEAR[Math.floor(hash(seed + 5) * STREETWEAR.length)], collar: "#f4efe2" });
const STAFF = {
  secretary: { look: HELPER_LOOK, shirt: "#7a4a8a", collar: "#f4efe2", shorts: "#3a3246" },
  keeper: { look: { skin: "#c98a5e", hair: "#6a5a4a", style: 0 }, shirt: "#5a7a4a", collar: "#e8d8a0", shorts: "#6a5a40" },
  barista: { look: { skin: "#8a5a3c", hair: "#2a2028", style: 2 }, shirt: "#f4efe2", collar: "#2f3a34", shorts: "#2f3a34" },
  rudi: { look: SHOPKEEPER.look, shirt: SHOPKEEPER.colors.primary, collar: SHOPKEEPER.colors.secondary, shorts: SHOPKEEPER.apron },
  physio: { look: { skin: "#e2b08a", hair: "#a85a34", style: 4 }, shirt: "#eaf6f4", collar: "#4aa09a", shorts: "#eaf6f4" },
  smith: { look: { skin: "#d8a070", hair: "#3a2a20", style: 1 }, shirt: "#a8573a", collar: "#6a4a30", shorts: "#6a4a30" },
  scientist: { look: { skin: "#f0c6a0", hair: "#d8d8d8", style: 3 }, shirt: "#f7faf9", collar: "#5a9ac8", shorts: "#e4eaea" },
  scout: { look: { skin: "#b87a50", hair: "#4a3a2a", style: 0 }, shirt: "#a08a5a", collar: "#5a6a3a", shorts: "#5a5236" },
  coach: { look: { skin: "#d8a47a", hair: "#8a8a86", style: 1 }, shirt: "#3a5a7a", collar: "#f2c94c", shorts: "#33404a" },
};
const YARD = ["#4a545c", "#20262a"];

function person(g, who, x, y, pose, frame = 0, extra = {}) {
  shadow(g, x, y, 4);
  figure(g, { ...who, pose, frame, ...extra }, x, y);
}
export function umbrella(g, x, y, c) {
  rect(g, x, y - 31, 1, 16, "#4a4038");
  for (const [w, dy] of [[5, -33], [9, -32], [12, -31], [13, -30]]) rect(g, x - w, y + dy, w * 2 + 1, 1, dy === -33 ? tone(c, 0.35) : c);
  for (let k = -13; k <= 13; k += 2) if (((k + 13) / 2) % 4 < 2) px(g, x + k, y - 29, tone(c, -0.3));
}
// A person going from the street to the door, in for a while, and back out with what they came for.
function callers(m, now, env, out) {
  if (!m.door || env.hour > 21.5) return;
  const count = Math.min(2, 1 + (env.busy > 0.45 && m.L > 1 ? 1 : 0)), [ex, ey] = m.entry, [gx, gy] = m.gate, joint = gy - 3, street = gy + 9,
    path = [[gx, street], [gx, joint], [ex, joint], [ex, ey + 2]], legs = path.slice(1).map(([x, y], k) => Math.hypot(x - path[k][0], y - path[k][1])), total = legs.reduce((a, b) => a + b, 0), walk = total * 52;
  for (let k = 0; k < count; k++) {
    const period = 17000 - env.busy * 6000 + hash(m.index * 7 + k) * 5000, at = now + hash(m.index * 31 + k * 17) * period, n = Math.floor(at / period), t = at % period, leave = walk + 2600, seed = m.index * 101 + n * 13 + k * 7;
    let d, back = false;
    if (t < walk) d = (t / walk) * total;
    else if (t > leave && t < leave + walk) (d = (1 - (t - leave) / walk) * total), (back = true);
    const door = Math.abs(t - walk) < 380 || Math.abs(t - leave) < 380;
    if (door) out.push({ y: m.depth + 0.1, draw: (g) => openDoor(g, m, env) });
    if (d == null) continue;
    let rest = d, i = 0;
    while (i < legs.length - 1 && rest > legs[i]) rest -= legs[i++];
    const [ax, ay] = path[i], [bx, by] = path[i + 1], q = legs[i] ? rest / legs[i] : 0, x = lerp(ax, bx, q), y = lerp(ay, by, q), who = local(seed, env.colors), dir = (bx - ax) * (back ? -1 : 1);
    out.push({ y: Math.max(y, m.depth + 0.2), draw: (g) => fade(g, d < 7 ? d / 7 : 1, () => {
      person(g, who, x, y, "walk", walkFrame(back ? total - d : d), { flip: dir < 0 });
      if (env.wet) umbrella(g, x + 1, y, STREETWEAR[seed % 6]);
      else if (back) parcel(g, m.type, x + (dir < 0 ? -7 : 5), y, env.colors);
    }) });
  }
}
// What people carry out of each place.
function parcel(g, type, x, y, colors) {
  if (type === "cafe") { rect(g, x, y - 9, 3, 4, "#f4efe2"); rect(g, x, y - 10, 3, 1, "#7a4a30"); }
  else if (type === "shop") { rect(g, x - 1, y - 8, 5, 6, colors.primary); rect(g, x, y - 10, 3, 2, "#e8d8b8"); px(g, x + 1, y - 6, colors.secondary); }
  else if (type === "library") { rect(g, x - 1, y - 9, 4, 2, "#c8503a"); rect(g, x - 1, y - 7, 5, 2, "#5a8ad0"); }
  else if (type === "spa") { rect(g, x - 1, y - 9, 5, 3, "#ffffff"); rect(g, x - 1, y - 7, 5, 1, "#7ac0c8"); }
}
function openDoor(g, m, env) {
  const { x, w } = m.door, h = m.family === "civic" ? 11 : 10, y = m.main.y - (m.family === "civic" ? 1 : 0);
  rect(g, x, y - h, w, h, env.dark > 0.3 ? "#ffdf94" : "#4a3a34"); rect(g, x, y - h, w, 1, "#2a2420");
  rect(g, x + 1, y - h + 2, Math.max(1, w - 2), h - 3, env.dark > 0.3 ? "#fff0b8" : "#7a5a48");
  rect(g, x - 1, y - h, 1, h, "#e8dcc4");
}
// The roller door run up on a working day, with whatever goes on behind it.
function openBay(g, m, inside, glow = "#6a5444") {
  const x = m.door.roller, y = m.main.y;
  rect(g, x, y - 14, 18, 14, "#241f24"); rect(g, x + 1, y - 11, 16, 10, glow); rect(g, x + 1, y - 3, 16, 3, tone(glow, -0.35));
  rect(g, x, y - 14, 18, 3, "#89958f"); rect(g, x, y - 13, 18, 1, "#5d6763"); rect(g, x, y - 11, 18, 1, "#2f3437");
  inside(x + 1, y - 1);
}
// Someone small and far inside, as a silhouette: head, body, legs and lifted arms.
function silhouette(g, x, y, c = "#2a2230", arms = 0) {
  rect(g, x - 1, y - 9, 3, 3, c); rect(g, x - 1, y - 6, 3, 3, c); px(g, x - 1, y - 3, c); px(g, x + 1, y - 3, c); px(g, x - 1, y - 2, c); px(g, x + 1, y - 2, c);
  if (arms) { px(g, x - 2, y - 6 - arms, c); px(g, x + 2, y - 6 - arms, c); px(g, x - 2, y - 6, c); px(g, x + 2, y - 6, c); }
}
function spark(g, x, y, now, seed = 0, n = 7) {
  const ms = (now + seed * 137) % 900;
  if (ms > 420) return;
  for (let k = 0; k < n; k++) { const p = ms / 420, a = -Math.PI * (0.1 + hash(k + seed) * 0.8), d = p * (5 + hash(k * 3) * 7); px(g, x + Math.cos(a) * d, y + Math.sin(a) * d + p * p * 9, p < 0.4 ? "#fff6c8" : p < 0.75 ? "#ffb84a" : "#e06a3a"); }
}
function butterfly(g, x, y, now, k, c) {
  const t = now / 1000 + k * 7, bx = x + Math.sin(t * 0.7 + k) * 22 + Math.sin(t * 1.9) * 5, by = y + Math.sin(t * 1.3 + k * 2) * 8, open = Math.floor(now / 110 + k) % 2;
  px(g, bx, by, "#3a2a24"); rect(g, bx - (open ? 2 : 1), by - 1, open ? 2 : 1, 2, c); rect(g, bx + 1, by - 1, open ? 2 : 1, 2, tone(c, 0.2));
}
// A pigeon that pecks about, and now and then takes off and settles again.
function pigeon(g, x, y, now, k) {
  const cycle = frac(now / 9000 + hash(k) * 5), up = cycle > 0.82 ? Math.sin(((cycle - 0.82) / 0.18) * Math.PI) : 0, X = Math.round(x + Math.sin(now / 2600 + k * 2) * 5 + up * 9), Y = Math.round(y - up * 24), peck = !up && Math.floor(now / 260 + k * 3) % 4 === 0;
  if (!up) rect(g, X - 1, y + 1, 4, 1, "rgba(26,32,66,.25)");
  rect(g, X - 1, Y - 2, 4, 2, k % 3 ? "#8a94a4" : "#e8e8ec"); rect(g, X + 2, Y - 3 + (peck ? 2 : 0), 2, 1, "#5a6a7e"); px(g, X - 2, Y - 2, "#5a6474");
  if (up) rect(g, X - 1, Y - 3 - (Math.floor(now / 90) % 2) * 2, 3, 1, "#b4bcc8"); else px(g, X, Y, "#e08a6a");
}
const steam = (g, x, y, now, k = 0, h = 10) => { for (let n = 0; n < 2; n++) { const p = frac(now / 1700 + n / 2 + k * 0.3); fade(g, 0.7 * (1 - p), () => rect(g, x + Math.sin(now / 340 + n * 2 + k) * 1.5, y - p * h, 1, 2, "#ffffff")); } };
// A steady walk back and forth between two points with a pause to do something at each end.
function shift(now, a, b, { walk = 2600, stay = 3200, seed = 0 } = {}) {
  const t = (now + seed * 991) % ((walk + stay) * 2), d = Math.hypot(b[0] - a[0], b[1] - a[1]), out = t < walk + stay, q = t - (out ? 0 : walk + stay), [p, r] = out ? [a, b] : [b, a], k = clamp(q / walk);
  return { x: lerp(p[0], r[0], k), y: lerp(p[1], r[1], k), moving: k < 1, frame: walkFrame(k * d), flip: r[0] < p[0], at: k < 1 ? null : out ? 1 : 0, ms: q - walk };
}

// Each type's own life. `add(y, draw)` puts something on the map at that depth; `always` pieces run
// day and night, the rest only while people are out.
const LIFE = {
  club(m, now, env, add) {
    const c = shift(now, [m.entry[0] + 26, m.b + 13], [m.entry[0] - 20, m.b + 13], { walk: 5200, stay: 1800, seed: m.index });
    if (env.out) add(c.y, (g) => { person(g, STAFF.keeper, c.x, c.y, "sweep", Math.floor(now / 300) % 2, { flip: c.flip }); for (let k = 0; k < 3; k++) { const p = frac(now / 600 + k / 3); fade(g, 1 - p, () => px(g, c.x + (c.flip ? -1 : 1) * (9 + p * 7), c.y - Math.sin(p * Math.PI) * 4 + k - 1, ["#a0b050", "#c8783a", "#efe4cc", "#ffffff"][env.season])); } });
    if (m.L >= 2 && env.out) { const x = m.x + 82, y = m.b + 9, t = (now + 4000) % 12000; if (t < 7000) add(y, (g) => { fade(g, Math.min(t / 300, (7000 - t) / 300), () => person(g, STAFF.secretary, x, y, t % 2400 < 1500 ? "point" : "study", Math.floor(now / 260) % 2)); if (t % 2400 < 1500) rect(g, m.x + 89, m.b - 4 - (Math.floor(t / 2400) % 2), 3, 3, "#fff6e0"); }); }
  },
  library(m, now, env, add) {
    const { main } = m;
    if (env.out) add(m.b + 9, (g) => { const x = main.x + main.w + 8, y = m.b + 9; person(g, local(m.index * 9 + Math.floor(now / 60000), env.colors), x, y - 1, "sit", 0, { face: Math.floor(now / 1300) % 5 ? undefined : "happy" }); rect(g, x + 1, y - 8, 4, 3, "#c8503a"); rect(g, x + 5, y - 8, 4, 3, "#b0402e"); rect(g, x + 2, y - 8, 3, 2, "#fffaf0"); rect(g, x + 5, y - 8, 3, 2, "#f0e8d4"); const p = (now / 2600) % 1; if (p < 0.12) line(g, x + 5, y - 8, x + 7 - p * 36, y - 10, "#ffffff"); });
    // The library cat has the run of the forecourt.
    if (m.L >= 2) { const c = shift(now, [main.x + 6, m.b + 9], [main.x + 22, m.b + 9], { walk: 3400, stay: 6000, seed: 3 }); add(c.y, (g) => cat(g, c, now, "#d8883a")); }
  },
  cafe(m, now, env, add) {
    const { b, x } = m, tables = m.L >= 2 ? [b - 8, b + 2] : [b - 3];
    if (env.out) tables.forEach((cy, k) => {
      const sitting = Math.floor(now / 42000 + k * 0.5 + hash(m.index) * 3);
      for (const [n, sx] of [[0, x + 75], [1, x + 93]]) if (hash(sitting * 7 + k * 3 + n) < 0.45 + env.busy * 0.6) add(cy + 0.2 + n * 0.01, (g) => person(g, local(sitting * 11 + k * 5 + n + m.index, env.colors), sx, cy, "sit", 0, { flip: n === 1, face: Math.floor(now / 900 + n * 2 + k) % 3 === 0 ? "happy" : undefined }));
      add(cy + 0.4, (g) => { rect(g, x + 83, cy - 4, 2, 5, "#79674e"); ellipse(g, x + 84, cy - 5, 6, 2, "#e6d8b8"); rect(g, x + 79, cy - 6, 9, 1, "#fff6e0"); for (const sx of [80, 86]) { rect(g, x + sx, cy - 8, 2, 2, "#ffffff"); steam(g, x + sx, cy - 9, now, sx, 6); } });
    });
    if (env.out) { const w = shift(now, [m.entry[0] + 6, b + 10], [x + 68, b + 8], { walk: 3600, stay: 1500, seed: 1 }); add(w.y, (g) => person(g, STAFF.barista, w.x, w.y, w.moving ? (w.flip ? "walk" : "serve") : w.at ? "point" : "idle", w.moving ? w.frame : 0, { flip: w.flip })); }
    if (m.L >= 3 && env.dark > 0.1) add(b + 6, (g) => { for (let k = 0; k < 8; k++) if (Math.floor(now / 700 + k) % 6) fade(g, env.dark, () => rect(g, x + 71 + k * 4, b - 19 + (k % 2), 3, 3, ["#ffe08a", "#ffb0a0", "#a8e8d0"][k % 3])); });
  },
  shop(m, now, env, add) {
    const { main } = m, stock = [main.x + main.w + 6, m.b + 10], w = shift(now, [m.entry[0] + 8, m.b + 10], stock, { walk: 5000, stay: 1700, seed: 2 });
    if (env.out) add(w.y, (g) => { person(g, STAFF.rudi, w.x, w.y, w.moving ? (w.flip ? "haul" : "walk") : w.at ? "pickup" : "wave", w.moving ? w.frame : Math.floor(now / 260) % 2, { flip: w.flip }); if (w.moving && w.flip) { rect(g, w.x - 5, w.y - 13, 9, 8, "#c89a5a"); rect(g, w.x - 5, w.y - 13, 9, 1, "#e8c48a"); rect(g, w.x - 1, w.y - 13, 1, 8, "#a77d4c"); } });
    if (m.L >= 2 && env.out && env.busy > 0.2) add(m.b + 9.5, (g) => person(g, local(m.index + Math.floor(now / 30000) * 5, env.colors), m.x + 102, m.b + 10, Math.floor(now / 1500) % 3 ? "point" : "cheer", Math.floor(now / 300) % 2, { flip: true }));
    if (m.L >= 3) add(m.depth + 0.1, (g) => { const p = frac(now / 5200), sx = main.x + Math.round(main.w / 2) + 6; if (p < 0.14) { const y = main.y - main.h - 26 + p * 70; line(g, sx - 6, y + 4, sx + 6, y - 2, "#ffffff"); } });
  },
  gym(m, now, env, add) {
    const { main, L } = m;
    if (env.open) add(m.depth + 0.1, (g) => openBay(g, m, (x, y) => {
      // A lifter against the lit wall, and a second from level 2.
      for (let k = 0; k < Math.min(2, L); k++) { const up = Math.floor(now / 620 + k * 1.4) % 2, cx = x + (L > 1 ? 4 + k * 8 : 8); silhouette(g, cx, y, "#33262c", up ? 4 : 1); const by = y - (up ? 11 : 6); rect(g, cx - 4, by, 9, 1, "#33262c"); rect(g, cx - 5, by - 1, 1, 3, env.colors.primary); rect(g, cx + 5, by - 1, 1, 3, env.colors.primary); }
    }, "#d89a5e"));
    if (L >= 2 && env.out && env.lifters < 3) { const t = (now / 900) % 1, x = m.x + 84, y = m.b + 9; add(y, (g) => { person(g, local(m.index * 3 + 40, env.colors), x, y, "slam", t < 0.45 ? 0 : 1); const by = t < 0.45 ? y - 28 : t < 0.6 ? lerp(y - 28, y - 2, (t - 0.45) / 0.15) : y - 2 - Math.sin(((t - 0.6) / 0.4) * Math.PI) * 9; ellipse(g, x + (t < 0.45 ? 0 : 7), by, 3, 3, "#8a4a2e"); px(g, x - 1 + (t < 0.45 ? 0 : 7), by - 2, "#d8a070"); if (t > 0.6 && t < 0.8) for (const s of [-1, 1]) rect(g, x + 7 + s * (4 + (t - 0.6) * 30), y, 2, 1, "#e8dcc0"); }); }
    if (L >= 3 && env.out && !env.lifters) add(m.b + 8, (g) => person(g, STAFF.coach, main.x + 44, m.b + 8, Math.floor(now / 2400) % 3 === 0 ? "clap" : "folded", Math.floor(now / 220) % 2));
  },
  workshop(m, now, env, add) {
    const { main, L } = m;
    if (env.open) add(m.depth + 0.1, (g) => openBay(g, m, (x, y) => { const hot = Math.floor(now / 190) % 3; rect(g, x + 10, y - 5, 5, 4, "#3a2a24"); rect(g, x + 11, y - 4, 3, 2, ["#ff8a3a", "#ffb84a", "#ffd86a"][hot]); silhouette(g, x + 4, y, "#2a1e20", Math.floor(now / 300) % 2 ? 3 : 0); spark(g, x + 9, y - 6, now, 5, 5); }, "#8a4a34"));
    if (env.out) {
      // A smith at the bench, the iron ringing on every second blow.
      const x = L >= 3 ? m.x + 5 : main.x + main.w - 20, y = m.b + 10, down = Math.floor(now / 450) % 2;
      add(y, (g) => { person(g, STAFF.smith, x, y, "hammering", down); if (L < 3) { rect(g, x + 8, y - 5, 6, 5, "#6a5038"); rect(g, x + 7, y - 7, 8, 2, "#8a969c"); } spark(g, x + 11, y - 9, now - 450, 0, 6); });
      if (L >= 2) { const w = shift(now, [main.x + 34, m.b + 11], [m.x + 84, m.b + 11], { walk: 4200, stay: 1400, seed: 4 }); add(w.y, (g) => { person(g, local(77 + m.index, env.colors), w.x, w.y, w.moving && w.flip ? "haul" : w.moving ? "walk" : "pickup", w.frame, { flip: w.flip }); if (w.moving && w.flip) { rect(g, w.x - 12, w.y - 14, 24, 2, "#d8b080"); rect(g, w.x - 12, w.y - 12, 24, 1, "#a07a48"); } }); }
    }
  },
  indoor(m, now, env, add) {
    if (env.open) add(m.depth + 0.1, (g) => openBay(g, m, (x, y) => { const t = frac(now / 1900); silhouette(g, x + 4, y, "#24303a", t > 0.4 && t < 0.7 ? 3 : 0); if (t > 0.45 && t < 0.75) px(g, x + 6 + (t - 0.45) * 30, y - 9 - Math.sin(((t - 0.45) / 0.3) * Math.PI) * 2, "#ffffff"); const hit = t > 0.75 && t < 0.95 ? 1 : 0; for (let k = 0; k < 9; k += 2) px(g, x + 15 + (k > 2 && k < 7 ? hit : 0), y - k - 1, "#e8f4f4"); }, "#7fa8a0"));
    if (env.out) { const x = m.main.x + 40, y = m.b + 10, f = [0, 1, 2, 1][Math.floor(now / 900) % 4]; add(y, (g) => person(g, local(m.index + 21, env.colors), x, y, "stretch", f)); if (m.L >= 3) add(y - 1, (g) => person(g, STAFF.coach, x + 18, y - 1, "point", Math.floor(now / 260) % 2, { flip: true })); }
  },
  testing(m, now, env, add) {
    const { main, L } = m, cycle = (now % 4200) / 4200;
    if (env.open) add(m.depth + 0.1, (g) => openBay(g, m, (x, y) => { rect(g, x + 1, y - 9, 6, 5, "#12262a"); for (let k = 0; k < 6; k++) px(g, x + 1 + k, y - 6 + Math.round(Math.sin((k + now / 90) / 1.4) * 2), "#7cf0c0"); silhouette(g, x + 11, y, "#24383a", Math.floor(now / 700) % 3 === 0 ? 2 : 0); }, "#8fb8b0"));
    if (env.out) add(m.b + 9, (g) => person(g, STAFF.scientist, main.x + main.w - 8, m.b + 9, "study", Math.floor(now / 900) % 2));
    // At the top level a launch is clocked every few seconds.
    if (L >= 3 && env.out) add(m.b + 9.5, (g) => { const x = m.x + 68, y = m.b + 10; if (cycle > 0.35 && cycle < 0.6) { const q = (cycle - 0.35) / 0.25; rect(g, x + 12 + q * 30, y - 10 - Math.sin(q * Math.PI) * 9, 2, 2, "#3a3e46"); line(g, x + 14, y - 10, x + 14 + q * 24, y - 10 - Math.sin(q * Math.PI) * 6, "rgba(255,106,90,.7)"); } if (cycle > 0.55 && cycle < 0.95) { rect(g, x + 2, y - 31, 19, 10, "#14261e"); text(g, String(12 + Math.floor(hash(Math.floor(now / 4200)) * 16)), x + 12, y - 30, { color: "#7cf0c0", outline: null, align: "center" }); } });
  },
  lab(m, now, env, add) {
    const { main, L } = m, w = windowRects(m);
    // Something is always bubbling in one of the windows, and drifting out of the vents.
    if (w.length) add(m.depth + 0.1, (g) => { const v = w[0], c = ["#7cf0a0", "#c08af0", "#6ad0f0"][Math.floor(now / 5000) % 3]; fade(g, 0.55 + 0.25 * Math.sin(now / 240), () => rect(g, v.x + 1, v.y + 1, v.w - 2, v.h - 2, c)); for (let k = 0; k < 3; k++) px(g, v.x + 1 + k * 2, v.y + v.h - 2 - Math.floor(frac(now / 800 + k / 3) * (v.h - 2)), "#ffffff"); });
    add(m.depth + 0.12, (g) => { for (let k = 0; k < 4; k++) { const p = frac(now / 2600 + k / 4); fade(g, 0.55 * (1 - p), () => ellipse(g, main.x + 9 + (k % 2) * 6 + p * 5, main.y - main.h - 12 - p * 13, 1 + Math.round(p * 2), 1 + Math.round(p), k % 2 ? "#bfe8cc" : "#dcd0f0")); } });
    if (env.out) { const s = shift(now, [m.entry[0] + 8, m.b + 10], [main.x + main.w + 2, m.b + 10], { walk: 4200, stay: 4200, seed: 6 }); add(s.y, (g) => { person(g, STAFF.scientist, s.x, s.y, s.moving ? "walk" : "study", s.moving ? s.frame : Math.floor(now / 800) % 2, { flip: s.flip }); if (s.at) { rect(g, s.x + 6, s.y - 14, 3, 4, "#c8f0e0"); rect(g, s.x + 6, s.y - 12, 3, 2, "#6ae0a0"); steam(g, s.x + 7, s.y - 15, now, 2, 8); } }); }
    // The dome opens for the stars.
    if (L >= 3 && env.dark > 0.3) add(m.depth + 0.14, (g) => { const x = main.x + main.w - 14, y = main.y - main.h - 14; rect(g, x - 1, y, 3, 5, "#20304a"); fade(g, 0.16 * env.dark, () => poly(g, [[x, y + 2], [x + 2, y + 2], [x + 22, y - 34], [x + 8, y - 38]], "#bfe0ff")); });
  },
  institute(m, now, env, add) {
    const { main, L } = m;
    // Behind the glass someone is always on the treadmill, wired up, with a scanner passing.
    if (env.hour < 22) add(m.depth + 0.1, (g) => {
      const y = main.y - 14, stride = Math.floor(now / 130) % 2;
      for (let k = 0; k < Math.min(2, L); k++) { const x = main.x + 11 + k * 40; rect(g, x - 4, y - 9, 10, 10, env.dark > 0.2 ? "#ffe6a0" : "#b8dce4"); rect(g, x, y - 8, 2, 2, "#26343e"); rect(g, x - 1, y - 6, 3, 3, env.colors.primary); px(g, x - 1 - stride, y - 2, "#26343e"); px(g, x + 1 + stride, y - 2, "#26343e"); px(g, x - 1, y - 3, "#26343e"); px(g, x + 1, y - 3, "#26343e"); rect(g, x - 3, y - 1, 8, 1, "#4a5a64"); rect(g, x + 4, y - 6, 1, 5, "#4a5a64"); }
      const sx = main.x + 3 + frac(now / 5200) * (main.w - 7); fade(g, 0.4, () => rect(g, sx, main.y - main.h + 5, 2, main.h - 12, "#9ffff0"));
    });
    if (L >= 3) add(m.depth + 0.12, (g) => { const on = Math.floor(now / 500) % 4, x = main.x + main.w - 5, y = main.y - main.h - 17; for (let k = 0; k < on; k++) fade(g, 0.8 - k * 0.2, () => { px(g, x + 2 + k * 2, y - 2 - k * 2, "#ffffff"); px(g, x + 3 + k * 2, y - k * 2, "#ffffff"); px(g, x + k * 2, y - 3 - k * 2, "#ffffff"); }); });
    if (env.out) { const s = shift(now, [m.entry[0] - 8, m.b + 10], [m.entry[0] - 30, m.b + 10], { walk: 3000, stay: 5200, seed: 8 }); add(s.y, (g) => person(g, STAFF.scientist, s.x, s.y, s.moving ? "walk" : "study", s.moving ? s.frame : Math.floor(now / 700) % 2, { flip: s.flip })); }
  },
  dorm(m, now, env, add) {
    const { main, L } = m;
    // Residents: stretching out front in the morning, home to a flickering television at night.
    if (env.out) { const x = main.x + 13, y = m.b + 11; add(y, (g) => person(g, local(m.index + 63, env.colors), x, y, env.hour < 12 ? "stretch" : "jump", env.hour < 12 ? [0, 1, 2, 1][Math.floor(now / 1000) % 4] : Math.floor(now / 260) % 2)); if (L >= 3) add(y - 2, (g) => { person(g, local(m.index + 64, env.colors), m.x + 80, y - 2, "sit", 0); steam(g, m.x + 86, y - 10, now, 1, 6); }); }
    if (env.dark > 0.3) add(m.depth + 0.15, (g) => { const v = windowRects(m)[1]; if (v) rect(g, v.x + 1, v.y + 1, v.w - 2, v.h - 1, ["#7ab8f0", "#a8d8ff", "#5a90d0", "#c8b0f0"][Math.floor(now / 170 + hash(Math.floor(now / 400)) * 3) % 4]); });
  },
  scout(m, now, env, add) {
    const { main, L } = m;
    if (env.out) { const s = shift(now, [main.x + main.w + 2, m.b + 11], [m.entry[0] - 16, m.b + 11], { walk: 4200, stay: 4600, seed: 5 }); add(s.y, (g) => { person(g, STAFF.scout, s.x, s.y, s.moving ? "walk" : s.at ? "point" : "folded", s.moving ? s.frame : Math.floor(now / 320) % 2, { flip: s.flip }); if (!s.moving && !s.at) { rect(g, s.x + 1, s.y - 17, 5, 2, "#2a2e34"); px(g, s.x + 6, s.y - 17, Math.floor(now / 400) % 3 ? "#9fd0e0" : "#ffffff"); } }); }
    if (L >= 2) add(m.depth + 0.1, (g) => { const x = main.x + main.w - 10, y = main.y - main.h - 25, n = Math.floor(now / 380) % 5; for (let k = 0; k < Math.min(3, n); k++) for (const d of [-1, 1]) fade(g, 0.8 - k * 0.2, () => rect(g, x + d * (3 + k * 2), y - 1 - k, 1, 3 + k * 2, "#f4f8ee")); });
    if (L >= 3) add(m.depth + 0.12, (g) => { const v = m.blocks.find((q) => q.h > 30); if (v && Math.floor(now / 2600) % 3 === 0) { const x = v.x + 3 + Math.floor((now % 2600) / 450), y = v.y - v.h + 9; rect(g, x, y, 3, 1, "#ffffff"); px(g, x + 1, y - 1, "#ffffff"); px(g, x + 1, y + 1, "#ffffff"); } });
  },
  lodge(m, now, env, add) {
    const d = m.door, rock = Math.round(Math.sin(now / 700));
    if (env.out) {
      add(m.b + 4, (g) => person(g, STAFF.coach, d.x - 13 + rock, m.b + 5, "sit", 0));
      // Two heads over a clipboard, one drawing the throw in the air.
      if (m.L >= 2) add(m.b + 5, (g) => person(g, local(m.index + 31, env.colors), d.x + d.w + 12, m.b + 6, Math.floor(now / 1900) % 2 ? "point" : "study", Math.floor(now / 300) % 2, { flip: true }));
      if (m.L >= 3) add(m.b + 11, (g) => { const u = frac(now / 3400), f = u < 0.3 ? 0 : u < 0.45 ? 1 : u < 0.55 ? 2 : 3; person(g, local(m.index + 32, env.colors), m.x + 92, m.b + 11, "throw", f, { event: "discus", released: true, flip: true }); });
    }
  },
  spa(m, now, env, add) {
    const { x, b, L } = m;
    if (env.out || env.hour < 21) add(m.depth + 0.1, (g) => {
      // A bather doing lengths, ripples opening behind.
      const p = frac(now / 9000), sx = x + 76 + (p < 0.5 ? p * 2 : 2 - p * 2) * 15, sy = b - 7, dir = p < 0.5 ? 1 : -1, arm = Math.floor(now / 320) % 2, who = local(m.index + 5, env.colors).look;
      for (let k = 1; k < 4; k++) rect(g, sx - dir * (3 + k * 3), sy + (k % 2), 2, 1, "#e6fbff");
      rect(g, sx - 1, sy - 3, 4, 3, who.skin); rect(g, sx - 1, sy - 4, 4, 2, who.hair); rect(g, sx - 2, sy, 6, 1, "#e6fbff"); if (arm) rect(g, sx + dir * 4, sy - 3, 1, 3, who.skin);
      for (let k = 0; k < 4; k++) if ((Math.floor(now / 300) + k * 3) % 6 < 2) rect(g, x + 73 + k * 6, b - 12 + (k % 3) * 2, 3, 1, "#f2ffff");
      if (env.season === 3 || env.dark > 0.3) for (let k = 0; k < 4; k++) steam(g, x + 74 + k * 6, b - 11, now, k, 16);
    });
    if (L >= 2 && env.out && env.season !== 3) [[x + 70, 0], [x + 84, 1]].forEach(([lx, k]) => add(b + 6 + k * 0.01, (g) => {
      // Stretched out on the loungers with a hat over the eyes.
      const who = local(m.index * 3 + k + 9, env.colors), y = b + 2; rect(g, lx + 3, y, 6, 2, who.shirt); rect(g, lx + 8, y, 4, 2, who.look.skin); rect(g, lx, y - 3, 3, 3, who.look.skin); rect(g, lx - 1, y - 4, 5, 1, "#e8d090"); rect(g, lx, y - 5, 3, 1, "#d0b470");
      const p = frac(now / 3200 + k / 2); if (k === 0) fade(g, 1 - p, () => text(g, "Z", lx + 5 + p * 5, y - 11 - p * 9, { color: "#ffffff" }));
    }));
    if (env.out) { const s = shift(now, [m.entry[0] + 8, b + 12], [x + 64, b + 12], { walk: 3000, stay: 2600, seed: 7 }); add(s.y, (g) => { person(g, STAFF.physio, s.x, s.y, s.moving ? "walk" : "clap", s.moving ? s.frame : Math.floor(now / 400) % 2, { flip: s.flip }); if (s.moving && !s.flip) { rect(g, s.x + 3, s.y - 13, 7, 4, "#ffffff"); rect(g, s.x + 3, s.y - 11, 7, 1, "#7ac0c8"); } }); }
  },
  garden(m, now, env, add) {
    const { x, b, L } = m;
    if (env.season === 3) { add(b + 2, (g) => { const sx = x + 64, y = b + 3; rect(g, sx - 7, y, 14, 1, "rgba(26,32,66,.25)"); ellipse(g, sx, y - 5, 6, 5, "#f7fafc"); ellipse(g, sx, y - 13, 4, 4, "#ffffff"); rect(g, sx - 5, y - 10, 10, 2, env.colors.primary); rect(g, sx + 3, y - 9, 2, 5, env.colors.primary); px(g, sx - 1, y - 14, "#2a2420"); px(g, sx + 2, y - 14, "#2a2420"); rect(g, sx + 1, y - 13, 3, 1, "#f08a3a"); rect(g, sx - 3, y - 18, 6, 2, "#33373d"); rect(g, sx - 4, y - 16, 8, 1, "#33373d"); line(g, sx + 5, y - 7, sx + 10, y - 11, "#6a4a30"); }); const h = Math.abs(Math.sin(now / 300)) * 2, rx = x + 74 + Math.sin(now / 1900) * 9; add(b + 4, (g) => { rect(g, rx, b + 1 - h, 3, 3, "#8a6a4a"); rect(g, rx + 1, b + 2 - h, 2, 1, "#e0503a"); px(g, rx + 3, b + 1 - h, "#e2b04a"); }); return; }
    if (env.out) {
      // The gardener works along the beds with the can.
      const s = shift(now, [x + 34, b + 2], [x + 72, b - 5], { walk: 2800, stay: 4200, seed: m.index }); add(s.y, (g) => { person(g, STAFF.keeper, s.x, s.y, s.moving ? "walk" : "water", s.moving ? s.frame : 0, { flip: s.flip }); if (!s.moving) for (let k = 0; k < 5; k++) { const p = frac(now / 480 + k / 5); px(g, s.x + (s.flip ? -1 : 1) * (12 + p * 5 + (k % 2)), s.y - 8 + p * 8, "#a8e0ff"); } });
      if (L >= 2) add(b + 4.5, (g) => person(g, local(m.index + 14, env.colors), x + 30, b + 4, "sit", 0, { face: "happy" }));
    }
    if (env.season < 2 && !env.wet && env.dark < 0.4) add(b + 6, (g) => { for (let k = 0; k < 1 + L; k++) butterfly(g, x + 34 + k * 16, b - 16, now, k + m.index, ["#f6d04c", "#f4a0c0", "#a8c8ff", "#ffffff"][k % 4]); });
    if (env.dark > 0.4 && env.season < 3) add(b + 6, (g) => { for (let k = 0; k < 4 + L * 2; k++) { const a = Math.sin(now / 700 + k * 2.1); if (a > 0) fade(g, a, () => rect(g, x + 18 + hash(k + m.index) * 76 + Math.sin(now / 1500 + k) * 6, b - 26 + hash(k * 3) * 26 + Math.cos(now / 1300 + k) * 4, 2, 1, "#e8ff8a")); } });
  },
  fountain(m, now, env, add) {
    const { x, b, L } = m, frozen = env.season === 3;
    add(m.depth + 0.1, (g) => {
      // Level 2 adds a ring of jets inward, level 3 a tall plume; all of them lit after dark.
      const lit = env.dark > 0.3 ? ["#ffd0f0", "#a8e8ff", "#fff0a8"][Math.floor(now / 1600) % 3] : "#e6fbff";
      if (!frozen) {
        if (L >= 2) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.3, ox = x + 52 + Math.cos(a) * 18, oy = b - 12 + Math.sin(a) * 5; for (let n = 0; n < 5; n++) { const p = frac(now / 760 + n / 5 + k * 0.13); px(g, ox + (x + 52 - ox) * p * 0.7, oy - Math.sin(p * Math.PI) * 11, lit); } }
        if (L >= 3) for (let n = 0; n < 14; n++) { const p = frac(now / 640 + n / 14), up = p < 0.5; px(g, x + 52 + (up ? 0 : (n % 2 ? 1 : -1) * (p - 0.5) * 9), b - 27 - Math.sin(p * Math.PI) * 24, lit); px(g, x + 53, b - 27 - Math.sin(p * Math.PI) * 24, "#ffffff"); }
        for (let k = 0; k < 6; k++) if ((Math.floor(now / 240) + k * 5) % 7 < 3) rect(g, x + 36 + k * 6, b - 11 + (k % 3) * 2, 3, 1, "#d8f6fb");
      } else for (let k = 0; k < 7; k++) rect(g, x + 48 + k * 1.4, b - 20 + (k % 3), 1, 3 + (k % 3), "#e8f6ff");
    });
    if (env.out) { for (let k = 0; k < 2 + L; k++) add(b + 5 + k * 0.01, (g) => pigeon(g, x + 20 + k * 17, b + 5 + (k % 2) * 2, now, k + m.index)); const t = (now + m.index * 700) % 15000; if (t < 9000) add(b + 7, (g) => fade(g, Math.min(t / 400, (9000 - t) / 400), () => { person(g, local(Math.floor((now + m.index * 700) / 15000) + 70, env.colors), x + 86, b + 6, t > 3000 && t < 3600 ? "point" : t < 3000 ? "folded" : "cheer", Math.floor(now / 260) % 2, { flip: true }); if (t > 3300 && t < 4100) { const p = (t - 3300) / 800; rect(g, x + 78 - p * 18, b - 8 - Math.sin(p * Math.PI) * 16 + p * 1, 2, 2, "#ffd84a"); } })); }
  },
  statue(m, now, env, add) {
    const { x, b } = m;
    if (!env.out) return;
    for (let k = 0; k < 4; k++) add(b + 6 + k * 0.01, (g) => pigeon(g, x + 22 + k * 19, b + 6 + (k % 2) * 2, now, k + 9));
    // One bird has claimed the head.
    add(m.depth + 0.2, (g) => { const h = Math.floor(now / 700) % 4 === 0 ? 1 : 0; rect(g, x + 52, b - 47, 4, 2, "#8a94a4"); rect(g, x + 55, b - 48 + h, 2, 1, "#5a6a7e"); });
    const t = now % 8000; add(b + 9, (g) => { person(g, local(Math.floor(now / 24000) + 90, env.colors), x + 86, b + 9, "study", 0, { flip: true }); if (t < 130) { fade(g, 0.75, () => ellipse(g, x + 80, b - 5, 9, 9, "#ffffff")); } });
  },
};
function cat(g, c, now, coat) {
  const x = Math.round(c.x), y = Math.round(c.y), f = c.flip ? -1 : 1, s = (dx, dy, w, h, col) => rect(g, f > 0 ? x + dx : x - dx - w + 1, y + dy, w, h, col);
  rect(g, x - 5, y + 1, 11, 1, "rgba(26,32,66,.25)");
  if (c.moving) { const st = Math.floor(now / 160) % 2; s(-4, -5, 8, 3, coat); s(3, -8, 4, 4, coat); s(3, -9, 1, 1, coat); s(6, -9, 1, 1, coat); s(-4 + st, -2, 1, 3, tone(coat, -0.2)); s(3 - st, -2, 1, 3, tone(coat, -0.2)); s(-6, -9, 1, 5, coat); s(-2, -5, 1, 2, tone(coat, -0.25)); s(1, -5, 1, 2, tone(coat, -0.25)); }
  else { const tail = Math.round(Math.sin(now / 500)); s(-3, -6, 6, 7, coat); s(-2, -10, 5, 5, coat); s(-2, -11, 1, 1, coat); s(2, -11, 1, 1, coat); s(1, -8, 1, 1, "#2a2420"); s(-1, -8, 1, 1, "#2a2420"); s(-6, -1 - Math.max(0, tail), 4, 1, coat); s(-2, -3, 1, 2, tone(coat, -0.25)); }
}

// After dark the windows come on one by one, somebody crosses behind one now and then, and the last
// go out around midnight. Painted under the people in front of them.
function nightWindows(m, now, env, out) {
  if (env.dark < 0.12 || !m.main) return;
  out.push({ y: m.depth + 0.05, draw: (g) => {
    windowRects(m).forEach((v, k) => {
      const h = hash(v.x * 7 + v.row * 31 + m.index), on = v.lit || (env.dark > 0.12 + h * 0.5 && hash(k * 13 + m.index + Math.floor(now / 16000 + h * 9)) < 0.72);
      if (!on) return;
      fade(g, clamp(env.dark * 2), () => { rect(g, v.x, v.y, v.w, v.h, "#ffc860"); rect(g, v.x + 1, v.y + 1, v.w - 2, v.h - 2, "#ffe9a4"); });
      // A shadow on the blind.
      const p = frac(now / 7000 + h * 5); if (p < 0.3 && v.h > 4) { const sx = v.x + (p / 0.3) * (v.w - 1); rect(g, sx, v.y + v.h - 5, 2, 2, "#8a5a34"); rect(g, clamp(sx - 1, v.x, v.x + v.w - 3), v.y + v.h - 3, 3, 3, "#8a5a34"); }
      if (v.w > 5) { rect(g, v.x + Math.floor(v.w / 2), v.y, 1, v.h, "#a07a4a"); if (v.h > 5) rect(g, v.x, v.y + Math.floor(v.h / 2), v.w, 1, "#a07a4a"); }
    });
    // Light spills out over the step.
    if (m.door) fade(g, env.dark * 0.35, () => poly(g, [[m.door.x, m.b + 3], [m.door.x + m.door.w, m.b + 3], [m.door.x + m.door.w + 6, m.b + 13], [m.door.x - 6, m.b + 13]], "#ffe09a"));
  } });
}

// Everything alive at one building right now, as { y, draw(g) } for the map's depth order.
// env: { colors, season, weather, hour, dark (0–1), busy (0–1), calm, lifters }.
export function facilityLife(m, now, env) {
  const out = [], wet = env.weather === "rain", e = { ...env, wet, open: env.hour < 20.5, out: env.hour < 20 && !wet, lifters: env.lifters || 0 };
  // Reduce motion keeps the people and holds them still.
  if (env.calm) now = 1000 + m.index * 37;
  nightWindows(m, now, e, out);
  LIFE[m.type]?.(m, now, e, (y, draw) => out.push({ y: Math.max(y, m.depth + 0.05), draw }));
  if (!env.calm) callers(m, now, e, out);
  return out;
}
export const LIVELY = Object.keys(LIFE);

// ── Building work ───────────────────────────────────────────────────────
// A new building or level goes up behind sheeting with a crew on the job; then the sheet drops.
export const WORKS_MS = 2600;
export function buildingWorks(g, m, ms, colors) {
  const blocks = m.blocks.length ? m.blocks : [{ x: m.x + 16, y: m.b, w: 74, h: 22, d: 20, gable: 0 }],
    x0 = Math.min(...blocks.map((b) => b.x)) - 4, x1 = Math.max(...blocks.map((b) => b.x + b.w + Math.round(b.d * 0.4))) + 4, top = Math.min(...blocks.map((b) => b.y - b.h - Math.round(b.d * 0.5) - (b.gable || 4))) - 3, bottom = m.b + 2,
    p = ms / WORKS_MS, drop = clamp((p - 0.6) / 0.16), edge = Math.round(lerp(top, bottom, drop * drop)), gone = clamp((p - 0.76) / 0.12);
  if (p >= 1) return;
  if (drop < 1) {
    const c = colors.primary, flap = Math.sin(ms / 90);
    rect(g, x0, edge, x1 - x0, bottom - edge, c);
    for (let x = x0; x < x1; x += 9) { rect(g, x + Math.round(flap * 0.6), edge, 1, bottom - edge, tone(c, -0.2)); rect(g, x + 3, edge, 2, bottom - edge, tone(c, 0.12)); }
    rect(g, x0, edge, x1 - x0, 1, tone(c, 0.4));
  }
  // Scaffold poles and boards in front, coming away once the sheet is down.
  fade(g, 1 - gone, () => { for (let x = x0; x <= x1; x += Math.max(14, Math.round((x1 - x0) / 5))) { rect(g, x, top - 3, 1, bottom - top + 5, "#c8ced0"); px(g, x, top - 3, "#ffffff"); } for (let y = bottom - 13; y > top; y -= 14) { rect(g, x0 - 2, y, x1 - x0 + 4, 2, "#c89a5e"); rect(g, x0 - 2, y, x1 - x0 + 4, 1, "#e8c48a"); } });
  if (drop < 0.1) { const x = Math.round((x0 + x1) / 2), y = Math.round((top + bottom) / 2); rect(g, x - 16, y - 5, 32, 11, tone(colors.secondary, -0.35)); rect(g, x - 15, y - 4, 30, 9, colors.secondary); text(g, "CLUB", x, y - 2, { color: colors.primary, outline: null, align: "center" }); }
  const crew = [[x0 + 13, bottom + 4], [x1 - 15, bottom + 6]];
  crew.forEach(([x, y], k) => { const hard = { look: { skin: k ? "#c98a5e" : "#8a5a3c", hair: "#f2c94c", style: 0 }, shirt: "#f08a3a", collar: "#fff2a0", shorts: "#3a4a5a" }; person(g, hard, x, y - (p > 0.76 ? Math.abs(Math.sin(ms / 120 + k)) * 4 : 0), p > 0.76 ? "cheer" : "hammering", Math.floor(ms / 150 + k) % 2, { flip: k === 1 }); if (p < 0.6) spark(g, x + (k ? -10 : 10), y - 9, ms * 2, k, 6); });
  // Dust rolls out along the foot while they work and all at once when the sheet lands.
  for (let k = 0; k < 12; k++) { const q = p < 0.7 ? frac(ms / 520 + k / 12) : clamp((p - 0.72) / 0.28); fade(g, (1 - q) * 0.8, () => ellipse(g, lerp(x0, x1, k / 11) + (k - 5.5) * q * 3, bottom + 2 - q * 6 - hash(k) * 3, 2 + Math.round(q * 3), 1 + Math.round(q * 2), "#efe6d2")); }
}
