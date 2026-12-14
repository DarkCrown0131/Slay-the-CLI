// C batch relics: Medical Kit, Blue Candle, Hand Drill. Uses the real combat
// command path; the test bundle gets fake status/curse cards.

import { test, expect, describe } from "bun:test";
import { createCombatGame, advance, type GameState } from "../../src/engine/game";
import type { CardDef, ContentBundle } from "../../src/engine/content/defs";
import { makeTestBundle } from "../helpers/testBundle";

const status: CardDef = {
  id: "T_WOUND",
  name: "T Wound",
  color: "colorless",
  type: "status",
  rarity: "special",
  cost: -2,
  target: "self",
  values: {},
  keywords: [],
  primitives: [],
};

const curse: CardDef = {
  id: "T_CURSE",
  name: "T Curse",
  color: "colorless",
  type: "curse",
  rarity: "special",
  cost: -2,
  target: "self",
  values: {},
  keywords: [],
  primitives: [],
};

const pride: CardDef = {
  id: "T_PRIDE",
  name: "T Pride",
  color: "colorless",
  type: "curse",
  rarity: "special",
  cost: 1,
  target: "self",
  values: {},
  keywords: [],
  primitives: [],
};

function bundle(): ContentBundle {
  const b = makeTestBundle();
  for (const c of [status, curse, pride]) b.cards.set(c.id, c);
  return b;
}

const B = bundle();

function newGame(opts: { relics?: string[]; hp?: number; deck?: { defId: string }[] } = {}): GameState {
  return createCombatGame({
    seed: "RELICSEEDC",
    bundle: B,
    character: "IRONCLAD",
    deck: opts.deck ?? [{ defId: "T_STRIKE" }, { defId: "T_WOUND" }, { defId: "T_CURSE" }, { defId: "T_PRIDE" }],
    monsters: ["T_DUMMY"],
    relics: opts.relics,
    hp: opts.hp,
  });
}

function handIndex(s: GameState, name: string): number {
  return s.combat!.player.piles.hand.findIndex((iid) => s.combat!.cards[iid]!.defId === name);
}

function play(s: GameState, name: string, target?: number): GameState {
  const idx = handIndex(s, name);
  if (idx === -1) throw new Error(`${name} not in hand`);
  return advance(s, { cmd: "playCard", handIdx: idx, target }, B);
}

describe("Medical Kit", () => {
  test("status cards are unplayable without it", () => {
    const s = newGame();
    expect(() => play(s, "T_WOUND")).toThrow(/unplayable/);
  });

  test("plays a status for 0 energy and exhausts it", () => {
    const s = newGame({ relics: ["MEDICAL_KIT"], hp: 40 });
    const after = play(s, "T_WOUND");
    expect(after.run.hp).toBe(40);
    expect(after.combat!.player.energy).toBe(3);
    expect(after.combat!.player.piles.exhaust.map((i) => after.combat!.cards[i]!.defId)).toContain("T_WOUND");
    expect(after.combat!.player.piles.hand.map((i) => after.combat!.cards[i]!.defId)).not.toContain("T_WOUND");
  });
});

describe("Blue Candle", () => {
  test("curse cards are unplayable without it", () => {
    const s = newGame();
    expect(() => play(s, "T_CURSE")).toThrow(/unplayable/);
  });

  test("plays a curse, loses 1 HP and exhausts it", () => {
    const s = newGame({ relics: ["BLUE_CANDLE"], hp: 40 });
    const after = play(s, "T_CURSE");
    expect(after.run.hp).toBe(39);
    expect(after.combat!.player.piles.exhaust.map((i) => after.combat!.cards[i]!.defId)).toContain("T_CURSE");
  });

  test("also burns a normally playable curse", () => {
    const s = newGame({ relics: ["BLUE_CANDLE"], hp: 40 });
    const after = play(s, "T_PRIDE");
    expect(after.run.hp).toBe(39);
    expect(after.combat!.player.energy).toBe(2);
    expect(after.combat!.player.piles.exhaust.map((i) => after.combat!.cards[i]!.defId)).toContain("T_PRIDE");
  });
});

describe("Hand Drill", () => {
  test("applies 2 Vulnerable when an attack breaks block", () => {
    const s = newGame({ relics: ["HAND_DRILL"] });
    const m = s.combat!.monsters[0]!;
    m.hp = 100;
    m.maxHp = 100;
    m.block = 6;
    const after = play(s, "T_STRIKE", 0);
    const m1 = after.combat!.monsters[0]!;
    expect(m1.block).toBe(0);
    expect(m1.hp).toBe(100);
    expect(m1.powers.find((p) => p.id === "VULNERABLE")?.amount).toBe(2);
  });

  test("does not fire while block remains", () => {
    const s = newGame({ relics: ["HAND_DRILL"] });
    const m = s.combat!.monsters[0]!;
    m.hp = 100;
    m.maxHp = 100;
    m.block = 10;
    const after = play(s, "T_STRIKE", 0);
    const m1 = after.combat!.monsters[0]!;
    expect(m1.block).toBe(4);
    expect(m1.powers.find((p) => p.id === "VULNERABLE")).toBeUndefined();
  });

  test("does not fire without the relic", () => {
    const s = newGame();
    const m = s.combat!.monsters[0]!;
    m.hp = 100;
    m.maxHp = 100;
    m.block = 6;
    const after = play(s, "T_STRIKE", 0);
    expect(after.combat!.monsters[0]!.powers.find((p) => p.id === "VULNERABLE")).toBeUndefined();
  });
});
