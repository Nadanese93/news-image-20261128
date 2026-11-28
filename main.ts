// news-image-20261128: "The World in One Image" — Saturday 28 November 2026.
// A Node 22 stdlib-only program that draws the day's front page procedurally
// (RGB buffer + hand-made 5x7 bitmap font + PNG encoder) and writes it to
// /output/entry.png. No network, no file reads, no randomness: two runs write
// the same bytes.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette (newspaper front page) ----
const PAPER: [number, number, number] = [246, 241, 231];
const PANEL: [number, number, number] = [252, 250, 244];
const INK: [number, number, number] = [26, 26, 26];
const RED: [number, number, number] = [179, 38, 30];
const BLUE: [number, number, number] = [29, 78, 137];
const TEAL: [number, number, number] = [15, 106, 96];
const GREY: [number, number, number] = [122, 118, 110];

type RGB = [number, number, number];

const img = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  img[i * 3] = PAPER[0];
  img[i * 3 + 1] = PAPER[1];
  img[i * 3 + 2] = PAPER[2];
}

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  img[o] = c[0];
  img[o + 1] = c[1];
  img[o + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++) {
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) setPx(xx, yy, c);
    }
  }
}

function fillTriangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: RGB): void {
  const minX = Math.min(x1, x2, x3);
  const maxX = Math.max(x1, x2, x3);
  const minY = Math.min(y1, y2, y3);
  const maxY = Math.max(y1, y2, y3);
  const d = (x: number, y: number, ax: number, ay: number, bx: number, by: number): number =>
    (x - bx) * (ay - by) - (ax - bx) * (y - by);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d1 = d(x, y, x1, y1, x2, y2);
      const d2 = d(x, y, x2, y2, x3, y3);
      const d3 = d(x, y, x3, y3, x1, y1);
      const neg = d1 < 0 || d2 < 0 || d3 < 0;
      const pos = d1 > 0 || d2 > 0 || d3 > 0;
      if (!(neg && pos)) setPx(x, y, c);
    }
  }
}

// Thick straight line: stamps filled circles along a Bresenham walk.
function drawLine(x1: number, y1: number, x2: number, y2: number, t: number, c: RGB): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const r = Math.max(1, Math.floor(t / 2));
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x1 + (dx * i) / steps);
    const y = Math.round(y1 + (dy * i) / steps);
    fillCircle(x, y, r, c);
  }
}

// ---- 5x7 bitmap font: each glyph is 7 rows of 5 cells ('#' on, '.' off) ----
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  "'": ['..#..', '..#..', '..#..', '.....', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '/': ['....#', '....#', '...#.', '...#.', '..#..', '..#..', '.#...'],
  '(': ['...##', '..#..', '.#...', '.#...', '.#...', '..#..', '...##'],
  ')': ['##...', '..#..', '...#.', '...#.', '...#.', '..#..', '##...'],
  '&': ['.##..', '#..#.', '#..#.', '.#...', '#.#.#', '#..#.', '.##.#'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.##.', '#..##'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
};

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale;
}

function drawChar(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const g = FONT[ch] ?? FONT[' '];
  if (!g) return;
  for (let r = 0; r < 7; r++) {
    const row = g[r] ?? '.....';
    for (let col = 0; col < 5; col++) {
      if (row[col] === '#') fillRect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}

function drawText(text: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of text) {
    drawChar(ch, cx, y, scale, c);
    cx += 6 * scale;
  }
}

function drawTextCentered(text: string, y: number, scale: number, c: RGB): void {
  drawText(text, Math.floor((W - textWidth(text, scale)) / 2), y, scale, c);
}

function wrapText(text: string, scale: number, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const next = cur === '' ? word : cur + ' ' + word;
    if (textWidth(next, scale) <= maxW) {
      cur = next;
    } else {
      if (cur !== '') lines.push(cur);
      cur = word;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---- pictograms: chunky shapes in a 104x104 box at (ox, oy) ----
function picBlast(ox: number, oy: number): void {
  // Schoolhouse under a blast burst.
  fillRect(ox + 22, oy + 52, 60, 40, INK);
  fillTriangle(ox + 16, oy + 54, ox + 52, oy + 22, ox + 88, oy + 54, RED);
  fillRect(ox + 46, oy + 70, 12, 22, PAPER);
  fillRect(ox + 30, oy + 62, 10, 10, PAPER);
  fillRect(ox + 64, oy + 62, 10, 10, PAPER);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    drawLine(ox + 52, oy + 10, ox + 52 + Math.round(Math.cos(a) * 14), oy + 10 + Math.round(Math.sin(a) * 14), 4, RED);
  }
  fillCircle(ox + 52, oy + 10, 5, RED);
}

function picDrone(ox: number, oy: number): void {
  // Quadcopter drone with four rotors.
  drawLine(ox + 30, oy + 34, ox + 52, oy + 52, 6, BLUE);
  drawLine(ox + 74, oy + 34, ox + 52, oy + 52, 6, BLUE);
  drawLine(ox + 30, oy + 74, ox + 52, oy + 52, 6, BLUE);
  drawLine(ox + 74, oy + 74, ox + 52, oy + 52, 6, BLUE);
  fillRect(ox + 36, oy + 44, 32, 16, BLUE);
  for (const [rx, ry] of [[18, 26], [86, 26], [18, 82], [86, 82]] as const) {
    fillCircle(ox + rx, oy + ry, 11, BLUE);
    fillCircle(ox + rx, oy + ry, 5, PAPER);
  }
  fillCircle(ox + 40, oy + 88, 3, GREY);
  fillCircle(ox + 52, oy + 92, 3, GREY);
  fillCircle(ox + 64, oy + 88, 3, GREY);
}

function picVote(ox: number, oy: number): void {
  // Ballot box with a ballot going in and a big check.
  fillRect(ox + 40, oy + 12, 24, 22, PAPER);
  fillRect(ox + 40, oy + 12, 24, 3, INK);
  fillRect(ox + 40, oy + 31, 24, 3, INK);
  fillRect(ox + 24, oy + 40, 56, 48, TEAL);
  fillRect(ox + 34, oy + 36, 36, 6, INK);
  drawLine(ox + 32, oy + 62, ox + 46, oy + 78, 7, PAPER);
  drawLine(ox + 46, oy + 78, ox + 76, oy + 44, 7, PAPER);
}

function picTurn(ox: number, oy: number): void {
  // Big rightward arrow: the change of government.
  fillRect(ox + 8, oy + 44, 62, 16, BLUE);
  fillTriangle(ox + 66, oy + 30, ox + 66, oy + 74, ox + 98, oy + 52, BLUE);
  fillCircle(ox + 16, oy + 22, 7, BLUE);
  fillRect(ox + 8, oy + 88, 48, 5, GREY);
}

function picCross(ox: number, oy: number): void {
  // Medical cross in a red disc: the aid workers.
  fillCircle(ox + 52, oy + 52, 44, RED);
  fillRect(ox + 44, oy + 28, 16, 48, PAPER);
  fillRect(ox + 28, oy + 44, 48, 16, PAPER);
}

function picGavel(ox: number, oy: number): void {
  // Judge's gavel over its sounding block.
  fillRect(ox + 20, oy + 28, 64, 20, INK);
  fillRect(ox + 16, oy + 28, 6, 20, GREY);
  fillRect(ox + 82, oy + 28, 6, 20, GREY);
  fillRect(ox + 46, oy + 48, 12, 44, INK);
  fillRect(ox + 14, oy + 92, 76, 7, GREY);
}

// ---- the six stories of 28 November 2026 ----
interface Story {
  head: string;
  sub: string;
  accent: RGB;
  pic: (ox: number, oy: number) => void;
}

const STORIES: Story[] = [
  {
    head: 'SCHOOL BLAST KILLS 7',
    sub: 'MINE BLAST BESIDE SCHOOL IN KUNAR, AFGHANISTAN. NEARLY 100 HURT.',
    accent: RED,
    pic: picBlast,
  },
  {
    head: 'DRONE WAR RECORD NIGHT',
    sub: 'MOSCOW CLAIMS 1,246 DRONES DOWN. KYIV OFFERS BLACK SEA CEASEFIRE.',
    accent: BLUE,
    pic: picDrone,
  },
  {
    head: 'TAIWAN VOTES',
    sub: 'LOCAL POLLS AND NUCLEAR VOTE AS CHINA SENDS 33 JETS, 8 SHIPS.',
    accent: TEAL,
    pic: picVote,
  },
  {
    head: 'VICTORIA TURNS',
    sub: 'CONSERVATIVES END 12 YEARS OF LABOR. JESS WILSON FIRST ELECTED WOMAN PREMIER.',
    accent: BLUE,
    pic: picTurn,
  },
  {
    head: 'MSF STAFF KILLED',
    sub: 'ISRAELI STRIKE KILLS 2 AID WORKERS IN GAZA CITY. ARMY ADMITS STRIKE. 17 MSF DEAD.',
    accent: RED,
    pic: picCross,
  },
  {
    head: 'CULT LEADER GUILTY',
    sub: 'PAUL MACKENZIE GUILTY OVER 123 DEATHS IN SHAKAHOLA, KENYA.',
    accent: INK,
    pic: picGavel,
  },
];

// ---- masthead: the day, named large ----
drawTextCentered('THE WORLD IN ONE IMAGE', 30, 7, INK);
drawTextCentered('SATURDAY 28 NOVEMBER 2026', 96, 4, RED);
fillRect(28, 138, 968, 5, INK);
fillRect(28, 148, 968, 2, GREY);

// ---- six panels, 2 columns x 3 rows ----
const PANEL_W = 472;
const PANEL_H = 212;
const COL_X = [28, 524];
const ROW_Y = [168, 398, 628];

STORIES.forEach((s, i) => {
  const px = COL_X[i % 2]!;
  const py = ROW_Y[Math.floor(i / 2)]!;
  fillRect(px, py, PANEL_W, PANEL_H, PANEL);
  fillRect(px, py, PANEL_W, 8, s.accent);
  fillRect(px, py, PANEL_W, 2, INK);
  fillRect(px, py + PANEL_H - 2, PANEL_W, 2, INK);
  fillRect(px, py, 2, PANEL_H, INK);
  fillRect(px + PANEL_W - 2, py, 2, PANEL_H, INK);
  s.pic(px + 16, py + 54);
  const tx = px + 136;
  const tw = PANEL_W - 136 - 16;
  const headLines = wrapText(s.head, 4, tw);
  let ty = py + 24;
  for (const line of headLines) {
    drawText(line, tx, ty, 4, INK);
    ty += 4 * 7 + 5;
  }
  ty += 6;
  const subLines = wrapText(s.sub, 2, tw);
  for (const line of subLines) {
    drawText(line, tx, ty, 2, INK);
    ty += 2 * 7 + 4;
  }
});

// ---- ALSO strip ----
fillRect(28, 856, 968, 3, INK);
drawText('ALSO', 28, 870, 3, RED);
const alsoLines = wrapText(
  'GERMANY PASSES RECORD 556BN EURO BUDGET - SPAIN VOTES IN SNAP ELECTION SUNDAY - PERU HELICOPTER CRASH KILLS 8 - SAUDI INTERCEPTS HOUTHI MISSILE OVER RIYADH - UGANDA STARTS FIRST AFRICAN MRNA EBOLA VACCINE TRIAL',
  2,
  968,
);
let ay = 902;
for (const line of alsoLines) {
  drawText(line, 28, ay, 2, INK);
  ay += 2 * 7 + 4;
}
drawTextCentered('ALL EVENTS FROM 28 NOVEMBER 2026 - DRAWN FROM REPORTS BY AP, REUTERS AND OTHERS', 968, 2, GREY);

// ---- PNG encoder (filter 0, zlib deflate, CRC32) ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE.push(c >>> 0);
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc32(crcData));
  return out;
}

function encodePng(): Uint8Array {
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(img.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W);
  dv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// ---- write: never remove the output dir itself, only write inside it ----
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePng();
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, png);
const size = statSync(outPath).size;
if (size > 1048576) console.error(`picture cap: entry.png is ${size} bytes (max 1048576)`);
console.error(`wrote ${outPath}: ${size} bytes, ${W}x${H} pixels`);
