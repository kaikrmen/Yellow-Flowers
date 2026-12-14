// app.js
// Puts everything together: the sun, the flowers, the cat and the gift.

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const canvas = $("scene");
const pen = canvas.getContext("2d");
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

const LIMITS = { to: 24, message: 140, from: 24 };
const CAT_PART = 60000;
const FRAME = 1000 / 30;
const NIGHTS = [[62, 44, 120], [40, 46, 124], [28, 52, 120], [38, 42, 118], [66, 42, 112]];
const FLIES = 14;
const SKIES = [[255, 157, 176], [228, 170, 232], [125, 203, 240], [190, 172, 248], [255, 172, 142]]; // dawn to dusk

const gift = { to: "", message: "", from: "", flowers: 1, kind: "sunflower", night: false };
const sun = { x: 0, y: 0, wantX: 0, wantY: 0, touched: false };
const cat = createCat();
const place = { width: 0, height: 0, horizon: 0, ratio: 1 };

let language = "en";
let received = false; // true when the page was opened from a gift link
let screen = null;
let flowers = [];
let loose = []; // plucked petals
let time = 0;
let lastFrame = 0;
let needsDrawing = true;

const word = (key) => WORDS[language][key];

// ---------------------------------------------------------------- the gift

// Dedications are only ever text. Still, we drop invisible control
// characters (they can flip the direction of a sentence) and cut long texts.
function cleanText(value, limit) {
  const visible = String(value || "").replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trim();
  return [...visible].slice(0, limit).join("").trim();
}

const KINDS_IN_LINK = { girasol: "sunflower", tulipan: "tulip", margarita: "daisy" };

function isNightNow() {
  const hour = new Date().getHours();
  return hour >= 20 || hour < 6;
}

// The gift travels after the # of the address. That part is never sent to a
// server: it only exists in the link and in the browser of who opens it.
function readGiftFromLink() {
  const data = new URLSearchParams(location.hash.slice(1, 4000));
  gift.to = cleanText(data.get("para"), LIMITS.to);
  gift.from = cleanText(data.get("de"), LIMITS.from);
  gift.message = cleanText(data.get("nota"), LIMITS.message);
  gift.flowers = data.get("flores") === "12" ? 12 : 1;
  gift.kind = KINDS_IN_LINK[data.get("flor")] || "sunflower";
  received = Boolean(gift.to);
  gift.night = received ? data.get("noche") === "1" : isNightNow();
  const fromLink = data.get("idioma");
  return fromLink === "es" || fromLink === "en" ? fromLink : null;
}

function giftLink() {
  const data = new URLSearchParams();
  data.set("para", gift.to);
  if (gift.message) data.set("nota", gift.message);
  if (gift.from) data.set("de", gift.from);
  if (gift.kind !== "sunflower") data.set("flor", Object.keys(KINDS_IN_LINK).find((key) => KINDS_IN_LINK[key] === gift.kind));
  if (gift.night) data.set("noche", 1);
  data.set("idioma", language);
  data.set("flores", gift.flowers); // last, so the link never ends in a full stop
  return location.href.split(/[?#]/)[0] + "#" + data;
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// --------------------------------------------------------------- the words

function setGiant(element, lines) {
  element.replaceChildren();
  lines.forEach((line, i) => {
    const span = document.createElement("span");
    span.textContent = line; // textContent, never innerHTML
    element.append(i ? " " : "", span);
  });
  fitGiant(element);
}

// Every line grows until it is as wide as the column.
function fitGiant(element) {
  const named = (gift.to || element.id === "oracle") && place.width > 820; // a name must never hide behind the flower
  const width = $("lead").clientWidth * (named ? 0.92 : 1);
  const spans = [...element.children];
  const weight = (span) => (span.dataset.small ? 0.42 : 1);
  const open = document.querySelector("dialog[open]");
  const room = open ? open.offsetTop - $("lead").offsetTop - 14 : place.height * (place.width <= 820 ? 0.3 : 0.64);
  const largest = room / 0.88 / spans.reduce((sum, span) => sum + weight(span), 0);
  for (const span of spans) {
    span.style.fontSize = "100px";
    const natural = span.getBoundingClientRect().width || 1;
    span.style.fontSize = Math.max(16, Math.min((width / natural) * 100, largest * weight(span))) + "px";
  }
  // "For" never shouts louder than the name.
  if (spans.length > 1 && spans[0].dataset.small) {
    const name = Math.max(...spans.slice(1).map((span) => parseFloat(span.style.fontSize)));
    spans[0].style.fontSize = Math.min(parseFloat(spans[0].style.fontSize), name) + "px";
  }
}

// "Maria Fernanda Lopez" reads better on two or three lines than on one.
function splitName(name) {
  const words = name.split(" ");
  if (words.length < 2 || name.length < 9) return [name];
  if (words.length <= 3) return words.every((w) => w.length > 2) ? words : [words.slice(0, -1).join(" "), words[words.length - 1]];
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(" "), words.slice(half).join(" ")];
}

function showWords(later) {
  document.documentElement.lang = language;
  document.querySelector('meta[name="description"]').content = word("description");
  document.title = gift.to ? `${word("forName")} ${gift.to}` : word("title");
  for (const element of document.querySelectorAll("[data-word]")) element.textContent = word(element.dataset.word);
  for (const button of document.querySelectorAll("[data-language]"))
    button.setAttribute("aria-pressed", String(button.dataset.language === language));
  for (const button of document.querySelectorAll("[data-flowers]"))
    button.setAttribute("aria-pressed", String(Number(button.dataset.flowers) === gift.flowers));

  for (const button of document.querySelectorAll("[data-kind]"))
    button.setAttribute("aria-pressed", String(button.dataset.kind === gift.kind));
  $("night").setAttribute("aria-pressed", String(gift.night));
  stage.classList.toggle("night", gift.night);
  setNight(gift.night);
  if (screen) screen.shown.fill(-1);

  const giveWord = word(gift.flowers === 12 ? "giveMany" : "give");
  $("give").textContent = received ? word("giveBack") : giveWord;
  $("gift-title").textContent = giveWord;
  $("cat-label").textContent = word("cat");
  $("languages").setAttribute("aria-label", word("language"));
  $("how-many").setAttribute("aria-label", word("howMany"));
  $("kinds").setAttribute("aria-label", word("kinds"));
  canvas.setAttribute("aria-label", word("scene")(gift.flowers === 12, gift.kind, gift.night));
  $("note").textContent = gift.to ? gift.message : word("intro");
  $("signature").textContent = gift.from;
  $("signature").hidden = !gift.to || !gift.from;
  if (!later) showHeadline();
}

function showHeadline() {

  const headline = $("headline");
  if (gift.to) {
    setGiant(headline, [word("forName"), ...splitName(gift.to)]);
    headline.firstElementChild.dataset.small = "yes";
    fitGiant(headline);
  } else {
    setGiant(headline, word("headline"));
  }
}

// --------------------------------------------------------------- the scene

function plantFlowers() {
  const { width, horizon } = place;
  const wide = width > 820;
  const lead = $("lead").getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
  const top = wide ? 0 : lead;
  const room = horizon - top;
  const size = Math.max(60, Math.min(width * (wide ? 0.25 : 0.43), room * (wide ? 0.455 : 0.45)));
  const { kind } = gift;
  const cup = KINDS[kind].cup; // a tulip grows up from its centre, the others around it
  const centre = { x: width * (wide ? 0.745 : 0.4), y: top + size * (cup ? 1.35 : 1) };
  const old = flowers;
  flowers = [];

  if (gift.flowers === 1) {
    flowers.push(createFlower({ kind, seed: 1, size, x: centre.x, y: centre.y, root: [centre.x - size * 0.12, horizon + 14], leaves: true, depth: 0, quick: 3.2 }));
  } else {
    // Twelve heads placed like seeds: the golden angle again.
    const tall = room * (wide ? 0.4 : 0.41);
    const broad = Math.min(width * (wide ? 0.24 : 0.42), tall * 1.35);
    const each = Math.min(tall * 0.31, broad * 0.27);
    const middle = { x: width * (wide ? 0.74 : 0.43), y: top + tall * 1.02 };
    const knot = [middle.x, horizon - room * 0.1];
    for (let n = 11; n >= 0; n--) {
      const r = Math.sqrt((n + 0.35) / 11.35);
      const a = n * GOLDEN_ANGLE + 0.5;
      flowers.push(createFlower({
        kind, seed: n + 2, size: each, leaves: false, knot,
        x: middle.x + Math.cos(a) * r * (broad - each), y: middle.y + Math.sin(a) * r * (tall - each) + (cup ? each * 0.4 : 0),
        root: knot, depth: -n * each * 0.5, quick: 2 + noise(n) * 2.5,
      }));
    }
  }
  flowers.forEach((flower, i) => {
    Object.assign(flower, { homeX: flower.x, homeY: flower.y, fullSize: flower.size, stem: 1, part: 1 + i * 40, born: time + i * 0.09 });
    // After a resize the flowers stay as they were.
    if (old.length === flowers.length) {
      flower.born = old[i].born;
      flower.petals = old[i].petals;
      flower.yaw = old[i].yaw;
      flower.pitch = old[i].pitch;
    }
  });
}

function layOut() {
  place.width = stage.clientWidth;
  fitGiant($("headline"));
  if (!$("oracle").hidden) fitGiant($("oracle"));
  place.height = stage.clientHeight;
  place.ratio = Math.min(window.devicePixelRatio || 1, 2);
  place.horizon = $("ground").offsetTop + 22;

  const cells = [[5, 8], [6, 10], [8, 13], [9, 15]];
  const roomy = place.width > 1300 ? 3 : place.width > 820 ? 2 : 1;
  const [cellW, cellH] = cells[roomy - (gift.flowers === 12 ? 1 : 0)]; // small flowers need small letters
  screen = createScreen(Math.ceil(place.width / cellW), Math.ceil(place.height / cellH), cellW, cellH);
  canvas.width = Math.round(screen.cols * cellW * place.ratio);
  canvas.height = Math.round(screen.rows * cellH * place.ratio);
  canvas.style.width = screen.cols * cellW + "px";
  canvas.style.height = screen.rows * cellH + "px";

  plantFlowers();
  const catWidth = (CAT_COLS + 3) * cellW;
  const wide = place.width > 820;
  cat.x = Math.round(Math.min(place.width - catWidth - 6, place.width * (wide ? 0.83 : 0.68)) / cellW) * cellW;
  cat.y = Math.round((place.horizon + cellH * 0.8) / cellH - CAT_ROWS) * cellH;
  Object.assign($("cat").style, {
    left: cat.x + "px", top: cat.y + "px", width: CAT_COLS * cellW + "px", height: CAT_ROWS * cellH + "px",
  });
  if (!sun.touched) sunFromClock();
  needsDrawing = true;
}

// Until you move it, the sun is where your clock says: left at dawn, right at dusk.
function sunFromClock() {
  const now = new Date();
  const day = Math.min(1, Math.max(0, (now.getHours() + now.getMinutes() / 60 - 6) / 13));
  moveSun(place.width * (0.08 + day * 0.84), place.horizon * (0.62 - Math.sin(day * Math.PI) * 0.46));
  if (!sun.x) Object.assign(sun, { x: sun.wantX, y: sun.wantY });
}

function moveSun(x, y) {
  sun.wantX = Math.min(place.width - 10, Math.max(10, x));
  sun.wantY = Math.min(place.horizon - 10, Math.max(30, y));
  needsDrawing = true;
}

function paintSky() {
  const at = (sun.x / place.width) * (SKIES.length - 1);
  const i = Math.max(0, Math.min(SKIES.length - 2, Math.floor(at)));
  const skies = gift.night ? NIGHTS : SKIES;
  const mix = skies[i].map((c, k) => Math.round(c + (skies[i + 1][k] - c) * (at - i)));
  stage.style.setProperty("--sky", `rgb(${mix})`);
  $("sun").style.transform = `translate(${sun.x}px, ${sun.y}px)`;
}

function drawGround(target) {
  const first = Math.floor(place.horizon / target.cellH);
  const flower = flowers[0];
  for (let row = first - 1; row < target.rows; row++) {
    for (let col = 0; col < target.cols; col++) {
      const n = noise(col * 3.1 + row * 57.7);
      const x = (col + 0.5) * target.cellW, y = (row + 0.5) * target.cellH;
      if (row === first - 1) {
        if (n > 0.35) plot(target, x, y, -9000, n > 0.75 ? 124 : n > 0.55 ? 47 : 92, PAINT_ID.grass, 1, 0);
        continue;
      }
      const deep = row - first;
      let char = 32, tone = 1;
      if (deep < 3 && n > 0.45 + deep * 0.2) {
        char = n > 0.8 ? 34 : n > 0.6 ? 39 : 44;
        tone = n > 0.7 ? 2 : 1;
      }
      if (deep < 3 && n > 0.985) { char = 42; tone = n > 0.992 ? 3 : 4; }
      // The shadow of the flower falls on the side away from the sun.
      const away = flower.homeX + (flower.homeX - sun.x) * 0.22;
      const dx = (x - away) / (flower.fullSize * (gift.flowers === 1 ? 0.8 : 2)), dy = (deep - 1.4) / 2.4;
      if (dx * dx + dy * dy < 1 && deep < 4) tone = 0;
      plot(target, x, y, -9000, char, PAINT_ID.ground, tone, 0);
    }
  }
}

function drawNight(target) {
  // Stars never move, so a fixed "random" number decides where they are.
  const last = Math.floor(place.horizon / target.cellH) - 2;
  const lead = $("lead");
  const onWords = (x, y) => x < lead.offsetLeft + lead.offsetWidth && y < lead.offsetTop + lead.offsetHeight + 10;
  const put = (x, y, z, char, paint) => !onWords(x, y) && plot(target, x, y, z, char, paint, 0, 0);
  for (let row = 0; row < last; row++)
    for (let col = 0; col < target.cols; col++) {
      const n = noise(col * 7.7 + row * 91.3);
      if (n > 0.992) put((col + 0.5) * target.cellW, (row + 0.5) * target.cellH, -9500, n > 0.997 ? 43 : 46, PAINT_ID.ink);
    }
  for (let n = 0; n < FLIES; n++) {
    const t = time * (0.25 + noise(n) * 0.3) + n * 8;
    const bright = calm.matches ? 1 : Math.sin(time * 1.7 + n * 2.1);
    if (bright < -0.2) continue;
    const x = place.width * (noise(n + 40) + Math.sin(t) * 0.07);
    const y = place.horizon * (0.5 + noise(n + 80) * 0.46) + Math.sin(t * 1.9) * 18;
    put(x, y, 4500, bright > 0.5 ? 42 : 46, PAINT_ID.glow);
  }
}

function drawRibbon(target) {
  const [x, y] = flowers[0].knot;
  const { cellW, cellH } = target;
  // The ends of the stems, below the knot.
  for (let s = -4; s <= 4; s++) {
    for (let down = 0; down < place.horizon + 8 - y; down += cellH / 2) {
      const px = x + s * cellW * 0.9 + s * down * 0.16;
      for (const c of [-0.4, 0.4]) plot(target, px + c * cellW, y + down, 3000 + s, 124, PAINT_ID.leaf, s % 2 ? 2 : 1, 0);
    }
  }
  const bow = ["  .--.   .--.  ", " (    \\ /    ) ", "  '--./#\\.--'  ", "    / / \\ \\    ", "   /_/   \\_\\   "];
  const full = ["  ####   ####  ", " ############# ", "  ###########  ", "    ### ###    ", "   ###   ###   "];
  bow.forEach((line, row) => [...line].forEach((char, col) => {
    if (full[row][col] !== "#") return;
    plot(target, x + (col - 7) * cellW, y + (row - 2) * cellH, 4000, char.charCodeAt(0), PAINT_ID.ribbon, char === " " ? 2 : 1, 0);
  }));
}

function grow(flower) {
  const age = calm.matches ? 99 : time - flower.born;
  const up = Math.min(1, Math.max(0, age / 1.1));
  const rise = 1 - Math.pow(1 - up, 3);
  flower.open = Math.min(1, Math.max(0, (age - 0.7) / 1.9));
  flower.size = flower.fullSize * (0.35 + 0.65 * rise);
  const wind = calm.matches ? 0 : Math.sin(time * 0.9 + flower.seed) * flower.fullSize * 0.018;
  flower.x = flower.root[0] + (flower.homeX - flower.root[0]) * rise + wind;
  flower.y = flower.root[1] + (flower.homeY - flower.root[1]) * rise;
  for (const petal of flower.petals) if (!petal.plucked && petal.grown < 1) petal.grown = calm.matches ? 1 : Math.min(1, petal.grown + 0.04);
}

function dropPetals(dt) {
  for (const petal of loose) {
    if (petal.resting) continue;
    petal.age += dt;
    petal.y += dt * (60 + petal.age * 50);
    petal.x += Math.sin(petal.age * 3 + petal.spin) * 1.6;
    petal.yaw = Math.sin(petal.age * 2.6) * 1.1;
    petal.spin += dt * 1.1;
    if (petal.hat && (petal.y > cat.y || calm.matches)) {
      cat.hat = true;
      petal.resting = petal.gone = true;
      catSays(cat, word("catHat"), "happy", 3, time);
    } else if (petal.y > petal.floor || calm.matches) {
      Object.assign(petal, { resting: true, y: petal.floor, size: petal.size * 0.7, pitch: 1.42, yaw: 0, spin: (noise(petal.part) - 0.5) * 0.9 });
    }
  }
  loose = loose.filter((p) => !p.gone).slice(-60);
}

function render(dt) {
  const ease = calm.matches ? 1 : 1 - Math.exp(-dt * 6);
  sun.x += (sun.wantX - sun.x) * ease;
  sun.y += (sun.wantY - sun.y) * ease;
  paintSky();
  clearScreen(screen);
  dropPetals(dt);
  drawGround(screen);
  for (const flower of flowers) {
    grow(flower);
    followSun(flower, sun, calm.matches ? Infinity : dt);
    const light = lightFrom(flower, sun);
    drawStem(screen, flower, light, time);
    drawFlowerHead(screen, flower, light, time);
  }
  if (gift.night) drawNight(screen);
  if (gift.flowers === 12) drawRibbon(screen);
  for (const petal of loose) drawLoosePetal(screen, petal, [0, -0.3, 0.95]);
  const falling = loose.find((p) => !p.resting);
  drawCat(screen, cat, sun, falling, time, calm.matches);
  shadeEdges(screen, gift.flowers === 12 ? 1 : 2);
  drawScreen(screen, pen, place.ratio);
}

function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden) return;
  const passed = now - lastFrame;
  if (passed < FRAME - 2) return;
  lastFrame = now;
  if (calm.matches) {
    const signDone = cat.sign && now / 1000 > cat.sign.start + cat.sign.seconds;
    if (signDone || (cat.mood !== "awake" && now / 1000 > cat.until)) needsDrawing = true;
    time = now / 1000;
    if (!needsDrawing) return;
  } else {
    time += Math.min(passed, 100) / 1000;
  }
  needsDrawing = false;
  render(Math.min(passed, 100) / 1000);
}

// ------------------------------------------------- loves me, loves me not

let oracleTimer = 0;

function pluckPetal(flower, index) {
  const petal = flower.petals[index];
  if (!petal || petal.plucked || flower.open < 1) return;
  petal.plucked = true;
  const left = flower.petals.filter((p) => !p.plucked).length;
  const loves = (flower.petals.length - left) % 2 === 1;
  const reach = flower.size * 0.7;
  loose.push({
    petal: Object.assign({}, petal), part: 50000 + loose.length, size: flower.size, depth: 3000 + loose.length,
    x: left ? flower.x + Math.cos(petal.angle) * reach : cat.x + 8 * screen.cellW,
    y: flower.y + Math.sin(petal.angle) * reach,
    floor: place.horizon + 2 + noise(index + left) * 18,
    yaw: 0, pitch: 0.2, spin: petal.angle, age: 0, hat: left === 0,
  });

  setGiant($("oracle"), word(loves ? "loves" : "lovesNot"));
  $("oracle").hidden = false;
  stage.classList.add("plucking");
  fitGiant($("oracle"));
  $("live").textContent = `${word(loves ? "loves" : "lovesNot").join(" ")}. ${left ? word("left")(left) : word("end")(flower.petals.length)}`;
  clearTimeout(oracleTimer);
  oracleTimer = setTimeout(endOracle, left ? 1500 : 4200);
  if (!left) setTimeout(() => {
    for (const p of flower.petals) Object.assign(p, { plucked: false, grown: 0 });
    needsDrawing = true;
  }, 3000);
  needsDrawing = true;
}

function endOracle() {
  $("oracle").hidden = true;
  stage.classList.remove("plucking");
  fitGiant($("headline"));
}

function petalAt(x, y) {
  const i = Math.floor(y / screen.cellH) * screen.cols + Math.floor(x / screen.cellW);
  const part = screen.part[i] || 0;
  if (!part || part >= 50000) return null;
  const flower = flowers[Math.floor((part - 1) / 40)];
  const index = (part - 1) % 40;
  return flower && index < flower.petals.length ? { flower, index } : null;
}

// ----------------------------------------------------- the flower as text

// Without colour, too many letters are only noise. So one petal is filled with
// dots and the next one is only an outline.
function simplify(target, cup) {
  const { cols, part, paint, char } = target;
  const kept = char.slice();
  for (let i = cols; i < char.length - cols; i++) {
    if (paint[i] !== PAINT_ID.petal) continue;
    const inside = [i - 1, i + 1, i - cols, i + cols].every((near) => part[near] === part[i]);
    if (cup) { // the petals of a tulip overlap, so we only draw where they meet
      const edge = part[i - 1] !== part[i] || part[i + 1] !== part[i];
      kept[i] = edge ? char[i] === 58 ? 124 : char[i] : part[i - cols] !== part[i] ? 39 : 46;
    } else if (part[i] % 2 === 0) kept[i] = 58; // :
    else if (inside) kept[i] = 32;
  }
  char.set(kept);
}

// The same maths on a very small grid. 27 columns fit in a phone chat.
function flowerAsText() {
  const small = createScreen(27, 21, 8, 15);
  clearScreen(small);
  const { cup } = KINDS[gift.kind];
  const pose = createFlower({ kind: gift.kind, seed: 1, petalCount: cup ? 0 : 12, size: 100, x: 106, y: cup ? 150 : 104, root: [98, 290], leaves: false, depth: 0, part: 1, stem: 1, open: 1 });
  pose.yaw = flowers[0].yaw * 0.6;
  pose.pitch = cup ? -1.3 : flowers[0].pitch * 0.5;
  const light = lightFrom(pose, { x: 40, y: 0 });
  drawStem(small, pose, light, 0);
  drawFlowerHead(small, pose, light, 0);
  simplify(small, cup);
  const lines = screenToText(small).split("\n");
  SMALL_CAT.forEach((row, i) => {
    const n = lines.length - SMALL_CAT.length + i;
    lines[n] = lines[n].slice(0, 18).padEnd(19) + row.trimEnd();
  });
  const words = gift.to ? `${word("textFor")} ${gift.to}${gift.message ? "\n" + gift.message : ""}${gift.from ? "\n" + gift.from : ""}` : word("headline").join(" ");
  // Three backticks make WhatsApp, Telegram, Slack and Discord keep the spaces.
  return "```\n" + lines.join("\n") + "\n```\n" + words;
}

// -------------------------------------------------------------- listeners

stage.addEventListener("pointermove", (event) => {
  if (event.target.closest("dialog")) return;
  const box = stage.getBoundingClientRect();
  const x = event.clientX - box.left, y = event.clientY - box.top;
  sun.touched = true;
  moveSun(x, y);
  if (event.target === canvas) canvas.style.cursor = petalAt(x, y) ? "pointer" : "";
});
canvas.addEventListener("click", (event) => {
  const box = canvas.getBoundingClientRect();
  const x = event.clientX - box.left, y = event.clientY - box.top;
  sun.touched = true;
  const hit = petalAt(x, y);
  if (hit) pluckPetal(hit.flower, hit.index);
  else moveSun(x, y);
});

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeTags();
  const step = ARROWS[event.key];
  if (!step || event.target.closest("input, textarea, pre")) return;
  // On a short screen, up and down still scroll the page.
  if (step[1] && document.documentElement.scrollHeight > innerHeight + 1) return;
  event.preventDefault();
  sun.touched = true;
  moveSun(sun.wantX + step[0] * place.width * 0.07, sun.wantY + step[1] * place.horizon * 0.09);
});

$("pluck").addEventListener("click", () => {
  const flower = flowers.find((f) => f.petals.some((p) => !p.plucked));
  if (flower) pluckPetal(flower, flower.petals.findIndex((p) => !p.plucked));
});

let pets = 0;
$("cat").addEventListener("click", () => {
  const says = word("catWords")[pets++ % word("catWords").length];
  catSays(cat, says, "happy", 2.2, time);
  $("live").textContent = says;
  needsDrawing = true;
});

function rememberLanguage() {
  try {
    localStorage.setItem("language", language);
    const url = new URL(location.href);
    if (language === "es") url.searchParams.set("lang", "es");
    else url.searchParams.delete("lang");
    history.replaceState(null, "", url);
  } catch { /* private mode, or a page opened from a file */ }
}

let headlineTimer = 0;
for (const button of document.querySelectorAll("[data-language]")) {
  button.addEventListener("click", () => {
    if (button.dataset.language === language) return;
    const before = word("noteDefault");
    language = button.dataset.language;
    if ($("message").value === before) $("message").value = word("noteDefault");
    rememberLanguage();
    showWords(true);
    layOut();
    // The cat turns the cardboard over, and the big letters change with it.
    const skip = calm.matches ? SIGN_TURN : 0;
    cat.sign = { before: WORDS[language === "es" ? "en" : "es"].sign, after: word("sign"), start: time - skip, seconds: 3 };
    clearTimeout(headlineTimer);
    headlineTimer = setTimeout(() => { showHeadline(); layOut(); }, calm.matches ? 0 : SIGN_TURN * 500);
  });
}
for (const button of document.querySelectorAll("[data-flowers]")) {
  button.addEventListener("click", () => {
    changeFlower(() => (gift.flowers = Number(button.dataset.flowers)));
  });
}

function changeFlower(change) {
  change();
  loose = [];
  flowers = [];
  showWords();
  layOut();
}
for (const button of document.querySelectorAll("[data-kind]"))
  button.addEventListener("click", () => changeFlower(() => (gift.kind = button.dataset.kind)));
$("night").addEventListener("click", () => {
  gift.night = !gift.night;
  showWords();
  needsDrawing = true;
});

let opener = null;
function openTag(dialog, button) {
  closeTags();
  opener = button;
  dialog.show();
  dialog.querySelector("[data-close]").focus();
  stage.classList.add("editing");
  layOut();
}
function closeTags() {
  const open = document.querySelector("dialog[open]");
  if (!open) return;
  open.close();
  stage.classList.remove("editing");
  layOut();
  if (opener) opener.focus();
}
for (const button of document.querySelectorAll("[data-close]")) button.addEventListener("click", closeTags);

$("give").addEventListener("click", () => {
  if (received) {
    // Send one back: the sender becomes the one who receives.
    Object.assign(gift, { to: gift.from, from: gift.to, message: "" });
    received = false;
    history.replaceState(null, "", location.href.split("#")[0]);
  }
  $("to").value = gift.to;
  $("from").value = gift.from;
  $("message").value = gift.message || word("noteDefault");
  $("gift-status").textContent = "";
  $("link-row").hidden = true;
  openTag($("gift"), $("give"));
  $("to").focus();
  readForm();
});

// What you write appears on the page while you write it.
function readForm() {
  gift.to = cleanText($("to").value, LIMITS.to);
  gift.message = cleanText($("message").value, LIMITS.message);
  gift.from = cleanText($("from").value, LIMITS.from);
  showWords();
  layOut();
}
$("gift-form").addEventListener("input", () => {
  readForm();
  $("gift-status").textContent = "";
  $("link-row").hidden = true;
});

function linkOrComplain() {
  if (gift.to) return giftLink();
  $("gift-status").textContent = word("needName");
  $("to").focus();
  return null;
}
$("gift-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const link = linkOrComplain();
  if (!link) return;
  $("link").value = link;
  $("link-row").hidden = false;
  fitGiant($("headline"));
  const copied = await copyToClipboard(link);
  $("gift-status").textContent = word(copied ? "linkDone" : "linkManual");
  if (!copied) $("link").select();
});
if (navigator.share) {
  $("share").hidden = false;
  $("share").addEventListener("click", () => {
    const link = linkOrComplain();
    if (link) navigator.share({ title: `${word("forName")} ${gift.to}`, url: link }).catch(() => {});
  });
}

$("copy-text").addEventListener("click", async () => {
  const text = flowerAsText();
  $("slip-text").textContent = text.replaceAll("```\n", "");
  openTag($("slip"), $("copy-text"));
  const copied = await copyToClipboard(text);
  $("slip-status").textContent = word(copied ? "textDone" : "textManual");
});

// The first version of this page missed you when you left. So does this one.
window.addEventListener("blur", () => (document.title = word("away")));
window.addEventListener("focus", () => (document.title = gift.to ? `${word("forName")} ${gift.to}` : word("title")));

window.addEventListener("hashchange", () => {
  language = readGiftFromLink() || language;
  flowers = [];
  showWords();
  layOut();
});
calm.addEventListener("change", () => (needsDrawing = true));
new ResizeObserver(layOut).observe(stage);

// ------------------------------------------------------------------ start

// English first. A gift speaks the language of who sent it. ?lang=es and your
// last choice also count.
const isLanguage = (value) => value === "es" || value === "en";

function firstLanguage() {
  const asked = new URLSearchParams(location.search).get("lang");
  if (isLanguage(asked)) return asked;
  let saved = null;
  try { saved = localStorage.getItem("language"); } catch { /* private mode */ }
  return isLanguage(saved) ? saved : "en";
}

language = readGiftFromLink() || firstLanguage();
Promise.all(["100px Amarillas", "12px 'Martian Mono'"].map((font) => document.fonts.load(font)))
  .catch(() => {})
  .then(() => {
    showWords();
    layOut();
    requestAnimationFrame(tick);
  });
