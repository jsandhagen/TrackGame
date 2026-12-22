// Small landscapes at map resolution. The ground is clipped by the parcel;
// trees, flowers and furniture are painted later with the other scenery.
import { rect, px, ellipse, line, hash, CAST } from './pixel.js';
import { gardenTree, wateringCan } from './architecture.js';

const turf = [
  ['#508d49', '#78b74c', '#b5da67'],
  ['#387d4c', '#64a747', '#a6cc56'],
  ['#86753c', '#b79c48', '#dbbd65'],
  ['#a1b9c6', '#cbdce3', '#f0f6f4'],
];

export function meadow(g, x, y, rx, ry, season) {
  const [shade, grass, light] = turf[season];
  ellipse(g, x + 1, y + 2, rx, ry, shade);
  ellipse(g, x, y, rx, ry, grass);
  ellipse(g, x - 2, y - 2, rx - 3, ry - 2, light);
  for (let i = 0; i < rx; i++) {
    const a = i * 2.4, r = Math.sqrt(hash(i + x));
    const sx = x - 2 + Math.round(Math.cos(a) * r * (rx - 4));
    const sy = y - 2 + Math.round(Math.sin(a) * r * (ry - 3));
    rect(g, sx, sy, 2, 1, grass);
    if (i % 3 === 0) px(g, sx + 1, sy - 1, season === 3 ? '#ffffff' : '#fff2a1');
  }
}

// The path starts at the actual gate. Each branch stops at a seat or feature.
export function parkGround(g, m, season) {
  const { x, b, type, gate } = m;
  const sand = season === 3 ? '#eaf1f5' : '#f5d28c';
  const edge = season === 3 ? '#b2c1cc' : '#b38b53';
  const garden = type === 'garden', fountain = type === 'fountain';
  meadow(g, x + 51, b - 20, 46, 22, season);
  meadow(g, x + 78, b - 12, 25, 18, season);
  meadow(g, x + 24, b - 6, 20, 13, season);
  const points = [[gate[0] - x, gate[1] - b], [32, 10], [38, 6], [47, 4], [52, 1]];
  if (garden) points.push([57, -6], [56, -11], [50, -18], [49, -24], [57, -32], [62, -33]);
  if (fountain) {
    for (let i = 0; i <= 64; i++) {
      const a = Math.PI / 2 + i * Math.PI / 32;
      points.push([52 + Math.cos(a) * 34, -11 + Math.sin(a) * 16]);
    }
  }
  for (const rim of [true, false]) {
    const c = rim ? edge : sand, size = rim ? 7 : 5;
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      line(g, x + ax, b + ay, x + bx, b + by, c, size);
    }
    if (garden) line(g, x + 31, b + 1, x + 41, b + 6, c, size);
    if (type === 'statue') ellipse(g, x + 54, b - 4, 23, rim ? 10 : 9, c);
  }
  for (const [dx, dy] of [[31, 11], [36, 7], [42, 5], [48, 3]]) {
    ellipse(g, x + dx, b + dy, 3, 2, edge);
    ellipse(g, x + dx, b + dy - 1, 3, 1, '#fff1cc');
  }
}

const flowers = [
  ['#d93362', '#ff91a1'], ['#ea731e', '#ffdb43'],
  ['#754ab3', '#c2a1ff'], ['#e9ad62', '#fff8d9'],
];

function bloom(g, x, y, color) {
  const [dark, light] = flowers[color];
  rect(g, x - 1, y - 1, 3, 4, dark);
  rect(g, x - 2, y, 5, 2, dark);
  rect(g, x - 1, y - 2, 3, 2, light);
  rect(g, x - 2, y, 2, 1, light);
  px(g, x, y, '#fff49a');
}

// Irregular drifts of one flower variety read as masses of colour when zoomed out.
export function border(g, x, y, span, season, color) {
  const winter = season === 3;
  ellipse(g, x, y + 1, span, 3, CAST);
  for (let i = -span + 3; i <= span - 3; i += 3) {
    const sy = y - 2 - Math.round(hash(i + span) * 3);
    ellipse(g, x + i, sy, 4, 4, winter ? '#587682' : '#1a5841');
    ellipse(g, x + i - 1, sy - 1, 3, 3, winter ? '#eef9ff' : '#5bb240');
    if (!winter) bloom(g, x + i, sy - 2, season === 2 ? (i % 2 ? 1 : 0) : color);
  }
}

export function parkBench(g, x, y) {
  ellipse(g, x + 1, y + 1, 10, 2, CAST);
  for (const dx of [-7, 5]) rect(g, x + dx, y - 8, 2, 9, '#373343');
  for (const dy of [-8, -5, -3]) {
    rect(g, x - 8, y + dy, 16, 3, '#713d30');
    rect(g, x - 8, y + dy, 16, 1, '#ffc36b');
    rect(g, x - 8, y + dy + 1, 16, 1, '#cd7635');
  }
}

// A spreading ornamental, with a fork in the trunk and layered blossom clusters.
export function blossomTree(g, x, y, season) {
  const [dark, mid, light, tip] = [
    ['#933856', '#d5527c', '#ff8ca7', '#ffdfd1'],
    ['#355052', '#448452', '#81bd47', '#d1e95f'],
    ['#86324a', '#c64632', '#ff802f', '#ffcf57'],
    ['#485677', '#809aaf', '#c6e2ef', '#ffffff'],
  ][season];
  ellipse(g, x + 4, y, 16, 4, CAST);
  rect(g, x - 3, y - 18, 6, 18, '#482b3c');
  rect(g, x - 2, y - 14, 2, 13, '#ad6541');
  for (const dir of [-1, 1]) {
    line(g, x, y - 9, x + 10 * dir, y - 21, '#482b3c', 4);
    line(g, x - 1, y - 9, x + 10 * dir, y - 21, '#925039', 2);
  }
  const clusters = [[0, -19, 11], [-10, -19, 8], [10, -21, 9], [-6, -26, 10], [5, -29, 9]];
  for (const [dx, dy, r] of clusters) ellipse(g, x + dx, y + dy, r, r - 1, dark);
  for (const [dx, dy, r] of clusters) {
    const sx = x + dx, sy = y + dy;
    ellipse(g, sx, sy - 2, r - 1, r - 2, mid);
    ellipse(g, sx - 2, sy - 4, r - 3, r - 4, light);
    ellipse(g, sx - 4, sy - 6, 3, 2, tip);
    rect(g, sx, sy - 7, 3, 2, tip);
    for (const [ox, oy] of [[4, -2], [-3, 2], [1, 4]]) rect(g, sx + ox, sy + oy, 2, 2, light);
  }
  if (season === 0 || season === 2) for (let k = 0; k < 12; k++)
    rect(g, x - 14 + hash(k + 6) * 28, y - 2 + hash(k) * 6, 2, 1, light);
}

function roseArch(g, x, y, season, level) {
  for (const dir of [-1, 1]) {
    const post = x + dir * 14;
    rect(g, post - 2, y - 21, 5, 22, '#633543');
    rect(g, post - 1, y - 21, 2, 21, '#edad62');
    rect(g, post - 3, y - 3, 7, 4, '#8a5541');
    for (let i = 0; i < 5; i++) {
      const sx = post + dir * (i % 2 ? 2 : -1), sy = y - 6 - i * 4;
      ellipse(g, sx, sy, 3, 3, '#186044');
      rect(g, sx - 2, sy - 2, 3, 2, '#8bc93f');
      if (level >= 2 && season !== 3 && i % 2) bloom(g, sx, sy, 0);
    }
  }
  for (let i = -16; i <= 16; i += 2) {
    const sy = y - 29 + Math.round(i * i / 30);
    ellipse(g, x + i, sy, 4, 4, '#1c503b');
    ellipse(g, x + i, sy - 2, 3, 3, season === 3 ? '#effbff' : '#6db730');
  }
  if (season !== 3) for (let i = -16; i <= 16; i += 4) {
    bloom(g, x + i, y - 31 + Math.round(i * i / 30), i % 8 ? 0 : 3);
  }
}

export function parkPlanting(g, m, season, colors) {
  const { x, b, L, type } = m;
  if (type === 'garden') {
    blossomTree(g, x + 21, b - 21, season);
    gardenTree(g, x + 93, b - 26, season, 1);
    roseArch(g, x + 50, b - 21, season, L);
    border(g, x + 80, b - 21, 15, season, 2);
    border(g, x + 32, b - 12, 14, season, 1);
    border(g, x + 77, b - 6, 15, season, 0);
    parkBench(g, x + 30, b + 1);
    wateringCan(g, x + 62, b - 4);
    if (L >= 2) border(g, x + 14, b + 5, 8, season, 2);
    if (L >= 3) border(g, x + 93, b + 4, 11, season, 3);
  } else if (type === 'fountain') {
    gardenTree(g, x + 16, b - 23, season, 0);
    blossomTree(g, x + 88, b - 24, season);
    border(g, x + 35, b - 29, 13, season, 0);
    border(g, x + 72, b - 29, 11, season, 3);
    parkBench(g, x + 95, b - 7);
    if (L >= 2) parkBench(g, x + 13, b - 8);
    if (L >= 3) border(g, x + 90, b + 6, 13, season, 2);
    border(g, x + 16, b + 5, 11, season, 1);
  } else if (type === 'statue') {
    for (const dir of [-1, 1]) {
      const sx = x + 54 + dir * 30;
      gardenTree(g, sx, b - 25, season, 1);
      if (L >= 2) gardenTree(g, sx + dir * 10, b - 15, season, 2);
      // Club pennants frame the champion and keep the silhouette clear.
      const pole = sx - dir * 12;
      rect(g, pole, b - 36, 2, 25, '#493447');
      ellipse(g, pole + 1, b - 37, 2, 2, '#ffc447');
      const flag = pole + (dir === 1 ? 2 : -8);
      rect(g, flag, b - 35, 8, 14, colors.primary);
      rect(g, flag, b - 32, 8, 3, colors.secondary);
      for (let i = 0; i < 4; i++) rect(g, flag + i, b - 21 + i, 8 - i * 2, 1, colors.primary);
      border(g, sx, b - 10, 13, season, 1);
      border(g, sx + 2 * dir, b - 4, 15, season, 0);
      if (L >= 3) parkBench(g, sx, b + 6);
    }
  }
}

// The path crosses the narrow inlet at the eastern end of the duck pond.
export function footbridge(g, x, y, season) {
  rect(g, x - 6, y - 10, 18, 22, CAST);
  rect(g, x - 7, y - 11, 15, 22, '#533244');
  for (let j = -10; j <= 10; j += 2) {
    rect(g, x - 6, y + j, 13, 1, '#df9154');
    rect(g, x - 6, y + j + 1, 13, 1, '#a1563a');
  }
  for (const dx of [-7, 7]) {
    const rail = x + dx;
    rect(g, rail, y - 16, 2, 22, '#742f30');
    rect(g, rail, y - 16, 1, 22, '#fe7945');
    for (const dy of [-10, 0, 10]) {
      rect(g, rail - 1, y + dy - 7, 3, 8, '#79302a');
      rect(g, rail - 1, y + dy - 7, 1, 7, '#ef6040');
      rect(g, rail - 1, y + dy - 8, 3, 2, season === 3 ? '#f7fcff' : '#ffca53');
    }
  }
}
