// Event screens: the memory game has to keep the cards it just turned face up
// on screen long enough for the player to remember them.

import { describe, expect, test } from "bun:test";
import { advance, createRun, type GameState } from "../../src/engine/game";
import { buildView } from "../../src/cli/state/view";
import { initialUiState, type UiState } from "../../src/cli/state/uiState";
import { renderFrame } from "../../src/cli/render/frame";
import { THEME_PLAIN } from "../../src/cli/render/theme";
import { stripAnsi, visibleWidth } from "../../src/cli/term/ansi";
import { cardName } from "../../src/cli/text/runlogic";
import { bundle } from "./fixtures";
import { makeTestCtx } from "../run/runCtx";

type MatchData = {
  cards: (string | null)[];
  board: number[];
  matched: boolean[];
  attempts: number;
  first: number | null;
  last?: [number, number] | null;
};

function matchEvent(seed = "PROBE_MK"): GameState {
  const s = createRun({ seed, bundle, character: "IRONCLAD", ascension: 0 });
  s.run.room = { kind: "event", eventId: "MATCH_AND_KEEP" };
  const { ctx, saveRng } = makeTestCtx(s, bundle);
  bundle.events.get("MATCH_AND_KEEP")!.onEnter?.(ctx);
  saveRng();
  return s;
}

function matchData(s: GameState): MatchData {
  const room = s.run.room;
  if (room?.kind !== "event") throw new Error("not in an event");
  return room.data as MatchData;
}

const runUi = (page = 0): UiState => ({
  ...initialUiState({ seed: "PROBE_MK" }),
  screen: "run",
  page,
});

describe("Match and Keep screen", () => {
  test("a mismatch keeps both revealed cards and the remaining count on screen", () => {
    let s = matchEvent();
    const d = matchData(s);
    // Pick a mismatching pair on the first page so 80x24 shows both rows.
    const first = d.board.findIndex((pool, i) => i < 10 && pool === 0);
    const second = d.board.findIndex((pool, i) => i < 10 && pool === 1);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(second).toBeGreaterThanOrEqual(0);
    const firstCard = d.cards[d.board[first]!]!;
    const secondCard = d.cards[d.board[second]!]!;
    const firstZh = cardName(bundle, firstCard);
    const secondZh = cardName(bundle, secondCard);

    s = advance(s, { cmd: "eventOption", i: first }, bundle);
    s = advance(s, { cmd: "eventOption", i: second }, bundle);
    expect(matchData(s).attempts).toBe(1);

    for (const [cols, rows] of [[80, 24], [132, 45]] as const) {
      const view = buildView(s, runUi(), bundle);
      if (view.screen.kind !== "event") throw new Error("not an event view");
      const plain = renderFrame(view, { cols, rows }, THEME_PLAIN).map(stripAnsi);
      expect(plain.every((l) => visibleWidth(l) === cols)).toBe(true);
      const text = plain.join("\n");
      expect(text).toContain("还剩 4 次机会");
      expect(text).toContain("未配对");
      expect(text).toContain(`上次是 ${firstZh}`);
      expect(text).toContain(`上次是 ${secondZh}`);
      expect(text).not.toContain("已翻开：");
      // The two rows stay usable so the player can retry either card.
      const items = view.screen.list.items;
      expect(items[first]!.enabled).toBe(true);
      expect(items[second]!.enabled).toBe(true);
    }
  });

  test("a matched pair stays visible with Chinese names and a disabled state", () => {
    let s = matchEvent();
    const d = matchData(s);
    const starter = d.board.map((pool, i) => (pool === 5 ? i : -1)).filter((i) => i !== -1);
    const [a, b] = starter as [number, number];
    s = advance(s, { cmd: "eventOption", i: a }, bundle);
    s = advance(s, { cmd: "eventOption", i: b }, bundle);
    expect(matchData(s).attempts).toBe(1);
    expect(matchData(s).matched[a]).toBe(true);
    const zh = cardName(bundle, d.cards[d.board[a]!]!);

    for (const slot of [a, b]) {
      const view = buildView(s, runUi(Math.floor(slot / 10)), bundle);
      if (view.screen.kind !== "event") throw new Error("not an event view");
      const item = view.screen.list.items.find((it) => it.i === slot)!;
      expect(item.label).toContain("已配对");
      expect(item.label).toContain(zh);
      expect(item.enabled).toBe(false);
      expect(item.note).toBe("不可用");
    }
    const view = buildView(s, runUi(), bundle);
    if (view.screen.kind !== "event") throw new Error("not an event view");
    expect(view.screen.intro.join("\n")).toContain("已配对 1 对，还剩 4 次机会");
  });
});
