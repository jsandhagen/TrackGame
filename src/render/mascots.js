// The mascots: a big-headed animal in the club's shirt who works the touchline at meets and
// potters about the infield on training days. One body, drawn once per species, kit, pose and frame.
import { canvas, rect, ellipse, poly, line, px, shade, outlined } from "./pixel.js";

const SPECIES = {
  bear: { fur: "#9a6438", pale: "#e0b888" },
  hare: { fur: "#c8b8a4", pale: "#f6ede0" },
  otter: { fur: "#7a5640", pale: "#e4cdb0" },
  fox: { fur: "#d9702e", pale: "#fbf0e0" },
  owl: { fur: "#7d6a58", pale: "#e8d8b8" },
  ram: { fur: "#ece6d8", pale: "#4a4440" },
  lion: { fur: "#e0a545", pale: "#f8e4b8" },
  goat: { fur: "#f4f1ea", pale: "#e2cfc0" },
};
const W = 34, H = 42, FOOT = 40, CX = 17;
const cache = new Map();

function ears(g, id, y, fur, pale, pose) {
  const both = (fn) => (fn(-1), fn(1));
  if (id === "bear") both((d) => (ellipse(g, CX + d * 7, y - 6, 3, 3, fur), ellipse(g, CX + d * 7, y - 6, 1.5, 1.5, pale)));
  else if (id === "hare") both((d) => {
    // The ears splay on the leap so even the highest frame fits the portrait.
    const dx = pose === "cheer" ? 9 : d === 1 ? 7 : 5;
    const tip = Math.max(3, y - 13);
    line(g, CX + d * 4, y - 5, CX + d * dx, tip, fur, 5);
    line(g, CX + d * 4, y - 7, CX + d * dx, tip + 1, "#ee9394", 2);
  });
  else if (id === "otter") both((d) => ellipse(g, CX + d * 8, y - 4, 2, 2, fur));
  else if (id === "fox") both((d) => (poly(g, [[CX + d * 9, y - 1], [CX + d * 7, y - 12], [CX + d * 1, y - 5]], fur), poly(g, [[CX + d * 7, y - 4], [CX + d * 6.5, y - 9], [CX + d * 3, y - 5]], "#4a2c20")));
  else if (id === "owl") both((d) => poly(g, [[CX + d * 8, y - 2], [CX + d * 8, y - 11], [CX + d * 1, y - 6]], fur));
  else if (id === "goat") both((d) => { for (let k = 0; k < 7; k++) rect(g, CX + d * (3 + k * 0.5) - 1, y - 7 - k, 2, 1, "#b8a888"); rect(g, CX + d * 10 - 2, y - 2, 4, 2, fur); });
}
function face(g, id, y, pose, d) {
  const { fur, pale } = d, ink = "#241c1c";
  if (id === "lion") {
    for (let k = 0; k < 12; k++) ellipse(g, CX + Math.cos((k / 12) * Math.PI * 2) * 9, y + Math.sin((k / 12) * Math.PI * 2) * 8, 3, 3, "#a85a24");
  }
  if (id === "ram") for (const s of [-1, 1]) { ellipse(g, CX + s * 9, y, 4, 5, "#b8955c"); ellipse(g, CX + s * 9, y + 1, 2, 2.5, "#8a6a3c"); }
  ears(g, id, y, fur, pale, pose);
  ellipse(g, CX, y + 1, 10, 8, shade(fur, -.32));
  ellipse(g, CX, y, 10, 8, fur);
  if (id === "fox") for (const dir of [-1, 1])
    poly(g, [[CX + dir * 10, y], [CX + dir * 3, y + 3], [CX + dir * 4, y + 7]], pale);
  rect(g, CX - 5, y - 7, 6, 1, shade(fur, 0.35));
  if (id === "ram") { ellipse(g, CX, y + 1, 6, 6, pale); for (const x of [-4, -1, 2]) ellipse(g, CX + x + 1, y - 6, 2.5, 2, fur); }
  else if (id === "owl") for (const s of [-1, 1]) ellipse(g, CX + s * 4, y - 1, 4, 4, pale);
  else ellipse(g, CX, y + 4, id === "fox" ? 7 : 5, 3, pale);
  // Eyes: open and shining, happy arcs, or squeezed shut.
  const eye = id === "ram" ? "#fff6dc" : ink;
  for (const s of [-1, 1]) {
    const x = CX + s * 4;
    if (pose === "cheer") { rect(g, x - 1, y - 2, 2, 1, eye); px(g, x - 2, y - 1, eye); px(g, x + 1, y - 1, eye); }
    else if (pose === "sad") rect(g, x - 1, y - 1, 3, 1, eye);
    else { rect(g, x - 1, y - 3, 3, 4, eye); px(g, x - 1, y - 2, id === "ram" ? ink : "#ffffff"); }
  }
  // Nose, mouth and what makes each one itself.
  if (id === "owl") poly(g, [[CX - 2, y + 1], [CX + 2, y + 1], [CX, y + 5]], "#e8a030");
  else {
    rect(g, CX - 1, y + 2, 3, 2, id === "hare" ? "#d9727a" : id === "ram" ? "#e8b8a8" : ink);
    if (pose === "cheer") rect(g, CX - 1, y + 5, 3, 2, "#b0383a");
    else if (pose === "sad") rect(g, CX - 1, y + 6, 3, 1, id === "ram" ? "#e8b8a8" : ink);
    else {
      const lip = id === "ram" ? "#e8b8a8" : ink;
      rect(g, CX, y + 4, 1, 2, lip);
      for (const dir of [-1, 1]) px(g, CX + dir, y + 5, lip);
    }
  }
  if (id === "hare") rect(g, CX - 1, y + 6, 3, 2, "#ffffff");
  if (id === "otter") for (const s of [-1, 1]) for (const k of [3, 5]) line(g, CX + s * 5, y + k, CX + s * 9, y + k + (k === 5 ? 1 : 0), "#f4ead8");
  if (id === "goat") { rect(g, CX - 1, y + 7, 3, 4, "#d8cdb8"); rect(g, CX, y + 11, 1, 1, "#d8cdb8"); }
}
function draw(id, colors, pose, frame) {
  const c = canvas(W, H), g = c.getContext("2d"), d = SPECIES[id] || SPECIES.bear, { fur, pale } = d,
    lift = pose === "cheer" ? (frame ? 4 : 0) : pose === "idle" && frame ? 1 : 0,
    base = FOOT - (pose === "cheer" ? lift : 0), head = base - 23 + (pose === "sad" ? 2 : pose === "idle" ? lift : 0);
  // Tail behind, then feet, body and shirt.
  if (id === "fox") { ellipse(g, CX + 10, base - 8, 5, 3, fur); ellipse(g, CX + 14, base - 9, 2, 2, pale); }
  else if (id === "otter") ellipse(g, CX + 10, base - 3, 5, 2, fur);
  else if (id === "hare" || id === "ram") ellipse(g, CX + 8, base - 6, 3, 3, id === "hare" ? "#ffffff" : fur);
  const stride = pose === "walk" ? (frame ? 1 : -1) : 0;
  for (const side of [-1, 1]) {
    const x = CX + side * 4, y = base - (side === stride ? 3 : 1);
    ellipse(g, x, y, 4, 2, id === "owl" ? "#e8a030" : shade(fur, -.25));
    rect(g, x - 2, y - 1, 3, 1, shade(fur, .2));
  }
  ellipse(g, CX, base - 8, 8, 7, shade(fur, -.16));
  rect(g, CX - 7, base - 15, 14, 11, colors.primary);
  rect(g, CX - 7, base - 10, 14, 2, colors.secondary);
  rect(g, CX - 7, base - 14, 2, 9, shade(colors.primary, .25));
  rect(g, CX + 5, base - 14, 2, 10, shade(colors.primary, -.36));
  rect(g, CX - 6, base - 5, 12, 1, shade(colors.primary, -.4));

  // Clap at chest height, keeping the face visible. A pale paw and a
  // darker edge separate each arm from the cheek in the smaller map sprite.
  const arm = (side, x, y) => {
    const shoulder = CX + side * 7, start = base - 12;
    line(g, shoulder, start, x, y, shade(fur, -.5), 5);
    line(g, shoulder, start, x, y - 1, fur, 3);
    ellipse(g, x, y, 3, 3, shade(fur, -.5));
    ellipse(g, x, y - 1, 2, 2, shade(fur, .22));
  };
  if (pose === "cheer") for (const side of [-1, 1]) arm(side, CX + side * 13, head - (frame ? 4 : 1));
  face(g, id, head, pose, d);
  for (const side of [-1, 1]) {
    if (pose === "clap") arm(side, CX + side * (frame ? 3 : 11), base - 11);
    else if (pose === "sad") arm(side, CX + side * 8, head + 4);
    else if (pose !== "cheer") arm(side, CX + side * 11, base - 7 - side * stride * 2);
  }
  // The GOAT wears a medal, naturally.
  if (id === "goat") { rect(g, CX - 1, base - 11, 3, 3, "#f2c94c"); px(g, CX - 1, base - 11, "#fff6c8"); }
  return outlined(c);
}
export function mascotSprite(id, colors, pose = "idle", frame = 0) {
  const key = [id, colors.primary, colors.secondary, pose, frame].join();
  if (!cache.has(key)) {
    if (cache.size > 160) cache.delete(cache.keys().next().value);
    cache.set(key, draw(id, colors, pose, frame));
  }
  return cache.get(key);
}
// Draw one standing at (x, y).
export function mascot(g, id, colors, x, y, { pose = "idle", frame = 0, scale = 2 } = {}) {
  const img = mascotSprite(id, colors, pose, frame);
  g.drawImage(img, Math.round(x - CX * scale), Math.round(y - FOOT * scale), W * scale, H * scale);
}
// A portrait for menus and cards.
export function paintMascot(c, id, colors, pose = "idle") {
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, c.width, c.height);
  const scale = Math.max(1, Math.floor(c.height / H));
  g.drawImage(mascotSprite(id, colors, pose, 0), Math.round((c.width - W * scale) / 2), c.height - H * scale, W * scale, H * scale);
}
