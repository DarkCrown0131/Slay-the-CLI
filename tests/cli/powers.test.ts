// [s] status viewer: the three-layer overlay stack (actors -> one actor's
// status effects -> one effect's live rules) plus the dynamic relic modifiers
// that make the innermost text depend on stacks and relics.

import { test, expect, describe } from "bun:test";
import type { Key } from "../../src/cli/term/keys";
import { mapKey } from "../../src/cli/input/keymap";
import { buildView } from "../../src/cli/state/view";
import { applyUiAction } from "../../src/cli/state/uiState";
import { bundle, fxCombat, fxPowerDetail, fxPowerList, type Fixture } from "./fixtures";

const ch = (c: string): Key => ({ kind: "char", ch: c });
const ESC: Key = { kind: "esc" };
const ENTER: Key = { kind: "enter" };
const DOWN: Key = { kind: "down" };

/** Press one key against the live view and apply the resulting UI action. */
function press(f: Fixture, key: Key): Fixture {
  const v = buildView(f.game, f.ui, bundle);
  const a = mapKey(key, v);
  if (a?.kind !== "ui") throw new Error(`expected a ui action, got ${JSON.stringify(a)}`);
  return { game: f.game, ui: applyUiAction(f.ui, a.act) };
}

function viewOf(f: Fixture) {
  return buildView(f.game, f.ui, bundle);
}

function detailOf(f: Fixture) {
  const v = viewOf(f);
  if (v.overlay?.kind !== "powerDetail") throw new Error(`expected powerDetail, got ${JSON.stringify(v.overlay?.kind)}`);
  return v.overlay;
}

function listOf(f: Fixture) {
  const v = viewOf(f);
  if (v.overlay?.kind !== "list") throw new Error(`expected a list overlay, got ${JSON.stringify(v.overlay?.kind)}`);
  return v.overlay;
}

describe("[s] opens the status viewer in combat", () => {
  test("s opens the actor layer; it is not bound outside combat", () => {
    const f = fxCombat();
    const v = viewOf(f);
    expect(v.mode).toBe("combat");
    expect(v.hint).toContain("[s] 状态");
    expect(mapKey(ch("s"), v)).toEqual({ kind: "ui", act: { type: "openOverlay", overlay: { kind: "powers", page: 0 } } });
    // the menu uses s for seed entry, so the combat binding is combat-only
    const menuUi = { ...f.ui, overlays: [] as Fixture["ui"]["overlays"] };
    expect(mapKey(ch("s"), viewOf({ game: null, ui: menuUi }))).toEqual({ kind: "ui", act: { type: "seedEditStart" } });
  });

  test("actor layer lists the player and every living enemy, numbered", () => {
    let f = press(fxCombat(), ch("s"));
    const o = listOf(f);
    expect(o.id).toBe("powers");
    expect(o.title).toContain("状态效果 - 选择对象");
    const labels = o.list.items.map((it) => it.label);
    expect(labels[0]).toBe("玩家 - 铁甲战士");
    expect(labels.some((l) => /^敌人 \[1\] /.test(l))).toBe(true);
    expect(o.list.items[0]!.sub).toContain("状态 0 项");
    expect(o.list.items[1]!.sub).toContain("格挡");
    expect(o.list.items[1]!.sub).toMatch(/状态 \d+ 项/);
    expect(viewOf(f).hint).toContain("[1-0] 选择对象");
    // digits select directly; the selected row's action is the next layer
    f = press(f, ch("2"));
    const list = listOf(f);
    if (list.id !== "powerList") throw new Error(`expected powerList, got ${list.id}`);
    expect(list.title).toMatch(/^状态效果 - 敌人 \[1\] /);
  });

  test("a status the actor does not have renders the honest placeholder", () => {
    const f = fxPowerList();
    const g = structuredClone(f.game!);
    const ui = {
      ...f.ui,
      overlays: [...f.ui.overlays, { kind: "powerDetail" as const, actor: { of: "enemy" as const, idx: 99 }, powerId: "VULNERABLE" }],
    };
    const d = detailOf({ game: g, ui });
    expect(d.type).toBe("已消失");
    expect(d.rules.join("")).toContain("已经不在");
  });
});

describe("drill down and climb back out", () => {
  test("Enter on the focused status opens the detail; Esc pops one layer per press", () => {
    let f = press(fxCombat(), ch("s"));
    f = press(f, ch("1")); // the player
    let list = listOf(f);
    if (list.id !== "powerList") throw new Error(`expected powerList, got ${list.id}`);
    expect(list.title).toContain("状态效果 - 玩家 - 铁甲战士");
    expect(list.list.items.map((it) => it.label)).toEqual(["(没有状态效果)"]);

    // with real status effects (fixture: Weak 2 + Vulnerable 2 + Poison 6)
    const enemy = fxPowerList();
    let v = viewOf(enemy);
    if (v.overlay?.kind !== "list") throw new Error("expected list");
    const labels = v.overlay.list.items.map((it) => it.label);
    expect(labels[0]).toBe("虚弱  (2)  [减益]");
    expect(labels[1]).toBe("易伤  (2)  [减益]");
    expect(labels[2]).toBe("中毒  (6)  [减益]");
    f = { game: enemy.game, ui: { ...enemy.ui, focus: null } };
    f = press(f, DOWN); // focus moves onto the first status
    v = viewOf(f);
    expect(v.focusIdx).toBe(0);
    expect(v.tooltip?.name).toBe("虚弱");
    f = press(f, ENTER);
    const d = detailOf(f);
    expect(d.name).toBe("虚弱");
    expect(d.type).toBe("减益 - 2 层");
    expect(d.rules.join("")).toContain("攻击造成的伤害减少 25%");

    // Esc: detail -> the enemy's status list
    f = press(f, ESC);
    v = viewOf(f);
    expect(v.overlay?.kind).toBe("list");
    if (v.overlay?.kind === "list") expect(v.overlay.id).toBe("powerList");
    // Esc: the status list -> the actor layer
    f = press(f, ESC);
    expect(listOf(f).id).toBe("powers");
    // Esc: the actor layer closes; back to combat
    f = press(f, ESC);
    v = viewOf(f);
    expect(v.overlay).toBeNull();
    expect(v.mode).toBe("combat");
  });

  test("the powerDetail layer swallows other keys and only reacts to Esc", () => {
    const f = fxPowerDetail();
    const v = viewOf(f);
    expect(v.mode).toBe("overlay");
    expect(mapKey(ch("1"), v)).toBeNull();
    expect(mapKey(ch("n"), v)).toBeNull();
    expect(mapKey(ENTER, v)).toBeNull();
    expect(mapKey(ESC, v)).toEqual({ kind: "ui", act: { type: "closeOverlay" } });
  });
});

describe("live rule text", () => {
  test("Vulnerable shows the stack-agnostic percentage and Paper Phrog lifts it to 75%", () => {
    const f = fxPowerDetail();
    const d = detailOf(f);
    expect(d.name).toBe("易伤");
    expect(d.type).toBe("减益 - 2 层");
    const text = d.rules.join("\n");
    expect(text).toContain("受到的伤害增加 75%");
    expect(text).toContain("纸蛙");
    expect(text).toContain("1.75 倍");

    // without the relic the same status reads the base 50%
    const g = structuredClone(f.game!);
    g.run.relics = g.run.relics.filter((r) => r.defId !== "PAPER_PHROG");
    const plain = detailOf({ game: g, ui: f.ui });
    expect(plain.rules.join("\n")).toContain("受到的伤害增加 50%");
    expect(plain.rules.join("\n")).not.toContain("纸蛙");
  });

  test("Odd Mushroom softens the player's own Vulnerable to 25%", () => {
    const f = fxPowerDetail();
    const g = structuredClone(f.game!);
    g.run.relics = [{ defId: "ODD_MUSHROOM", counter: 0 }];
    g.combat!.player.powers = [{ id: "VULNERABLE", amount: 2, justApplied: false, data: null }];
    const player = structuredClone(f.ui);
    player.overlays = [
      { kind: "powerList", actor: { of: "player" }, page: 0 },
      { kind: "powerDetail", actor: { of: "player" }, powerId: "VULNERABLE" },
    ];
    const d = detailOf({ game: g, ui: player });
    const text = d.rules.join("\n");
    expect(text).toContain("受到的伤害增加 25%");
    expect(text).toContain("奇怪蘑菇");
    expect(text).toContain("1.25 倍");
  });

  test("Paper Krane raises the Weak penalty on enemies to 40%", () => {
    const f = fxPowerDetail();
    const g = structuredClone(f.game!);
    g.run.relics = [{ defId: "PAPER_KRANE", counter: 0 }];
    const ui = structuredClone(f.ui);
    const actor = { of: "enemy" as const, idx: g.combat!.monsters[0]!.idx };
    ui.overlays = [{ kind: "powerDetail", actor, powerId: "WEAK" }];
    const d = detailOf({ game: g, ui });
    const text = d.rules.join("\n");
    expect(text).toContain("攻击造成的伤害减少 40%");
    expect(text).toContain("纸鹤");
    expect(text).toContain("0.6 倍");

    // the relic only changes enemies that are Weak, not a Weak player
    g.combat!.player.powers = [{ id: "WEAK", amount: 2, justApplied: false, data: null }];
    ui.overlays = [{ kind: "powerDetail", actor: { of: "player" }, powerId: "WEAK" }];
    const own = detailOf({ game: g, ui });
    expect(own.rules.join("\n")).toContain("攻击造成的伤害减少 25%");
    expect(own.rules.join("\n")).not.toContain("纸鹤");
  });

  test("hidden statuses stay out of the list and the detail reports them gone", () => {
    const f = fxPowerList();
    const g = structuredClone(f.game!);
    g.combat!.monsters[0]!.powers = [{ id: "NORMALITY", amount: 1, justApplied: false, data: null }];
    const list = listOf({ game: g, ui: f.ui });
    if (list.id !== "powerList") throw new Error("expected powerList");
    expect(list.list.items.map((it) => it.label)).toEqual(["(没有状态效果)"]);
    const ui = {
      ...f.ui,
      overlays: [...f.ui.overlays, { kind: "powerDetail" as const, actor: { of: "enemy" as const, idx: g.combat!.monsters[0]!.idx }, powerId: "NORMALITY" }],
    };
    expect(detailOf({ game: g, ui }).type).toBe("已消失");
  });

  test("the three internal engine markers never surface as status chips or list rows", () => {
    const markers = ["HEAL_FOR_UNBLOCKED_DAMAGE", "PLATED_ARMOR_BREAK_STUN", "AWAKENED_REBIRTH"];
    const f = fxPowerList();
    const g = structuredClone(f.game!);
    for (const id of markers) expect(bundle.powers.get(id)?.hidden).toBe(true);
    g.combat!.monsters[0]!.powers = [...markers.map((id) => ({ id, amount: 1, justApplied: false, data: null })), { id: "VULNERABLE", amount: 2, justApplied: false, data: null }];
    g.combat!.player.powers = markers.map((id) => ({ id, amount: 1, justApplied: false, data: null }));
    const ui = {
      ...f.ui,
      overlays: [{ kind: "powerList" as const, actor: { of: "enemy" as const, idx: g.combat!.monsters[0]!.idx }, page: 0 }],
    };
    const list = listOf({ game: g, ui });
    if (list.id !== "powerList") throw new Error("expected powerList");
    expect(list.list.items.map((it) => it.label)).toEqual(["易伤  (2)  [减益]"]);
    // The plain combat frame, without the viewer overlay, carries the chips.
    const frame = viewOf({ game: g, ui: { ...ui, overlays: [] } });
    if (frame.screen.kind !== "combat") throw new Error(`expected combat screen, got ${frame.screen.kind}`);
    expect(frame.screen.you.powers.map((p) => p.name)).toEqual([]);
    expect(frame.screen.enemies[0]!.powers.map((p) => p.name)).toEqual(["易伤"]);
  });
});
