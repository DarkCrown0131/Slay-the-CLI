// Frozen Eye (冻结之眼): the draw pile is shown in its real order instead of
// the sorted, "hidden information" presentation. The reference only gates the
// display, so the engine state is untouched; these tests pin the view.

import { describe, expect, test } from "bun:test";
import { buildView } from "../../src/cli/state/view";
import type { GameState } from "../../src/engine/game";
import { FIXTURES, bundle, type Fixture } from "./fixtures";

const DRAW_CARDS: { iid: number; defId: string }[] = [
  { iid: 9001, defId: "BASH" },
  { iid: 9002, defId: "STRIKE_RED" },
  { iid: 9003, defId: "DEFEND_RED" },
];

/** fxCombat with a known, deliberately unsorted draw pile. */
function combatWithDrawPile(): Fixture {
  const f = FIXTURES["combat"]!();
  const g: GameState = structuredClone(f.game!);
  const c = g.combat!;
  c.player.piles.draw = DRAW_CARDS.map((d) => d.iid);
  for (const d of DRAW_CARDS) {
    c.cards[d.iid] = {
      iid: d.iid,
      defId: d.defId,
      upgrades: 0,
      cost: 1,
      costForTurn: 1,
      freeToPlayOnce: false,
      masterIdx: null,
      misc: 0,
      retainOnce: false,
    };
  }
  return { game: g, ui: { ...f.ui, overlays: [{ kind: "pile", pile: "draw", page: 0 }] } };
}

function pileView(fixture: Fixture) {
  const view = buildView(fixture.game, fixture.ui, bundle);
  if (view.overlay?.kind !== "list" || view.overlay.id !== "pile") throw new Error("expected the pile overlay");
  return view.overlay;
}

describe("Frozen Eye (draw pile display)", () => {
  test("without the relic the list is sorted by name and says so", () => {
    const list = pileView(combatWithDrawPile());
    expect(list.title).toContain("顺序隐藏 - 已排序");
    const names = list.list.items.map((r) => r.label.slice(0, r.label.indexOf(" (")));
    // sorted by UTF-16 code unit (locale-independent), so this holds on every OS
    expect(names).toEqual(["打击", "痛击", "防御"]);
    expect([...names].sort()).toEqual(names);
  });

  test("with the relic the list keeps the real order and the title says so", () => {
    const fixture = combatWithDrawPile();
    fixture.game!.run.relics.push({ defId: "FROZEN_EYE", counter: 0 });
    const list = pileView(fixture);
    expect(list.title).toContain("真实顺序");
    expect(list.title).not.toContain("已排序");
    const labels = list.list.items.map((r) => r.label);
    expect(labels[0]!.startsWith("痛击")).toBe(true);
    expect(labels[1]!.startsWith("打击")).toBe(true);
    expect(labels[2]!.startsWith("防御")).toBe(true);
  });
});
