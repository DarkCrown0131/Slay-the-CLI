import { test, expect, describe } from "bun:test";
import { createRun, advance } from "../../src/engine/game";
import { buildBaseContentBundle } from "../../src/content/index";
import { makeTestCtx } from "./runCtx";
import { buildCombatRewards, createCardReward } from "../../src/engine/run/rewards";
import { generateShop, restockShopSlot } from "../../src/engine/run/shop";

const bundle = buildBaseContentBundle();

function newRun(seed: string, relics: string[] = []) {
  const s = createRun({ seed, bundle, character: "IRONCLAD", ascension: 0 });
  for (const defId of relics) s.run.relics.push({ defId, counter: 0 });
  const { ctx } = makeTestCtx(s, bundle);
  return { s, ctx };
}

describe("eggs at the deck door", () => {
  test("MOLTEN_EGG upgrades attack cards in card rewards", () => {
    const { ctx } = newRun("EGG1", ["MOLTEN_EGG"]);
    for (let i = 0; i < 10; i++) {
      for (const c of createCardReward(ctx, "monster")) {
        expect(c.upgraded).toBe(bundle.cards.get(c.id)!.type === "attack");
      }
    }
  });

  test("TOXIC_EGG upgrades skill cards, not attacks", () => {
    const { ctx } = newRun("EGG2", ["TOXIC_EGG"]);
    for (let i = 0; i < 10; i++) {
      for (const c of createCardReward(ctx, "monster")) {
        expect(c.upgraded).toBe(bundle.cards.get(c.id)!.type === "skill");
      }
    }
  });

  test("taking a reward card through an egg lands upgraded in the deck", () => {
    const { s } = newRun("EGG3", ["MOLTEN_EGG"]);
    s.run.room = {
      kind: "rewards",
      source: "monster",
      entries: [{ kind: "card", group: 0, id: "STRIKE_RED", rarity: "common", upgraded: false, taken: false }],
    };
    const out = advance(s, { cmd: "takeReward", i: 0 }, bundle);
    const added = out.run.deck[out.run.deck.length - 1]!;
    expect(added.defId).toBe("STRIKE_RED");
    expect(added.upgrades).toBe(1);
  });

  test("Courier restock previews the egg upgrade on an attack slot", () => {
    const plain = generateShop(newRun("EGG4").ctx);
    restockShopSlot(newRun("EGG4").ctx, plain, "card", 0);
    expect(plain.cards[0]!.upgraded).toBe(false);

    const egged = generateShop(newRun("EGG5", ["MOLTEN_EGG"]).ctx);
    restockShopSlot(newRun("EGG5", ["MOLTEN_EGG"]).ctx, egged, "card", 0);
    expect(egged.cards[0]!.upgraded).toBe(true);
  });
});

describe("BLACK_STAR", () => {
  test("an elite drops a second relic, never a campfire relic", () => {
    const { s, ctx } = newRun("STAR", ["BLACK_STAR"]);
    s.run.pools.commonRelics = ["GIRYA"];
    s.run.pools.uncommonRelics = ["SHOVEL"];
    s.run.pools.rareRelics = ["PEACE_PIPE", "LIZARD_TAIL"];
    const entries = buildCombatRewards(ctx, "elite", false);
    const relicIds = entries.filter((e) => e.kind === "relic").map((e) => (e as { id: string }).id);
    expect(relicIds.length).toBe(2);
    expect(relicIds.some((id) => ["GIRYA", "SHOVEL", "PEACE_PIPE"].includes(id))).toBe(true);
    expect(relicIds.filter((id) => ["GIRYA", "SHOVEL", "PEACE_PIPE"].includes(id)).length).toBe(1);
  });

  test("without BLACK_STAR an elite drops one relic", () => {
    const { ctx } = newRun("STAR2");
    const entries = buildCombatRewards(ctx, "elite", false);
    expect(entries.filter((e) => e.kind === "relic").length).toBe(1);
  });
});
