import test from "node:test";
import assert from "node:assert/strict";
import * as G from "./helpers/developed-club.js";
import { validateCampaign } from "../src/domain/campaign-save.js";
import { CUSTOMISE, EVENT_IDS, MASCOTS, rivalMascot } from "../src/game-content.js";
import { hasCutIn, isHighlight, clapsFor, clapTimes, throwTiming, CLAPS } from "../src/render/meet-presentation.js";
import { throwShot } from "../src/render/meet-camera.js";
import { lobby, decide, meetBar, meetComplete, club } from "../src/ui/pages.js";

function duel(seed = 77, mode = "coach") {
  const s = G.newGame(seed);
  s.settings.meetMode = mode;
  s.counters.meets = Math.max(1, s.counters.meets || 0);
  G.enterCompetition(s, { kind: "duel", tier: 0 });
  s.day = s.matchDay;
  return s;
}
// Play on to your next decision.
function toDecision(s) {
  for (let i = 0; i < 400 && s.match.phase !== "decide" && s.match.phase !== "complete"; i++) G.advanceMatch(s);
  return s.match.phase === "decide";
}
const finish = (s) => { G.simulateMatch(s); return s.match.rewards; };

test("clean throws fill the crowd meter, bold ones fastest, and fouls drain it", () => {
  const s = duel();
  G.startMatch(s);
  assert.equal(s.match.roar, 0);
  s.match.home = false;
  const gain = (extra) => G.roarGain(s, { tactic: "balanced", ...extra });
  assert(gain({ tactic: "safe" }) < gain({}) && gain({}) < gain({ tactic: "attack" }));
  assert(gain({ newPb: true, previousPb: 10 }) > gain({}));
  assert.equal(gain({ newPb: true, previousPb: 0 }), gain({}), "a first mark is not a PB worth roaring for");
  assert(gain({ foul: true }) < 0);
  const away = gain({ tactic: "attack" });
  s.match.home = true;
  assert(gain({ tactic: "attack" }) > away, "the home crowd is louder");
});

test("a full meter buys one longer, safer throw and is then spent; an empty one buys nothing", () => {
  const s = duel();
  G.startMatch(s);
  assert(toDecision(s));
  const plain = G.throwPreview(s, "attack"), early = G.throwPreview(s, "attack", "good", false, true);
  assert.equal(early.center, plain.center, "no roar before the meter is full");
  s.match.roar = G.ROAR_FULL;
  const loud = G.throwPreview(s, "attack", "good", false, true);
  assert(loud.center > plain.center && loud.foul < plain.foul);
  const beat = G.decideThrow(s, "attack", "good", false, true);
  assert(beat.roar && beat.activations.includes("Crowd Roar") && hasCutIn(beat));
  assert.equal(s.match.roar, 0);
  assert.equal(s.match.tally.roars, 1);
  toDecision(s);
  assert.equal(G.decideThrow(s, "attack", "good", false, true).roar, false);
});

test("a banked clean mark sets up the same thrower's next attempt, once", () => {
  const s = duel(91);
  G.startMatch(s);
  assert(toDecision(s));
  const id = G.homeAthlete(s).id;
  assert(!G.throwPreview(s, "balanced").rhythm);
  let banked;
  do banked = G.decideThrow(s, "safe"); while (banked.foul && toDecision(s));
  while (toDecision(s) && G.homeAthlete(s).id !== id) G.decideThrow(s, "balanced");
  const ready = G.throwPreview(s, "attack");
  assert(ready.rhythm);
  G.decideThrow(s, "attack");
  while (toDecision(s) && G.homeAthlete(s).id !== id) G.decideThrow(s, "balanced");
  if (G.homeAthlete(s).id === id) assert(!G.throwPreview(s, "attack").rhythm);
});

test("offers are fixed for a meet, use no random draws and rise in reward", () => {
  const s = duel(), rng = s.rng, offers = G.dareOffers(s);
  assert.deepEqual(offers.map((d) => d.level), [0, 1, 2]);
  assert.deepEqual(G.dareOffers(s), offers);
  assert(G.takeDare(s, 1) && G.chosenDare(s).level === 1);
  assert(G.takeDare(s, 2) && G.chosenDare(s).level === 2, "taking another swaps it");
  assert(G.takeDare(s, 2) && G.chosenDare(s) === null, "taking it again hands it back");
  assert.deepEqual(s.rng, rng);
  const pay = offers.map((d) => G.dareReward(s, d).money);
  assert(pay[0] < pay[1] && pay[1] < pay[2]);
  for (const d of offers) assert(G.dareText(d).length > 5 && !/undefined|NaN/.test(G.dareText(d)));
});

test("a dare pays once when it is done and costs nothing when it is missed", () => {
  for (const [done, dare] of [[true, { id: "daredevil", level: 1, n: 1 }], [true, { id: "distance", level: 2, event: "shot", metres: 1 }], [false, { id: "distance", level: 2, event: "shot", metres: 90 }]]) {
    // The same meet twice, with and without the dare: everything else must match.
    const play = (taken) => {
      const s = duel(12);
      G.startMatch(s);
      s.match.dare = taken;
      for (let i = 0; i < 4 && toDecision(s); i++) G.decideThrow(s, "attack");
      return { s, r: finish(s) };
    };
    const plain = play(null), dared = play(dare), prize = done ? G.dareReward(dared.s, dare) : { money: 0, fans: 0, insights: 0 };
    assert.equal(dared.r.dare.done, done);
    assert.equal(!!dared.r.dare.prize, done);
    for (const key of ["money", "insights"]) assert.equal(dared.r[key] - plain.r[key], prize[key], key + " on the receipt");
    assert.equal(dared.s.money - plain.s.money, prize.money);
    assert.equal(dared.s.coaching.insights - plain.s.coaching.insights, prize.insights);
    assert(done ? dared.s.fans > plain.s.fans : dared.s.fans === plain.s.fans);
    assert.equal((dared.s.bag.shake || 0) - (plain.s.bag.shake || 0), prize.item ? 1 : 0);
    assert.equal(dared.s.dare, null);
    assert.deepEqual(dared.s.rng, plain.s.rng);
    validateCampaign(structuredClone(dared.s));
  }
});

test("every dare can be read at the start, mid-meet and at the end", () => {
  for (const [id, D] of Object.entries(G.DARES)) {
    const s = duel(30);
    G.startMatch(s);
    s.match.dare = { id, level: D.level, ...(D.event ? { event: "discus" } : {}), n: 3, metres: 30 };
    assert.equal(G.dareProgress(s).failed, false);
    toDecision(s);
    G.decideThrow(s, "balanced");
    validateCampaign(structuredClone(s));
    G.dareProgress(s);
    finish(s);
    const p = G.dareProgress(s);
    assert.notEqual(!!p.done, p.failed, id + " ends either done or missed");
  }
});

test("the meter and the dare keep a throw's secret until it lands", () => {
  const s = duel(44);
  G.startMatch(s);
  s.match.dare = { id: "distance", level: 2, event: "shot", metres: 1 };
  assert(toDecision(s));
  let beat;
  do beat = G.decideThrow(s, "attack"); while (beat.foul && toDecision(s));
  const hide = { side: "home", eventIndex: beat.eventIndex, attempt: beat.attempt };
  assert.equal(G.roarShown(s, hide), beat.before.roar);
  assert.equal(G.roarShown(s, null), s.match.roar);
  assert.notEqual(s.match.roar, beat.before.roar);
  assert.equal(G.dareProgress(s, hide).done, false);
  assert.equal(G.dareProgress(s, null).done, true);
  const html = meetBar(s, { hide });
  assert(html.includes(`aria-valuenow="${beat.before.roar}"`));
});

test("each lost championship adds one step of unfinished business until it is won", () => {
  const s = duel();
  s.competition = { ...s.competition, kind: "league", tier: 0, stage: 1 };
  assert.equal(G.gritOf(s), 0);
  for (let i = 1; i <= G.GRIT_MAX + 2; i++) assert.equal(G.settleGrit(s, false), Math.min(i, G.GRIT_MAX));
  assert.equal(G.gritOf(s), G.GRIT_MAX);
  s.competition.stage = 0;
  assert.equal(G.gritOf(s), 0, "it belongs to one division");
  s.competition.stage = 1;
  assert.equal(G.settleGrit(s, true), 0);
  assert.equal(G.gritOf(s), 0);
});

test("saves without any of this still load, and broken values are refused", () => {
  const s = duel();
  G.takeDare(s, 0);
  G.startMatch(s);
  toDecision(s);
  const back = validateCampaign(structuredClone(s));
  assert.deepEqual(back.match.dare, s.match.dare);
  assert.equal(back.match.roar, s.match.roar);
  const old = structuredClone(s);
  for (const k of ["roar", "tally", "dare", "grit"]) delete old.match[k];
  delete old.dare;
  delete old.stadiumStyle.mascot;
  const loaded = validateCampaign(old);
  assert(!meetBar(loaded, {}).includes("show-bar"));
  assert(decide(loaded, {}).includes("tactics"));
  G.simulateMatch(loaded);
  assert.equal(loaded.match.phase, "complete");
  for (const spoil of [(x) => (x.match.roar = 900), (x) => (x.match.dare.id = "constructor"), (x) => (x.match.grit = 50), (x) => (x.circuit.grit = { "9:9": 1 }), (x) => (x.dare = { key: "1:1", level: 7 })]) {
    const x = structuredClone(s);
    spoil(x);
    assert.throws(() => validateCampaign(x));
  }
});

test("the first duel stays simple: no dares and no meter", () => {
  const s = G.newGame(3);
  s.counters.meets = 0;
  const fresh = { ...s };
  if (!G.firstMeet(fresh)) return;
  assert.deepEqual(G.dareOffers(fresh), []);
});

test("the pages offer the dare, the roar and the verdict", () => {
  const s = duel();
  assert.equal(lobby(s, {}).match(/data-act="dare"/g).length, 3);
  G.takeDare(s, 1);
  assert(lobby(s, {}).includes("You're on!"));
  G.startMatch(s);
  assert(toDecision(s));
  assert(!decide(s, {}).includes('data-act="roar"'));
  s.match.roar = G.ROAR_FULL;
  assert(decide(s, {}).includes("Call for the Crowd Roar"));
  assert(decide(s, { roar: true }).includes("on its feet"));
  assert(meetBar(s, {}).includes("ROAR READY"));
  finish(s);
  assert.match(meetComplete(s, {}), /Dare (done!|missed)/);
});

test("the slow handclap closes up on the release, and a roar opens on the crowd", () => {
  const timing = throwTiming({ event: "jav", mark: 60 }), claps = clapTimes(timing.releaseAt), gaps = claps.slice(1).map((t, i) => t - claps[i]);
  assert.equal(claps.length, CLAPS);
  assert(gaps.every((g, i) => i === 0 || g < gaps[i - 1]) && claps.at(-1) <= timing.releaseAt + 1);
  assert(clapsFor({ type: "throw", side: "home", lastAttempt: true }) && !clapsFor({ type: "throw", side: "away", lastAttempt: true }));
  assert(isHighlight({ type: "throw", roar: true }));
  const [, top] = throwShot("crowd", { thrower: [96, 214] }).rect;
  assert(top < 34, "the back row of the stand is in the frame");
});

test("mascots: every one has a name, rivals never bring yours, and the Look tab shows them", () => {
  assert.deepEqual(Object.keys(MASCOTS), Object.keys(CUSTOMISE.mascot.options));
  for (const mine of Object.keys(MASCOTS)) for (const club of ["Oakridge TC", "Meadow Vale", "Zephyr Athletics", "Granite City", ""]) {
    const theirs = rivalMascot(club, mine);
    assert(MASCOTS[theirs] && theirs !== mine);
    assert.equal(rivalMascot(club, mine), theirs);
  }
  const s = duel();
  s.money = 1e5; s.fans = 1e5;
  assert(G.buyCustom(s, "mascot", "otter"));
  assert.equal(validateCampaign(structuredClone(s)).stadiumStyle.mascot, "otter");
  const look = club(s, {}, { tabs: { club: "looks" } });
  for (const k of Object.keys(MASCOTS)) assert(look.includes(`data-mascot="${k}"`));
  assert.equal(EVENT_IDS.length, 4);
});

test("mascot advice connects a live dare to the current throw without changing the call", () => {
  const s = duel();
  G.startMatch(s);
  assert(toDecision(s));
  const m = s.match;
  assert.doesNotMatch(decide(s, {}), /mascot-advice/);
  m.dare = { id: "daredevil", level: 1, n: 5 };
  const before = structuredClone(s);
  const panel = decide(s, {});
  assert.match(panel, /Chuck · Daredevils/);
  assert.match(panel, /Bank it cleanly/);
  assert.match(panel, /For points/);
  assert.deepEqual(s, before);
  m.tally.bold = 4;
  assert.match(decide(s, { sig: true }), /1 clean All out throw left/);
  m.tally.bold = 5;
  assert.doesNotMatch(decide(s, {}), /mascot-advice/);
  m.dare = { id: "clean", level: 0, event: "discus" };
  assert.doesNotMatch(decide(s, {}), /mascot-advice/);
  m.dare.event = "shot";
  s.stadiumStyle.mascot = "fox";
  assert.match(decide(s, {}), /Sector · Clean hands/);
  m.fields[0].home[0].marks.push(null);
  assert.doesNotMatch(decide(s, {}), /mascot-advice/);
});

test("the last call uses the active athlete's mark and stops promising another attempt", () => {
  const s = duel();
  G.startMatch(s);
  assert(toDecision(s));
  const m = s.match;
  m.dare = { id: "lastgasp", level: 1, n: 3 };
  m.fields[0].home[m.entryIndex].marks.push(9.13, 8.91);
  const panel = decide(s, {});
  assert.match(panel, /Beat 9.13 m/);
  assert.doesNotMatch(panel, /Sets up your next throw/);
  m.roar = G.ROAR_FULL;
  assert.doesNotMatch(decide(s, {}), /class="builds"/);
});
