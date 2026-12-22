// Silhouettes and roof signs for the town map and the Build cards.
// All coordinates are relative to the eaves so the art follows upgrades.
import { rect, ellipse, poly, line, px, tone } from './pixel.js';

const ink = '#29263d', cream = '#fff1cb', gold = '#ffbd38';

// A projecting gable with a deep return on its shaded side.
export function frontGable(g, cx, base, half, rise, wall, roof, season) {
  const l = cx - half, r = cx + half, peak = base - rise;
  const light = season === 3 ? '#f4fbff' : tone(roof, .38);
  poly(g, [[cx, peak], [cx + 5, peak - 3], [r + 5, base - 3], [r, base]], tone(roof, -.48));
  line(g, cx + 5, peak - 3, r + 5, base - 3, ink);
  line(g, cx, peak, cx + 5, peak - 3, ink);
  poly(g, [[l, base], [cx, peak], [r, base]], wall);
  rect(g, l, base, half * 2 + 1, 2, ink);
  rect(g, l + 1, base, half * 2 - 1, 1, cream);
  for (const end of [l, r]) {
    line(g, end, base, cx, peak, ink, 4);
    line(g, end, base - 1, cx, peak - 1, light, 2);
  }
}

function clock(g, x, y) {
  ellipse(g, x, y, 7, 7, ink);
  ellipse(g, x, y, 6, 6, gold);
  ellipse(g, x, y, 5, 5, cream);
  rect(g, x - 1, y - 4, 2, 5, ink);
  line(g, x, y, x + 3, y + 1, ink, 2);
  px(g, x, y, '#d9513c');
}

function barbell(g, x, y) {
  rect(g, x - 17, y - 2, 34, 5, ink);
  rect(g, x - 16, y - 1, 32, 2, cream);
  for (const dir of [-1, 1]) {
    for (const [offset, h, paint] of [[9, 8, '#f54b34'], [14, 5, gold]]) {
      const at = x + dir * offset;
      rect(g, at - 3, y - h, 6, 2 * h + 1, ink);
      rect(g, at - 2, y - h + 1, 4, 2 * h - 1, paint);
      rect(g, at - 2, y - h + 2, 2, 3, cream);
      rect(g, at - 2, y + h - 2, 4, 2, tone(paint, -.45));
    }
  }
}

function cup(g, x, y) {
  ellipse(g, x + 8, y - 7, 6, 5, ink);
  ellipse(g, x + 8, y - 7, 5, 4, cream);
  ellipse(g, x + 8, y - 7, 3, 2, ink);
  ellipse(g, x, y - 6, 10, 8, ink);
  ellipse(g, x, y - 6, 9, 7, '#f19b57');
  ellipse(g, x - 2, y - 7, 7, 7, cream);
  ellipse(g, x, y - 11, 10, 4, ink);
  ellipse(g, x, y - 11, 9, 3, cream);
  ellipse(g, x, y - 11, 7, 2, '#803731');
  rect(g, x - 12, y, 24, 3, ink);
  rect(g, x - 11, y, 22, 1, cream);
  for (const dx of [-4, 2]) {
    rect(g, x + dx, y - 18, 2, 3, cream);
    rect(g, x + dx + 1, y - 21, 2, 3, cream);
  }
}

export function landmark(g, m, season, colors) {
  const { x, w, y, h, roof, wall } = m.main, top = y - h, cx = x + Math.round(w / 2);
  switch (m.type) {
    case 'club': {
      const base = top - 2, cap = base - 14;
      rect(g, cx - 12, cap, 25, 17, ink);
      rect(g, cx - 11, cap, 22, 16, wall);
      rect(g, cx + 9, cap, 3, 16, tone(wall, -.42));
      for (const dx of [-10, 7]) rect(g, cx + dx, cap, 2, 16, cream);
      frontGable(g, cx, cap, 13, m.L === 3 ? 10 : 7, colors.primary, roof, season);
      if (m.L >= 2) clock(g, cx, cap + 9);
      else for (const dx of [-5, 1]) rect(g, cx + dx, cap + 5, 4, 8, '#285473');
      break;
    }
    case 'library': {
      frontGable(g, cx, top, 22, 18, '#384476', roof, season);
      for (const dir of [-1, 1]) {
        const edge = cx + dir * 9;
        poly(g, [[cx, top - 8], [edge, top - 10], [edge, top - 4], [cx, top - 2]], dir < 0 ? cream : '#f5cb82');
        line(g, cx, top - 1, edge, top - 3, gold);
      }
      rect(g, cx, top - 8, 1, 7, '#925434');
      break;
    }
    case 'cafe':
      cup(g, cx, top - 6);
      break;
    case 'gym':
      barbell(g, cx + 3, top - 13);
      break;
    case 'workshop':
      for (const dx of m.L >= 3 ? [5, w - 8] : [w - 8]) {
        rect(g, x + dx, top - 23, 7, 18, ink);
        rect(g, x + dx + 1, top - 22, 4, 16, '#a34034');
        rect(g, x + dx + 1, top - 21, 2, 15, '#f18542');
        rect(g, x + dx + 1, top - 18, 5, 3, cream);
        rect(g, x + dx - 1, top - 24, 9, 3, ink);
      }
      break;
    case 'indoor':
      for (const dx of [2, w - 5]) {
        line(g, x + dx, top, x + dx + 9, top - 16, ink, 4);
        line(g, x + dx, top, x + dx + 9, top - 16, cream, 2);
        rect(g, x + dx - 1, top, 3, h - 1, cream);
      }
      break;
    case 'testing':
      for (const [radius, color] of [[11, ink], [10, cream], [8, '#db3932'], [5, cream], [3, '#db3932']])
        ellipse(g, cx + 4, top - 12, radius, radius, color);
      break;
    case 'lab': {
      const mid = x + w - 14, base = top - 6;
      g.save();
      g.beginPath();
      g.rect(mid - 16, base - 16, 32, 16);
      g.clip();
      ellipse(g, mid, base, 16, 16, ink);
      ellipse(g, mid, base, 15, 15, '#2266ad');
      ellipse(g, mid - 3, base - 3, 11, 11, '#42c8e4');
      ellipse(g, mid - 6, base - 9, 4, 2, cream);
      g.restore();
      if (m.L >= 3) rect(g, mid - 1, base - 15, 2, 15, '#284e75');
      rect(g, mid - 17, base - 1, 34, 4, ink);
      rect(g, mid - 16, base, 32, 2, '#65dded');
      break;
    }
    case 'institute':
      for (const dx of [2, w - 6]) {
        rect(g, x + dx, top - 3, 5, h + 3, ink);
        rect(g, x + dx, top - 3, 3, h + 2, cream);
        line(g, x + dx, top - 3, x + dx + 11, top - 17, cream, 3);
      }
      break;
    case 'scout':
    case 'lodge': {
      const scout = m.type === 'scout';
      frontGable(g, cx, top, scout ? 12 : 19, scout ? 14 : 19, wall, roof, season);
      if (scout) {
        for (const dx of [-4, 4]) {
          ellipse(g, cx + dx, top - 5, 4, 4, ink);
          ellipse(g, cx + dx, top - 5, 3, 3, '#3986ac');
          px(g, cx + dx - 1, top - 6, cream);
        }
      } else {
        for (const dx of [-9, -4, 1, 6]) {
          const high = Math.abs(dx) > 5 ? 7 : 12;
          rect(g, cx + dx, top - high, 4, high, ink);
          rect(g, cx + dx + 1, top - high + 1, 3, high - 2, gold);
        }
      }
      break;
    }
    case 'spa':
      for (const [dy, span] of [[0, 25], [-10, 18]]) {
        const base = top + dy;
        poly(g, [[cx - span, base], [cx - span + 9, base - 11], [cx + span - 9, base - 11], [cx + span, base]], season === 3 ? '#eaf7ff' : dy ? roof : tone(roof, -.24));
        rect(g, cx - span, base - 2, span * 2, 3, ink);
        rect(g, cx - span, base - 2, span * 2, 1, gold);
        for (const dir of [-1, 1]) line(g, cx + span * dir, base, cx + (span + 3) * dir, base - 4, ink, 2);
        rect(g, cx - span + 8, base - 12, 2 * span - 16, 2, season === 3 ? cream : '#64e6cc');
      }
      break;
  }
}
