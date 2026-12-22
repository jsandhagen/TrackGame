import { canvas, rect } from "./pixel.js";
import { facilityModel, drawFacilityGround, drawFacilityStructure } from "./facility-scene.js";
import { facilityLife } from "./facility-life.js";

// A building's picture for the Build window: the same art, grounds and people as on the map, cropped
// to the plot, so what you buy is what goes up. The still part is painted once per look.
export const CARD_W = 112,
  CARD_H = 84,
  CARD_BASELINE = 64;
const LAWN = ["#8cbc62", "#7cae58", "#a8a658", "#dfe6e0"],
  stills = new Map();
function still(type, level, season, colors) {
  const key = [type, level, season, colors.primary, colors.secondary].join(":");
  if (stills.has(key)) return stills.get(key);
  // Plot 0 stands in for every plot; the crop leaves the pavement along the foot.
  const m = facilityModel(type, level, 0), c = canvas(CARD_W, CARD_H), g = c.getContext("2d"), oy = m.b - CARD_BASELINE, pave = m.gate[1] + 1 - oy;
  rect(g, 0, 0, CARD_W, CARD_H, LAWN[season]);
  rect(g, 0, pave, CARD_W, CARD_H - pave, season === 3 ? "#e2ded8" : "#d8c8a4");
  rect(g, 0, pave, CARD_W, 1, season === 3 ? "#f4f2ee" : "#ece0c2");
  g.save(); g.translate(-m.x, -oy);
  drawFacilityGround(g, m, season); drawFacilityStructure(g, m, season, colors, 0);
  g.restore();
  if (stills.size > 80) stills.clear();
  stills.set(key, { m, c, oy });
  return stills.get(key);
}
// o: { colors, season, weather, calm, people }. Without `people` it is the empty building.
export function drawFacilityCard(g, type, level, now, o) {
  const { m, c, oy } = still(type, level, o.season ?? 1, o.colors);
  g.drawImage(c, 0, 0);
  if (!o.people) return;
  g.save(); g.translate(-m.x, -oy);
  // Always mid-morning here, so there is something to see whatever the hour outside.
  for (const d of facilityLife(m, now, { colors: o.colors, season: o.season ?? 1, weather: o.weather, hour: 11, dark: 0, busy: 0.5, calm: o.calm }).sort((a, b) => a.y - b.y)) d.draw(g);
  g.restore();
}
