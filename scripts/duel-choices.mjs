// Replay identical starter duels with different calls. Count dare conditions
// independently of the three offers, without paying any prizes.
import * as G from "../tests/helpers/developed-club.js";

const plans = {
  suggested: null,
  controlled: ["balanced"],
  attack: ["attack"],
  setup: ["safe", "attack", "balanced"],
  conservative: ["safe", "balanced", "balanced"],
};
const results = Object.fromEntries(Object.keys(plans).map(id =>
  [id, { wins: 0, throws: 0, fouls: 0, roars: 0, daredevil: 0, roof: 0, lastgasp: 0 }]));
for (let seed = 1; seed <= 100; seed++) {
  const starter = G.newGame(seed);
  starter.settings.meetMode = "coach";
  starter.counters.meets = 1;
  G.enterCompetition(starter, { kind: "duel", tier: 0 });
  starter.day = starter.matchDay;
  if (!G.startMatch(starter)) throw new Error(`Unable to start seed ${seed}`);
  for (const [id, plan] of Object.entries(plans)) {
    const s = structuredClone(starter), m = s.match, stats = results[id];
    while (m.phase !== "complete") {
      if (m.phase !== "decide") {
        G.advanceMatch(s);
        continue;
      }
      const attempt = m.homeMarks[m.eventIndex].length;
      const tactic = plan ? plan[attempt % plan.length] : m.last.recommended;
      const beat = G.decideThrow(s, tactic, "good", false, G.roarReady(s) && tactic !== "safe");
      stats.throws++;
      if (beat.foul) stats.fouls++;
    }
    if (m.last.win) stats.wins++;
    stats.roars += m.tally.roars;
    for (const [key, n] of [["daredevil", 5], ["roof", 1], ["lastgasp", 3]]) {
      if (G.DARES[key].check(m, { n }).done) stats[key]++;
    }
  }
}
console.table(results);
