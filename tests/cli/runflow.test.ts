// Headless smoke of the run UI's screen-level logic: the pure command
// builders / legality helpers in src/cli/text/runlogic.ts drive a scripted run
// through neow -> map -> combat -> rewards -> map with the real engine.
// (Ported from tests/ui/runflow.test.ts with import paths only; the
// seedFromSearch assertions went with the web UI's URL parsing.)

import { test, expect, describe } from "bun:test";
import { createRun, advance, type GameState } from "../../src/engine/game";
import { buildBaseContentBundle } from "../../src/content";
import { getIntents } from "../../src/engine/combat/intents";
import { legalCommands } from "../fuzz/helpers";
import {
  PRESET_SEEDS,
  cycleSeed,
  bumpSeed,
  seedLabel,
  validateSavedRun,
  legalMapPicks,
  BOSS_DOOR_Y,
  mapGlyph,
  costText,
  masterCardCost,
  canSmithMaster,
  smithableDeckIndices,
  restHealPreview,
  rewardLabel,
  rewardBlocked,
  rewardRows,
  neowBonusText,
  neowDrawbackText,
  describeChoiceReason,
  chestLootSummary,
  chestTitle,
  titleCase,
} from "../../src/cli/text/runlogic";
import { buildView } from "../../src/cli/state/view";
import { initialUiState } from "../../src/cli/state/uiState";
import { seedFromString, seedToString } from "../../src/engine/core/rng";

const bundle = buildBaseContentBundle();

describe("pure helpers", () => {
  test("seed handling", () => {
    expect(PRESET_SEEDS.length).toBeGreaterThan(2);
    expect(cycleSeed(PRESET_SEEDS[0]!)).toBe(PRESET_SEEDS[1]!);
    expect(cycleSeed("SOMETHING_CUSTOM")).toBe(PRESET_SEEDS[0]!); // custom cycles into presets
    expect(cycleSeed(PRESET_SEEDS[PRESET_SEEDS.length - 1]!)).toBe(PRESET_SEEDS[0]!);
    expect(bumpSeed("SPIRE")).toBe("SPIRE-2");
    expect(bumpSeed("SPIRE-2")).toBe("SPIRE-3");
    expect(seedLabel({ seed: "UISMNKE", seedInput: "UISMOKE" })).toBe("UISMOKE");
    expect(seedLabel({ seed: "UISMNKE" })).toBe("UISMNKE");
  });

  test("display helpers", () => {
    expect(mapGlyph("monster")).toBe("M");
    expect(mapGlyph("elite")).toBe("E");
    expect(mapGlyph("shop")).toBe("$");
    expect(mapGlyph("rest")).toBe("R");
    expect(mapGlyph("treasure")).toBe("T");
    expect(mapGlyph("unknown")).toBe("?");
    expect(costText(-1)).toBe("X");
    expect(costText(-2)).toBe("-");
    expect(costText(2)).toBe("2");
    expect(titleCase("JAW_WORM")).toBe("Jaw Worm");
    expect(chestTitle("small")).toBe("小宝箱");
    expect(neowBonusText("HUNDRED_GOLD")).toBe("获得 100 金币");
    expect(neowDrawbackText("NO_GOLD")).toBe("失去所有金币");
    expect(neowDrawbackText("NONE")).toBe("");
    expect(describeChoiceReason("neow:remove")).toBe("选择要移除的卡牌");
    expect(describeChoiceReason("relic:bottle:attack")).toBe("选择一张攻击牌");
    expect(describeChoiceReason("relic:bottle:skill")).toBe("选择一张技能牌");
    expect(describeChoiceReason("relic:bottle:power")).toBe("选择一张能力牌");
    expect(describeChoiceReason("Warcry")).toBe("Warcry"); // combat reasons pass through
  });

  test("master card cost respects upgrade cost deltas", () => {
    const bash = bundle.cards.get("BASH")!;
    expect(masterCardCost(bash, 0)).toBe(bash.cost);
    // BODY_SLAM upgrades 1 -> 0 cost in the corpus
    const bodySlam = bundle.cards.get("BODY_SLAM");
    if (bodySlam && bodySlam.upgradeValues.cost !== undefined) {
      expect(masterCardCost(bodySlam, 1)).toBe(bodySlam.upgradeValues.cost);
    }
  });

  test("save validation is structural", () => {
    expect(validateSavedRun(null)).toBeNull();
    expect(validateSavedRun({})).toBeNull();
    expect(validateSavedRun({ version: 1 })).toBeNull();
    expect(validateSavedRun("nope")).toBeNull();
    const s = createRun({ seed: "SAVECHK", bundle, character: "IRONCLAD" });
    const roundTripped: unknown = JSON.parse(JSON.stringify(s));
    expect(validateSavedRun(roundTripped)).not.toBeNull();
    // single-combat demo saves (no run.room) are rejected
    const demoish = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    delete (demoish["run"] as Record<string, unknown>)["room"];
    expect(validateSavedRun(demoish)).toBeNull();
  });

  test("rest heal preview: 30% of max, capped by missing HP", () => {
    const s = createRun({ seed: "RESTCHK", bundle, character: "IRONCLAD" });
    // fresh Ironclad at full HP heals 0
    expect(restHealPreview(s.run)).toBe(0);
    const hurt = structuredClone(s.run);
    hurt.hp = 50;
    expect(restHealPreview(hurt)).toBe(24); // floor(80*0.3)
    hurt.hp = 79;
    expect(restHealPreview(hurt)).toBe(1);
  });

  test("smith helpers mirror engine canSmith", () => {
    const s = createRun({ seed: "SMITHCHK", bundle, character: "IRONCLAD" });
    const idxs = smithableDeckIndices(s.run, bundle);
    expect(idxs.length).toBe(s.run.deck.length); // starter deck: all upgradeable
    const upgraded = structuredClone(s.run.deck[0]!);
    upgraded.upgrades = 1;
    expect(canSmithMaster(bundle, upgraded)).toBe(false); // strikes don't multi-upgrade
  });

  test("chest loot summary diffs run state", () => {
    const before = createRun({ seed: "LOOTCHK", bundle, character: "IRONCLAD" });
    const after = structuredClone(before);
    after.run.gold += 25;
    after.run.relics.push({ defId: "ANCHOR", counter: 0 });
    expect(chestLootSummary(before, after, bundle)).toBe("获得：25 金币、锚");
    const keyed = structuredClone(before);
    keyed.run.keys.sapphire = true;
    expect(chestLootSummary(before, keyed, bundle)).toBe("获得：蓝宝石钥匙");
    expect(chestLootSummary(before, structuredClone(before), bundle)).toBe("宝箱是空的。");
  });
});

describe("scripted run: neow -> map -> combat -> rewards -> map", () => {
  test("UI command builders drive the engine through the loop", () => {
    let s = createRun({ seed: "UISMOKE", bundle, character: "IRONCLAD" });
    expect(s.run.room?.kind).toBe("neow");
    const neow = s.run.room!;
    if (neow.kind !== "neow") throw new Error("expected neow");
    expect(neow.options.length).toBe(4);
    for (const opt of neow.options) {
      expect(neowBonusText(opt.bonus).length).toBeGreaterThan(0); // words, not enum ids
      expect(neowBonusText(opt.bonus)).not.toContain("_");
    }

    // option 1 is always a bonus-only tier-1 pick (no follow-up choice)
    s = advance(s, { cmd: "neowPick", i: 1 }, bundle);
    expect(s.run.room?.kind).toBe("map");

    // map legality: fresh position offers only row-0 nodes
    const picks = legalMapPicks(s.run);
    expect(picks.length).toBeGreaterThan(0);
    for (const p of picks) expect(p.y).toBe(0);

    s = advance(s, { cmd: "mapPick", ...picks[0]! }, bundle);
    expect(s.run.room?.kind).toBe("combat");
    expect(s.run.floor).toBe(1);

    // the combat screen's intent readout has live numbers for attack moves
    const intents = getIntents(s, bundle);
    expect(intents.length).toBe(s.combat!.monsters.length);
    for (const info of intents) {
      if (!info) continue;
      expect(typeof info.kind).toBe("string");
      if (info.damage !== null) {
        expect(info.damage).toBeGreaterThanOrEqual(0);
        expect(info.hits).toBeGreaterThanOrEqual(1);
      }
    }
    const before = JSON.stringify(s);
    getIntents(s, bundle); // must be read-only for the render loop
    expect(JSON.stringify(s)).toBe(before);

    // drive the fight greedily (mirrors the combat screen's tap flow)
    let guard = 0;
    while (s.run.room?.kind === "combat" && !s.outcome && guard++ < 300) {
      const legal = legalCommands(s, bundle);
      const cmd = legal.find((c) => c.cmd === "playCard") ?? legal[0]!;
      s = advance(s, cmd, bundle);
    }
    expect(s.run.room?.kind).toBe("rewards");
    const rewards = s.run.room!;
    if (rewards.kind !== "rewards") throw new Error("expected rewards");

    // reward rows group the card choice; labels resolve to names
    const rows = rewardRows(rewards.entries);
    const group = rows.find((r) => r.type === "group");
    expect(group).toBeDefined();
    if (group && group.type === "group") expect(group.items.length).toBe(3);
    for (const e of rewards.entries) expect(rewardLabel(e, bundle).length).toBeGreaterThan(0);

    // take everything takeable (gold, potion if room, one card of the group)
    for (let i = 0; i < rewards.entries.length; i++) {
      const room = s.run.room;
      if (room?.kind !== "rewards") break;
      const e = room.entries[i]!;
      if (rewardBlocked(e, s.run) !== null) continue;
      s = advance(s, { cmd: "takeReward", i }, bundle);
    }
    const roomAfter = s.run.room;
    if (roomAfter?.kind === "rewards") {
      for (const e of roomAfter.entries) {
        // everything left is taken or legitimately blocked (e.g. full belt)
        expect(rewardBlocked(e, s.run)).not.toBeNull();
      }
    }
    expect(s.run.deck.length).toBe(11); // starter 10 + 1 reward card

    s = advance(s, { cmd: "skipRewards" }, bundle);
    expect(s.run.room?.kind).toBe("map");

    // next legal picks come from the current node's edges, one row up
    const next = legalMapPicks(s.run);
    expect(next.length).toBeGreaterThan(0);
    for (const p of next) expect(p.y).toBe(1);

    // save round trip of the mid-run state
    expect(validateSavedRun(JSON.parse(JSON.stringify(s)))).not.toBeNull();
  });

  test("neow deck-choice flows surface as custom-pile pendings", () => {
    // NW0's first option is REMOVE_CARD (verified deterministic)
    let s = createRun({ seed: "NW0", bundle, character: "IRONCLAD" });
    const room = s.run.room!;
    if (room.kind !== "neow") throw new Error("expected neow");
    expect(room.options[0]!.bonus).toBe("REMOVE_CARD");
    const before = s.run.deck.length;
    s = advance(s, { cmd: "neowPick", i: 0 }, bundle);
    expect(s.pending?.request.kind).toBe("cards");
    const req = s.pending!.request;
    if (req.kind !== "cards") throw new Error("expected cards request");
    expect(req.pile).toBe("custom"); // deck indices, not combat iids
    expect(describeChoiceReason(req.reason)).toBe("选择要移除的卡牌");
    s = advance(s, { cmd: "choose", indices: [0] }, bundle);
    expect(s.pending).toBeNull();
    expect(s.run.deck.length).toBe(before - 1);
    expect(s.run.room?.kind).toBe("map");
  });

  test("boss door pick appears only from the top row", () => {
    const s = createRun({ seed: "DOOR", bundle, character: "IRONCLAD" });
    const run = structuredClone(s.run);
    run.position = [3, 14];
    const picks = legalMapPicks(run);
    expect(picks).toEqual([{ x: 3, y: BOSS_DOOR_Y }]);
    run.position = [3, 7];
    for (const p of legalMapPicks(run)) expect(p.y).toBe(8);
  });

  test("Wing Boots hops up the same column and spends one use", () => {
    const s = createRun({ seed: "BOOTS", bundle, character: "IRONCLAD" });
    const map = s.run.map!;
    let start: [number, number] | null = null;
    let hop: { x: number; y: number } | null = null;
    for (let y = 0; y < map.rows.length - 2 && !hop; y++) {
      for (let x = 0; x < (map.rows[y]?.length ?? 0) && !hop; x++) {
        if (!map.rows[y]![x]) continue;
        for (let up = y + 2; up < map.rows.length; up++) {
          if (map.rows[up]?.[x]) {
            start = [x, y];
            hop = { x, y: up };
            break;
          }
        }
      }
    }
    expect(start).not.toBeNull();
    expect(hop).not.toBeNull();

    // without the relic the far room is not a legal pick
    const plain = structuredClone(s.run);
    plain.position = start!;
    expect(legalMapPicks(plain).some((p) => p.x === hop!.x && p.y === hop!.y)).toBe(false);

    // with it, the map offers the hop and mapPick charges one use
    s.run.room = { kind: "map" };
    s.run.position = start!;
    s.run.relics.push({ defId: "WING_BOOTS", counter: 3 });
    const picks = legalMapPicks(s.run);
    expect(picks.some((p) => p.x === hop!.x && p.y === hop!.y)).toBe(true);
    const before = s.run.floor;
    const next = advance(s, { cmd: "mapPick", x: hop!.x, y: hop!.y }, bundle);
    expect(next.run.floor).toBe(before + hop!.y - start![1]);
    expect(next.run.relics.find((r) => r.defId === "WING_BOOTS")!.counter).toBe(2);
  });

  test("views display the seed text the player entered", () => {
    const typed = "Burning_Blood_1215";
    let s = createRun({ seed: typed, bundle, character: "IRONCLAD" });
    expect(s.seed).toBe(seedToString(seedFromString(typed)));
    expect(seedLabel(s)).toBe(typed);
    const ui = { ...initialUiState({ seed: typed }), screen: "run" as const };

    expect(buildView(s, ui, bundle).header?.seed).toBe(typed);

    s = advance(s, { cmd: "neowPick", i: 1 }, bundle);
    const mapView = buildView(s, ui, bundle);
    expect(mapView.screen.kind).toBe("map");
    if (mapView.screen.kind === "map") expect(mapView.screen.seed).toBe(typed);

    const done = structuredClone(s);
    done.run.room = { kind: "gameOver", victory: true };
    done.run.act = 3;
    done.run.floor = 46;
    done.combat = null;
    done.pending = null;
    done.outcome = { kind: "victory" };
    const overView = buildView(done, ui, bundle);
    expect(overView.screen.kind).toBe("gameOver");
    if (overView.screen.kind === "gameOver") expect(overView.screen.stats).toContain(`种子 ${typed}`);

    // Older saves only stored the canonical seed, so they keep showing it.
    const legacy = structuredClone(s);
    delete legacy.seedInput;
    expect(seedLabel(legacy)).toBe(legacy.seed);
    expect(buildView(legacy, ui, bundle).header?.seed).toBe(legacy.seed);
  });
});
