// Pure text widgets shared by the per-screen renderers. Width is terminal
// columns, not UTF-16 length: the UI renders Chinese, so a Han char costs two
// columns (term/ansi.ts owns the East Asian Width table).

import { stripAnsi, visibleWidth, strWidth, clipWidth } from "../term/ansi";
import type { Theme } from "./theme";
import { C } from "./theme";
import type { ListView } from "../state/view";

/** Hard-clip to `width` visible columns and pad with spaces. Lines that
 *  overflow lose their color codes (clipping mid-SGR would shear sequences).
 *  The clip can land a column short when it cuts a wide (Han) char in half,
 *  so the overflow branch pads back out: every line is exactly `width`. */
export function padClip(s: string, width: number): string {
  const w = visibleWidth(s);
  if (w === width) return s;
  if (w < width) return s + " ".repeat(width - w);
  const cut = clipWidth(stripAnsi(s), width);
  return cut + " ".repeat(Math.max(0, width - visibleWidth(cut)));
}

export function center(s: string, width: number): string {
  const w = visibleWidth(s);
  if (w >= width) return padClip(s, width);
  const left = Math.floor((width - w) / 2);
  return " ".repeat(left) + s;
}

/** `[####......]` - never divides by zero, clamps ratio to 0..1. */
export function bar(cur: number, max: number, inner: number): string {
  const ratio = max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0;
  const filled = Math.round(ratio * inner);
  return `[${"#".repeat(filled)}${".".repeat(inner - filled)}]`;
}

/** `-- LABEL ------` section rule. */
export function rule(label: string, width: number): string {
  const body = visibleWidth(label) > 0 ? `-- ${label} ` : "";
  const bw = visibleWidth(body);
  if (bw >= width) return clipWidth(body, width);
  return body + "-".repeat(width - bw);
}

/** Greedy wrap over plain (uncolored) text, measured in columns. ASCII runs
 *  wrap on spaces; Han text has no spaces, so a wide char may break anywhere. */
const TOKEN_RE = /[A-Za-z0-9][A-Za-z0-9'’._\-+:/]*|\s+|[\s\S]/gu;

/** Closing marks that must not begin a wrapped line. */
const LINE_START_BAD = /[。，、；：！？）》」』…]/;

export function wrapPlain(s: string, width: number): string[] {
  if (width <= 0) return [];
  const out: string[] = [];
  for (const para of s.split("\n")) {
    let line = "";
    let lw = 0;
    for (const tok of para.match(TOKEN_RE) ?? []) {
      if (/^\s+$/.test(tok)) {
        if (lw === 0) continue;
        if (lw + 1 > width) {
          out.push(line);
          line = "";
          lw = 0;
          continue;
        }
        line += " ";
        lw += 1;
        continue;
      }
      const tw = strWidth(tok);
      if (lw + tw <= width) {
        line += tok;
        lw += tw;
        continue;
      }
      if (lw > 0) {
        const last = line[line.length - 1]!;
        if (LINE_START_BAD.test(tok) && line.length > 1 && !LINE_START_BAD.test(last)) {
          // Move the preceding glyph down with the closing mark instead of
          // leaving the mark alone at the head of the next line.
          out.push(line.slice(0, -1));
          line = last + tok;
          lw = strWidth(last) + tw;
          continue;
        }
        out.push(line);
        line = "";
        lw = 0;
      }
      if (tw <= width) {
        line = tok;
        lw = tw;
        continue;
      }
      let rest = tok;
      while (strWidth(rest) > width) {
        let head = clipWidth(rest, width);
        // Never start the next line with closing punctuation: pull the split
        // back one glyph so the mark stays with the character it follows.
        if (head.length > 0 && head.length < rest.length && LINE_START_BAD.test(rest[head.length]!)) {
          head = head.slice(0, -1);
        }
        out.push(head);
        rest = rest.slice(head.length);
      }
      line = rest;
      lw = strWidth(rest);
    }
    out.push(line);
  }
  return out;
}

/** Render a ListView as numbered lines: `[1] label  (note)` + optional
 *  indented sub line, with a `>` cursor on the focused item. Subs are
 *  dropped first when space is tight. */
export function listLines(
  list: ListView,
  width: number,
  theme: Theme,
  maxLines: number,
  accent: string = C.current,
): string[] {
  const withSubs: string[] = [];
  const noSubs: string[] = [];
  for (const item of list.items) {
    const focused = list.focusI !== null && item.i === list.focusI;
    const cursor = focused ? "> " : "  ";
    const keyPart = item.key !== null ? `[${item.key}] ` : "    ";
    const notePart = item.note !== null ? `  (${item.note})` : "";
    let main: string;
    if (!item.enabled) {
      main = theme.dim(`${cursor}${keyPart}${item.label}${notePart}`);
    } else if (focused) {
      main = theme.bold(theme.fg(accent, `${cursor}${keyPart}${item.label}`)) + theme.dim(notePart);
    } else {
      main = `${cursor}${theme.bold(theme.fg(C.text, keyPart))}${item.label}${theme.dim(notePart)}`;
    }
    withSubs.push(main);
    noSubs.push(main);
    if (item.sub !== null) {
      // wrap instead of letting the box clip mid-sentence (relic rules are
      // longer than the overlay is wide)
      for (const line of wrapPlain(item.sub, Math.max(10, width - 12))) {
        withSubs.push(theme.dim(`        ${line}`));
      }
    }
  }
  const pageLine =
    list.pages > 1 ? [theme.dim(`第 ${list.page + 1}/${list.pages} 页 - [n] 下一页 [p] 上一页`)] : [];
  const chosen = withSubs.length + pageLine.length <= maxLines ? withSubs : noSubs;
  const lines = [...chosen, ...pageLine];
  return lines.slice(0, maxLines).map((l) => padClip(l, width));
}

/** Compose a boxed overlay region: title bar + body inside +---+ borders. */
export function boxLines(title: string, body: string[], width: number, theme: Theme): string[] {
  const inner = Math.max(10, width - 4);
  const top = `+${"-".repeat(width - 2)}+`;
  const out: string[] = [top];
  out.push(`| ${padClip(theme.bold(title), inner)} |`);
  out.push(`|${"-".repeat(width - 2)}|`);
  for (const line of body) {
    out.push(`| ${padClip(line, inner)} |`);
  }
  out.push(top);
  return out;
}
