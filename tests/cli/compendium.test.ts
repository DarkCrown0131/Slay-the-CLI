// The main-menu compendium: ten categories, three layers, and one bare copy of
// every card, potion, relic and effect. Nothing here reads a live run, so the
// numbers are the printed base values, never a relic-modified or live stack.

import { test, expect, describe } from "bun:test";
import type { Key } from "../../src/cli/term/keys";
import { mapKey } from "../../src/cli/input/keymap";
import { buildView, type View } from "../../src/cli/state/view";
import { applyUiAction, initialUiState, type Overlay, type UiState } from "../../src/cli/state/uiState";
import { COMPENDIUM_CATEGORIES, compendiumEntries, type CompendiumCategoryId } from "../../src/cli/text/compendium";
import { powerName } from "../../src/cli/text/runlogic";
import { powerText } from "../../src/cli/text/powertext";
import { bundle, fxMenu, type Fixture } from "./fixtures";

const ch = (c: string): Key => ({ kind: "char", ch: c });
const ESC: Key = { kind: "esc" };
const ENTER: Key = { kind: "enter" };
const DOWN: Key = { kind: "down" };
const UP: Key = { kind: "up" };
const RIGHT: Key = { kind: "right" };
const LEFT: Key = { kind: "left" };

function viewOf(f: Fixture): View {
  return buildView(f.game, f.ui, bundle);
}

function press(f: Fixture, key: Key): Fixture {
  const v = viewOf(f);
  const a = mapKey(key, v);
  if (a?.kind !== "ui") throw new Error(`expected a ui action, got ${JSON.stringify(a)}`);
  return { game: f.game, ui: applyUiAction(f.ui, a.act) };
}

function listOf(v: View) {
  if (v.overlay?.kind !== "list") throw new Error(`expected a list overlay, got ${JSON.stringify(v.overlay?.kind)}`);
  return v.overlay;
}

function bare(overlays: Overlay[], focus: UiState["focus"] = null): Fixture {
  return { game: null, ui: { ...initialUiState({ seed: "SPIRE" }), overlays, focus } };
}

function detail(category: CompendiumCategoryId, entryId: string) {
  const v = viewOf(bare([{ kind: "compendiumDetail", category, entryId }]));
  return detailFrom(v);
}

function detailFrom(v: View) {
  if (v.overlay?.kind !== "compendiumDetail") throw new Error(`expected compendiumDetail, got ${JSON.stringify(v.overlay?.kind)}`);
  return v.overlay;
}

describe("the main-menu compendium entry", () => {
  test("[t] opens the ten categories in fixed order with their counts", () => {
    const menu = viewOf(fxMenu());
    expect(menu.hint).toContain("[t] 图鉴");
    const f = press(fxMenu(), ch("t"));
    const v = viewOf(f);
    expect(v.mode).toBe("overlay");
    const o = listOf(v);
    expect(o.id).toBe("compendium");
    expect(o.title).toBe("图鉴 - 选择分类");
    expect(o.list.items.map((it) => it.label)).toEqual([
      "红色牌", "绿色牌", "蓝色牌", "紫色牌", "无色牌", "状态牌", "诅咒牌", "药水", "遗物", "效果",
    ]);
    expect(o.list.items.map((it) => it.sub)).toEqual([
      "75 张", "75 张", "75 张", "75 张", "51 张", "5 张", "14 张", "42 瓶", "181 件", "131 项",
    ]);
    expect(v.hint).toContain("[1-0/Enter] 选择分类");
    expect(v.hint).toContain("[Esc] 关闭");
  });

  test("the menu cursor returns to the compendium row when Esc closes the root", () => {
    const menu = viewOf(fxMenu());
    const m = menu.screen;
    if (m.kind !== "menu") throw new Error("expected the menu");
    expect(m.compendiumIdx).toBe(6);
    let f = press(fxMenu(), ch("t"));
    f = press(f, ESC);
    const v = viewOf(f);
    expect(v.overlay).toBeNull();
    expect(v.mode).toBe("menu");
    expect(v.focusIdx).toBe(m.compendiumIdx);
    // Enter on that restored row opens the book again rather than starting a run
    expect(mapKey(ENTER, v)).toEqual({ kind: "ui", act: { type: "openOverlay", overlay: { kind: "compendium" } } });
  });

  test("Enter on the focused menu row opens the compendium as well", () => {
    const f = fxMenu();
    const v = viewOf(f);
    const m = v.screen;
    if (m.kind !== "menu") throw new Error("expected the menu");
    const onRow = { ...f, ui: { ...f.ui, focus: { scope: "menu" as const, idx: m.compendiumIdx } } };
    expect(mapKey(ENTER, viewOf(onRow))).toEqual({ kind: "ui", act: { type: "openOverlay", overlay: { kind: "compendium" } } });
  });
});

describe("drill down and climb back out", () => {
  test("categories to entries to details, with Esc restoring each cursor position", () => {
    let f = press(fxMenu(), ch("t"));
    f = press(f, ch("1"));
    let v = viewOf(f);
    let o = listOf(v);
    expect(o.id).toBe("compendiumList");
    expect(o.title).toBe("红色牌 - 75 张");
    expect(v.focusIdx).toBe(0);

    // arrow keys move the cursor; the info panel describes the focused entry
    f = press(f, DOWN);
    v = viewOf(f);
    expect(v.focusIdx).toBe(1);
    expect(v.tooltip?.name).toBe("防御");

    f = press(f, ENTER);
    v = viewOf(f);
    if (v.overlay?.kind !== "compendiumDetail") throw new Error("expected compendiumDetail");
    expect(v.overlay.name).toBe("防御");
    expect(v.overlay.alt?.name).toBe("防御+");
    expect(v.overlay.rules.join("")).not.toBe(v.overlay.alt!.rules.join(""));
    expect(v.hint).toBe("[上/下/左/右] 切换  [Esc] 返回");

    // detail -> the entry list, cursor back on row 1
    f = press(f, ESC);
    v = viewOf(f);
    expect(listOf(v).id).toBe("compendiumList");
    expect(v.focusIdx).toBe(1);

    // list -> the category screen, cursor back on the category that opened it
    f = press(f, ESC);
    v = viewOf(f);
    expect(listOf(v).id).toBe("compendium");
    expect(v.focusIdx).toBe(0);

    // category screen -> the menu, cursor back on the compendium row
    f = press(f, ESC);
    v = viewOf(f);
    expect(v.overlay).toBeNull();
    expect(v.mode).toBe("menu");
    expect(v.focusIdx).toBe(6);
  });

  test("[0] jumps to 效果 and digits select an entry directly", () => {
    let f = press(fxMenu(), ch("t"));
    f = press(f, ch("0"));
    let o = listOf(viewOf(f));
    expect(o.title).toBe("效果 - 131 项");
    const entries = compendiumEntries("power", bundle);
    f = press(f, ch("5"));
    const v = viewOf(f);
    if (v.overlay?.kind !== "compendiumDetail") throw new Error("expected compendiumDetail");
    expect(v.overlay.name).toBe(entries[4]!.name);
    expect(v.overlay.type).toBe("效果 - 增益");
  });

  test("the detail layer reacts to arrows and Esc only", () => {
    const f = bare([{ kind: "compendiumDetail", category: "red", entryId: "STRIKE_RED" }]);
    const v = viewOf(f);
    expect(v.mode).toBe("overlay");
    expect(mapKey(ch("1"), v)).toBeNull();
    expect(mapKey(ch("n"), v)).toBeNull();
    expect(mapKey(ENTER, v)).toBeNull();
    expect(mapKey(ESC, v)).toEqual({ kind: "ui", act: { type: "closeOverlay" } });
    expect(mapKey(RIGHT, v)).not.toBeNull();
    expect(mapKey(LEFT, v)).not.toBeNull();
  });
});

describe("arrow keys on a compendium detail", () => {
  test("right and down step forward, left and up step back within the same category", () => {
    const entries = compendiumEntries("red", bundle);
    const start = entries.findIndex((e) => e.id === "FLEX");
    expect(start).toBeGreaterThan(0);
    let f = bare([{ kind: "compendiumDetail", category: "red", entryId: "FLEX", index: start }]);
    let v = viewOf(f);
    let at = start;

    for (const key of [RIGHT, DOWN]) {
      at += 1;
      f = press(f, key);
      v = viewOf(f);
      const d = detailFrom(v);
      expect(d.name).toBe(entries[at]!.name);
      expect(v.hint).toBe("[上/下/左/右] 切换  [Esc] 返回");
    }
    for (const key of [UP, LEFT]) {
      at -= 1;
      f = press(f, key);
      v = viewOf(f);
      expect(detailFrom(v).name).toBe(entries[at]!.name);
    }
    expect(at).toBe(start);
    expect(f.ui.overlays.length).toBe(1);
  });

  test("left and up wrap to the last entry; right and down wrap to the first", () => {
    const entries = compendiumEntries("blue", bundle);
    const first = entries[0]!;
    const last = entries[entries.length - 1]!;
    let f = bare([{ kind: "compendiumDetail", category: "blue", entryId: first.id, index: 0 }]);
    let v = viewOf(f);

    f = press(f, LEFT);
    expect(detailFrom(viewOf(f)).name).toBe(last.name);
    f = press(f, RIGHT);
    expect(detailFrom(viewOf(f)).name).toBe(first.name);

    f = press(f, UP);
    expect(detailFrom(viewOf(f)).name).toBe(last.name);
    f = press(f, DOWN);
    expect(detailFrom(viewOf(f)).name).toBe(first.name);
  });

  test("Esc after stepping returns to the list row of the entry on screen", () => {
    const entries = compendiumEntries("power", bundle);
    const start = 9;
    let f = bare([
      { kind: "compendiumList", category: "power", page: 0 },
      { kind: "compendiumDetail", category: "power", entryId: entries[start]!.id, index: start },
    ]);
    f = press(f, DOWN);
    f = press(f, RIGHT);
    let v = viewOf(f);
    expect(detailFrom(v).name).toBe(entries[start + 2]!.name);

    f = press(f, ESC);
    v = viewOf(f);
    const list = listOf(v);
    expect(list.id).toBe("compendiumList");
    expect(v.focusIdx).toBe(start + 2);
    expect(list.list.page).toBe(1);
    expect(v.tooltip?.name).toBe(entries[start + 2]!.name);
  });

  test("a category with a single entry has no previous or next", () => {
    const one = { ...bundle, cards: new Map([["STRIKE_RED", bundle.cards.get("STRIKE_RED")!]]) };
    const ui = bare([{ kind: "compendiumDetail", category: "red", entryId: "STRIKE_RED", index: 0 }]).ui;
    const v = buildView(null, ui, one);
    const d = detailFrom(v);
    expect(d.prev).toBeNull();
    expect(d.next).toBeNull();
    expect(v.hint).toBe("[Esc] 返回");
    expect(mapKey(UP, v)).toBeNull();
    expect(mapKey(DOWN, v)).toBeNull();
    expect(mapKey(LEFT, v)).toBeNull();
    expect(mapKey(RIGHT, v)).toBeNull();
    expect(mapKey(ESC, v)).toEqual({ kind: "ui", act: { type: "closeOverlay" } });
  });
});

describe("paging", () => {
  test("[n] and [b] move the cursor and page together", () => {
    let f = bare([{ kind: "compendiumList", category: "power", page: 0 }]);
    let v = viewOf(f);
    expect(listOf(v).list.pages).toBe(14);
    expect(listOf(v).list.page).toBe(0);
    expect(v.focusIdx).toBe(0);

    f = press(f, ch("n"));
    v = viewOf(f);
    expect(listOf(v).list.page).toBe(1);
    expect(v.focusIdx).toBe(10);
    expect(v.tooltip?.name).toBe(powerName(bundle, compendiumEntries("power", bundle)[10]!.id));

    f = press(f, ch("n"));
    v = viewOf(f);
    expect(listOf(v).list.page).toBe(2);
    expect(v.focusIdx).toBe(20);

    f = press(f, ch("b"));
    v = viewOf(f);
    expect(listOf(v).list.page).toBe(1);
    expect(v.focusIdx).toBe(10);

    f = press(f, ch("b"));
    v = viewOf(f);
    expect(listOf(v).list.page).toBe(0);
    expect(v.focusIdx).toBe(0);

    // already on the first page: [b] is a no-op
    expect(mapKey(ch("b"), v)).toBeNull();
    expect(mapKey(ch("p"), v)).toBeNull();
  });

  test("the last page has no next page, and a partially filled last page keeps its first row", () => {
    const entries = compendiumEntries("power", bundle);
    const lastPage = Math.floor((entries.length - 1) / 10);
    let f = bare([{ kind: "compendiumList", category: "power", page: lastPage }]);
    let v = viewOf(f);
    expect(listOf(v).list.page).toBe(lastPage);
    expect(v.focusIdx).toBe(lastPage * 10);
    expect(listOf(v).list.items.length).toBe(entries.length - lastPage * 10);
    expect(mapKey(ch("n"), v)).toBeNull();

    // and stepping back from it returns to the previous page's first row
    f = press(f, ch("b"));
    v = viewOf(f);
    expect(listOf(v).list.page).toBe(lastPage - 1);
    expect(v.focusIdx).toBe((lastPage - 1) * 10);
  });
});

describe("cards: base and upgraded side by side", () => {
  test("Strike shows both printed values and costs", () => {
    const d = detail("red", "STRIKE_RED");
    expect(d.name).toBe("打击");
    expect(d.cost).toBe("1");
    expect(d.type).toBe("攻击 - 基础");
    expect(d.targeted).toBe(true);
    expect(d.rules.join("\n")).toContain("造成 6 点伤害。");
    expect(d.alt?.name).toBe("打击+");
    expect(d.alt?.cost).toBe("1");
    expect(d.alt?.rules.join("\n")).toContain("造成 9 点伤害。");
  });

  test("Spot Weakness is shown as targetable", () => {
    const d = detail("red", "SPOT_WEAKNESS");
    expect(d.name).toBe("观察弱点");
    expect(d.targeted).toBe(true);
  });

  test("Flex shows the temporary Strength loss in both versions", () => {
    const d = detail("red", "FLEX");
    expect(d.name).toBe("活动肌肉");
    expect(d.rules.join("\n")).toContain("获得 2 力量。");
    expect(d.rules.join("\n")).toContain("失去 2 点力量。");
    expect(d.alt?.name).toBe("活动肌肉+");
    expect(d.alt?.rules.join("\n")).toContain("获得 4 力量。");
    expect(d.alt?.rules.join("\n")).toContain("失去 4 点力量。");
  });

  test("Searing Blow upgrades its damage; its upgrade keyword keeps both cards", () => {
    const d = detail("red", "SEARING_BLOW");
    expect(d.cost).toBe("2");
    expect(d.rules.join("\n")).toContain("造成 12 点伤害。");
    expect(d.rules.join("\n")).toContain("可以升级任意次。");
    expect(d.alt?.name).toBe("灼热攻击+");
    expect(d.alt?.rules.join("\n")).toContain("造成 16 点伤害。");
    expect(d.alt?.rules.join("\n")).toContain("可以升级任意次。");
  });

  test("cards without a distinct upgraded state render only one box", () => {
    expect(detail("colorless", "BETA").alt).toBeNull();
    expect(detail("status", "BURN").alt).toBeNull();
    expect(detail("curse", "PAIN").alt).toBeNull();
    expect(detail("red", "CLASH").alt).not.toBeNull();
  });
});

describe("relics, potions and effects use bare, placeholder-preserving text", () => {
  test("a relic and a potion show their Chinese name, kind and effect", () => {
    const relic = detail("relic", "BURNING_BLOOD");
    expect(relic.name).toBe("燃烧之血");
    expect(relic.cost).toBeNull();
    expect(relic.type).toBe("遗物 - 初始");
    expect(relic.rules.join("\n")).toContain("回复 6 点生命");
    expect(relic.alt).toBeNull();

    const potion = detail("potion", "FIRE_POTION");
    expect(potion.name).toBe("火焰药水");
    expect(potion.cost).toBeNull();
    expect(potion.type).toBe("药水 - 普通");
    expect(potion.rules.join("\n")).toContain("20 点伤害");
    expect(potion.alt).toBeNull();
  });

  test("effects keep X and never carry a live stack or a relic rewrite", () => {
    const vuln = detail("power", "VULNERABLE");
    expect(vuln.name).toBe("易伤");
    expect(vuln.type).toBe("效果 - 减益");
    const text = vuln.rules.join("\n");
    expect(text).toContain("接下来 X 回合内");
    expect(text).toContain("50%");
    expect(text).not.toContain("75%");
    expect(text).not.toContain("纸蛙");
    expect(vuln.keywords.some((k) => k.name.includes("易伤"))).toBe(false);
  });

  test("the agreed effect corrections are in the catalogue", () => {
    expect(detail("power", "A_THOUSAND_CUTS").rules.join("\n")).toContain("每次你使用卡牌时，对所有敌人造成 X 点伤害。");
    expect(detail("power", "A_THOUSAND_CUTS").name).toBe("凌迟");

    const wraith = detail("power", "WRAITH_FORM_POWER");
    expect(wraith.name).toBe("幽魂形态");
    expect(wraith.rules.join("\n")).toBe("在你的回合结束时，失去 X 点敏捷。");
    expect(wraith.rules.join("\n")).not.toContain("回合开始");

    expect(detail("power", "CORPSE_EXPLOSION_POWER").name).toBe("尸爆术");
    expect(detail("power", "CORPSE_EXPLOSION_POWER").rules.join("\n")).toContain("造成等同于最大生命的伤害 X 次");
    expect(detail("power", "NIGHTMARE_POWER").name).toBe("夜魇");
    expect(detail("power", "NIGHTMARE_POWER").rules.join("\n")).toContain("X 个副本");
    expect(detail("power", "STRENGTH_UP").name).toBe("力量提升");
    expect(detail("power", "STRENGTH_UP").rules.join("\n")).toContain("获得 X 点力量");
    expect(detail("power", "GENERIC_STRENGTH_UP").name).toBe("镣铐");
    expect(detail("power", "REGROW").name).toBe("生命链接");
    expect(detail("power", "REGROW").rules.join("\n")).toBe("只要还有其他同伴存活，死亡后会在 2 回合后以 50% 生命值复活。");
    expect(detail("power", "WELL_LAID_PLANS").rules.join("\n")).toBe("在你的回合结束时，保留至多 X 张牌。");
  });
});

describe("the effect catalogue is complete without the engine's hidden markers", () => {
  test("counts cover every printed card, potion, relic and visible effect", () => {
    const counts = Object.fromEntries(COMPENDIUM_CATEGORIES.map((c) => [c.id, compendiumEntries(c.id, bundle).length]));
    expect(counts).toEqual({
      red: 75, green: 75, blue: 75, purple: 75, colorless: 51, status: 5, curse: 14, potion: 42, relic: 181, power: 131,
    });
    expect(bundle.potions.size).toBe(42);
    expect(bundle.relics.size).toBe(181);
    expect(bundle.cards.size).toBe(370);
  });

  test("all 131 visible effects have a Chinese name and non-empty rules", () => {
    const entries = compendiumEntries("power", bundle);
    expect(entries.length).toBe(131);
    for (const e of entries) {
      expect(e.name.length).toBeGreaterThan(0);
      expect(e.name).not.toBe(e.id);
      expect(powerName(bundle, e.id)).toBe(e.name);
      expect(powerText(e.id).trim().length).toBeGreaterThan(0);
    }
  });

  test("the three internal markers stay out of the catalogue but keep fallback text", () => {
    const ids = new Set(compendiumEntries("power", bundle).map((e) => e.id));
    for (const id of ["HEAL_FOR_UNBLOCKED_DAMAGE", "PLATED_ARMOR_BREAK_STUN", "AWAKENED_REBIRTH"]) {
      expect(bundle.powers.get(id)?.hidden).toBe(true);
      expect(ids.has(id)).toBe(false);
      expect(powerText(id).trim().length).toBeGreaterThan(0);
    }
  });

  test("the older hidden powers remain hidden", () => {
    const ids = new Set(compendiumEntries("power", bundle).map((e) => e.id));
    for (const id of ["BLOOD_FOR_BLOOD", "NORMALITY", "PAIN", "MASTERFUL_STAB", "CHANNEL_TALLY", "CLAW_BUFF", "MANTRA_GAINED"]) {
      expect(ids.has(id)).toBe(false);
    }
  });
});
