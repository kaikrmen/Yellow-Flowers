// flower.js
// The maths of the sunflower. No library, only sine, cosine and patience.
//
// A flower is a cloud of points. For each point we ask three questions:
//   1. Where is it in space?        (x, y, z)
//   2. Where does it fall on screen? (turn it, then flatten it)
//   3. How much light does it get?   (that picks the colour and character)

const PETALS = 21; // A Fibonacci number, the 21st of September, and odd.
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // 137.5 degrees
const DISC = 0.36; // Radius of the brown middle. The whole flower measures 1.

// The three flowers of the page. Add your own: these numbers are its recipe.
//   petals  always odd, so that "loves me, loves me not" ends well
//   width   of each petal, length: how long, disc: radius of the middle
//   cup     true when the petals stand up like a glass, as in a tulip
const KINDS = {
  sunflower: { petals: PETALS, width: 0.125, length: 0.66, disc: DISC, cup: false },
  daisy: { petals: PETALS, width: 0.078, length: 0.78, disc: 0.24, cup: false },
  tulip: { petals: 7, width: 0.36, length: 1.12, disc: 0, cup: true },
};

// The same "random" numbers every time, so that a flower keeps its face.
function noise(n) {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
}

function createFlower(options) {
  const petals = [];
  const kind = KINDS[options.kind] || KINDS.sunflower;
  const count = options.petalCount || kind.petals;
  for (let i = 0; i < count; i++) {
    const seed = i + options.seed * 50;
    petals.push({
      angle: (i / count) * Math.PI * 2 + (noise(seed) - 0.5) * 0.1,
      length: kind.length + noise(seed + 7) * 0.09 - (i % 2) * 0.03,
      width: (kind.width + noise(seed + 3) * 0.025) * (kind.petals / count),
      back: i % 2, // every second petal sits a little behind
      droop: options.petalCount ? 0 : noise(seed + 5) * 0.35,
      plucked: false,
      grown: 1,
    });
  }
  return Object.assign({ petals, shape: kind, open: 0, yaw: 0, pitch: 0 }, options);
}

// Turns a point around two axes: first nod (pitch), then shake (yaw).
function makeTurn(yaw, pitch) {
  const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
  const sinP = Math.sin(pitch), cosP = Math.cos(pitch);
  return function turn(x, y, z) {
    const y2 = y * cosP + z * sinP;
    const z2 = z * cosP - y * sinP;
    return [x * cosY + z2 * sinY, y2, z2 * cosY - x * sinY];
  };
}

// Things further away look smaller.
function flatten(flower, p) {
  const zoom = 4.2 / (4.2 - p[2]);
  return [flower.x + p[0] * flower.size * zoom, flower.y + p[1] * flower.size * zoom];
}

// Picks | / - or \ for a line that moves dx, dy on the screen.
function strokeChar(dx, dy) {
  const a = ((Math.atan2(dy, dx) * 180) / Math.PI + 180) % 180;
  if (a < 22 || a > 158) return 45; // -
  if (a < 67) return 92; // \ (y grows downwards)
  if (a < 113) return 124; // |
  return 47; // /
}

// How wide a petal is at u, where u goes from 0 (base) to 1 (tip).
function petalWidth(u) {
  return Math.pow(Math.sin(Math.PI * Math.pow(u * 0.93 + 0.07, 0.85)), 0.75);
}

// One petal. It is drawn with three arrows, already turned in space:
//   out   from the middle of the flower to the tip
//   side  across the petal
//   up    the way the flower looks
// Any point of the petal is so much "out", so much "side" and so much "up".
function drawPetalShape(screen, flower, petal, part, light, bend, axes, centre) {
  const [out, side, up] = axes;
  const steps = Math.ceil((petal.length * flower.size * 1.35) / screen.cellW);
  const across = Math.ceil((petal.width * flower.size * 2.7) / screen.cellW) | 1;
  const paint = PAINT_ID.petal;
  let r = centre;
  let z = petal.back ? -0.045 : 0;
  let lastX = 0, lastY = 0;
  for (let s = 0; s <= steps; s++) {
    const u = s / steps;
    const slope = bend(u); // which way the petal is heading, in radians
    const cos = Math.cos(slope), sin = Math.sin(slope);
    r += (cos * petal.length) / steps;
    z += (sin * petal.length) / steps;
    const half = petalWidth(u) * petal.width;
    const midX = r * out[0] + z * up[0], midY = r * out[1] + z * up[1];
    const line = s ? strokeChar(midX - lastX, midY - lastY) : 124;
    lastX = midX;
    lastY = midY;
    for (let k = 0; k < across; k++) {
      const v = across > 1 ? (k / (across - 1)) * 2 - 1 : 0;
      const t = v * half, h = z + v * v * half * 0.35; // the edges curl up a little
      const x = r * out[0] + t * side[0] + h * up[0];
      const y = r * out[1] + t * side[1] + h * up[1];
      const depth = r * out[2] + t * side[2] + h * up[2];
      // The normal says where the surface looks. More towards the light, brighter.
      const nx = -sin * out[0] - v * 0.6 * side[0] + cos * up[0];
      const ny = -sin * out[1] - v * 0.6 * side[1] + cos * up[1];
      const nz = -sin * out[2] - v * 0.6 * side[2] + cos * up[2];
      const glow = Math.abs(nx * light[0] + ny * light[1] + nz * light[2]) / Math.sqrt(1 + v * v * 0.36);
      const vein = Math.abs(v);
      let tone = Math.round(0.2 + glow * 2.5 + u * 1.5 - petal.back * 0.7 - (u < 0.16 ? 1 : 0));
      if (flower.shape && flower.shape.cup) tone += 1; // its petals stand up, so they would look too dark
      let char = line;
      if (vein > 0.2 && vein < 0.72) char = u > 0.55 ? 39 : u > 0.25 ? 58 : 59; // ' : ;
      if (vein > 0.86) tone -= 1;
      const zoom = (4.2 / (4.2 - depth)) * flower.size; // things further away look smaller
      plot(screen, flower.x + x * zoom, flower.y + y * zoom, flower.depth + depth * flower.size, char, paint, tone, part);
    }
  }
}

function petalAxes(turn, angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return [turn(cos, sin, 0), turn(-sin, cos, 0), turn(0, 0, 1)];
}

function drawFlowerHead(screen, flower, light, time) {
  const turn = makeTurn(flower.yaw, flower.pitch);
  const open = flower.open;

  flower.petals.forEach((petal, i) => {
    if (petal.plucked || petal.grown <= 0.02) return;
    const flutter = Math.sin(time * 1.7 + i * 1.3) * 0.035;
    // A closed petal points forwards and folds over the middle.
    // An open one goes outwards and lets its tip fall back.
    const own = Math.min(1, Math.max(0, open * 1.5 - (i % 5) * 0.1));
    const ease = own * own * (3 - 2 * own);
    const bend = (u) => {
      const closed = 1.25 + u * 0.95;
      // The petals of a tulip go out a little and then straight up.
      const opened = flower.shape.cup
        ? 0.15 + Math.min(1, u * 2.2) * 1.28 + flutter * u + petal.back * 0.04
        : 0.42 - u * (0.75 + petal.droop) + flutter * u * 3;
      return closed + (opened - closed) * ease;
    };
    const grown = Object.assign({}, petal, { length: petal.length * petal.grown * (0.72 + 0.28 * ease) });
    drawPetalShape(screen, flower, grown, flower.part + i, light, bend, petalAxes(turn, petal.angle), flower.shape.cup ? 0.04 : flower.shape.disc * 0.86);
  });
  if (flower.shape.cup) return;

  if (flower.leaves) drawDisc(screen, flower, turn, light);
  else {
    drawCollar(screen, flower, turn);
    drawDisc(screen, flower, turn, light);
  }
}

// In the bouquet every flower has green leaves behind its petals, so that you
// can see where one ends and the next one begins.
function drawCollar(screen, flower, turn) {
  const radius = 0.84 * flower.open;
  const step = (screen.cellW * 0.7) / flower.size;
  for (let x = -radius; x <= radius; x += step) {
    for (let y = -radius; y <= radius; y += step) {
      if (x * x + y * y > radius * radius) continue;
      const p = turn(x, y, -0.2);
      const at = flatten(flower, p);
      plot(screen, at[0], at[1], flower.depth + p[2] * flower.size, 32, PAINT_ID.leaf, 0, flower.part + 32);
    }
  }
}

// The middle. First a brown dome, then the seeds on top.
// Seed number n sits at n times 137.5 degrees and at distance sqrt(n):
// that is how real sunflowers pack them without leaving gaps.
function drawDisc(screen, flower, turn, light) {
  const DISC = flower.shape.disc;
  const golden = DISC < 0.3 ? 1 : 0; // the middle of a daisy is lighter
  const dome = (r) => 0.1 * (1 - (r / DISC) * (r / DISC)) + 0.03;
  const step = (screen.cellW * 0.75) / flower.size;
  const part = flower.part + 30;
  for (let r = 0; r <= DISC; r += step) {
    const around = Math.max(6, Math.ceil((r * Math.PI * 2) / step));
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2;
      const p = turn(Math.cos(a) * r, Math.sin(a) * r, dome(r));
      const at = flatten(flower, p);
      const rim = r > DISC * 0.88;
      plot(screen, at[0], at[1], flower.depth + p[2] * flower.size, rim ? 42 : 46,
        PAINT_ID.seed, rim ? 4 : 0, part);
    }
  }
  const radiusInCells = (DISC * flower.size) / Math.sqrt(screen.cellW * screen.cellH);
  const seeds = Math.round(radiusInCells * radiusInCells * 1.5);
  const visible = Math.ceil(seeds * Math.min(1, flower.open * 1.3));
  for (let n = 0; n < visible; n++) {
    const r = DISC * 0.9 * Math.sqrt((n + 0.5) / seeds);
    const a = n * GOLDEN_ANGLE;
    const p = turn(Math.cos(a) * r, Math.sin(a) * r, dome(r) + 0.02);
    const at = flatten(flower, p);
    const ring = r / DISC;
    const lit = (Math.cos(a) * light[0] + Math.sin(a) * light[1]) * ring;
    const tone = Math.round(0.7 + golden * 1.6 + ring * 1.9 + lit * 1.2 + (n % 13 < 6 ? 0.9 : -0.2));
    const char = ring < 0.34 ? 111 : ring < 0.68 ? 48 : 64; // o 0 @
    plot(screen, at[0], at[1], flower.depth + p[2] * flower.size + 1, char, PAINT_ID.seed, Math.min(3, tone), part);
  }
}

// The stem is a curve between the ground and the back of the head.
function stemPoint(flower, t) {
  const [bx, by] = flower.root;
  const nx = Math.sin(flower.yaw) * Math.cos(flower.pitch);
  const ny = Math.sin(flower.pitch);
  const hx = flower.x - nx * flower.size * 0.12, hy = flower.y - ny * flower.size * 0.12;
  const tall = by - hy;
  const x1 = bx, y1 = by - tall * 0.45;
  const x2 = hx - nx * flower.size * 0.5, y2 = hy + tall * 0.3;
  const m = 1 - t;
  return [
    m * m * m * bx + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t * t * t * hx,
    m * m * m * by + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t * t * t * hy,
  ];
}

function drawStem(screen, flower, light, time) {
  const paint = PAINT_ID.leaf;
  const tall = Math.max(1, flower.root[1] - flower.y);
  const steps = Math.ceil((tall / screen.cellW) * 1.6);
  const thick = Math.max(screen.cellW * 0.75, flower.size * 0.042);
  const deep = flower.depth - (flower.leaves ? flower.size * 0.35 : 4000); // in a bouquet, stems go behind
  const part = flower.part + 31;
  for (let s = 0; s <= steps * flower.stem; s++) {
    const [x, y] = stemPoint(flower, s / steps);
    for (let c = -1; c <= 1.001; c += 0.2) {
      const tone = Math.round(1.6 + c * light[0] * 1.8 + (1 - c * c) * 0.6);
      plot(screen, x + c * thick, y, deep + 1 - c * c, s % 7 === 0 ? 58 : 124, paint, tone, part);
    }
  }
  if (flower.leaves) {
    drawLeaf(screen, flower, 0.34, 1, light, time, deep + 2);
    drawLeaf(screen, flower, 0.52, -1, light, time, deep + 3);
  }
}

function drawLeaf(screen, flower, t, side, light, time, deep) {
  if (flower.stem < t) return;
  const [x0, y0] = stemPoint(flower, t);
  const length = flower.size * 0.62 * Math.min(1, (flower.stem - t) * 3);
  const steps = Math.ceil((length / screen.cellW) * 1.5) + 1;
  const part = flower.part + 31;
  let x = x0, y = y0;
  for (let s = 0; s <= steps; s++) {
    const u = s / steps;
    const heading = -0.75 + u * 1.5 + Math.sin(time * 1.2 + side) * 0.05;
    const dx = Math.cos(heading) * side, dy = Math.sin(heading);
    x += (dx * length) / steps;
    y += (dy * length) / steps;
    if (u < 0.12) {
      plot(screen, x, y, deep, 45, PAINT_ID.leaf, 2, part);
      continue;
    }
    const w = (u - 0.12) / 0.88;
    const half = Math.pow(Math.sin(Math.PI * Math.pow(w, 0.62)), 0.9) * length * 0.27;
    const across = Math.ceil((half * 3.2) / screen.cellW) + 2;
    for (let k = 0; k <= across; k++) {
      const v = (k / across) * 2 - 1;
      const px = x - dy * v * half * side, py = y + dx * v * half * side;
      const vein = Math.abs(v) < 0.14;
      const rib = Math.floor(s / 4 - Math.abs(v) * 2) % 3 === 0;
      const sunny = v < 0 ? 3 : 1.6;
      const tone = Math.round(sunny + (vein ? -1 : 0) + light[0] * side * 0.5);
      const char = vein ? strokeChar(dx, dy) : rib ? strokeChar(dx, dy + (v < 0 ? -1 : 1)) : 46;
      plot(screen, px, py, deep + (1 - v * v), char, PAINT_ID.leaf, tone, part);
    }
  }
}

// A petal that has been plucked: it tumbles down and then rests on the grass.
function drawLoosePetal(screen, loose, light) {
  const turn = makeTurn(loose.yaw, loose.pitch);
  const body = { x: loose.x, y: loose.y, size: loose.size, depth: loose.depth };
  drawPetalShape(screen, body, loose.petal, loose.part, light, (u) => 0.5 - u, petalAxes(turn, loose.spin), -loose.petal.length / 2);
}

// The head slowly turns until it faces the sun, as young sunflowers do.
function followSun(flower, sun, dt) {
  const reach = flower.size * 1.7;
  const wantYaw = Math.max(-0.95, Math.min(0.95, Math.atan2(sun.x - flower.x, reach)));
  let wantPitch = Math.max(-0.7, Math.min(0.6, Math.atan2(sun.y - flower.y, reach * 1.25)));
  if (flower.shape.cup) {
    // A tulip looks up and only leans.
    wantPitch = -1.12 + wantPitch * 0.25;
  }
  const ease = dt === Infinity ? 1 : 1 - Math.exp(-dt * flower.quick);
  flower.yaw += (wantYaw - flower.yaw) * ease;
  flower.pitch += (wantPitch - flower.pitch) * ease;
}

function lightFrom(flower, sun) {
  const x = sun.x - flower.x, y = sun.y - flower.y, z = flower.size * 1.3;
  const size = Math.hypot(x, y, z);
  return [x / size, y / size, z / size];
}
