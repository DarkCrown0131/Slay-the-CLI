// Intensity powers are visible only while their stack has an effect. Coming
// back to zero removes the entry even for powers that may go negative.

import { describe, expect, test } from "bun:test";
import type { EffectCtx } from "../../src/engine/content/defs";
import { PLAYER } from "../../src/engine/core/ids";
import { applyPower } from "../../src/engine/combat/powerRuntime";
import { makeTestBundle } from "../helpers/testBundle";

function runtime() {
  const bundle = makeTestBundle();
  const ctx = {
    bundle,
    run: { relics: [] },
    combat: { player: { powers: [] as { id: string; amount: number; justApplied: boolean; data: null }[] } },
    emit: () => {},
  } as unknown as EffectCtx;
  const apply = (id: string, amount: number) => applyPower(ctx, null, PLAYER, id, amount);
  return { ctx, apply };
}

describe("intensity powers never keep a zero entry", () => {
  test("Strength and Dexterity at zero are removed even though they may go negative", () => {
    for (const id of ["STRENGTH", "DEXTERITY"]) {
      const { ctx, apply } = runtime();
      apply(id, 2);
      apply(id, -2);
      expect(ctx.combat!.player.powers).toEqual([]);
    }
  });

  test("negative Strength and Dexterity remain as debuffs", () => {
    for (const id of ["STRENGTH", "DEXTERITY"]) {
      const { ctx, apply } = runtime();
      apply(id, -2);
      expect(ctx.combat!.player.powers.map((p) => [p.id, p.amount])).toEqual([[id, -2]]);
      apply(id, 1);
      expect(ctx.combat!.player.powers.map((p) => [p.id, p.amount])).toEqual([[id, -1]]);
    }
  });

  test("a fresh zero or negative non-negative-going stack is not added", () => {
    const { ctx, apply } = runtime();
    apply("ARTIFACT", 0);
    apply("ARTIFACT", -2);
    expect(ctx.combat!.player.powers).toEqual([]);
    apply("ARTIFACT", 2);
    apply("ARTIFACT", -2);
    expect(ctx.combat!.player.powers).toEqual([]);
  });
});
