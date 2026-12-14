// cat.js
// A black cat made of two small drawings of the same size.
// LINES has the characters. SHAPE says which cells are painted:
//   #        full cell
//   1 2 3 4  a pointed corner: bottom right, bottom left, top right, top left
//   a b c d  the same corners, but round

const CAT_LINES = [
  "   /\\       /\\   ",
  "  /  \\     /  \\  ",
  " /             \\ ",
  "                 ",
  "=       v       =",
  "=      '-'      =",
  "                 ",
  "                 ",
  "                 ",
  "      |   |      ",
  "      |   |      ",
  "   (,,)   (,,)   ",
];
const CAT_SHAPE = [
  "   12       12   ",
  "  1##2     1##2  ",
  " a#############b ",
  " ############### ",
  " ############### ",
  " c#############d ",
  "   c#########d   ",
  "   a#########b   ",
  "  a###########b  ",
  "  #############  ",
  "  #############  ",
  "  #############  ",
];
const CAT_COLS = 17;
const CAT_ROWS = 12;

function createCat() {
  return { x: 0, y: 0, mood: "awake", until: 0, blinkAt: 2, says: "", hat: null, sign: null };
}

function catSays(cat, words, mood, seconds, time) {
  cat.says = words;
  cat.mood = mood;
  cat.until = time + seconds;
}

// The eyes follow the sun, unless there is a petal falling.
function drawCat(screen, cat, sun, prey, time, still) {
  const lookAt = prey || sun;
  const { cellW, cellH } = screen;
  const fur = PAINT_ID.cat, ink = PAINT_ID.ink;
  const put = (col, row, char, paint, tone, z) =>
    plot(screen, cat.x + (col + 0.5) * cellW, cat.y + (row + 0.5) * cellH, 5000 + (z || 0), char, paint, tone, CAT_PART);
  const write = (col, row, text, paint, tone, z) =>
    [...text].forEach((c, i) => c !== " " && put(col + i, row, c.charCodeAt(0), paint, tone, z));

  if (cat.mood !== "awake" && time > cat.until) {
    cat.mood = "awake";
    cat.says = "";
  }

  for (let row = 0; row < CAT_ROWS; row++) {
    for (let col = 0; col < CAT_COLS; col++) {
      const shape = CAT_SHAPE[row][col];
      const char = CAT_LINES[row].charCodeAt(col);
      if (shape === "#") put(col, row, char, fur, 0);
      else if ("1234".includes(shape)) put(col, row, 32, PAINT_ID.corner, "1234".indexOf(shape));
      else if ("abcd".includes(shape)) put(col, row, 32, PAINT_ID.round, "abcd".indexOf(shape));
      else if (char !== 32) put(col, row, char, ink, 0);
    }
  }
  write(8, 4, "v", fur, 1, 1); // pink nose
  write(4, 1, ",", fur, 1, 1);
  write(12, 1, ",", fur, 1, 1);

  // The tail: a column of cells pushed left and right by a sine wave.
  const speed = cat.mood === "happy" ? 5 : 1.6;
  for (let j = 0; j < 7; j++) {
    const sway = still ? 0.6 : Math.sin(time * speed + j * 0.55);
    const col = 15 + Math.round(1.2 + sway * (j / 5) + Math.sin(j * 0.55) * 1.4);
    put(col, 11 - j, 32, fur, 0, -1);
    put(col + 1, 11 - j, j % 2 ? 39 : 32, fur, 0, -1);
    if (j === 0) put(15, 11, 32, fur, 0, -1);
  }

  // The eyes: four cells wide, with a pupil that moves.
  if (!still && time > cat.blinkAt + 0.14) cat.blinkAt = time + 2 + noise(Math.floor(time)) * 4;
  const blink = !still && time > cat.blinkAt;
  const eyeX = cat.x + 8.5 * cellW;
  const side = lookAt.x < eyeX ? 1 : 2;
  const hunting = Boolean(prey); // pupils get big when something falls
  for (const col of [2, 11]) {
    if (cat.mood === "happy") {
      write(col, 3, ".--.", fur, 3, 2);
      write(col, 4, "'  '", fur, 3, 2);
    } else if (cat.mood === "asleep" || blink) {
      write(col, 4, "'--'", fur, 3, 2);
    } else {
      for (let row = 3; row < 5; row++)
        for (let k = 0; k < 4; k++) {
          const isCorner = k === 0 || k === 3;
          const pupil = k === side || hunting;
          const tone = isCorner ? (row === 3 ? (k ? 1 : 0) : k ? 3 : 2) : pupil ? 0 : 2;
          put(col + k, row, 32, isCorner ? PAINT_ID.eye : fur, tone, 2);
        }
    }
  }

  if (cat.hat) {
    write(5, -1, ".-'''-.", PAINT_ID.petal, 3, 3);
    write(4, 0, "(_______)", PAINT_ID.petal, 2, 3);
  }
  if (cat.sign) drawSign(put, write, cat, time);
  if (cat.says && !cat.sign) write(Math.max(0, 8 - (cat.says.length >> 1)), cat.hat ? -3 : -2, cat.says, ink, 0, 4);
}

// When the language changes, the cat holds up a piece of cardboard and turns it
// over. A card that turns is only a card that gets narrow and wide again.
const SIGN_TURN = 0.55;

function drawSign(put, write, cat, time) {
  const age = time - cat.sign.start;
  if (age > cat.sign.seconds) {
    cat.sign = null;
    return;
  }
  const turn = Math.min(1, age / SIGN_TURN);
  const words = turn < 0.5 ? cat.sign.before : cat.sign.after;
  const half = Math.round(8 * Math.abs(Math.cos(turn * Math.PI)));
  for (let row = 6; row < 10; row++) {
    for (let col = 8 - half; col <= 8 + half; col++) {
      const edge = row === 6 || row === 9 ? 45 : col === 8 - half || col === 8 + half ? 124 : 32;
      put(col, row, edge, PAINT_ID.cat, 2, 6);
    }
  }
  if (half >= words.length / 2) write(8 - (words.length >> 1), 7, words, PAINT_ID.cat, 2, 7);
  write(8 - half - 1, 8, "(,", PAINT_ID.cat, 0, 8);
  write(8 + half, 8, ",)", PAINT_ID.cat, 0, 8);
}

// The cat that goes into the copied text.
const SMALL_CAT = [" /\\_/\\ ", "( o.o )", " > ^ < "];
