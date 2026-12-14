// Treasure rooms, exact per data/corpus/meta.json "chests"
// (sts_lightspeed GameContext.cpp:1063-1080 setupTreasureRoom and
// 1885-1917 openTreasureRoomChest, Misc.h constants).
//
// The reference's SINGLE-ROLL QUIRK is ported verbatim: one treasureRng
// d100 decides BOTH whether the chest holds gold AND the relic tier, so gold
// presence and relic tier are correlated (e.g. a small chest with an uncommon
// relic - roll >= 75 - can never hold gold, since gold needs roll < 50).

import type { EffectCtx } from "../content/defs";
import type { ChestState, ChestSize } from "./runState";
import type { CardId, RelicId } from "../core/ids";
import { hasRelic, obtainRelicFromPool } from "./rewards";

export const CHESTS = {
  sizeOdds: { small: 50, medium: 33, large: 17 }, // roll < 50 | < 83 | else
  relicTierOdds: {
    small: { common: 75, uncommon: 25, rare: 0 },
    medium: { common: 35, uncommon: 50, rare: 15 },
    large: { common: 0, uncommon: 75, rare: 25 },
  },
  goldChancePercent: { small: 50, medium: 35, large: 50 },
  goldBaseAmount: { small: 25, medium: 50, large: 75 },
  goldJitter: { min: 0.9, max: 1.1 },
} as const;

/** setupTreasureRoom: size roll, then ONE shared roll for gold chance + tier. */
export function setupTreasureRoom(ctx: EffectCtx): ChestState {
  const treasureRng = ctx.rng("treasureRng");
  const sizeRoll = treasureRng.random(99);
  const size: ChestSize = sizeRoll < CHESTS.sizeOdds.small ? "small" : sizeRoll < CHESTS.sizeOdds.small + CHESTS.sizeOdds.medium ? "medium" : "large";

  const roll = treasureRng.random(99); // single-roll quirk: used for BOTH below
  const goldPresent = roll < CHESTS.goldChancePercent[size];
  const tiers = CHESTS.relicTierOdds[size];
  const relicTier = roll < tiers.common ? "common" : roll < tiers.common + tiers.uncommon ? "uncommon" : "rare";

  return { size, goldPresent, relicTier, sapphireKeyAvailable: !ctx.run.keys.sapphire, opened: false };
}

export interface ChestContents {
  gold: number;
  relicId: RelicId | null; // null when the sapphire key was taken instead
  extraRelics: RelicId[]; // Matryoshka's second relic
  curses: CardId[]; // Cursed Key
  sapphireKeyTaken: boolean;
  /** N'loth's Hungry Face ate the chest relic: it left the pool, it is not kept */
  relicEaten: boolean;
}

/** Random obtainable curse, uniform over the CURSE-rarity pool with cardRng
 *  (the reference's returnRandomCurse; special curses such as Ascender's Bane
 *  carry a different rarity and drop out of the pool). */
function randomCurseCard(ctx: EffectCtx): CardId | null {
  const pool: CardId[] = [];
  for (const c of ctx.bundle.cards.values()) if (c.type === "curse" && c.rarity === "curse") pool.push(c.id);
  if (pool.length === 0) return null;
  return pool[ctx.rng("cardRng").random(pool.length - 1)]!;
}

/** openTreasureRoomChest: gold amount = round(random(base*0.9, base*1.1)),
 *  then the relic (or the sapphire key INSTEAD of the relic).
 *  Relic content hooks that fire on chest open (chests here are never Boss
 *  chests, so the reference's "non-Boss" guard is always true):
 *  - MATRYOSHKA: the next 2 non-Boss chests contain 2 Relics; the second one
 *    is common (0.75) else uncommon.
 *  - CURSED_KEY: every non-Boss chest adds one random Curse to the deck.
 *  - NLOTHS_HUNGRY_FACE: the chest's relic is still rolled out of the pool but
 *    is not kept; the relic's own counter is spent (GameContext.cpp:1905-1910,
 *    where returnRandomRelic consumes the pool entry before the counter check).
 *    Gold and the sapphire key are unaffected. */
export function openChestContents(ctx: EffectCtx, chest: ChestState, takeSapphireKey: boolean): ChestContents {
  if (chest.opened) throw new Error("chest already opened");
  chest.opened = true;
  let gold = 0;
  if (chest.goldPresent) {
    const base = CHESTS.goldBaseAmount[chest.size];
    gold = Math.round(ctx.rng("treasureRng").randomFloatRange(base * CHESTS.goldJitter.min, base * CHESTS.goldJitter.max));
  }
  const extraRelics: RelicId[] = [];
  const matryoshka = ctx.run.relics.find((r) => r.defId === "MATRYOSHKA" && r.counter > 0);
  if (matryoshka) {
    matryoshka.counter -= 1;
    extraRelics.push(obtainRelicFromPool(ctx.run, ctx.rng("relicRng").randomBoolean(0.75) ? "common" : "uncommon"));
  }
  const curses: CardId[] = [];
  if (hasRelic(ctx.run, "CURSED_KEY")) {
    const curse = randomCurseCard(ctx);
    if (curse) curses.push(curse);
  }
  // the relic identity is determined (shown) either way; taking the key forfeits it
  const relicId = obtainRelicFromPool(ctx.run, chest.relicTier);
  const hungryFace = ctx.run.relics.find((r) => r.defId === "NLOTHS_HUNGRY_FACE" && r.counter > 0);
  const relicEaten = hungryFace !== undefined;
  if (hungryFace) hungryFace.counter -= 1;
  if (takeSapphireKey) {
    if (!chest.sapphireKeyAvailable) throw new Error("sapphire key not available");
    return { gold, relicId: null, extraRelics, curses, sapphireKeyTaken: true, relicEaten };
  }
  return { gold, relicId, extraRelics, curses, sapphireKeyTaken: false, relicEaten };
}
