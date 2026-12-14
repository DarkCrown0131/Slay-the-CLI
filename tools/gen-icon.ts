// Generates assets/icon.ico, the program icon of the Windows build.
//
// The icon is original art: a tiny terminal window with a gold prompt. It is
// drawn here rather than checked in as a hand-edited binary so the .ico is
// reproducible from source. Run `bun tools/gen-icon.ts`. The ICO holds plain
// 32-bit BMP entries (the format Windows has always accepted) at 16 to 256 px.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

type Rgba = [number, number, number, number];

const BG: Rgba = [15, 20, 32, 255]; // #0f1420
const FRAME: Rgba = [42, 51, 72, 255]; // #2a3348
const SCREEN: Rgba = [13, 17, 23, 255]; // #0d1117
const TITLE: Rgba = [27, 36, 54, 255]; // #1b2436
const RED: Rgba = [229, 72, 77, 255];
const YELLOW: Rgba = [242, 179, 61, 255];
const GREEN: Rgba = [70, 167, 88, 255];
const GOLD: Rgba = [242, 193, 78, 255];
const DIM: Rgba = [61, 74, 99, 255];

// All geometry is in percent of the icon, so one description serves every size.

function insideRoundedRect(px: number, py: number, x: number, y: number, w: number, h: number, r: number): boolean {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len = vx * vx + vy * vy;
  let t = 0;
  if (len > 0) t = Math.min(1, Math.max(0, ((px - ax) * vx + (py - ay) * vy) / len));
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return Math.sqrt(dx * dx + dy * dy);
}

// Colors are opaque, so layering is a plain overwrite. Overlapping shapes are
// drawn back to front; edges are antialiased by 4x supersampling in raster().
function sample(px: number, py: number): Rgba {
  if (!insideRoundedRect(px, py, 0, 0, 100, 100, 20)) return [0, 0, 0, 0];
  if (!insideRoundedRect(px, py, 7, 7, 86, 86, 9)) return BG;
  if (!insideRoundedRect(px, py, 10, 10, 80, 80, 6)) return FRAME;

  // The screen. The title bar fills the screen's top edge.
  for (const [cx, color] of [[16, RED] as const, [24, YELLOW] as const, [32, GREEN] as const]) {
    const dx = px - cx;
    const dy = py - 15;
    if (dx * dx + dy * dy <= 6.76) return color; // radius 2.6
  }

  if (py < 25) return TITLE;

  const chevron = Math.min(
    segmentDistance(px, py, 20, 42, 33, 55),
    segmentDistance(px, py, 20, 68, 33, 55),
  );
  if (chevron <= 4.5) return GOLD;
  if (insideRoundedRect(px, py, 39, 44, 28, 22, 3)) return GOLD;

  if (insideRoundedRect(px, py, 20, 76, 46, 4.5, 2)) return DIM;
  if (insideRoundedRect(px, py, 20, 84, 30, 4.5, 2)) return DIM;

  return SCREEN;
}

function raster(size: number): Uint8Array {
  const zoom = 4;
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < zoom; sy++) {
        for (let sx = 0; sx < zoom; sx++) {
          const px = ((x + (sx + 0.5) / zoom) * 100) / size;
          const py = ((y + (sy + 0.5) / zoom) * 100) / size;
          const [cr, cg, cb, ca] = sample(px, py);
          const w = ca / 255;
          r += cr * w;
          g += cg * w;
          b += cb * w;
          a += ca;
        }
      }
      const i = (y * size + x) * 4;
      const n = zoom * zoom;
      const alpha = a / n;
      const weight = a / 255;
      out[i] = weight > 0 ? Math.round(r / weight) : 0;
      out[i + 1] = weight > 0 ? Math.round(g / weight) : 0;
      out[i + 2] = weight > 0 ? Math.round(b / weight) : 0;
      out[i + 3] = Math.round(alpha);
    }
  }
  return out;
}

function bmpEntry(pixels: Uint8Array, size: number): Buffer {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0); // biSize
  header.writeInt32LE(size, 4); // biWidth
  header.writeInt32LE(size * 2, 8); // biHeight: XOR + AND planes
  header.writeUInt16LE(1, 12); // biPlanes
  header.writeUInt16LE(32, 14); // biBitCount
  header.writeUInt32LE(0, 16); // biCompression: BI_RGB
  header.writeUInt32LE(size * size * 4, 20); // biSizeImage
  const xor = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const src = (y * size + x) * 4;
      const dst = ((size - 1 - y) * size + x) * 4;
      xor[dst] = pixels[src + 2]; // BMP stores BGRA
      xor[dst + 1] = pixels[src + 1];
      xor[dst + 2] = pixels[src];
      xor[dst + 3] = pixels[src + 3];
    }
  }
  const maskRow = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskRow * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (pixels[(y * size + x) * 4 + 3] === 0) {
        mask[(size - 1 - y) * maskRow + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }
  return Buffer.concat([header, xor, mask]);
}

const SIZES = [16, 24, 32, 48, 64, 128, 256];
const entries = SIZES.map((size) => ({ size, data: bmpEntry(raster(size), size) }));

const dir = Buffer.alloc(6 + entries.length * 16);
dir.writeUInt16LE(0, 0);
dir.writeUInt16LE(1, 2); // type: icon
dir.writeUInt16LE(entries.length, 4);
let offset = dir.length;
entries.forEach((entry, index) => {
  const base = 6 + index * 16;
  dir.writeUInt8(entry.size === 256 ? 0 : entry.size, base);
  dir.writeUInt8(entry.size === 256 ? 0 : entry.size, base + 1);
  dir.writeUInt8(0, base + 2); // palette
  dir.writeUInt8(0, base + 3); // reserved
  dir.writeUInt16LE(1, base + 4); // planes
  dir.writeUInt16LE(32, base + 6); // bits per pixel
  dir.writeUInt32LE(entry.data.length, base + 8);
  dir.writeUInt32LE(offset, base + 12);
  offset += entry.data.length;
});

const out = "assets/icon.ico";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.concat([dir, ...entries.map((entry) => entry.data)]));
console.log(`wrote ${out} (${SIZES.join(", ")} px)`);
