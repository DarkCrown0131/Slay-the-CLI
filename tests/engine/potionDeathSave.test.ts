import { test, expect, describe } from "bun:test";
import { createCombatGame, advance, type GameState } from "../../src/engine/game";
import { makeTestBundle } from "../helpers/testBundle";

const bundle = makeTestBundle();

function newGame(opts: { relics?: string[]; hp?: number; maxHp?: number } = {}): GameState {
  return createCombatGame({
    seed: "POTIONSEED",
    bundle,
    character: "IRONCLAD",
    deck: [
      ...Array(5).fill({ defId: "T_STRIKE" }),
      ...Array(4).fill({ defId: "T_DEFEND" }),
      { defId: "T_BASH" },
    ],
    monsters: ["T_DUMMY"],
    relics: opts.relics,
    hp: opts.hp,
    maxHp: opts.maxHp,
  });
}

/** End turns until the player's HP leaves 1, the run ends, or the cap. */
function waitForLethalHit(s: GameState): GameState {
  for (let i = 0; i < 8 && !s.outcome && s.run.hp === 1; i++) {
    s = advance(s, { cmd: "endTurn" }, bundle);
  }
  return s;
}

describe("FAIRY_POTION death save", () => {
  test("heals to 30% of max HP and is consumed", () => {
    let s = newGame({ hp: 1, maxHp: 80 });
    s.run.potions[0] = "FAIRY_POTION";
    s = waitForLethalHit(s);
    expect(s.outcome).toBeNull();
    expect(s.run.hp).toBe(24);
    expect(s.run.potions[0]).toBeNull();
  });

  test("Sacred Bark raises the save to 60%", () => {
    let s = newGame({ relics: ["SACRED_BARK"], hp: 1, maxHp: 80 });
    s.run.potions[0] = "FAIRY_POTION";
    s = waitForLethalHit(s);
    expect(s.outcome).toBeNull();
    expect(s.run.hp).toBe(48);
    expect(s.run.potions[0]).toBeNull();
  });

  test("fires before Lizard Tail, so the tail is still unused", () => {
    let s = newGame({ relics: ["LIZARD_TAIL"], hp: 1, maxHp: 80 });
    s.run.potions[0] = "FAIRY_POTION";
    s = waitForLethalHit(s);
    expect(s.run.hp).toBe(24);
    const tail = s.run.relics.find((r) => r.defId === "LIZARD_TAIL")!;
    expect(tail.counter).toBe(0);
    // the next lethal hit falls through to the tail
    s.run.hp = 1;
    s = waitForLethalHit(s);
    expect(s.outcome).toBeNull();
    expect(s.run.hp).toBe(40);
    expect(s.run.relics.find((r) => r.defId === "LIZARD_TAIL")!.counter).toBe(1);
  });

  test("no fairy: the hit kills", () => {
    let s = newGame({ hp: 1, maxHp: 80 });
    s = waitForLethalHit(s);
    expect(s.outcome).toEqual({ kind: "death" });
    expect(s.run.hp).toBe(0);
  });
});
