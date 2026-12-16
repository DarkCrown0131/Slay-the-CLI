// The web terminal repaints the whole live frame and has no history worth
// reading: any scrollback lets the wheel push the screen up and hide its last
// row. Keep the xterm buffer locked at the viewport height.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../..");

describe("web terminal viewport", () => {
  test("xterm is created without scrollback", () => {
    const source = readFileSync(join(ROOT, "src/cli/web/term.ts"), "utf8");
    expect(source).toMatch(/\bscrollback:\s*0\s*,/);
  });

  test("wheel events are consumed before xterm translates them into keys", () => {
    const source = readFileSync(join(ROOT, "src/cli/web/term.ts"), "utf8");
    const handler = source.match(
      /attachCustomWheelEventHandler\(\(ev\) => \{([\s\S]*?)\}\)/,
    );
    expect(handler?.[1]).toContain("ev.preventDefault();");
    expect(handler?.[1]).toContain("return false;");
  });
});
