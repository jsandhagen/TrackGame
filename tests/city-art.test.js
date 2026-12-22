import test from 'node:test';
import assert from 'node:assert/strict';
import { tone, selOut } from '../src/render/pixel.js';
import { facilityModel, drawFacilityStructure } from '../src/render/facility-scene.js';

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

test('scenery ramps shift hue: shadows cool toward blue, highlights warm toward cream', () => {
  for (const c of ['#bd7552', '#8fb76b', '#c7bba0']) {
    const [r, , b] = rgb(c), [sr, , sb] = rgb(tone(c, -0.4)), [hr, , hb] = rgb(tone(c, 0.4));
    assert(sb / Math.max(1, sr) > b / Math.max(1, r), `${c}: the shadow is bluer than the base`);
    assert(hr >= hb, `${c}: the highlight leans warm`);
    assert(rgb(selOut(c)).reduce((a, v) => a + v) < rgb(tone(c, -0.3)).reduce((a, v) => a + v), `${c}: the outline is darker than the shadow face`);
  }
});

// Count what each upgrade level paints, without rasterising.
const context = (count = () => {}) => new Proxy({}, {
  get: (t, k) => k === 'fillRect' || k === 'drawImage' ? count : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k in t ? t[k] : () => {},
  set: (t, k, v) => (t[k] = v, true),
});
globalThis.OffscreenCanvas ??= class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return context(); } };
function painted(type, level) {
  let n = 0;
  const g = context(() => n++);
  drawFacilityStructure(g, facilityModel(type, level, 10), 1, { primary: '#2f6b52', secondary: '#f2c94c' }, 0);
  return n;
}
test('every facility shows its upgrade level on the building itself', () => {
  for (const type of ['gym', 'cafe', 'shop', 'spa', 'dorm', 'scout', 'workshop', 'library', 'lab', 'institute', 'indoor', 'lodge', 'testing', 'club']) {
    const [one, two, three] = [1, 2, 3].map(L => painted(type, L));
    assert(two > one && three > two, `${type}: ${one} → ${two} → ${three}`);
  }
});

test('facility types and houses differ in form, not only colour', async () => {
  const types = ['club', 'library', 'cafe', 'shop', 'gym', 'workshop', 'indoor', 'testing', 'lab', 'institute', 'dorm', 'scout', 'lodge', 'spa'];
  const mains = types.map(t => facilityModel(t, 1, 10).main);
  const kinds = new Set(mains.map(m => m.roofKind)), looks = new Set(mains.map(m => [m.roofKind, m.material, m.roofMat, m.w, m.h].join()));
  assert(kinds.size >= 5, `roof forms: ${[...kinds]}`);
  assert.equal(looks.size, types.length, 'no two building types share a silhouette and material');
  for (const t of types) assert(facilityModel(t, 3, 10).blocks.length >= facilityModel(t, 1, 10).blocks.length, `${t} never loses a wing when upgraded`);
  assert(types.filter(t => facilityModel(t, 3, 10).blocks.length > facilityModel(t, 1, 10).blocks.length).length >= 8, 'most types grow a wing, tower or pavilion');
});

test('the roofline of each upgrade fits inside its Build card', async () => {
  const { CARD_BASELINE } = await import('../src/render/facility-card.js');
  const { FACILITIES } = await import('../src/game-content.js');
  for (const type of Object.keys(FACILITIES)) for (const level of [1, 2, 3]) {
    const m = facilityModel(type, level, 0);
    let top = Infinity;
    const g = context((x, y) => { top = Math.min(top, y); });
    drawFacilityStructure(g, m, 1, { primary: '#2f6b52', secondary: '#f2c94c' });
    assert.ok(top < Infinity && top >= m.b - CARD_BASELINE, type + level + ' clips the top edge');
  }
});

test('each park has a distinct ground plan with a path to its gate in every season', async () => {
  const { drawFacilityGround } = await import('../src/render/facility-scene.js');
  for (let season = 0; season < 4; season++) {
    const plans = new Set();
    for (const type of ['garden', 'statue', 'fountain']) {
      const m = facilityModel(type, 1, 0);
      const [gx, gy] = m.gate;
      const strokes = [];
      drawFacilityGround(context((...r) => strokes.push(r)), m, season);
      assert.ok(strokes.some(([x,y,w,h]) => x <= gx && gx < x+w && y <= gy-1 && gy-1 < y+h), type);
      plans.add(JSON.stringify(strokes));
    }
    assert.equal(plans.size, 3);
  }
});
