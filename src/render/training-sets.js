import { canvas, rect, px, poly, line, ellipse, hash, mix, tone } from "./pixel.js";
import { text } from "./font.js";
import { tree, pine, bush } from "./buildings.js";
import { figure } from "./sprites.js";

// Where coached sessions happen. Each set is a stack of layers painted once, wide enough to wrap,
// and slid past each other as the camera moves; whatever lives there (people training behind,
// clouds, light, machines) is drawn over them every frame. The club's own buildings decide how well
// equipped a set is, and the calendar decides what is outside the window.
export const SCENE_W = 240,
  SCENE_H = 120,
  FLOOR = 102;

const GRASS = ["#84bb62", "#72ac56", "#a3a65a", "#dbe4e0"];
export const SKIES = {
  clear: ["#7fc4ea", "#d6f0f4"], cloudy: ["#a9bccb", "#dfe7ea"], rain: ["#7d90a4", "#bccad2"], snow: ["#b4c6d8", "#eef3f6"],
  windy: ["#93c1da", "#dcebee"], heat: ["#86c0dc", "#fbe6bc"], dawn: ["#7a8fc4", "#ffd9a0"],
};
const wrap = (v, w = SCENE_W) => ((v % w) + w) % w;

// A layer drawn with its left edge at -off, repeated so there is never a seam at the frame's edge.
function slide(g, img, off) {
  const x = -Math.round(wrap(off, img.width));
  g.drawImage(img, x, 0);
  if (x + img.width < SCENE_W) g.drawImage(img, x + img.width, 0);
}
function layer(paint, w = SCENE_W) {
  const c = canvas(w, SCENE_H);
  paint(c.getContext("2d"), w);
  return c;
}
// Paint something near the right edge twice so it carries on over the seam.
const seamless = (w, x, paint) => { paint(x); if (x > w - 40) paint(x - w); if (x < 40) paint(x + w); };

// ── Outdoors ────────────────────────────────────────────────────────────
function skyLayer(kind, bottom = 62) {
  const [top, low] = SKIES[kind] || SKIES.clear;
  return layer((g) => {
    const bands = 9, h = Math.ceil(bottom / bands);
    for (let b = 0; b < bands; b++) {
      const c = mix(top, low, b / (bands - 1));
      rect(g, 0, b * h, SCENE_W, h, c);
      // A dithered row softens each step without a gradient.
      if (b) for (let x = b % 2; x < SCENE_W; x += 2) px(g, x, b * h - 1, c);
    }
  });
}
function cloud(g, x, y, s, c = "#ffffff", under = "#d4e4ee") {
  ellipse(g, x, y + 1, 11 * s, 4 * s, under);
  ellipse(g, x, y, 11 * s, 3 * s, c);
  ellipse(g, x - 4 * s, y - 2 * s, 5 * s, 3 * s, c);
  ellipse(g, x + 3 * s, y - 3 * s, 6 * s, 4 * s, c);
}
function hillLayer(season, dawn) {
  const far = dawn ? "#a99bbd" : ["#9cc5b4", "#8fbdb0", "#b9b29a", "#cfdbe2"][season], mid = dawn ? "#7f8f94" : ["#79ab74", "#6da06a", "#a39b62", "#bccbcf"][season];
  return layer((g, w) => {
    const ridge = (x, a, b, seed) => a + Math.sin((x / w) * Math.PI * 2 + seed) * b + Math.sin((x / w) * Math.PI * 6 + seed * 2) * b * 0.4;
    for (let x = 0; x < w; x++) {
      const y = Math.round(ridge(x, 45, 6, 1));
      rect(g, x, y, 1, 70 - y, far); px(g, x, y, tone(far, 0.22));
    }
    for (let x = 0; x < w; x++) {
      const y = Math.round(ridge(x, 53, 4, 4));
      rect(g, x, y, 1, 70 - y, mid); px(g, x, y, tone(mid, 0.18));
      if (hash(x * 3) > 0.7) rect(g, x, y + 3 + Math.floor(hash(x) * 6), 3, 1, tone(mid, -0.12));
    }
  });
}
// The home stand seen across the field: it grows with the real one, from a hedge to a full roof.
function standLayer(ctx) {
  const { colors, season } = ctx, level = ctx.stands || 0, hedge = ["#5d944c", "#4f8445", "#8b7a3c", "#c4d0c8"][season];
  return layer((g, w) => {
    for (let x = 0; x < w; x += 20) seamless(w, x + hash(x) * 8, (tx) => (hash(x + 5) > 0.55 ? pine : tree)(g, tx, 66, 0.72 + hash(x * 3) * 0.25, season, x + 3));
    if (level) {
      const x0 = level === 1 ? 66 : level === 2 ? 40 : 8, x1 = level === 1 ? 176 : level === 2 ? 202 : w - 6, rows = level === 1 ? 3 : level === 2 ? 5 : 6, top = 66 - rows * 4;
      rect(g, x0 - 2, top - 1, x1 - x0 + 4, 68 - top, "#5c666c");
      for (let r = 0; r < rows; r++) {
        const y = top + r * 4;
        rect(g, x0, y, x1 - x0, 3, level === 1 ? "#a9b1b4" : r % 2 ? tone(colors.primary, 0.12) : colors.primary);
        rect(g, x0, y, x1 - x0, 1, level === 1 ? "#cfd5d6" : tone(colors.primary, 0.3));
        for (let x = x0 + 14; x < x1; x += 28) rect(g, x, y, 2, 4, "#d8d6c8");
      }
      if (level > 1) {
        // A cantilevered roof with a lit front edge and the shadow it throws on the back rows.
        rect(g, x0, top, x1 - x0, 3, "rgba(26,32,66,.4)");
        rect(g, x0 - 4, top - 7, x1 - x0 + 8, 5, "#e6e9e6"); rect(g, x0 - 4, top - 7, x1 - x0 + 8, 1, "#ffffff"); rect(g, x0 - 4, top - 3, x1 - x0 + 8, 2, colors.primary);
        for (let x = x0 + 6; x < x1; x += 32) rect(g, x, top - 2, 1, 66 - top, "#8b979c");
      }
    }
    rect(g, 0, 62, w, 6, hedge); rect(g, 0, 62, w, 1, tone(hedge, 0.25));
    for (let x = 0; x < w; x += 5) rect(g, x, 64 + (x % 3), 3, 1, tone(hedge, -0.18));
    // A rail with the club's boards along it.
    rect(g, 0, 66, w, 5, "#e8e4d6"); rect(g, 0, 70, w, 1, "#8d8a80");
    for (let x = 0, k = 0; x < w; x += 40, k++) { rect(g, x + 1, 66, 38, 4, k % 3 === 0 ? colors.primary : k % 3 === 1 ? "#f4efe2" : colors.secondary); for (let q = 0; q < 5; q++) rect(g, x + 7 + q * 5, 67, 3, 2, k % 3 === 1 ? colors.primary : "#f7f1de"); }
  });
}
// The people in it. They bob while they watch and jump when the ratings come in.
function watchers(g, ctx, off, t, joy) {
  const level = ctx.stands || 0;
  if (!level) return;
  const x0 = level === 1 ? 66 : level === 2 ? 40 : 8, x1 = level === 1 ? 176 : level === 2 ? 202 : 234, rows = level === 1 ? 3 : level === 2 ? 5 : 6, top = 66 - rows * 4;
  for (let r = level > 1 ? 1 : 0; r < rows; r++) for (let x = x0 + 3, k = 0; x < x1 - 3; x += 5, k++) {
    const h = hash(r * 97 + k * 13 + 5);
    if (h > 0.2 + level * 0.09) continue;
    const hop = joy ? Math.abs(Math.sin(t / 110 + h * 30)) * 2 : Math.sin(t / 420 + h * 60) > 0.8 ? 1 : 0, sx = wrap(x - off + 20, SCENE_W) - 20, y = top + r * 4 - Math.round(hop);
    if (sx < -4) continue;
    rect(g, sx, y, 3, 3, h < 0.16 ? ctx.colors.primary : ["#e07a5a", "#5a8ad0", "#f0c060", "#f4efe2", "#9a6ad0"][Math.floor(h * 97) % 5]);
    rect(g, sx, y - 2, 2, 2, ["#f0c6a0", "#c98a5e", "#8a5a3c", "#e2b08a"][Math.floor(h * 191) % 4]);
    if (joy && h < 0.2) { px(g, sx - 1, y - 2, "#f0c6a0"); px(g, sx + 3, y - 3, "#f0c6a0"); }
  }
}
function turf(g, w, season, y0 = 70, seed = 0) {
  const c = GRASS[season];
  rect(g, 0, y0, w, SCENE_H - y0, c);
  // Mowing bands lean away with the ground, wider toward the camera.
  for (let k = 0; k < w / 40; k++) for (const s of [0, w]) poly(g, [[k * 40 + 10 - s, y0], [k * 40 + 30 - s, y0], [k * 40 + 20 - s, SCENE_H], [k * 40 - s, SCENE_H]], season === 3 ? "#e8eeec" : tone(c, 0.1));
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(hash(i * 3 + seed) * w), y = y0 + 3 + Math.floor(hash(i * 7 + seed) * (SCENE_H - y0 - 4));
    rect(g, x, y, 2, 1, tone(c, -0.14)); px(g, x + 1, y - 1, tone(c, 0.22));
    if (season < 2 && i % 9 === 0) px(g, x + 3, y - 1, ["#fff6dc", "#f6d04c", "#f0a0b4"][(i / 9) % 3]);
    if (season === 2 && i % 6 === 0) rect(g, x + 3, y, 2, 1, ["#c8783a", "#e0a040", "#a85a34"][(i / 6) % 3]);
  }
}
function trackLayer(ctx) {
  const c = ctx.trackColor || "#c0584a";
  return layer((g, w) => {
    turf(g, w, ctx.season, 70);
    rect(g, 0, 79, w, 34, c);
    for (let i = 0; i < 150; i++) rect(g, Math.floor(hash(i * 5) * w), 80 + Math.floor(hash(i * 11) * 32), 2 + (i % 3), 1, tone(c, i % 2 ? 0.1 : -0.1));
    for (const [y, h] of [[79, 1], [89, 1], [100, 1], [112, 2]]) rect(g, 0, y, w, h, "#fff6e8");
    rect(g, 0, 114, w, 1, "rgba(26,32,66,.25)");
    // Lane marks every 10 m and a board on the infield counting them down the straight.
    for (let x = 30, k = 1; x < w; x += 80, k++) {
      for (const y of [80, 90, 101]) rect(g, x, y, 1, 4, "#fff6e8");
      rect(g, x + 14, 71, 16, 7, "#f4efe2"); rect(g, x + 14, 71, 16, 1, "#ffffff"); rect(g, x + 14, 77, 16, 1, "#8d8a80"); text(g, String(k * 10), x + 22, 71, { color: "#2f4e46", outline: null, align: "center" });
      poly(g, [[x - 14, 78], [x - 8, 78], [x - 11, 71]], "#f08a3a"); rect(g, x - 13, 75, 4, 1, "#fff2d0"); rect(g, x - 15, 78, 8, 1, "#c8601e");
    }
  });
}
function fieldLayer(ctx) {
  return layer((g, w) => {
    turf(g, w, ctx.season, 70, 5);
    const chalk = ctx.season === 3 ? "#9fb0b4" : "#f6f6ea";
    // The sector opens out from the circles, crossed by distance arcs with their boards.
    line(g, 60, 98, 239, 73, chalk); line(g, 100, 108, 239, 104, chalk);
    for (const [x, m] of [[150, 20], [192, 40], [226, 60]]) {
      const y0 = Math.round(98 - ((x - 60) / 179) * 25), y1 = Math.round(108 - ((x - 100) / 139) * 4);
      for (let y = y0; y < y1; y += 2) px(g, x + Math.round(Math.sin(((y - y0) / (y1 - y0)) * Math.PI) * 5), y, chalk);
      rect(g, x - 1, y0 - 9, 1, 9, "#6a7074"); rect(g, x - 7, y0 - 13, 13, 8, ctx.colors.primary); rect(g, x - 7, y0 - 13, 13, 1, tone(ctx.colors.primary, 0.3));
      text(g, String(m), x - 0.5, y0 - 13, { color: "#fff6dc", outline: null, align: "center" });
    }
  });
}
// A quiet corner at dawn: a lake, big trees and long grass.
function lawnLayers(ctx) {
  const c = GRASS[ctx.season], water = ctx.season === 3 ? "#dcebf2" : "#8fb6d0";
  return {
    water: layer((g, w) => {
      rect(g, 0, 58, w, 14, water); rect(g, 0, 58, w, 1, tone(water, 0.5));
      for (let i = 0; i < 26; i++) rect(g, Math.floor(hash(i * 3) * w), 60 + Math.floor(hash(i * 5) * 10), 5 + (i % 5), 1, tone(water, i % 2 ? 0.35 : -0.12));
    }),
    ground: layer((g, w) => {
      turf(g, w, ctx.season, 74, 9);
      const bank = tone(c, -0.12);
      for (let x = 0; x < w; x++) rect(g, x, 72 + Math.round(Math.sin((x / w) * Math.PI * 4)), 1, 4, bank);
      if (ctx.season !== 3) for (let x = 2; x < w; x += 7) { const h = 4 + Math.floor(hash(x) * 5); rect(g, x, 73 - h, 1, h, "#5d8a48"); if (hash(x + 1) > 0.6) rect(g, x, 72 - h, 1, 3, "#8a6040"); }
    }),
    trees: layer((g, w) => { for (const [x, s] of [[10, 1.5], [226, 1.35]]) seamless(w, x, (tx) => tree(g, tx, 82, s, ctx.season, x)); bush(g, 206, 84, ctx.season); bush(g, 30, 85, ctx.season); }),
  };
}

// ── Indoors ─────────────────────────────────────────────────────────────
function brickwork(g, w, h, c) {
  rect(g, 0, 0, w, h, c);
  for (let y = 0, r = 0; y < h; y += 5, r++) {
    rect(g, 0, y + 4, w, 1, tone(c, -0.16));
    for (let x = r % 2 ? 0 : 6; x < w; x += 12) {
      rect(g, x, y, 1, 4, tone(c, -0.13));
      const n = hash(x * 5 + r * 31);
      if (n > 0.72) rect(g, x + 1, y, 11, 4, tone(c, n > 0.88 ? -0.09 : 0.08));
    }
  }
}
function floorboards(g, w, y0, c) {
  rect(g, 0, y0, w, SCENE_H - y0, c);
  for (let y = y0, r = 0, h = 3; y < SCENE_H; y += h, h++, r++) {
    rect(g, 0, y, w, 1, tone(c, -0.18)); rect(g, 0, y + 1, w, 1, tone(c, 0.08));
    for (let x = (r % 2) * 30; x < w; x += 60) rect(g, x, y, 1, h, tone(c, -0.2));
  }
}
// A weights room that fills up with the Strength Room's level.
function gymLayers(ctx) {
  const { colors } = ctx, L = Math.min(3, ctx.gymLevel || 1);
  return {
    room: layer((g, w) => {
      brickwork(g, w, 74, "#c07a56");
      rect(g, 0, 62, w, 12, tone(colors.primary, -0.12)); rect(g, 0, 61, w, 1, colors.secondary); rect(g, 0, 72, w, 2, "#5a4636");
      // Steel beams and high windows with today's weather in them.
      rect(g, 0, 0, w, 4, "#4c585e"); rect(g, 0, 3, w, 1, "#7d8b90"); for (let x = 0; x < w; x += 8) line(g, x, 2, x + 4, 0, "#6a787e");
      const [st, sl] = SKIES[ctx.sky] || SKIES.clear;
      for (const x of [16, 178]) {
        rect(g, x - 1, 8, 46, 18, "#3f4a50"); rect(g, x, 9, 44, 16, st); rect(g, x, 17, 44, 8, sl);
        for (let k = 0; k < 4; k++) ellipse(g, x + 6 + k * 11, 26, 6, 4 + (k % 2), ctx.season === 3 ? "#cfdbe2" : "#6d9c62");
        for (let k = 11; k < 44; k += 11) rect(g, x + k, 9, 1, 16, "#3f4a50"); rect(g, x, 16, 44, 1, "#3f4a50"); rect(g, x - 1, 25, 46, 2, "#d9c7a8");
      }
      // The club's banner, a clock and a board of the session's sets.
      rect(g, 82, 24, 76, 17, colors.primary); rect(g, 82, 24, 76, 1, tone(colors.primary, 0.3)); rect(g, 82, 39, 76, 2, colors.secondary); for (const x of [82, 152]) poly(g, [[x, 41], [x + 6, 41], [x + 3, 45]], colors.primary);
      text(g, L >= 3 ? "HEAVY HOUSE" : L === 2 ? "LIFT HEAVY" : "TRAIN HARD", 120, 28, { color: "#fff6dc", align: "center" });
      rect(g, 8, 34, 30, 20, "#8a6a4a"); rect(g, 9, 35, 28, 18, "#f6f3e8"); for (let k = 0; k < 4; k++) { rect(g, 11, 38 + k * 4, 7, 1, "#4a7ab0"); rect(g, 20, 38 + k * 4, 6 + ((k * 5) % 9), 1, k === 2 ? "#d0503a" : "#8a8a84"); }
    }),
    kit: layer((g, w) => {
      floorboards(g, w, 74, "#a9794d");
      const steel = "#5a6670", dark = "#33393f";
      const squatRack = (x) => {
        for (const p of [x, x + 24]) { rect(g, p, 38, 3, 42, steel); rect(g, p, 38, 1, 42, tone(steel, 0.35)); rect(g, p - 3, 79, 9, 2, dark); for (let y = 42; y < 74; y += 4) px(g, p + 1, y, dark); }
        rect(g, x, 37, 27, 2, colors.primary); rect(g, x - 8, 50, 43, 1, "#d5dadc");
        for (const [p, h, c] of [[x - 7, 13, colors.primary], [x - 9, 9, "#2f3338"], [x + 32, 13, colors.primary], [x + 34, 9, "#2f3338"]]) { rect(g, p, 50 - Math.floor(h / 2), 2, h, c); rect(g, p, 50 - Math.floor(h / 2), 1, h, tone(c, 0.3)); }
      };
      squatRack(52);
      if (L >= 2) squatRack(162);
      // Dumbbells on their rack, bumper plates on the tree, a mirror, more at each level.
      for (let r = 0; r < Math.min(3, L + 1); r++) { rect(g, 98, 54 + r * 8, 46, 2, "#7b868c"); rect(g, 98, 54 + r * 8, 46, 1, "#aeb8bc"); for (let k = 0; k < 6; k++) { const x = 100 + k * 7 + (r % 2); rect(g, x, 51 + r * 8, 2, 3, dark); rect(g, x + 3, 51 + r * 8, 2, 3, dark); px(g, x + 2, 52 + r * 8, "#c8ced0"); px(g, x, 51 + r * 8, "#6a7278"); } }
      for (const x of [97, 144]) rect(g, x, 50, 2, 30, steel);
      if (L >= 3) { rect(g, 204, 34, 30, 40, "#8fa6ae"); rect(g, 205, 35, 28, 38, "#c4dbe2"); for (let k = 0; k < 3; k++) line(g, 208 + k * 8, 70, 218 + k * 8, 40, "#e6f4f6"); }
      else { for (const [k, c] of [[0, "#c8503a"], [1, "#4a7ab0"], [2, "#e2b04a"]]) { ellipse(g, 212 + k * 7, 72, 6, 6, tone(c, -0.3)); ellipse(g, 211 + k * 7, 72, 6, 6, c); ellipse(g, 211 + k * 7, 72, 2, 2, "#e8e8e2"); } }
      for (let k = 0; k < 4; k++) { const x = 14 + k * 8; ellipse(g, x, 78, 3, 3, dark); rect(g, x - 2, 73, 4, 1, dark); px(g, x - 1, 76, ["#e2b04a", "#c8503a", "#5a8ad0", "#8cc152"][k]); }
    }),
  };
}
function hallLayers(ctx) {
  const { colors } = ctx, L = Math.max(1, Math.min(3, ctx.indoor || 1));
  return {
    room: layer((g, w) => {
      const wall = "#b9ccd2";
      rect(g, 0, 0, w, 80, wall); for (let x = 0; x < w; x += 6) { rect(g, x, 0, 1, 80, tone(wall, -0.1)); rect(g, x + 1, 0, 1, 80, tone(wall, 0.18)); }
      // Curved trusses hold the roof; daylight comes through a strip of glazing under it.
      rect(g, 0, 0, w, 9, "#6d858f");
      const [, sl] = SKIES[ctx.sky] || SKIES.clear;
      for (let x = 0; x < w; x += 24) { rect(g, x + 2, 16, 20, 10, sl); rect(g, x + 2, 16, 20, 1, "#5f7680"); rect(g, x + 12, 16, 1, 10, "#7b929c"); px(g, x + 5, 18, "#ffffff"); px(g, x + 6, 19, "#ffffff"); }
      for (let x = 0; x < w; x += 60) { rect(g, x, 8, 3, 72, "#5f7680"); rect(g, x, 8, 1, 72, "#9db2ba"); }
      for (let x = 0; x < w; x += 12) { line(g, x, 9, x + 6, 14, "#7b929c"); line(g, x + 6, 14, x + 12, 9, "#7b929c"); } rect(g, 0, 14, w, 1, "#5f7680");
      for (let k = 0; k < L; k++) { const x = 18 + k * 60; rect(g, x, 30, 22, 26, colors.primary); rect(g, x, 30, 22, 1, tone(colors.primary, 0.35)); rect(g, x, 40, 22, 4, colors.secondary); ellipse(g, x + 11, 36, 3, 3, "#fff6dc"); poly(g, [[x, 56], [x + 22, 56], [x + 11, 61]], colors.primary); }
      rect(g, 0, 70, w, 9, tone(colors.primary, 0.05)); rect(g, 0, 70, w, 1, "#f4efe2"); rect(g, 0, 78, w, 2, "#51646b");
    }),
    floor: layer((g, w) => {
      const f = "#6f9a86";
      rect(g, 0, 80, w, 40, f); for (let i = 0; i < 90; i++) rect(g, Math.floor(hash(i * 3) * w), 82 + Math.floor(hash(i * 7) * 36), 3, 1, tone(f, i % 2 ? 0.1 : -0.08));
      rect(g, 0, 80, w, 1, tone(f, -0.3)); rect(g, 0, 90, w, 1, "#e8ead8"); rect(g, 0, 114, w, 1, "#e8ead8");
    }),
  };
}
function labLayers(ctx) {
  const { colors } = ctx, L = Math.max(1, Math.min(3, ctx.testing || 1));
  return {
    room: layer((g, w) => {
      const wall = "#d3e0de";
      rect(g, 0, 0, w, 80, wall); for (let x = 0; x < w; x += 40) { rect(g, x, 0, 1, 80, tone(wall, -0.12)); rect(g, x + 1, 0, 1, 80, "#ecf4f2"); }
      for (let x = 10; x < w; x += 56) { rect(g, x, 4, 34, 3, "#ffffff"); rect(g, x, 7, 34, 1, "#a9b9b8"); }
      rect(g, 0, 66, w, 14, "#9fb6b3"); rect(g, 0, 66, w, 1, "#c6d6d4"); rect(g, 0, 78, w, 2, "#5f7674");
      // Implements hung on the wall in order: discs, shots, hammers and a rack of javelins.
      for (let k = 0; k < 4 + L; k++) { const x = 86 + k * 11; ellipse(g, x, 22, 4, 4, tone(["#c8a050", "#a86a4a", "#4a7ab0", "#6a6e78"][k % 4], -0.25)); ellipse(g, x, 21, 4, 4, ["#d8b060", "#c07a56", "#5a8ad0", "#8a8e98"][k % 4]); ellipse(g, x, 21, 1, 1, "#f4efe2"); }
      for (let k = 0; k < 4; k++) { line(g, 88, 34 + k * 4, 88 + 60 + k * 3, 33 + k * 4, k % 2 ? "#e8e0c8" : "#f0a050"); rect(g, 114, 33 + k * 4, 5, 1, "#b0503a"); }
      for (const x of [96, 138]) rect(g, x, 30, 2, 20, "#7a5a3a");
      rect(g, 196, 20, 34, 40, "#7a8f8d"); rect(g, 197, 21, 32, 38, "#c0d0ce"); for (let r = 0; r < 4; r++) { rect(g, 197, 29 + r * 9, 32, 1, "#7a8f8d"); for (let k = 0; k < 4; k++) ellipse(g, 201 + k * 8, 26 + r * 9, 2 + (r > 1 ? 1 : 0), 2 + (r > 1 ? 1 : 0), ["#5a5e68", "#8a8e98", "#c8a050"][(r + k) % 3]); }
      rect(g, 60, 56, 20, 5, colors.primary); text(g, "LAB " + L, 70, 55, { color: "#fff6dc", outline: null, align: "center" });
    }),
    floor: layer((g, w) => {
      const f = "#8ca39f";
      rect(g, 0, 80, w, 40, f); rect(g, 0, 80, w, 1, tone(f, -0.35));
      for (let y = 84, h = 6; y < SCENE_H; y += h, h += 2) rect(g, 0, y, w, 1, tone(f, -0.12));
      for (let x = 0; x < w; x += 24) line(g, x + 8, 81, x, SCENE_H, tone(f, -0.12));
      rect(g, 0, 88, w, 2, "#f2c94c"); for (let x = 0; x < w; x += 10) rect(g, x, 88, 5, 2, "#3a4644");
    }),
  };
}
function studioLayer(ctx) {
  const { colors } = ctx;
  return layer((g, w) => {
    const c = "#2d3146";
    rect(g, 0, 0, w, 84, c);
    // Acoustic panels, a shelf of trophies and film cans, and a carpet.
    for (let x = 0; x < w; x += 20) for (let y = 4; y < 74; y += 20) { rect(g, x + 1, y, 18, 18, tone(c, ((x + y) / 20) % 2 ? 0.05 : -0.08)); rect(g, x + 1, y, 18, 1, tone(c, 0.13)); }
    rect(g, 0, 78, w, 6, "#1f2233"); rect(g, 0, 78, w, 1, "#4a4f6a");
    rect(g, 8, 34, 46, 2, "#8a6a4a"); rect(g, 8, 52, 46, 2, "#8a6a4a");
    for (let k = 0; k < 5; k++) { const x = 11 + k * 9; rect(g, x, 27, 4, 5, k % 2 ? "#c8ced4" : "#f2c94c"); rect(g, x + 1, 32, 2, 2, "#8a7030"); rect(g, x, 44, 6, 8, [colors.primary, "#5a8ad0", colors.secondary, "#c8705a", "#e8e0cc"][k]); rect(g, x, 44, 1, 8, "#ffffff40"); }
    const f = "#453c58";
    rect(g, 0, 84, w, 36, f); for (let y = 86; y < 120; y += 4) for (let x = (y % 8) * 2; x < w; x += 16) rect(g, x, y, 5, 1, tone(f, 0.09));
  });
}

// ── Living details ──────────────────────────────────────────────────────
function birds(g, t, off) {
  for (let k = 0; k < 4; k++) {
    const x = wrap(t * 0.012 + k * 9 + (k % 2) * 3 - off * 0.2, 300) - 20, y = 16 + ((k * 5) % 9) + Math.sin(t / 700 + k) * 2, up = Math.floor(t / 160 + k) % 2;
    rect(g, x, y, 1, 1, "#3f4a5a"); rect(g, x - 2, y - (up ? 1 : 0), 2, 1, "#3f4a5a"); rect(g, x + 1, y - (up ? 1 : 0), 2, 1, "#3f4a5a");
  }
}
function clouds(g, kind, t, off) {
  const thick = kind === "rain" || kind === "cloudy" || kind === "snow", fast = kind === "windy" ? 0.02 : 0.005;
  for (let k = 0; k < (thick ? 6 : 3); k++) {
    const x = wrap(hash(k + 3) * 300 + t * fast * (1 + (k % 2) * 0.5) - off * 0.12, 300) - 30;
    cloud(g, Math.round(x), 11 + ((k * 13) % 22), 1 + (k % 2), kind === "rain" ? "#9fb0be" : kind === "dawn" ? "#ffe9cf" : "#ffffff", kind === "rain" ? "#8598a8" : kind === "dawn" ? "#e8b8a4" : "#d4e4ee");
  }
}
// Rain, snow and blown leaves in front of an outdoor scene.
export function weatherOver(g, kind, t, off = 0, season = 1) {
  if (kind === "rain") for (let k = 0; k < 60; k++) { const fall = (t * 0.32 + hash(k) * 400) % 130, x = wrap(hash(k + 9) * 260 - fall * 0.25 - off, 250); rect(g, x, fall - 8, 1, 4, "rgba(206,226,244,.7)"); if (k % 3 === 0 && fall > 104) rect(g, x - 1, 104 + (k % 12), 3, 1, "rgba(226,240,250,.6)"); }
  else if (kind === "snow") for (let k = 0; k < 46; k++) rect(g, wrap(hash(k + 4) * 250 + Math.sin(t / 700 + k) * 5 - off, 246), (t * (0.018 + hash(k) * 0.016) + hash(k + 1) * 200) % 124, k % 5 ? 1 : 2, k % 5 ? 1 : 2, "#ffffff");
  else if (kind === "windy" || season === 2) for (let k = 0; k < 9; k++) rect(g, wrap(t * (0.05 + hash(k) * 0.05) + hash(k + 2) * 260 - off, 250), 40 + hash(k + 5) * 60 + Math.sin(t / 260 + k) * 5, 2, 1, ["#c8783a", "#e0a040", "#a0b050"][k % 3]);
  else if (season === 0) for (let k = 0; k < 9; k++) rect(g, wrap(t * 0.014 + hash(k + 2) * 260 - off + Math.sin(t / 500 + k) * 6, 250), (t * 0.012 + hash(k) * 130) % 122, 2, 1, k % 2 ? "#ffd0dc" : "#fff2f4");
}
// Teammates getting on with their own work behind the session. They sit back in a haze so the
// athletes being coached stay the brightest people in the room.
const BUSY = {
  gym: [["squat", 3, 520], ["lift", 2, 560], ["deadlift", 3, 600]],
  field: [["stretch", 3, 900], ["jump", 2, 460], ["clap", 2, 380]],
  hall: [["stretch", 3, 800], ["slam", 2, 520], ["folded", 2, 1400]],
  lawn: [["stretch", 3, 1100], ["meditate", 2, 1400], ["stretch", 3, 1300]],
};
export function backgroundCrew(g, ctx, kind, spots, t, off, { joy = false, haze = "rgba(220,214,200,.3)" } = {}) {
  const list = BUSY[kind];
  spots.forEach(([x, y], k) => {
    const look = ctx.crew[k];
    if (!look) return;
    const [pose, frames, ms] = list[k % list.length], order = frames === 3 ? [0, 1, 2, 1] : [0, 1], f = joy ? Math.floor(t / 240 + k) % 2 : order[Math.floor(t / ms + k * 0.7) % order.length];
    const dx = x - off;
    if (dx < -20 || dx > SCENE_W + 20) return;
    rect(g, dx - 6, y, 12, 1, "rgba(26,32,66,.22)");
    figure(g, { ...look, pose: joy ? "cheer" : pose, frame: f, flip: k % 2 === 1 }, dx, y);
  });
  if (haze) { g.fillStyle = haze; g.fillRect(0, 74, SCENE_W, 13); }
}
const sunbeam = (g, x, t, a) => { g.globalAlpha = a * (0.8 + 0.2 * Math.sin(t / 1700 + x)); poly(g, [[x, 27], [x + 44, 27], [x + 8, 118], [x - 52, 118]], "#fff0c0"); g.globalAlpha = 1; for (let k = 0; k < 9; k++) { const p = wrap(t * 0.00006 + hash(k + x), 1); px(g, x - 30 + hash(k * 3 + x) * 50 - p * 14, 32 + p * 70, "rgba(255,250,224,.75)"); } };

// ── The sets ────────────────────────────────────────────────────────────
// Each returns { back(g, off, t, joy), front?(g, off, t) }. off is how far the camera has travelled;
// distant layers move by a fraction of it.
const outside = (ctx, ground) => {
  const sky = skyLayer(ctx.sky), hills = hillLayer(ctx.season), stand = standLayer(ctx);
  return {
    outdoors: true,
    back(g, off, t, joy) {
      g.drawImage(sky, 0, 0);
      if (ctx.sky === "clear" || ctx.sky === "heat") { ellipse(g, 206, 13, 8, 8, "rgba(255,246,200,.5)"); ellipse(g, 206, 13, 5, 5, "#fff3b8"); }
      clouds(g, ctx.sky, t, off);
      slide(g, hills, off * 0.18);
      if (ctx.sky !== "rain" && ctx.sky !== "snow") birds(g, t, off);
      slide(g, stand, off * 0.45);
      watchers(g, ctx, off * 0.45, t, joy);
      // Flags fly over the stand.
      if (ctx.stands > 1) for (const x of [52, 120, 188]) { const fx = wrap(x - off * 0.45 + 12) - 12, y = 66 - (ctx.stands === 2 ? 5 : 6) * 4 - 18; rect(g, fx, y, 1, 11, "#7b868c"); for (let k = 0; k < 8; k++) rect(g, fx + 1 + k, y + Math.round(Math.sin(t / 170 + k * 0.8) * (k / 7)), 1, 5, k % 8 < 5 ? ctx.colors.primary : ctx.colors.secondary); }
      slide(g, ground, off);
    },
    front: (g, off, t) => weatherOver(g, ctx.sky, t, off, ctx.season),
  };
};
export const SETS = {
  track: (ctx) => outside(ctx, trackLayer(ctx)),
  field: (ctx) => {
    const set = outside(ctx, fieldLayer(ctx)), back = set.back;
    return { ...set, back(g, off, t, joy) { back(g, off, t, joy); backgroundCrew(g, ctx, "field", [[176, 82], [208, 80], [30, 83]].slice(0, 2), t, off, { joy, haze: null }); } };
  },
  lawn: (ctx) => {
    const sky = skyLayer(ctx.sky === "clear" || ctx.sky === "heat" ? "dawn" : ctx.sky), bright = ctx.sky === "clear" || ctx.sky === "heat", hills = hillLayer(ctx.season, bright), { water, ground, trees } = lawnLayers(ctx);
    return {
      outdoors: true,
      back(g, off, t, joy) {
        g.drawImage(sky, 0, 0);
        if (bright) {
          // The sun climbs out of the lake as the session goes on, with its light laid on the water.
          const y = 46 - Math.min(10, t / 500);
          for (let k = 0; k < 3; k++) { g.globalAlpha = 0.14; ellipse(g, 150, y, 16 + k * 9 + Math.round(Math.sin(t / 900 + k)), 16 + k * 9, "#ffe9a8"); } g.globalAlpha = 1;
          ellipse(g, 150, y, 9, 9, "#fff0b4"); ellipse(g, 150, y, 7, 7, "#fffbe0");
        }
        clouds(g, bright ? "dawn" : ctx.sky, t, off);
        slide(g, hills, off * 0.18);
        if (ctx.sky !== "rain" && ctx.sky !== "snow") birds(g, t, off);
        slide(g, water, off * 0.35);
        for (let k = 0; k < 12; k++) if ((Math.floor(t / 260) + k * 5) % 7 < 4) rect(g, 150 - off * 0.35 - 12 + ((k * 7) % 24), 59 + k, 4 + (k % 3) * 2, 1, bright ? "#fff0b4" : "#ffffff90");
        slide(g, ground, off);
        slide(g, trees, off * 0.8);
        backgroundCrew(g, ctx, "lawn", [[176, 84], [208, 87]], t, off, { joy, haze: null });
      },
      front: (g, off, t) => weatherOver(g, ctx.sky, t, off, ctx.season),
    };
  },
  gym: (ctx) => {
    const { room, kit } = gymLayers(ctx), L = Math.min(3, ctx.gymLevel || 1), bright = ctx.sky !== "rain" && ctx.sky !== "snow";
    return {
      back(g, off, t, joy) {
        slide(g, room, off * 0.55);
        // The clock's second hand, and a fan turning in the wall.
        const cx = 168 - off * 0.55, a = (t / 1000) * Math.PI * 2 / 6;
        ellipse(g, cx, 26, 6, 6, "#3a4046"); ellipse(g, cx, 26, 5, 5, "#fffaf0"); line(g, cx, 26, cx, 23, "#3a4046"); line(g, cx, 26, cx + Math.sin(a) * 4, 26 - Math.cos(a) * 4, "#d0503a");
        const fx = 72 - off * 0.55; ellipse(g, fx, 27, 8, 8, "#3f4a50"); ellipse(g, fx, 27, 7, 7, "#59676d"); for (let k = 0; k < 3; k++) { const b = t / 120 + (k * Math.PI * 2) / 3; line(g, fx, 27, fx + Math.cos(b) * 5, 27 + Math.sin(b) * 5, "#c4ced2", 2); } ellipse(g, fx, 27, 1, 1, "#2f363a");
        slide(g, kit, off * 0.8);
        backgroundCrew(g, ctx, "gym", [[66, 86], [176, 86], [122, 85]].slice(0, L), t, off * 0.8, { joy, haze: "rgba(200,150,110,.16)" });
        // The radio on the shelf is always playing.
        rect(g, 224 - off * 0.8, 66, 12, 7, "#3a3e46"); rect(g, 226 - off * 0.8, 68, 3, 3, "#9aa4b0"); rect(g, 231 - off * 0.8, 68, 3, 3, "#9aa4b0");
        for (let k = 0; k < 2; k++) { const p = wrap(t / 1800 + k / 2, 1); g.globalAlpha = 1 - p; text(g, "♪", 226 - off * 0.8 + Math.sin(t / 300 + k * 2) * 4 + k * 5, 58 - p * 16, { color: k ? "#9fe0ff" : "#f2c94c" }); g.globalAlpha = 1; }
      },
      front(g, off, t) { if (bright) for (const x of [16, 178]) sunbeam(g, x - off * 0.55, t, 0.13); },
    };
  },
  wall: (ctx) => {
    const set = SETS.gym({ ...ctx, gymLevel: ctx.gymLevel || 1 }), back = set.back;
    return { ...set, back(g, off, t, joy) { back(g, off, t, joy); } };
  },
  hall: (ctx) => {
    const { room, floor } = hallLayers(ctx);
    return {
      back(g, off, t, joy) {
        slide(g, room, off * 0.5);
        // Hanging lamps sway a touch and pool light on the floor.
        for (let k = 0; k < 4; k++) { const x = 30 + k * 60 - off * 0.5 + Math.round(Math.sin(t / 1300 + k)); rect(g, x, 9, 1, 9, "#4a5a62"); rect(g, x - 5, 18, 11, 3, "#e9eef0"); rect(g, x - 4, 21, 9, 1, "#fff6c8"); g.globalAlpha = 0.1; poly(g, [[x - 4, 22], [x + 5, 22], [x + 20, 80], [x - 19, 80]], "#fff6d0"); g.globalAlpha = 1; }
        slide(g, floor, off);
        backgroundCrew(g, ctx, "hall", [[142, 88], [176, 89]], t, off * 0.8, { joy, haze: "rgba(200,214,214,.2)" });
      },
    };
  },
  lab: (ctx) => {
    const { room, floor } = labLayers(ctx), L = Math.max(1, Math.min(3, ctx.testing || 1));
    return {
      back(g, off, t) {
        const ox = off * 0.5;
        slide(g, room, ox);
        // A bank of monitors: a live trace, bars that settle on each reading, and a spinning model.
        rect(g, 8 - ox, 16, 46, 32, "#2a3638"); rect(g, 10 - ox, 18, 42, 28, "#12262a");
        for (let k = 0; k < 40; k++) { const v = Math.sin((k + t / 60) / 4) * 4 + (Math.floor((k + t / 60) / 13) % 2 ? Math.sin((k + t / 60) * 1.1) * 5 : 0); px(g, 11 + k - ox, 28 + Math.round(v), k > 34 ? "#e8fff6" : "#6fe0b4"); }
        for (let k = 0; k < 6; k++) { const h = 3 + Math.round((0.5 + 0.5 * Math.sin(t / 380 + k * 1.7)) * 7); rect(g, 13 + k * 7 - ox, 45 - h, 4, h, ["#5ab0e0", "#f2c94c", "#e86a5a"][k % 3]); }
        if (L >= 2) { rect(g, 58 - ox, 22, 22, 22, "#2a3638"); rect(g, 59 - ox, 23, 20, 20, "#12262a"); for (let k = 0; k < 10; k++) { const a = t / 700 + k * 0.628; ellipse(g, 69 - ox + Math.cos(a) * 7, 33 + Math.sin(a) * 3, 1, 1, Math.sin(a) > 0 ? "#9fe0ff" : "#3f7a94"); } }
        slide(g, floor, off);
        for (let k = 0; k < 3; k++) px(g, 200 + k * 5 - ox, 63, Math.floor(t / 300 + k) % 3 ? "#5f7674" : "#8cff9a");
      },
    };
  },
  studio: (ctx) => {
    const room = studioLayer(ctx);
    return { back(g, off) { slide(g, room, off * 0.5); } };
  },
};

