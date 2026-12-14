// gen-readme-shots: SVG geometry follows terminal cells, not UTF-16 length.
// A Han character is one code unit but two columns, so runs after Chinese text
// must start at their real columns. Each glyph is pinned to its own cell so a
// renderer cannot drift when it ignores `textLength` (as GitHub did).

import { describe, expect, test } from "bun:test";
import { bannerSvg, toSvg } from "../../tools/gen-readme-shots";
import { VERSION_LABEL } from "../../src/cli/version";

const SHOT = { fixture: "test", file: "test", title: "test", cols: 40, rows: 4 };
const CHAR_W = 9;
const PAD_X = 14;

interface Glyph {
  attrs: Record<string, string>;
  text: string;
}

/** Every drawn glyph, excluding the window title text. */
function glyphsOf(svg: string): Glyph[] {
  return [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)]
    .map((m) => ({
      attrs: Object.fromEntries([...m[1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!])),
      text: m[2]!,
    }))
    .filter((g) => g.attrs["text-anchor"] === undefined);
}

function attr(glyph: Glyph, name: string): string {
  const value = glyph.attrs[name];
  if (value === undefined) throw new Error(`missing ${name} on ${glyph.text}`);
  return value;
}

describe("README shots draw ANSI runs on the terminal cell grid", () => {
  test("glyphs after Han text start at their real columns", () => {
    const line = "\x1b[38;2;232;138;138m生命 65/80\x1b[0m \x1b[38;2;255;233;160m金币 99\x1b[0m | 层3 幕1";
    const svg = toSvg([line], SHOT);
    const glyphs = glyphsOf(svg);
    expect(glyphs.map((g) => g.text).join("")).toBe("生命65/80金币99|层3幕1");
    // "生命 65/80" is 10 cells: 2 for each Han glyph, 1 space, 5 ASCII.
    expect(glyphs.slice(0, 2).map((g) => attr(g, "x"))).toEqual(["14", "32"]);
    expect(attr(glyphs[2]!, "x")).toBe("59");
    expect(glyphs.slice(0, 7).every((g) => attr(g, "fill") === "#e88a8a")).toBe(true);
    // The unstyled space takes cell 10, so the gold run starts at cell 11.
    expect(glyphs[7]!.text).toBe("金");
    expect(attr(glyphs[7]!, "x")).toBe("113");
    expect(glyphs.slice(7, 11).every((g) => attr(g, "fill") === "#ffe9a0")).toBe(true);
    // "金币 99" ends at cell 18; the trailing run starts there and is 10 cells.
    expect(glyphs[11]!.text).toBe("|");
    expect(attr(glyphs[11]!, "x")).toBe("185");
    expect(glyphs[12]!.text).toBe("层");
    expect(attr(glyphs[12]!, "x")).toBe("203");
    expect(attr(glyphs[14]!, "x")).toBe("239");
  });

  test("every glyph in a mixed run is pinned to its terminal column", () => {
    const text = "| 铁甲战士               |";
    const svg = toSvg([`\x1b[38;2;201;208;224m${text}\x1b[0m`], SHOT);
    const glyphs = glyphsOf(svg);
    expect(glyphs.map((g) => g.text)).toEqual(["|", "铁", "甲", "战", "士", "|"]);
    expect(glyphs.map((g) => attr(g, "x"))).toEqual(["14", "32", "50", "68", "86", "239"]);
    expect(attr(glyphs[5]!, "x")).toBe(String(PAD_X + 25 * CHAR_W));
  });

  test("inverse cells cover both columns of a wide glyph", () => {
    const svg = toSvg(["\x1b[7m设置\x1b[0m"], SHOT);
    const rect = /<rect x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)" fill="([^"]*)"\/>/.exec(svg);
    expect(rect).not.toBeNull();
    expect(rect!.slice(1, 3)).toEqual(["14", "42"]);
    expect(rect![3]).toBe("36");
    expect(rect![4]).toBe("18");
    const glyphs = glyphsOf(svg);
    expect(glyphs.map((g) => g.text)).toEqual(["设", "置"]);
    expect(glyphs.map((g) => attr(g, "x"))).toEqual(["14", "32"]);
    expect(glyphs.every((g) => attr(g, "fill") === "#12121b")).toBe(true);
  });

  test("alignment never depends on tspan text stretching", () => {
    const svg = toSvg(["\x1b[1m\x1b[38;2;1;2;3m中文 abc\x1b[0m"], SHOT);
    expect(svg).not.toContain("<tspan");
    expect(svg).not.toContain("textLength");
    expect(svg).not.toContain("lengthAdjust");
    const glyphs = glyphsOf(svg);
    expect(glyphs.map((g) => attr(g, "x"))).toEqual(["14", "32", "59", "68", "77"]);
    expect(glyphs.slice(0, 2).every((g) => attr(g, "font-weight") === "bold")).toBe(true);
  });
});

describe("README banner names the Chinese edition", () => {
  test("banner shows the edition label next to the live version", () => {
    const svg = bannerSvg();
    expect(svg).toContain(">中文版</tspan>");
    expect(svg).toContain(`>${VERSION_LABEL}</tspan>`);
  });
});
