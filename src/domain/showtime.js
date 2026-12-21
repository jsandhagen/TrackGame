// What makes a meet worth watching: the crowd's roar, a thrower's rhythm, the dare taken in the
// call room and the unfinished business a lost final leaves behind. Nothing here draws on the
// club's random stream, so seeded campaigns keep their other rolls.
import { EVENTS, EVENT_IDS } from "../game-content.js";
import { clamp, facilityLevel, addItem, ledgerAdd, count } from "./core.js";
import { competitionTier, circuitKey, divisionOf } from "./competition.js";
import { firstMeet } from "./progression.js";

// ── Crowd Roar ────────────────────────────────────────────────────────
// Your throwers fill the meter; a full one is spent on any one throw. It carries across events,
// so the question is which throw deserves it.
export const ROAR_FULL = 100;
export const ROAR_GAIN = { safe: 3, balanced: 5, attack: 9, pb: 8, lead: 8, record: 12, rival: 6, foul: -8 };
export const ROAR = { mark: 1.025, foul: 0.5 };
// A home crowd is louder, and louder still in a bigger grandstand.
export const roarCrowd = (s) => (s.match?.home ? 1.1 + 0.06 * facilityLevel(s, "stands") : 1);
export const roarReady = (s) => (s.match?.roar ?? 0) >= ROAR_FULL;
export function roarGain(s, beat) {
  if (beat.foul) return ROAR_GAIN.foul;
  const n = ROAR_GAIN[beat.tactic] + (beat.newPb && beat.previousPb > 0 ? ROAR_GAIN.pb : 0) + (beat.tookLead ? ROAR_GAIN.lead : 0) +
    (beat.worldRecord || beat.divisionRecord ? ROAR_GAIN.record : 0) + (beat.passedRival ? ROAR_GAIN.rival : 0);
  return Math.round(n * roarCrowd(s));
}

// ── Rhythm ────────────────────────────────────────────────────────────
// A clean "Bank it" sets up the same thrower's next attempt, whatever tactic it uses.
export const RHYTHM = { mark: 1.015, foul: 0.5 };

// ── Unfinished business ───────────────────────────────────────────────
// Every championship lost in a division makes the squad hungrier for the next one there.
export const GRIT_STEP = 0.01;
export const GRIT_MAX = 4;
const gritKey = (s) => circuitKey(competitionTier(s), s.competition?.stage ?? 0);
export const gritOf = (s) => (s.competition?.kind === "league" ? clamp(s.circuit.grit?.[gritKey(s)] || 0, 0, GRIT_MAX) : 0);
export function settleGrit(s, won) {
  const grit = (s.circuit.grit ??= {}), key = gritKey(s);
  if (won) delete grit[key];
  else grit[key] = Math.min(GRIT_MAX, (grit[key] || 0) + 1);
  return grit[key] || 0;
}

// ── Dares ─────────────────────────────────────────────────────────────
// Three on offer in the call room; take one or none. A missed dare costs nothing.
export const DARE_LEVELS = [
  { name: "Cool", pay: 1, fans: 5, insights: 0 },
  { name: "Bold", pay: 2.2, fans: 12, insights: 3 },
  { name: "Wild", pay: 4, fans: 25, insights: 5, item: "shake" },
];
const evName = (d) => EVENTS[d.event].name.toLowerCase();
const rowsOf = (m, i) => m.fields[i].home;
const legalBest = (e) => Math.max(0, ...e.marks.filter((x) => x != null));
const closedAt = (m, d) => !!m.closed[EVENT_IDS.indexOf(d.event)];
// Event winners need only the marks: the best mark by either side (countback settles at the close).
const leads = (m, i) => {
  const best = (side) => Math.max(0, ...m.fields[i][side].map(legalBest));
  return best("home") > 0 && best("home") >= best("away");
};
// check(m, dare) → { n, of, done, failed }: progress so far. done can still be undone by a rival
// until `closed`; the verdict is read when the meet is over.
export const DARES = {
  clean: { level: 0, event: true, name: "Clean hands", text: (d) => `No fouls from your throwers in the ${evName(d)}`,
    check: (m, d) => { const marks = rowsOf(m, EVENT_IDS.indexOf(d.event)).flatMap((e) => e.marks), failed = marks.includes(null); return { done: closedAt(m, d) && marks.length > 0 && !failed, failed }; } },
  own: { level: 0, event: true, name: "Own the circle", text: (d) => `Win the ${evName(d)}`,
    check: (m, d) => { const ok = leads(m, EVENT_IDS.indexOf(d.event)); return { done: closedAt(m, d) && ok, failed: closedAt(m, d) && !ok }; } },
  lastgasp: { level: 1, name: "Best till last", text: (d) => `${d.n} throwers improve on their final throw`, check: (m, d) => ({ n: m.tally.lastGasps, of: d.n, done: m.tally.lastGasps >= d.n }) },
  daredevil: { level: 1, name: "Daredevils", text: (d) => `Land ${d.n} clean All out throws`, check: (m, d) => ({ n: m.tally.bold, of: d.n, done: m.tally.bold >= d.n }) },
  roof: { level: 1, name: "Raise the roof", text: () => "Move up a place on a Crowd Roar throw", check: (m) => ({ done: m.tally.roarMoves > 0 }) },
  sweep: { level: 2, event: true, squad: 6, name: "Clean sweep", text: (d) => (d.n === 3 ? `Take all three podium places in the ${evName(d)}` : `Take two podium places in the ${evName(d)}`),
    check: (m, d) => {
      const f = m.fields[EVENT_IDS.indexOf(d.event)], all = [...f.home.map((e) => [legalBest(e), 1]), ...f.away.map((e) => [legalBest(e), 0])].filter(([v]) => v > 0).sort((a, b) => b[0] - a[0]);
      const n = all.slice(0, 3).reduce((t, [, us]) => t + us, 0);
      return { n, of: d.n, done: closedAt(m, d) && n >= d.n, failed: closedAt(m, d) && n < d.n };
    } },
  house: { level: 2, name: "Full house", text: () => "Win all four events",
    check: (m) => { const won = EVENT_IDS.filter((_, i) => m.closed[i] && leads(m, i)).length, lost = EVENT_IDS.some((_, i) => m.closed[i] && !leads(m, i)); return { n: won, of: 4, done: won === 4, failed: lost }; } },
  distance: { level: 2, event: true, name: "Off the chart", text: (d) => `Throw ${d.metres.toFixed(2)} m in the ${evName(d)}`,
    check: (m, d) => { const ok = rowsOf(m, EVENT_IDS.indexOf(d.event)).some((e) => legalBest(e) >= d.metres); return { done: ok, failed: closedAt(m, d) && !ok }; } },
};
const hash = (text) => {
  let x = 2166136261;
  for (const c of text) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  return (x ^ (x >>> 13)) >>> 0;
};
// Offers are fixed for a meet: changing the lineup or postponing never rerolls them.
const dareKey = (s) => s.season + ":" + (s.counters.meets || 0);
export function dareOffers(s) {
  if (!s.competition || firstMeet(s)) return [];
  const key = dareKey(s), championship = s.competition.kind === "league" && s.fixture === 3,
    division = divisionOf(competitionTier(s), s.competition.stage ?? 0);
  return DARE_LEVELS.map((_, level) => {
    const pool = Object.keys(DARES).filter((id) => DARES[id].level === level && s.roster.length >= (DARES[id].squad || 0)),
      id = pool[hash(key + level + s.weatherSeed) % pool.length], event = EVENT_IDS[hash(s.weatherSeed + key + "e" + level) % 4];
    return {
      id, level,
      ...(DARES[id].event ? { event } : {}),
      ...(id === "lastgasp" ? { n: championship ? 2 : 3 } : id === "daredevil" ? { n: 5 } : id === "sweep" ? { n: championship ? 2 : 3 } : {}),
      ...(id === "distance" ? { metres: division.marks[event][1] } : {}),
    };
  });
}
export function dareReward(s, dare, kind = s.match?.kind ?? s.competition?.kind) {
  const L = competitionTier(s), D = DARE_LEVELS[dare.level];
  return { money: Math.round(((60 + 35 * L) * D.pay * (kind === "duel" ? 0.6 : 1)) / 5) * 5, fans: D.fans * (1 + L), insights: D.insights, item: D.item || null };
}
export const dareText = (d) => DARES[d.id].text(d);
export const chosenDare = (s) => (s.dare?.key === dareKey(s) ? dareOffers(s).find((d) => d.level === s.dare.level) || null : null);
// Taking the dare already held hands it back.
export function takeDare(s, level) {
  if (s.match || !dareOffers(s).some((d) => d.level === level)) return false;
  s.dare = chosenDare(s)?.level === level ? null : { key: dareKey(s), level };
  return true;
}

// ── Meet lifecycle ────────────────────────────────────────────────────
export const freshTally = () => ({ bold: 0, lastGasps: 0, roars: 0, roarMoves: 0 });
export function openShow(s, first) {
  const m = s.match;
  // The very first duel stays simple: no meter and no dare.
  if (first) return;
  m.roar = 0;
  m.tally = freshTally();
  m.dare = chosenDare(s);
  m.grit = m.leagueChampionship ? gritOf(s) : 0;
}
// After one of your throws: fill or spend the meter, and count what a dare may ask for.
export function recordShow(s, beat) {
  const m = s.match;
  if (m.roar == null || beat.side !== "home") return;
  beat.before = { roar: m.roar, tally: { ...m.tally } };
  beat.roarGain = beat.roar ? 0 : roarGain(s, beat);
  m.roar = beat.roar ? 0 : clamp(m.roar + beat.roarGain, 0, ROAR_FULL);
  beat.roarFilled = m.roar >= ROAR_FULL && beat.before.roar < ROAR_FULL;
  if (beat.roar) {
    m.tally.roars++;
    if (!beat.foul && beat.place != null && (beat.previousPlace == null || beat.place < beat.previousPlace)) m.tally.roarMoves++;
  }
  if (beat.foul) return;
  if (beat.tactic === "attack") m.tally.bold++;
  if (beat.lastAttempt && beat.improvement > 0) m.tally.lastGasps++;
}
// While a throw is in the air its result stays hidden, so the meter and the dare read as they did
// before it. hide is the presenter's { side, eventIndex, attempt }.
export const roarShown = (s, hide) => (hide && s.match.last?.before ? s.match.last.before.roar : s.match.roar);
export function dareProgress(s, hide) {
  const m = s.match;
  if (!m?.dare || !m.fields) return null;
  let view = m;
  if (hide) {
    const fields = m.fields.map((f, i) => (i !== hide.eventIndex ? f : { ...f, [hide.side]: f[hide.side].map((e, n) => (n === m.entryIndex ? { ...e, marks: e.marks.slice(0, hide.attempt) } : e)) }));
    view = { ...m, fields, tally: m.last?.before?.tally || m.tally };
  }
  const r = DARES[m.dare.id].check(view, m.dare);
  return { ...r, failed: !r.done && (!!r.failed || m.phase === "complete") };
}
export function settleDare(s, rewards) {
  const m = s.match;
  if (!m.dare) return;
  const done = dareProgress(s).done, prize = dareReward(s, m.dare);
  rewards.dare = { ...m.dare, done, ...(done ? { prize } : {}) };
  s.dare = null;
  if (!done) return;
  s.money += prize.money;
  rewards.money += prize.money;
  ledgerAdd(s, "money", "Dares", prize.money);
  if (prize.insights) {
    s.coaching.insights += prize.insights;
    ledgerAdd(s, "insights", "Dares", prize.insights);
  }
  if (prize.item) {
    addItem(s, prize.item);
    rewards.items.push(prize.item);
  }
  count(s, "dares");
}
