// gen-readme-shots: SVG geometry follows terminal cells, not UTF-16 length.
// A Han character is one code unit but two columns, so runs after Chinese text
// used to start too far left and mixed runs were squeezed to half width.

import { describe, expect, test } from "bun:test";
import { bannerSvg, toSvg } from "../../tools/gen-readme-shots";
import { strWidth } from "../../src/cli/term/ansi";
import { VERSION_LABEL } from "../../src/cli/version";

const SHOT = { fixture: "test", file: "test", title: "test", cols: 40, rows: 4 };

interface Span {
  attrs: string;
  text: string;
}

function spansOf(svg: string): Span[] {
  return [...svg.matchAll(/<tspan ([^>]*)>([^<]*)<\/tspan>/g)].map((m) => ({
    attrs: m[1]!,
    text: m[2]!,
  }));
}

function attr(span: Span, name: string): string {
  const m = new RegExp(`${name}="([^"]*)"`).exec(span.attrs);
  if (!m) throw new Error(`missing ${name} on ${span.text}`);
  return m[1]!;
}

describe("README shots draw ANSI runs on the terminal cell grid", () => {
  test("runs after Han text start at their real columns", () => {
    const line = "\x1b[38;2;232;138;138m生命 65/80\x1b[0m \x1b[38;2;255;233;160m金币 99\x1b[0m | 层3 幕1";
    const spans = spansOf(toSvg([line], SHOT));
    expect(spans.map((s) => s.text)).toEqual(["生命 65/80", "金币 99", " | 层3 幕1"]);
    // "生命 65/80" is 10 cells: 4 for the Han pair, 1 space, 5 ASCII.
    expect(attr(spans[0]!, "x")).toBe("14");
    expect(attr(spans[0]!, "textLength")).toBe("90");
    // The unstyled space takes cell 10, so the gold run starts at cell 11.
    expect(attr(spans[1]!, "x")).toBe("113");
    expect(attr(spans[1]!, "textLength")).toBe("63");
    // "金币 99" ends at cell 18; the trailing run starts there and is 10 cells.
    expect(attr(spans[2]!, "x")).toBe("176");
    expect(attr(spans[2]!, "textLength")).toBe("90");
  });

  test("a mixed run is as wide as its terminal cells", () => {
    const text = "| 铁甲战士               |";
    const spans = spansOf(toSvg([`\x1b[38;2;201;208;224m${text}\x1b[0m`], SHOT));
    expect(spans).toHaveLength(1);
    expect(attr(spans[0]!, "x")).toBe("14");
    expect(attr(spans[0]!, "textLength")).toBe(String(strWidth(text) * 9));
    expect(Number(attr(spans[0]!, "textLength"))).toBeGreaterThan(text.length * 9);
  });

  test("inverse cells cover both columns of a wide glyph", () => {
    const svg = toSvg(["\x1b[7m设置\x1b[0m"], SHOT);
    const rect = /<rect x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)" fill="([^"]*)"\/>/.exec(svg);
    expect(rect).not.toBeNull();
    expect(rect!.slice(1, 3)).toEqual(["14", "42"]);
    expect(rect![3]).toBe("36");
    expect(rect![4]).toBe("18");
    const spans = spansOf(svg);
    expect(spans).toHaveLength(1);
    expect(attr(spans[0]!, "textLength")).toBe("36");
  });
});

describe("README banner names the Chinese edition", () => {
  test("banner shows the edition label next to the live version", () => {
    const svg = bannerSvg();
    expect(svg).toContain(">中文版</tspan>");
    expect(svg).toContain(`>${VERSION_LABEL}</tspan>`);
  });
});
