// Text sanitizer: every string that reaches a frame goes through toAscii().
// ASCII passes through; typographic punctuation gets an ASCII stand-in, and
// CJK passes through for the renderer to measure in terminal columns. Any
// other non-ASCII char becomes "?", and control chars (tabs included) become
// spaces. Pure - no Bun/node APIs.

const MAP: Record<string, string> = {
  "–": "-", // – en dash
  "—": "-", // — em dash
  "―": "-",
  "‘": "'",
  "’": "'",
  "“": '"',
  "”": '"',
  "…": "...",
  "·": "-", // · midpoint
  "•": "*",
  "×": "x", // ×
  "→": "->",
  "←": "<-",
  " ": " ",
  "≠": "!=",
  "≤": "<=",
  "≥": ">=",
  "é": "e",
  "è": "e",
  "ü": "u",
  "ö": "o",
  "ä": "a",
  "⚠": "!", // ⚠
  "✓": "*", // ✓
  "▸": ">",
  "◀": "<",
  "▶": ">",
};

/** East Asian Wide/Fullwidth ranges: the CLI renders Chinese, so these code
 *  points pass through instead of being folded to "?". Kept in sync with
 *  term/ansi.ts isWide (both are pure and dependency-free on purpose). */
function isWide(cp: number): boolean {
  return (
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0x303e) ||
    (cp >= 0x3041 && cp <= 0x33ff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xa000 && cp <= 0xa4cf) ||
    (cp >= 0xa960 && cp <= 0xa97f) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe10 && cp <= 0xfe19) ||
    (cp >= 0xfe30 && cp <= 0xfe6f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x20000 && cp <= 0x2fffd) ||
    (cp >= 0x30000 && cp <= 0x3fffd)
  );
}

/** Replace typographic characters with ASCII or Chinese stand-ins; other
 *  non-ASCII chars become "?" unless they are CJK, which the renderer now
 *  measures in columns. Control chars (including tabs) become spaces -
 *  except \n, which callers split on before rendering. */
export function toAscii(s: string): string {
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    if (code === 0x0a) {
      out += "\n";
    } else if (code < 0x20 || code === 0x7f) {
      out += " ";
    } else if (code < 0x7f) {
      out += ch;
    } else if (MAP[ch] !== undefined) {
      out += MAP[ch];
    } else if (isWide(code)) {
      out += ch;
    } else {
      out += "?";
    }
  }
  return out;
}
