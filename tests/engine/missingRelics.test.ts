import { test, expect, describe } from "bun:test";
import { createCombatGame, advance, type GameState } from "../../src/engine/game";
import { makeTestBundle } from "../helpers/testBundle";

const bundle = makeTestBundle();

function newGame(opts: { relics?: string[]; hp?: number; maxHp?: number } = {}): GameState {
  return createCombatGame({
    seed: "RELICSEED",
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

function handNames(s: GameState): string[] {
  return s.combat!.player.piles.hand.map((iid) => s.combat!.cards[iid]!.defId);
}

function playByName(s: GameState, name: string, target?: number): GameState {
  const idx = handNames(s).indexOf(name);
  if (idx === -1) throw new Error(`${name} not in hand: ${handNames(s).join(",")}`);
  return advance(s, { cmd: "playCard", handIdx: idx, target }, bundle);
}

describe("THE_BOOT", () => {
  test("raises 2 unblocked attack damage to 5", () => {
    const s0 = newGame({ relics: ["THE_BOOT"] });
    const m0 = s0.combat!.monsters[0]!;
    m0.hp = 100;
    m0.maxHp = 100;
    m0.block = 4;
    const hpBefore = m0.hp;
    const s1 = playByName(s0, "T_STRIKE", 0);
    const m1 = s1.combat!.monsters[0]!;
    expect(m1.block).toBe(0);
    expect(hpBefore - m1.hp).toBe(5);
  });

  test("does nothing to blocked damage or to 0 damage", () => {
    const s0 = newGame({ relics: ["THE_BOOT"] });
    const m0 = s0.combat!.monsters[0]!;
    m0.hp = 100;
    m0.maxHp = 100;
    m0.block = 6;
    const s1 = playByName(s0, "T_STRIKE", 0);
    const m1 = s1.combat!.monsters[0]!;
    expect(m1.block).toBe(0);
    expect(m1.hp).toBe(100);
  });

  test("does not boost 6 damage without the relic", () => {
    const s0 = newGame();
    const m0 = s0.combat!.monsters[0]!;
    m0.hp = 100;
    m0.maxHp = 100;
    m0.block = 4;
    const s1 = playByName(s0, "T_STRIKE", 0);
    expect(100 - s1.combat!.monsters[0]!.hp).toBe(2);
  });
});

describe("LIZARD_TAIL", () => {
  test("revives at half max HP once", () => {
    let s = newGame({ relics: ["LIZARD_TAIL"], hp: 1, maxHp: 80 });
    for (let i = 0; i < 8 && !s.outcome && s.run.hp === 1; i++) {
      s = advance(s, { cmd: "endTurn" }, bundle);
    }
    expect(s.outcome).toBeNull();
    expect(s.run.hp).toBe(40);
    const tail = s.run.relics.find((r) => r.defId === "LIZARD_TAIL")!;
    expect(tail.counter).toBe(1);
  });

  test("no revive without the relic", () => {
    let s = newGame({ hp: 1, maxHp: 80 });
    for (let i = 0; i < 8 && !s.outcome; i++) {
      s = advance(s, { cmd: "endTurn" }, bundle);
    }
    expect(s.outcome).toEqual({ kind: "death" });
    expect(s.run.hp).toBe(0);
  });
});
