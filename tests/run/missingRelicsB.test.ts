// B batch relics: Cauldron, Dolly's Mirror, Singing Bowl. Drives the real
// command path from a rewards room, as the game does after a fight.

import { test, expect, describe } from "bun:test";
import { createRun, advance, type GameState } from "../../src/engine/game";
import { buildBaseContentBundle } from "../../src/content/index";
import type { RewardEntry } from "../../src/engine/run/runState";

const bundle = buildBaseContentBundle();

function rewardsOf(s: GameState): RewardEntry[] {
  const room = s.run.room!;
  if (room.kind !== "rewards") throw new Error(`expected a rewards screen, got ${room.kind}`);
  return room.entries;
}

/** Take a relic off a synthetic rewards screen (the elite/shop relic path). */
function takeRelic(seed: string, id: string): GameState {
  const s = createRun({ seed, bundle, character: "IRONCLAD" });
  s.run.room = { kind: "rewards", entries: [{ kind: "relic", id, taken: false }], source: "elite" };
  return advance(s, { cmd: "takeReward", i: 0 }, bundle);
}

describe("Cauldron", () => {
  test("opens a five-potion reward page and returns to the room it borrowed", () => {
    const s = takeRelic("CAULDRON1", "CAULDRON");
    expect(s.run.relics.map((r) => r.defId)).toContain("CAULDRON");
    expect(s.run.room!.kind).toBe("rewards");
    const entries = rewardsOf(s);
    expect(entries.length).toBe(5);
    expect(entries.every((e) => e.kind === "potion")).toBe(true);

    const taken = advance(s, { cmd: "takeReward", i: 0 }, bundle);
    expect(taken.run.potions.filter((p) => p !== null).length).toBe(1);
    const back = advance(taken, { cmd: "skipRewards" }, bundle);
    expect(back.run.room!.kind).toBe("rewards");
    expect(rewardsOf(back)[0]!.kind).toBe("relic");
  });
});

describe("Dolly's Mirror", () => {
  test("duplicates the chosen deck card", () => {
    let s = takeRelic("DOLLY1", "DOLLYS_MIRROR");
    const req = s.pending!.request;
    expect(req.kind).toBe("cards");
    if (req.kind !== "cards") throw new Error("unreachable");
    expect(req.iids.length).toBe(s.run.deck.length);

    const before = s.run.deck[3]!;
    s = advance(s, { cmd: "choose", indices: [3] }, bundle);
    expect(s.pending).toBeNull();
    expect(s.run.deck.length).toBe(11);
    expect(s.run.deck[10]).toEqual({ ...before, bottled: false });
  });
});

describe("Singing Bowl", () => {
  test("trades one card group for max HP", () => {
    const s = createRun({ seed: "BOWL1", bundle, character: "IRONCLAD" });
    s.run.relics.push({ defId: "SINGING_BOWL", counter: 0 });
    const maxHp = s.run.maxHp;
    const hp = s.run.hp;
    s.run.room = {
      kind: "rewards",
      entries: [
        { kind: "card", group: 0, id: "STRIKE_RED", upgraded: false, taken: false },
        { kind: "card", group: 0, id: "DEFEND_RED", upgraded: false, taken: false },
        { kind: "card", group: 1, id: "STRIKE_RED", upgraded: false, taken: false },
      ],
      source: "combat",
    };
    const after = advance(s, { cmd: "singingBowl", group: 0 }, bundle);
    expect(after.run.maxHp).toBe(maxHp + 2);
    expect(after.run.hp).toBe(hp + 2);
    expect(rewardsOf(after).filter((e) => e.kind === "card" && e.group === 0).every((e) => e.taken)).toBe(true);
    expect(rewardsOf(after).filter((e) => e.kind === "card" && e.group === 1).every((e) => !e.taken)).toBe(true);
  });

  test("refuses without the relic and on an already-taken group", () => {
    const s = createRun({ seed: "BOWL2", bundle, character: "IRONCLAD" });
    s.run.room = {
      kind: "rewards",
      entries: [{ kind: "card", group: 0, id: "STRIKE_RED", upgraded: false, taken: false }],
      source: "combat",
    };
    expect(() => advance(s, { cmd: "singingBowl", group: 0 }, bundle)).toThrow();
  });
});
