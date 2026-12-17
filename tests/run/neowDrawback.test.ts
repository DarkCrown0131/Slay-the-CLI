// Regression coverage for Neow's 250-gold bargains. The reported option was
// said not to cost HP; these exercise both HP drawbacks through neowPick.

import { describe, expect, test } from "bun:test";
import { advance, createRun } from "../../src/engine/game";
import { bundle } from "../cli/fixtures";

function atNeow(seed: string) {
  return createRun({ seed, bundle, character: "IRONCLAD", ascension: 0 });
}

describe("Neow HP drawbacks with the 250-gold bonus", () => {
  test("PERCENT_DAMAGE takes 30% of current HP before paying the 250 gold", () => {
    let s = atNeow("NEOWFIND11");
    const room = s.run.room;
    if (room?.kind !== "neow") throw new Error("not at Neow");
    expect(room.options[2]).toEqual({ bonus: "TWO_FIFTY_GOLD", drawback: "PERCENT_DAMAGE" });
    expect(s.run.hp).toBe(80);
    expect(s.run.maxHp).toBe(80);
    expect(s.run.gold).toBe(99);

    s = advance(s, { cmd: "neowPick", i: 2 }, bundle);

    // floor(80 / 10) * 3 = 24 damage. Max HP stays put; gold 99 + 250 = 349.
    expect(s.run.hp).toBe(56);
    expect(s.run.maxHp).toBe(80);
    expect(s.run.gold).toBe(349);
    expect(s.run.room?.kind).toBe("map");
  });

  test("TEN_PERCENT_HP_LOSS lowers max HP and current HP, then pays the 250 gold", () => {
    let s = atNeow("NEOWFIND12");
    const room = s.run.room;
    if (room?.kind !== "neow") throw new Error("not at Neow");
    expect(room.options[2]).toEqual({ bonus: "TWO_FIFTY_GOLD", drawback: "TEN_PERCENT_HP_LOSS" });
    expect(s.run.hp).toBe(80);
    expect(s.run.maxHp).toBe(80);

    s = advance(s, { cmd: "neowPick", i: 2 }, bundle);

    // Max HP drops by floor(80 / 10) = 8 and current HP is clamped with it.
    expect(s.run.maxHp).toBe(72);
    expect(s.run.hp).toBe(72);
    expect(s.run.gold).toBe(349);
    expect(s.run.room?.kind).toBe("map");
  });
});
