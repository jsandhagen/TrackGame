import { gardenTree, hedge } from './architecture.js';
import { rect, poly, ellipse, line, shade, hash, px, tone } from "./pixel.js";
import { text } from "./font.js";

// 2.5D oblique projection: depth runs up and to the right.
export const DX = 0.4,
  DY = 0.5;
const GLASS = "#8fc4d0",
  FRAME = "#5a5a48";

export function box(g, x, y, w, h, d, front, opts = {}) {
  const dx = Math.round(d * DX),
    dy = Math.round(d * DY);
  poly(g, [[x + w, y], [x + w, y - h], [x + w + dx, y - h - dy], [x + w + dx, y - dy]], opts.side || shade(front, -0.22));
  rect(g, x, y - h, w, h, front);
  poly(g, [[x, y - h], [x + w, y - h], [x + w + dx, y - h - dy], [x + dx, y - h - dy]], opts.top || shade(front, 0.14));
  if (opts.edge !== false) rect(g, x, y - h, w, 1, shade(front, 0.28));
  // A recessed plinth, corner masonry and sunlit sill give every facade depth.
  rect(g, x, y - 3, w, 2, shade(front, -0.14));
  rect(g, x, y - 1, w, 1, shade(front, -0.38));
  if (w > 28 && h > 12) {
    rect(g,x+1,y-h+2,2,h-5,shade(front,0.12));
    rect(g,x+w-3,y-h+2,2,h-5,shade(front,-0.09));
    rect(g,x+3,y-h+2,w-6,1,shade(front,-0.08));
    for(let yy=y-h+5;yy<y-4;yy+=5) {
      rect(g,x+1,yy,3,1,shade(front,0.23));
      rect(g,x+w-4,yy,3,1,shade(front,-0.18));
    }
  }
}
export function windowAt(g, x, y, w = 6, h = 5, lit = false) {
  rect(g, x - 1, y - 1, w + 2, h + 2, FRAME);
  rect(g, x, y, w, h, lit ? "#f6d878" : GLASS);
  rect(g, x, y, w, 1, lit ? "#fff0b0" : "#cfe6e8");
  if(w>7) line(g,x+1,y+h-2,x+Math.min(w-2,5),y+1,lit?"#ffedb0":"#b9dae1");
  rect(g, x + Math.floor(w / 2), y, 1, h, lit ? "#d4ac57" : "#6f9da9");
  if(h>6) rect(g,x,y+Math.floor(h/2),w,1,lit?"#d4ac57":"#6f9da9");
  rect(g,x-2,y+h+1,w+4,1,"#e7dec8");
  rect(g,x-1,y+h+2,w+3,1,"rgba(30,36,30,0.2)");
}
// A family of trees with distinct silhouettes, built in layers: ground shadow, trunk, a dark
// mass for the shaded underside, overlapping foliage clusters, then a few highlights on the
// upper left where the light falls. Deciduous kinds go bare in winter and turn in autumn.
//   round   the everyday park and garden tree
//   wide    a broad, spreading canopy for landmarks and lawns
//   column  tall and narrow, for edges, windbreaks and formal rows
//   flower  a small ornamental that blossoms in spring
//   street  a young street tree in a paved pit with a guard
const LEAVES = [
  ["#5e8f4a", "#78ac5a", "#a2cc78"],
  ["#2f6a3e", "#4a8c4a", "#76b062"],
  [["#b0602e", "#d8843a", "#f0b050"], ["#a8862e", "#d0b040", "#f0d870"], ["#9a3a2e", "#c8563a", "#e8864a"]],
  null,
];
export const TREE_KINDS = ["round", "wide", "column", "flower", "street"];
export function tree(g, x, y, s = 1, season = 1, seed = 0, kind = "round") {
  const R = (v) => Math.max(1, Math.round(v * s)), autumn = season === 2;
  const pal = autumn ? LEAVES[2][Math.floor(hash(seed * 3 + 1) * 3)] : LEAVES[season] || LEAVES[1];
  const [lo, mid, hi] = kind === "flower" && season === 2 ? LEAVES[2][2] : pal;
  const shape = { round: [8, 8, 9], wide: [12, 6, 8], column: [4, 11, 6], flower: [6, 6, 7], street: [5, 6, 8] }[kind] || [8, 8, 9];
  const [rx, ry, trunkH] = shape.map(R), cy = y - trunkH - ry + R(2);
  ellipse(g, x + R(3), y + 1, rx + R(1), Math.max(1, Math.round(ry / 4)), "rgba(26,32,66,0.24)");
  if (kind === "street") {
    // A square tree pit with a grate, and a guard either side of the young trunk.
    rect(g, x - 4, y - 1, 9, 3, "#6a5a46"); for (let k = -3; k < 5; k += 2) px(g, x + k, y, "#4a4038");
    rect(g, x - 3, y - 8, 1, 8, "#5a6266"); rect(g, x + 3, y - 8, 1, 8, "#5a6266");
  }
  rect(g, x - 1, y - trunkH, kind === "street" ? 2 : 3, trunkH, "#6e4f34"); px(g, x - 1, y - trunkH, "#8a6a48");
  if (season === 3) {
    // Bare in winter: limbs and twigs, a line of snow along the upper side.
    const span = Math.max(rx, 4);
    for (const [dx, dy] of [[-span, -ry], [span * .8, -ry * 1.1], [-span * .3, -ry * 1.6], [span * .35, -ry * 1.5]]) {
      line(g, x, y - trunkH + 1, x + Math.round(dx), y - trunkH + Math.round(dy), "#6a5444");
      px(g, x + Math.round(dx), y - trunkH + Math.round(dy) - 1, "#f4f6f8");
    }
    line(g, x, y - trunkH, x, cy - ry + 2, "#6a5444");
    return;
  }
  ellipse(g, x + 1, cy + 1, rx + 1, ry + 1, tone(lo, -0.35));
  ellipse(g, x, cy, rx, ry, lo);
  // Overlapping clusters: the main colour on the upper left, highlights at the top.
  ellipse(g, x - Math.round(rx * 0.25), cy - Math.round(ry * 0.2), Math.round(rx * 0.75), Math.round(ry * 0.72), mid);
  if (kind !== "column") ellipse(g, x + Math.round(rx * 0.35), cy - Math.round(ry * 0.05), Math.round(rx * 0.45), Math.round(ry * 0.5), mid);
  ellipse(g, x - Math.round(rx * 0.35), cy - Math.round(ry * 0.45), Math.max(1, Math.round(rx * 0.35)), Math.max(1, Math.round(ry * 0.28)), hi);
  for (let i = 0; i < 3; i++) px(g, x - rx + 2 + Math.round(hash(seed + i * 7) * rx), cy - Math.round(ry * 0.6) + Math.round(hash(seed + i * 5) * ry * 0.5), tone(hi, 0.3));
  if (kind === "wide") { line(g, x, y - trunkH + 1, x - R(5), cy + ry - 1, "#6e4f34"); line(g, x + 1, y - trunkH + 1, x + R(6), cy + ry - 1, "#5a3e28"); }
  // Ornamentals blossom in spring only; in summer they are simply small, dense trees.
  if (kind === "flower" && season === 0) {
    const petal = ["#f4b8c8", "#fbe0e8"];
    for (let i = 0; i < 9; i++) { const fx = x - rx + 1 + Math.round(hash(seed + i * 13) * (rx * 2 - 2)), fy = cy - ry + 1 + Math.round(hash(seed + i * 17) * (ry * 2 - 2)); px(g, fx, fy, petal[i % 2]); if (i % 3 === 0) px(g, fx + 1, fy, petal[0]); }
    if (season === 0) for (let i = 0; i < 4; i++) px(g, x - 4 + Math.round(hash(seed + i) * 9), y + Math.round(hash(seed + i + 3) * 2), "#f4b8c8");
  }
  if (season === 0 && kind === "round" && hash(seed) > 0.6) for (let i = 0; i < 4; i++) px(g, x - 5 + Math.round(hash(seed + i) * 10), cy - 4 + Math.round(hash(seed + i + 9) * 8), "#f2b8c8");
}
export function pine(g, x, y, s = 1, season = 1) {
  const c = ["#3e6e48", "#2e6a40", "#4a6e40", "#5a7a66"][season],
    hi = shade(c, 0.22);
  ellipse(g, x + 3, y, Math.round(7 * s), Math.round(2 * s), "rgba(30,50,30,0.25)");
  rect(g, x - 1, y - Math.round(5 * s), 2, Math.round(5 * s), "#6a4a30");
  for (let k = 0; k < 3; k++) {
    const w = Math.round((9 - k * 2.5) * s),
      top = y - Math.round((8 + k * 7) * s),
      h = Math.round(10 * s);
    for (let r = 0; r < h; r++) {
      const half = Math.max(1, Math.round((w * r) / h));
      rect(g, x - half, top + r, half * 2, 1, r === h - 1 ? shade(c, -0.25) : c);
      px(g, x - half, top + r, hi);
    }
    if (season === 3) rect(g, x - Math.round(w * 0.4), top + 1, Math.round(w * 0.8), 2, "#f4f6f8");
  }
}
// A heritage lantern on a dark green post: a stepped base, a crossbar for ladders and bunting,
// and a warm glass head under a little cap.
export function lamp(g, x, y) {
  const post = "#2f4a40";
  rect(g, x - 1, y - 2, 3, 2, post); rect(g, x - 1, y, 3, 1, "rgba(26,32,66,0.25)");
  rect(g, x, y - 16, 1, 15, post); px(g, x, y - 16, "#4a6a5c");
  rect(g, x - 2, y - 15, 5, 1, post);
  rect(g, x - 1, y - 21, 3, 5, "#f6dc90"); px(g, x - 1, y - 21, "#fff4c8"); rect(g, x + 1, y - 20, 1, 4, "#d8b060");
  rect(g, x - 2, y - 22, 5, 1, post); px(g, x, y - 23, post); rect(g, x - 2, y - 16, 5, 1, post);
}
export function bush(g, x, y, season = 1) {
  const c = ["#6a9a50", "#4e8a48", "#c07a3a", "#8a9a8a"][season];
  ellipse(g, x, y - 2, 5, 3, c);
  ellipse(g, x - 1, y - 3, 3, 2, shade(c, 0.25));
}
export function bench(g, x, y) {
  rect(g, x, y - 3, 10, 2, "#b08050");
  rect(g, x, y - 5, 10, 1, "#c89a60");
  rect(g, x + 1, y - 1, 1, 2, "#5a4a3a");
  rect(g, x + 8, y - 1, 1, 2, "#5a4a3a");
}
function pad(g, x, y, w, h, c) {
  rect(g, x, y, w, h, c);
  rect(g, x, y, w, 1, shade(c, 0.2));
  rect(g, x, y + h - 1, w, 1, shade(c, -0.2));
}

export function lockedPlot(g, x, y, label, season = 1) {
  const b = y + 52,
    rough = ["#6e9a50", "#5e8e46", "#8e9648", "#d0d8d0"][season];
  for (let i = 0; i < 46; i++) {
    const tx = x + 10 + Math.round(hash(x + i * 3) * 84),
      ty = b - 28 + Math.round(hash(y + i * 5) * 30);
    rect(g, tx, ty, 1, 2, rough);
    px(g, tx + 1, ty, shade(rough, 0.2));
  }
  // Until the plot unlocks the back of the lot is a little woodland.
  const seed = x + y, left = hash(seed) < .5;
  hedge(g, x + 7, b - 24, 90, season, seed);
  for (const dx of (left ? [14, 39, 77] : [26, 60, 85])) {
    const ground = b - 23 + Math.round(hash(seed + dx) * 7);
    gardenTree(g, x + dx, ground, season, seed + dx);
  }
  bush(g, x + 20, b - 12, season);
  bush(g, x + 84, b - 4, season);
  for (const [px_, py] of [[x + 10, b - 26], [x + 94, b - 26], [x + 10, b + 2], [x + 94, b + 2]]) rect(g, px_, py - 4, 1, 5, "#a08060");
  const w = label.length * 6 + 8, leftEdge = x + 52 - w / 2;
  for (const dx of [5, w - 8]) {
    rect(g, leftEdge + dx, b - 14, 3, 14, '#573c38');
    rect(g, leftEdge + dx, b - 14, 1, 14, '#b47b47');
  }
  rect(g, leftEdge - 1, b - 20, w + 2, 14, '#422f38');
  rect(g, leftEdge, b - 19, w, 11, '#f6d298');
  rect(g, leftEdge, b - 19, w, 1, '#fff6d5');
  text(g, label, x + 52, b - 17, { color: '#5e3933', outline: null, align: 'center' });
}
export function emptyPlot(g, x, y, season = 1) {
  const b = y + 52, grass = ['#81b25c', '#72a653', '#ad9954', '#bdcdd4'][season];
  const left = hash(x + y) > .5;
  gardenTree(g, x + (left ? 15 : 89), b - 23, season, x + y);
  pad(g, x + 12, b - 25, 80, 27, grass);
  const paint = '#fff2cb';
  for (const dx of [12, 86]) for (const dy of [-25, 0]) {
    rect(g, x + dx, b + dy, 6, 2, paint);
    rect(g, x + dx + (dx === 12 ? 0 : 4), b + (dy === 0 ? -4 : dy), 2, 6, paint);
  }
  ellipse(g, x + 52, b - 10, 10, 9, '#335845');
  ellipse(g, x + 52, b - 12, 10, 9, '#408356');
  rect(g, x + 46, b - 14, 12, 4, paint);
  rect(g, x + 50, b - 18, 4, 12, paint);
}
