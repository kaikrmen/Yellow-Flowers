// screen.js
// A "screen" made of characters instead of pixels.
//
// Every cell of the grid remembers four things:
//   depth  how close it is to you (bigger = closer)
//   char   the character to draw
//   paint  which family of colours it uses (see PAINTS)
//   tone   how bright it is, from 0 (dark) to 4 (light)
//
// When two things want the same cell, the closest one wins. That trick is
// called a z-buffer, and it is the same one the famous spinning donut uses.

const NO_PAINT = 0;

// Each paint has five tones: [background, character].
const PAINTS = {
  petal: [
    ["#b85200", "#5e2400"],
    ["#ec8c00", "#7d3000"],
    ["#ffb300", "#963f00"],
    ["#ffd000", "#b05a00"],
    ["#ffe659", "#c47600"],
  ],
  seed: [
    ["#35131a", "#6b2f1c"],
    ["#35131a", "#a3541f"],
    ["#35131a", "#e08a2a"],
    ["#35131a", "#ffc445"],
    ["#8a3f0c", "#ffd95e"],
  ],
  leaf: [
    ["#0c4a3a", "#2f8a55"],
    ["#12624a", "#46a866"],
    ["#1c7d52", "#0d5540"],
    ["#36995a", "#136246"],
    ["#5fb85f", "#1c7a4b"],
  ],
  ground: [
    ["#0e4637", "#1d6a4c"],
    ["#14553f", "#2b7f57"],
    ["#14553f", "#4aa56b"],
    ["#14553f", "#ffd21f"],
    ["#14553f", "#ff9db0"],
  ],
  grass: [
    [null, "#14553f"],
    [null, "#14553f"],
    [null, "#1d6a4c"],
    [null, "#1d6a4c"],
    [null, "#2b7f57"],
  ],
  cat: [
    ["#24123a", "#8d74b5"],
    ["#24123a", "#ff8fa8"],
    ["#ffd21f", "#24123a"],
    ["#24123a", "#ffd21f"],
    ["#24123a", "#ffffff"],
  ],
  ribbon: [
    ["#8f1140", "#ff8fa8"],
    ["#b3134f", "#ff9db0"],
    ["#d92765", "#ffd0da"],
    ["#e8477e", "#ffe6ec"],
    ["#f46d99", "#8f1140"],
  ],
  glow: [0, 1, 2, 3, 4].map(() => [null, "#ffd21f"]), // fireflies
  ink: [
    [null, "#24123b"],
    [null, "#24123b"],
    [null, "#24123b"],
    [null, "#24123b"],
    [null, "#24123b"],
  ],
};
// Cells with only one corner painted. They give the cat its pointed ears
// (corner), its round cheeks (round) and its round eyes (eye).
// Here the two colours are [behind, corner] and the tone says which corner:
// 0 bottom right, 1 bottom left, 2 top right, 3 top left.
PAINTS.corner = [0, 1, 2, 3].map(() => [null, "#24123a"]);
PAINTS.round = [0, 1, 2, 3].map(() => [null, "#24123a"]);
PAINTS.eye = [0, 1, 2, 3].map(() => ["#24123a", "#ffd21f"]);

function paintCorner(ctx, paint, tone, x, y, w, h) {
  const cx = x + (tone % 2 ? 0 : w); // the corner that is filled
  const cy = y + (tone < 2 ? h : 0);
  ctx.beginPath();
  if (paint === PAINT_ID.corner) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(x + w - (cx - x), cy);
    ctx.lineTo(cx, y + h - (cy - y));
  } else {
    ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
  }
  ctx.fill();
}

const PAINT_NAMES = [""].concat(Object.keys(PAINTS));
const PAINT_ID = {};
PAINT_NAMES.forEach((name, i) => (PAINT_ID[name] = i));

function createScreen(cols, rows, cellW, cellH) {
  const size = cols * rows;
  return {
    cols,
    rows,
    cellW,
    cellH,
    depth: new Float32Array(size),
    char: new Uint16Array(size),
    paint: new Uint8Array(size),
    tone: new Uint8Array(size),
    part: new Uint16Array(size), // which petal, seed or cat is here
    shown: new Int32Array(size).fill(-1), // what is already painted on the canvas
  };
}

function clearScreen(screen) {
  screen.depth.fill(-1e9);
  screen.char.fill(32);
  screen.paint.fill(NO_PAINT);
  screen.tone.fill(0);
  screen.part.fill(0);
}

// x and y are measured in CSS pixels, so the maths does not care about cells.
function plot(screen, x, y, z, char, paint, tone, part) {
  const col = Math.floor(x / screen.cellW);
  const row = Math.floor(y / screen.cellH);
  if (col < 0 || row < 0 || col >= screen.cols || row >= screen.rows) return;
  const i = row * screen.cols + col;
  if (z <= screen.depth[i]) return;
  screen.depth[i] = z;
  screen.char[i] = char;
  screen.paint[i] = paint;
  screen.tone[i] = tone < 0 ? 0 : tone > 4 ? 4 : tone;
  screen.part[i] = part;
}

// Cells that sit behind the edge of a closer petal get darker.
// This small shadow is what lets you tell one petal from the next.
function shadeEdges(screen, shadow) {
  const { cols, rows, part, depth, tone, paint } = screen;
  const petal = PAINT_ID.petal;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const i = row * cols + col;
      if (paint[i] !== petal) continue;
      const right = i + 1;
      const below = row < rows - 1 ? i + cols : i;
      for (const j of [right, below]) {
        if (paint[i] !== petal) break;
        if (part[j] === part[i] || paint[j] === NO_PAINT) continue;
        const behind = depth[i] < depth[j] ? i : j;
        if (paint[behind] !== petal) continue;
        const otherFlower = Math.floor((part[i] - 1) / 40) !== Math.floor((part[j] - 1) / 40);
        if (otherFlower && paint[j] === petal) {
          // In the bouquet, a dark green line separates one flower from another.
          paint[behind] = PAINT_ID.leaf;
          screen.char[behind] = 32;
          tone[behind] = 0;
        } else {
          tone[behind] = Math.max(0, tone[behind] - shadow);
        }
      }
    }
  }
}

// Drawing thousands of letters per frame with fillText is slow, so each
// combination of letter and colour is painted once, kept in a hidden canvas
// (the "atlas"), and stamped from there.
const atlas = { canvas: null, ctx: null, slots: new Map(), w: 0, h: 0, perRow: 64 };
const ATLAS_ROWS = 24;

function resetAtlas(w, h) {
  atlas.canvas = document.createElement("canvas");
  atlas.canvas.width = w * atlas.perRow;
  atlas.canvas.height = h * ATLAS_ROWS;
  atlas.ctx = atlas.canvas.getContext("2d");
  atlas.ctx.textAlign = "center";
  atlas.ctx.textBaseline = "middle";
  atlas.ctx.font = `${Math.round(h * 0.86)}px "Martian Mono", Consolas, monospace`;
  atlas.slots.clear();
  atlas.w = w;
  atlas.h = h;
}

// At night every colour gets darker and bluer, except the lines that were
// drawn on the sky, which have to be light to be seen.
const SKY_LINE = "#24123b";
let night = false;
function setNight(on) {
  night = on;
  atlas.w = 0; // forget the stamps, so that they are painted again
}
function atNight(colour) {
  if (!night || !colour || colour === "#ffd21f") return colour;
  if (colour === SKY_LINE) return "#fff0a6";
  const parts = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  return `rgb(${[0.8, 0.7, 0.95].map((k, i) => Math.round(parts[i] * k))})`;
}

function stampFor(char, paint, tone) {
  const key = (char << 8) | (paint << 3) | tone;
  let slot = atlas.slots.get(key);
  if (slot !== undefined) return slot;
  if (atlas.slots.size >= atlas.perRow * ATLAS_ROWS) resetAtlas(atlas.w, atlas.h);
  slot = atlas.slots.size;
  atlas.slots.set(key, slot);
  const x = (slot % atlas.perRow) * atlas.w;
  const y = Math.floor(slot / atlas.perRow) * atlas.h;
  const [back, front] = PAINTS[PAINT_NAMES[paint]][tone].map(atNight);
  const { ctx } = atlas;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, atlas.w, atlas.h);
  ctx.clip();
  if (paint >= PAINT_ID.corner) {
    if (back) {
      ctx.fillStyle = back;
      ctx.fillRect(x, y, atlas.w, atlas.h);
    }
    ctx.fillStyle = front;
    paintCorner(ctx, paint, tone, x, y, atlas.w, atlas.h);
    ctx.restore();
    return slot;
  }
  if (back) {
    ctx.fillStyle = back;
    ctx.fillRect(x, y, atlas.w, atlas.h);
  }
  ctx.fillStyle = front;
  ctx.fillText(String.fromCharCode(char), x + atlas.w / 2, y + atlas.h / 2);
  ctx.restore();
  return slot;
}

function drawScreen(screen, ctx, pixelRatio) {
  const w = Math.round(screen.cellW * pixelRatio);
  const h = Math.round(screen.cellH * pixelRatio);
  if (atlas.w !== w || atlas.h !== h) resetAtlas(w, h);
  // Most cells do not change from one frame to the next, so only the ones that
  // do are painted again. This keeps phones cool.
  for (let i = 0; i < screen.char.length; i++) {
    const empty = screen.paint[i] === NO_PAINT;
    const look = empty ? 0 : (screen.char[i] << 8) | (screen.paint[i] << 3) | screen.tone[i];
    if (look === screen.shown[i]) continue;
    screen.shown[i] = look;
    ctx.clearRect((i % screen.cols) * w, Math.floor(i / screen.cols) * h, w, h);
    if (empty) continue;
    const slot = stampFor(screen.char[i], screen.paint[i], screen.tone[i]);
    ctx.drawImage(
      atlas.canvas,
      (slot % atlas.perRow) * w, Math.floor(slot / atlas.perRow) * h, w, h,
      (i % screen.cols) * w, Math.floor(i / screen.cols) * h, w, h
    );
  }
}

// The same grid as plain text, without the empty margins.
function screenToText(screen) {
  const lines = [];
  for (let row = 0; row < screen.rows; row++) {
    const start = row * screen.cols;
    lines.push(String.fromCharCode(...screen.char.subarray(start, start + screen.cols)).trimEnd());
  }
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  const margin = Math.min(...lines.filter(Boolean).map((l) => l.search(/\S/)));
  return lines.map((l) => l.slice(margin)).join("\n");
}
