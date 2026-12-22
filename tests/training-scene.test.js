import test from "node:test";
import assert from "node:assert/strict";

// A canvas that takes any call and counts the paint, so the scenes run without a browser.
let paints = 0;
const gradient = { addColorStop() {} };
const context = () => new Proxy({ globalAlpha: 1 }, { get: (t, k) => (k in t ? t[k] : k === "getImageData" ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === "createImageData" ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : /^create/.test(String(k)) ? () => gradient : k === "measureText" ? () => ({ width: 8 }) : (...a) => { if (k === "fillRect" || k === "drawImage") { paints++; if (k === "fillRect") assert.ok(a.every(Number.isFinite), "a paint lands off the number line: " + a); } }), set: (t, k, v) => ((t[k] = v), true) });
const surface = (w = 240, h = 120) => { const g = context(); return { width: w, height: h, isConnected: true, dataset: {}, style: {}, getContext: () => g }; };
globalThis.document = { createElement: () => surface(1, 1) };
let queue = [], clock = 0;
globalThis.requestAnimationFrame = (f) => queue.push(f);
globalThis.cancelAnimationFrame = () => { queue = []; };
Object.defineProperty(globalThis, "performance", { value: { now: () => clock }, configurable: true });
const run = (ms, step = 50) => { for (const end = clock + ms; clock < end; ) { clock += step; const due = queue; queue = []; due.forEach((f) => f(clock)); } };

const { playTraining, stagingOf, SCENE } = await import("../src/render/training.js");
const { SETS, SKIES } = await import("../src/render/training-sets.js");
const { DRILLS } = await import("../src/domain/coaching.js");
const { facilityLife, LIVELY, buildingWorks, WORKS_MS } = await import("../src/render/facility-life.js");
const { facilityModel, windowRects } = await import("../src/render/facility-scene.js");
const { drawFacilityCard, CARD_W, CARD_H } = await import("../src/render/facility-card.js");
const { FACILITIES } = await import("../src/game-content.js");

const colors = { primary: "#2f6b52", secondary: "#e2b04a" };
const thrower = (event, k = 0) => ({ a: { id: "t" + k, name: "Test Thrower", event, rank: 0, personality: "steady", look: { skin: "#c98a5e", hair: "#3a2a20", style: k } }, quality: ["good", "great", "excellent"][k % 3], gains: [1.2, 0, 0.4, 0, 0], event, form: 0 });
const ctx = { tier: 1, gymLevel: 1, indoor: 1, testing: 1, stands: 1, trackColor: "#c4593f", season: 1, sky: "clear", crew: [], mascot: null };
const play = (drill, extra = {}, opts = {}) => { let reveals = 0; const beats = [], scene = playTraining(surface(), { drill, athletes: ["shot", "discus"].map(thrower), colors, ctx: { ...ctx, ...extra }, onReveal: () => reveals++, onBeat: (s) => beats.push(s), ...opts }); return { scene, beats, reveals: () => reveals }; };

test("every drill is staged somewhere real, and the physical ones change exercise as they improve", () => {
  const changes = [];
  for (const drill of Object.keys(DRILLS)) {
    const acts = [1, 2, 3, 4, 5].map((tier) => stagingOf(drill, tier));
    for (const s of acts) assert.ok(SETS[s.set] && s.reps > 0, drill);
    if (new Set(acts.map((s) => s.act)).size > 1) changes.push(drill);
  }
  for (const drill of ["sandbag", "ladder", "lifting", "acceleration", "medicine", "recovery", "shadow"]) assert.ok(changes.includes(drill), drill);
});

test("every drill plays through at every tier, sounds its reps and reveals once", () => {
  for (const drill of Object.keys(DRILLS)) for (let tier = 1; tier <= 5; tier++) {
    paints = 0;
    const p = play(drill, { tier });
    run(SCENE.end + 400, 100);
    assert.equal(p.reveals(), 1, `${drill} tier ${tier}`);
    assert.ok(paints > 100, `${drill} tier ${tier} paints`);
    p.scene.stop(); queue = [];
  }
});

test("every place plays in every sky and season", () => {
  const drills = Object.keys(DRILLS), seen = new Map(drills.map((d) => [stagingOf(d, 1).set, d]));
  for (const drill of seen.values()) for (const sky of Object.keys(SKIES)) for (let season = 0; season < 4; season++) {
    const p = play(drill, { sky, season }); run(300, 100); p.scene.stop(); queue = [];
  }
});

test("skipping goes straight to the ratings, and Reduce motion shows them at once", () => {
  const drill = Object.keys(DRILLS)[0], p = play(drill);
  run(300); assert.equal(p.reveals(), 0);
  p.scene.skip(); run(200); assert.equal(p.reveals(), 1); p.scene.stop(); queue = [];
  const still = play(drill, {}, { reduced: true });
  run(50); assert.equal(still.reveals(), 1);
  paints = 0; run(1000); assert.equal(paints, 0, "nothing keeps moving");
});

const env = { colors, season: 1, weather: "sunny", hour: 11, dark: 0, busy: 0.6 };
test("every building is alive at every level, in every season, weather and hour", () => {
  assert.deepEqual([...LIVELY].sort(), Object.keys(FACILITIES).sort());
  for (const type of LIVELY) for (let level = 1; level <= 3; level++) {
    const m = facilityModel(type, level, 3);
    assert.ok(facilityLife(m, 5000, env).length > 0, type + " has someone about");
    for (let season = 0; season < 4; season++) for (const weather of ["sunny", "rain", "snow"]) for (const [hour, dark] of [[8, 0], [19, 0.5], [22, 1]]) for (let now = 0; now < 30000; now += 2900)
      for (const d of facilityLife(m, now, { ...env, season, weather, hour, dark })) { assert.ok(d.y > m.depth, type + " stands in front of its own walls"); d.draw(context()); }
  }
});

test("Reduce motion holds the people still", () => {
  const trace = (type, now) => { const log = [], g = new Proxy({ globalAlpha: 1 }, { get: (t, k) => (k in t ? t[k] : (...a) => log.push(String(k) + a.filter((v) => typeof v !== "object"))), set: (t, k, v) => ((t[k] = v), true) }); facilityLife(facilityModel(type, 3, 2), now, { ...env, calm: true }).forEach((d) => d.draw(g)); return log.join("|"); };
  for (const type of LIVELY) assert.equal(trace(type, 0), trace(type, 7777), type);
});

test("windows that light up sit on the front wall and clear of the nameboard", () => {
  for (const type of LIVELY) for (let level = 1; level <= 3; level++) {
    const m = facilityModel(type, level, 4);
    for (const v of windowRects(m)) assert.ok(v.x >= m.main.x && v.x + v.w <= m.main.x + m.main.w && v.y >= m.main.y - m.main.h - 4 && v.y + v.h <= m.main.y, type + level);
  }
});

test("the builders and the Build window draw every type", () => {
  for (const type of LIVELY) {
    for (let ms = 0; ms <= WORKS_MS; ms += 200) buildingWorks(context(), facilityModel(type, 1, 0), ms, colors);
    for (let level = 1; level <= 3; level++) { paints = 0; drawFacilityCard(surface(CARD_W, CARD_H).getContext(), type, level, 900, { ...env, people: true }); assert.ok(paints > 1, type); }
  }
});
