// ANSI escape constants + pure string helpers. This file is PURE by design
// (no Bun./process/node: - enforced by tests/cli/boundaries.test.ts) so the
// render layer may import it. Only the terminal front end (term/terminal.ts,
// io/, app.ts, main.ts) touches the OS here; browser I/O lives in web/.

export const ESC = "\x1b";
export const CSI = `${ESC}[`;

// screen control (used by terminal.ts / app.ts)
export const ENTER_ALT_SCREEN = `${CSI}?1049h`;
export const LEAVE_ALT_SCREEN = `${CSI}?1049l`;
export const HIDE_CURSOR = `${CSI}?25l`;
export const SHOW_CURSOR = `${CSI}?25h`;
export const CURSOR_HOME = `${CSI}H`;
export const CLEAR_TO_EOL = `${CSI}K`;
/** OSC 2: window/tab title. Restored by the pair below on exit. */
export const SET_TITLE = `${ESC}]2;Slay the CLI\x07`;
export const PUSH_TITLE = `${CSI}22;2t`;
export const POP_TITLE = `${CSI}23;2t`;
export const SYNC_START = `${CSI}?2026h`; // synchronized output (flicker-free)
export const SYNC_END = `${CSI}?2026l`;
export const RESET = `${CSI}0m`;

// SGR builders (pure)
export function sgr(...codes: number[]): string {
  return `${CSI}${codes.join(";")}m`;
}

export function fg256(n: number): string {
  return `${CSI}38;5;${n}m`;
}

const ANSI_RE = /\x1b\[[0-9;?]*[A-Za-z]/g;

/** Strip all CSI escape sequences (pure reimplementation - no Bun.stripANSI). */
export function stripAnsi(s: string): string {
  return s.replace(ANSI_RE, "");
}

/** East Asian Wide/Fullwidth code points that occupy two terminal columns.
 *  Han, kana, hangul, CJK punctuation and fullwidth forms; the CLI renders
 *  Chinese, so width math must be column math, not UTF-16 length math. */
function isWide(cp: number): boolean {
  return (
    (cp >= 0x1100 && cp <= 0x115f) || // Hangul Jamo
    (cp >= 0x2e80 && cp <= 0x303e) || // CJK radicals, punctuation (U+3000-303E)
    (cp >= 0x3041 && cp <= 0x33ff) || // kana, CJK compatibility
    (cp >= 0x3400 && cp <= 0x4dbf) || // CJK ext A
    (cp >= 0x4e00 && cp <= 0x9fff) || // CJK unified
    (cp >= 0xa000 && cp <= 0xa4cf) || // Yi
    (cp >= 0xa960 && cp <= 0xa97f) || // Hangul Jamo ext A
    (cp >= 0xac00 && cp <= 0xd7a3) || // Hangul syllables
    (cp >= 0xf900 && cp <= 0xfaff) || // CJK compatibility ideographs
    (cp >= 0xfe10 && cp <= 0xfe19) || // vertical forms
    (cp >= 0xfe30 && cp <= 0xfe6f) || // CJK compatibility forms
    (cp >= 0xff00 && cp <= 0xff60) || // fullwidth forms
    (cp >= 0xffe0 && cp <= 0xffe6) || // fullwidth signs
    (cp >= 0x20000 && cp <= 0x2fffd) || // CJK ext B+
    (cp >= 0x30000 && cp <= 0x3fffd)
  );
}

/** Terminal columns one code point occupies. */
export function charWidth(cp: number): number {
  return isWide(cp) ? 2 : 1;
}

/** Terminal columns of plain (ANSI-free) text. */
export function strWidth(s: string): number {
  let w = 0;
  for (const ch of s) w += charWidth(ch.codePointAt(0)!);
  return w;
}

/** Printable width of a line: column math over the SGR-stripped text. */
export function visibleWidth(s: string): number {
  return strWidth(stripAnsi(s));
}

/** Hard-clip plain text to `width` terminal columns, never splitting a wide
 *  char in half. A wide char that would straddle the edge is dropped. */
export function clipWidth(s: string, width: number): string {
  let w = 0;
  let out = "";
  for (const ch of s) {
    const cw = charWidth(ch.codePointAt(0)!);
    if (w + cw > width) break;
    out += ch;
    w += cw;
  }
  return out;
}
