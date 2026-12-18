// Relic pickups and rest-site choices borrow the pending card picker. Its title
// must come from player-facing words, never from the internal request id.

import { describe, expect, test } from "bun:test";
import { advance, createRun, type GameState } from "../../src/engine/game";
import { buildView } from "../../src/cli/state/view";
import { initialUiState } from "../../src/cli/state/uiState";
import { describeChoiceReason } from "../../src/cli/text/runlogic";
import { bundle } from "./fixtures";

function takeRelic(id: string, extraDeck: string[] = []): GameState {
  const s = createRun({ seed: "RELIC-TITLES", bundle, character: "IRONCLAD" });
  for (const defId of extraDeck) {
    s.run.deck.push({ defId: defId as (typeof s.run.deck)[number]["defId"], upgrades: 0, misc: 0, bottled: false });
  }
  s.run.room = { kind: "rewards", entries: [{ kind: "relic", id, taken: false }], source: "elite" };
  return advance(s, { cmd: "takeReward", i: 0 }, bundle);
}

function pendingChoiceTitle(s: GameState): string {
  const req = s.pending?.request;
  if (req?.kind !== "cards") throw new Error(`expected a pending card choice, got ${req?.kind ?? "none"}`);
  const ui = { ...initialUiState({ seed: "SPIRE" }), screen: "run" as const };
  const v = buildView(s, ui, bundle);
  if (v.overlay?.kind !== "choice") throw new Error(`expected a choice overlay, got ${v.overlay?.kind ?? "none"}`);
  return v.overlay.title;
}

describe("relic pickup choice titles", () => {
  test("Dolly's Mirror asks which deck card to copy", () => {
    const s = takeRelic("DOLLYS_MIRROR");
    const req = s.pending?.request;
    if (req?.kind !== "cards") throw new Error("expected the duplicate choice");
    expect(req.reason).toBe("relic:duplicate");
    expect(pendingChoiceTitle(s)).toBe("选择要复制的卡牌");
  });

  test("every relic that opens the card picker shows its Chinese title", () => {
    const cases: Array<[string, string, string[]?]> = [
      ["ASTROLABE", "选择要转换的卡牌，然后升级"],
      ["EMPTY_CAGE", "选择要移除的卡牌"],
      ["DOLLYS_MIRROR", "选择要复制的卡牌"],
      ["BOTTLED_FLAME", "选择一张攻击牌"],
      ["BOTTLED_LIGHTNING", "选择一张技能牌"],
      ["BOTTLED_TORNADO", "选择一张能力牌", ["INFLAME"]],
    ];
    for (const [relic, expected, extraDeck] of cases) {
      const s = takeRelic(relic, extraDeck);
      const title = pendingChoiceTitle(s);
      expect(title).toBe(expected);
      expect(title).not.toMatch(/^relic:/);
    }
  });
});

describe("rest site card choice titles", () => {
  test("Peace Pipe asks which card to remove without exposing rest:toke", () => {
    const s = createRun({ seed: "RELIC-TITLES", bundle, character: "IRONCLAD" });
    s.run.relics.push({ defId: "PEACE_PIPE", counter: 0 });
    s.run.room = { kind: "rest", used: false };
    const pending = advance(s, { cmd: "restOption", kind: "toke" }, bundle);
    const req = pending.pending?.request;
    if (req?.kind !== "cards") throw new Error("expected the Peace Pipe choice");
    expect(req.reason).toBe("rest:toke");
    expect(pendingChoiceTitle(pending)).toBe("选择要移除的卡牌");
  });
});

describe("internal reason ids never become a title", () => {
  test("unknown ids under internal prefixes get a generic Chinese fallback", () => {
    for (const reason of ["relic:future-choice", "rest:future-choice", "neow:future-choice"]) {
      expect(describeChoiceReason(reason)).toBe("选择一张牌");
    }
  });

  test("plain combat reasons still pass through for their existing callers", () => {
    expect(describeChoiceReason("Warcry")).toBe("Warcry");
  });
});
