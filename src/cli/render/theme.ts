// Color themes. THEME_256 maps the salvaged hex tables onto xterm-256 with a
// pure quantizer (no Bun.color - render/ stays OS-free). THEME_LIGHT is the
// same semantic palette pushed dark, on a white page. THEME_PLAIN is the
// identity theme used for snapshots, NO_COLOR, --no-color, and non-TTY pipes.

import { CSI, fg256, sgr, RESET } from "../term/ansi";

export interface Theme {
  /** foreground color from a #rrggbb hex */
  fg(hex: string, s: string): string;
  bold(s: string): string;
  dim(s: string): string;
  inverse(s: string): string;
  /** SGR prefix applied once per frame, so unstyled cells are legible */
  frame: string;
  /** page background for the browser shell; null keeps the terminal default */
  background: string | null;
}

export const THEME_PLAIN: Theme = {
  fg: (_hex, s) => s,
  bold: (s) => s,
  dim: (s) => s,
  inverse: (s) => s,
  frame: "",
  background: null,
};

/** Nearest xterm-256 index for a #rrggbb hex (6x6x6 cube + grayscale ramp). */
export function hexToAnsi256(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 7;
  const v = Number.parseInt(m[1]!, 16);
  const r = (v >> 16) & 0xff;
  const g = (v >> 8) & 0xff;
  const b = v & 0xff;
  const levels = [0, 95, 135, 175, 215, 255];
  const nearestLevel = (c: number): number => {
    let best = 0;
    for (let i = 1; i < 6; i++) if (Math.abs(levels[i]! - c) < Math.abs(levels[best]! - c)) best = i;
    return best;
  };
  const ri = nearestLevel(r);
  const gi = nearestLevel(g);
  const bi = nearestLevel(b);
  const cubeIdx = 16 + 36 * ri + 6 * gi + bi;
  const cubeDist = (levels[ri]! - r) ** 2 + (levels[gi]! - g) ** 2 + (levels[bi]! - b) ** 2;
  // grayscale ramp 232..255: 8 + 10*i
  const grayLevel = Math.max(0, Math.min(23, Math.round((((r + g + b) / 3) - 8) / 10)));
  const gv = 8 + 10 * grayLevel;
  const grayDist = (gv - r) ** 2 + (gv - g) ** 2 + (gv - b) ** 2;
  return grayDist < cubeDist ? 232 + grayLevel : cubeIdx;
}

const cache = new Map<string, string>();
function code(hex: string): string {
  let c = cache.get(hex);
  if (c === undefined) {
    c = fg256(hexToAnsi256(hex));
    cache.set(hex, c);
  }
  return c;
}

export const THEME_256: Theme = {
  fg: (hex, s) => `${code(hex)}${s}${RESET}`,
  bold: (s) => `${sgr(1)}${s}${RESET}`,
  dim: (s) => `${sgr(2)}${s}${RESET}`,
  inverse: (s) => `${sgr(7)}${s}${RESET}`,
  frame: "",
  background: null,
};

// --- light theme -------------------------------------------------------------
//
// The dark palette is built from light hues on a black page, so a white page
// cannot reuse it: every role needs a darker value. The explicit table below
// covers the C roles; anything else (character colors) is darkened by formula.

const LIGHT_BG = `${CSI}48;5;231m`; // pure white page
const LIGHT_FG = `${CSI}38;5;234m`; // body text
/** restore the body look after a colored run, instead of RESET */
const LIGHT_RESET = `${LIGHT_FG}${LIGHT_BG}`;

const LIGHT_HEX: Record<string, string> = {
  "#e88a8a": "#a83a3a", // hp
  "#ffe9a0": "#8a6a00", // gold / energy
  "#9fb8e8": "#2f4f8a", // block
  "#ff9e6e": "#a04a1a", // intent
  "#6fce87": "#1f6b3a", // good / pick
  "#e06a7a": "#a02030", // bad
  "#6f7a92": "#6f7a92", // dim (already mid-grey, readable on white)
  "#c9d0e0": "#2b3240", // text
  "#f0e8d2": "#1c1f26", // bright
  "#ffd75e": "#8a6a00", // current
  "#ff8c3a": "#a04000", // burning
  "#b98ad6": "#6a3f8a", // purple
};

/** Darken an unknown role for the white page: keep hue and saturation, push
 *  lightness into a band that stays readable at 4.5:1 against white. */
function darkenHex(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#333333";
  const v = Number.parseInt(m[1]!, 16);
  const r = ((v >> 16) & 0xff) / 255;
  const g = ((v >> 8) & 0xff) / 255;
  const b = (v & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const s = max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
  let h = 0;
  if (max !== min) {
    if (max === r) h = ((g - b) / (max - min)) % 6;
    else if (max === g) h = (b - r) / (max - min) + 2;
    else h = (r - g) / (max - min) + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const target = Math.min(0.45, Math.max(0.3, 0.32 + 0.2 * (1 - l)));
  return hslToHex(h, Math.max(s, 0.25), target);
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (h % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  const to = (n: number): string => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r1!)}${to(g1!)}${to(b1!)}`;
}

function lightHex(hex: string): string {
  return LIGHT_HEX[hex.toLowerCase()] ?? darkenHex(hex);
}

const lightCache = new Map<string, string>();
function lightCode(hex: string): string {
  let c = lightCache.get(hex);
  if (c === undefined) {
    c = fg256(hexToAnsi256(lightHex(hex)));
    lightCache.set(hex, c);
  }
  return c;
}

export const THEME_LIGHT: Theme = {
  fg: (hex, s) => `${lightCode(hex)}${s}${LIGHT_RESET}`,
  bold: (s) => `${sgr(1)}${s}${LIGHT_RESET}`,
  // faint (2) washes text toward the page on white; use a grey instead
  dim: (s) => `${fg256(243)}${s}${LIGHT_RESET}`,
  // reverse video (SGR 7) swaps the page colors, which paints a whole row
  // near-black on a white page; a warm highlight is the light-page way to say
  // emphasis without swallowing the text contrast
  inverse: (s) => `${sgr(48, 5, 230)}${sgr(38, 5, 94)}${s}${LIGHT_RESET}`,
  frame: LIGHT_RESET,
  background: "#ffffff",
};

/** Pick the palette for a run: plain beats everything, then the user's pick. */
export function themeFor(kind: "light" | "dark", noColor: boolean): Theme {
  if (noColor) return THEME_PLAIN;
  return kind === "light" ? THEME_LIGHT : THEME_256;
}

// Shared palette roles (hexes lifted from the web UI's tables).
export const C = {
  hp: "#e88a8a",
  gold: "#ffe9a0",
  block: "#9fb8e8",
  energy: "#ffe9a0",
  intent: "#ff9e6e",
  good: "#6fce87",
  bad: "#e06a7a",
  dim: "#6f7a92",
  text: "#c9d0e0",
  bright: "#f0e8d2",
  pick: "#6fce87",
  current: "#ffd75e",
  burning: "#ff8c3a",
  purple: "#b98ad6",
} as const;
