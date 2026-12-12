// ActDef data for acts 1-3, transcribed from data/corpus/meta.json
// ("encounters" ids/weights/list rules, "eventPools" per-act tables).
// Strong-encounter weights are the corpus fraction NUMERATORS (denominator =
// their sum: 32 / 29 / 8); weak and elite picks are uniform.
//
// Encounter -> monster compositions. Lineups the base game rolls at battle init
// (louse colors, slime variants, gremlin gangs, Exordium thugs/wildlife, act-3
// shapes) are functions run once per fight, in the exact draw order of
// sts_lightspeed MonsterGroup.cpp (createMonsters and its helpers, all on
// miscRng). Fixed lineups stay arrays.

import type { ActDef } from "../engine/content/defs";
import type { MonsterId } from "../engine/core/ids";
import type { Rng } from "../engine/core/rng";

/** getGremlin / getLouse / getSlaver / getAncientShape, verbatim pools. */
const GREMLIN_POOL: MonsterId[] = [
  "MAD_GREMLIN",
  "MAD_GREMLIN",
  "SNEAKY_GREMLIN",
  "SNEAKY_GREMLIN",
  "FAT_GREMLIN",
  "FAT_GREMLIN",
  "SHIELD_GREMLIN",
  "GREMLIN_WIZARD",
];
const ANCIENT_SHAPES: MonsterId[] = ["SPIKER", "REPULSOR", "EXPLODER"];
const SHAPE_POOL: MonsterId[] = ["REPULSOR", "REPULSOR", "EXPLODER", "EXPLODER", "SPIKER", "SPIKER"];

const getLouse = (rng: Rng): MonsterId => (rng.randomBoolean() ? "RED_LOUSE" : "GREEN_LOUSE");
const getSlaver = (rng: Rng): MonsterId => (rng.randomBoolean() ? "RED_SLAVER" : "BLUE_SLAVER");
const getGremlin = (rng: Rng): MonsterId => GREMLIN_POOL[rng.random(7)]!;
const getAncientShape = (rng: Rng): MonsterId => ANCIENT_SHAPES[rng.random(2)]!;

/** random(lastIdx) then shift the tail left, the reference's draw without
 *  replacement (used by both gremlin gangs and the shape lineups). */
function drawFrom(rng: Rng, pool: MonsterId[], count: number): MonsterId[] {
  const p = [...pool];
  let last = p.length - 1;
  const out: MonsterId[] = [];
  for (let i = 0; i < count; i++) {
    let idx = rng.random(last);
    const picked = p[idx]!;
    while (idx < last) {
      p[idx] = p[idx + 1]!;
      idx++;
    }
    last--;
    out.push(picked);
  }
  return out;
}

/** createWeakWildlife: a louse rolled FIRST, then a uniform pick of the three. */
function weakWildlife(rng: Rng): MonsterId {
  const pool: MonsterId[] = [getLouse(rng), "SPIKE_SLIME_M", "ACID_SLIME_M"];
  return pool[rng.random(2)]!;
}

/** createStrongHumanoid: the slaver is rolled first, then the uniform pick. */
function strongHumanoid(rng: Rng): MonsterId {
  const pool: MonsterId[] = ["CULTIST", getSlaver(rng), "LOOTER"];
  return pool[rng.random(2)]!;
}

/** createStrongWildlife: one uniform pick of two. */
function strongWildlife(rng: Rng): MonsterId {
  const pool: MonsterId[] = ["FUNGI_BEAST", "JAW_WORM"];
  return pool[rng.random(1)]!;
}

const act1: ActDef = {
  act: 1,
  weakCount: 3,
  weakEncounters: [
    { id: "CULTIST", monsters: ["CULTIST"] },
    { id: "JAW_WORM", monsters: ["JAW_WORM"] },
    { id: "TWO_LOUSE", monsters: (rng) => [getLouse(rng), getLouse(rng)] },
    { id: "SMALL_SLIMES", monsters: (rng) => (rng.randomBoolean() ? ["SPIKE_SLIME_S", "ACID_SLIME_M"] : ["ACID_SLIME_S", "SPIKE_SLIME_M"]) },
  ],
  strongEncounters: [
    { id: "GREMLIN_GANG", weight: 2, monsters: (rng) => drawFrom(rng, GREMLIN_POOL, 4) },
    { id: "LOTS_OF_SLIMES", weight: 2, monsters: (rng) => drawFrom(rng, ["SPIKE_SLIME_S", "SPIKE_SLIME_S", "SPIKE_SLIME_S", "ACID_SLIME_S", "ACID_SLIME_S"], 5) },
    { id: "RED_SLAVER", weight: 2, monsters: ["RED_SLAVER"] },
    { id: "EXORDIUM_THUGS", weight: 3, monsters: (rng) => [weakWildlife(rng), strongHumanoid(rng)] },
    { id: "EXORDIUM_WILDLIFE", weight: 3, monsters: (rng) => [strongWildlife(rng), weakWildlife(rng)] },
    { id: "BLUE_SLAVER", weight: 4, monsters: ["BLUE_SLAVER"] },
    { id: "LOOTER", weight: 4, monsters: ["LOOTER"] },
    { id: "LARGE_SLIME", weight: 4, monsters: (rng) => [rng.randomBoolean() ? "ACID_SLIME_L" : "SPIKE_SLIME_L"] },
    { id: "THREE_LOUSE", weight: 4, monsters: (rng) => [getLouse(rng), getLouse(rng), getLouse(rng)] },
    { id: "TWO_FUNGI_BEASTS", weight: 4, monsters: ["FUNGI_BEAST", "FUNGI_BEAST"] },
  ],
  elites: [
    { id: "GREMLIN_NOB", monsters: ["GREMLIN_NOB"] },
    { id: "LAGAVULIN", monsters: ["LAGAVULIN"] },
    { id: "THREE_SENTRIES", monsters: ["SENTRY", "SENTRY", "SENTRY"] },
  ],
  bosses: ["THE_GUARDIAN", "HEXAGHOST", "SLIME_BOSS"],
  events: [
    "BIG_FISH",
    "THE_CLERIC",
    "DEAD_ADVENTURER",
    "GOLDEN_IDOL",
    "WING_STATUE",
    "WORLD_OF_GOOP",
    "THE_SSSSSERPENT",
    "LIVING_WALL",
    "HYPNOTIZING_COLORED_MUSHROOMS",
    "SCRAP_OOZE",
    "SHINING_LIGHT",
  ],
  shrines: ["MATCH_AND_KEEP", "GOLDEN_SHRINE", "TRANSMORGRIFIER", "PURIFIER", "UPGRADE_SHRINE", "WHEEL_OF_CHANGE"],
};

const act2: ActDef = {
  act: 2,
  weakCount: 2,
  weakEncounters: [
    { id: "SPHERIC_GUARDIAN", monsters: ["SPHERIC_GUARDIAN"] },
    { id: "CHOSEN", monsters: ["CHOSEN"] },
    { id: "SHELL_PARASITE", monsters: ["SHELLED_PARASITE"] },
    { id: "THREE_BYRDS", monsters: ["BYRD", "BYRD", "BYRD"] },
    { id: "TWO_THIEVES", monsters: ["LOOTER", "MUGGER"] },
  ],
  strongEncounters: [
    { id: "CHOSEN_AND_BYRDS", weight: 2, monsters: ["BYRD", "CHOSEN"] },
    { id: "SENTRY_AND_SPHERE", weight: 2, monsters: ["SENTRY", "SPHERIC_GUARDIAN"] },
    { id: "CULTIST_AND_CHOSEN", weight: 3, monsters: ["CULTIST", "CHOSEN"] },
    { id: "THREE_CULTIST", weight: 3, monsters: ["CULTIST", "CULTIST", "CULTIST"] },
    { id: "SHELLED_PARASITE_AND_FUNGI", weight: 3, monsters: ["SHELLED_PARASITE", "FUNGI_BEAST"] },
    { id: "SNECKO", weight: 4, monsters: ["SNECKO"] },
    { id: "SNAKE_PLANT", weight: 6, monsters: ["SNAKE_PLANT"] },
    { id: "CENTURION_AND_HEALER", weight: 6, monsters: ["CENTURION", "MYSTIC"] },
  ],
  elites: [
    { id: "GREMLIN_LEADER", monsters: (rng) => [getGremlin(rng), getGremlin(rng), "GREMLIN_LEADER"] },
    { id: "SLAVERS", monsters: ["BLUE_SLAVER", "TASKMASTER", "RED_SLAVER"] },
    { id: "BOOK_OF_STABBING", monsters: ["BOOK_OF_STABBING"] },
  ],
  bosses: ["AUTOMATON", "COLLECTOR", "CHAMP"], // encounter enum names (meta parity)
  bossEncounters: [
    { id: "AUTOMATON", monsters: ["BRONZE_AUTOMATON"] },
    { id: "COLLECTOR", monsters: ["THE_COLLECTOR"] },
    { id: "CHAMP", monsters: ["THE_CHAMP"] },
  ],
  events: [
    "PLEADING_VAGRANT",
    "ANCIENT_WRITING",
    "OLD_BEGGAR",
    "COLOSSEUM",
    "CURSED_TOME",
    "AUGMENTER",
    "FORGOTTEN_ALTAR",
    "GHOSTS",
    "MASKED_BANDITS",
    "THE_NEST",
    "THE_LIBRARY",
    "THE_MAUSOLEUM",
    "VAMPIRES",
  ],
  shrines: ["MATCH_AND_KEEP", "WHEEL_OF_CHANGE", "GOLDEN_SHRINE", "TRANSMORGRIFIER", "PURIFIER", "UPGRADE_SHRINE"],
};

const act3: ActDef = {
  act: 3,
  weakCount: 2,
  weakEncounters: [
    { id: "THREE_DARKLINGS", monsters: ["DARKLING", "DARKLING", "DARKLING"] },
    { id: "ORB_WALKER", monsters: ["ORB_WALKER"] },
    { id: "THREE_SHAPES", monsters: (rng) => drawFrom(rng, SHAPE_POOL, 3) },
  ],
  strongEncounters: [
    { id: "SPIRE_GROWTH", weight: 1, monsters: ["SPIRE_GROWTH"] },
    { id: "TRANSIENT", weight: 1, monsters: ["TRANSIENT"] },
    { id: "FOUR_SHAPES", weight: 1, monsters: (rng) => drawFrom(rng, SHAPE_POOL, 4) },
    { id: "MAW", weight: 1, monsters: ["THE_MAW"] },
    { id: "SPHERE_AND_TWO_SHAPES", weight: 1, monsters: (rng) => [getAncientShape(rng), getAncientShape(rng), "SPHERIC_GUARDIAN"] },
    { id: "JAW_WORM_HORDE", weight: 1, monsters: ["JAW_WORM", "JAW_WORM", "JAW_WORM"] },
    { id: "THREE_DARKLINGS", weight: 1, monsters: ["DARKLING", "DARKLING", "DARKLING"] },
    { id: "WRITHING_MASS", weight: 1, monsters: ["WRITHING_MASS"] },
  ],
  elites: [
    { id: "GIANT_HEAD", monsters: ["GIANT_HEAD"] },
    { id: "NEMESIS", monsters: ["NEMESIS"] },
    { id: "REPTOMANCER", monsters: ["DAGGER", "REPTOMANCER", "DAGGER"] },
  ],
  bosses: ["AWAKENED_ONE", "TIME_EATER", "DONU_AND_DECA"],
  bossEncounters: [
    { id: "AWAKENED_ONE", monsters: ["CULTIST", "CULTIST", "AWAKENED_ONE"] },
    { id: "DONU_AND_DECA", monsters: ["DECA", "DONU"] },
  ],
  events: [
    "FALLING",
    "MINDBLOOM",
    "THE_MOAI_HEAD",
    "MYSTERIOUS_SPHERE",
    "SENSORY_STONE",
    "TOMB_OF_LORD_RED_MASK",
    "WINDING_HALLS",
  ],
  shrines: ["MATCH_AND_KEEP", "WHEEL_OF_CHANGE", "GOLDEN_SHRINE", "TRANSMORGRIFIER", "PURIFIER", "UPGRADE_SHRINE"],
};

// Act 4 has no ActDef: once all three keys are held the run layer swaps in the
// fixed four-row column from buildAct4Map (SHIELD_AND_SPEAR elite, then
// THE_HEART), so there is no act-4 entry in actDefs.

export const actDefs: ActDef[] = [act1, act2, act3];
