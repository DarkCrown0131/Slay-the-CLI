// Card details stay available while a choice is pending. Some effects ask
// through a card-list request; potions and Discovery ask through a generic
// option list, which only became inspectable once the engine carried the card
// behind each option.

import { describe, expect, test } from "bun:test";
import { advance, createRun, type GameState } from "../../src/engine/game";
import { buildView } from "../../src/cli/state/view";
import { applyUiAction, initialUiState, type UiState } from "../../src/cli/state/uiState";
import { mapKey } from "../../src/cli/input/keymap";
import type { KeyAction } from "../../src/cli/input/actions";
import type { Key } from "../../src/cli/term/keys";
import { cardName, relicName } from "../../src/cli/text/runlogic";
import { bundle, fxCombat } from "./fixtures";
import { makeTestCtx } from "../run/runCtx";

const ch = (c: string): Key => ({ kind: "char", ch: c });
const ENTER: Key = { kind: "enter" };
const ESC: Key = { kind: "esc" };

function runUi(): UiState {
  return { ...initialUiState({ seed: "SPIRE" }), screen: "run" };
}

function enterEvent(id: string, extraRelics: string[] = []): GameState {
  const s = createRun({ seed: "SPIRE", bundle, character: "IRONCLAD", ascension: 0 });
  for (const defId of extraRelics) s.run.relics.push({ defId: defId as (typeof s.run.relics)[number]["defId"], counter: 0 });
  s.run.room = { kind: "event", eventId: id };
  const { ctx, saveRng } = makeTestCtx(s, bundle);
  bundle.events.get(id)!.onEnter?.(ctx);
  saveRng();
  return s;
}

function usePotion(defId: string): GameState {
  const f = fxCombat();
  const g = structuredClone(f.game!);
  g.run.potions[0] = defId as (typeof g.run.potions)[number];
  return advance(g, { cmd: "usePotion", slot: 0 }, bundle);
}

function uiAction(action: KeyAction | null): Extract<KeyAction, { kind: "ui" }> {
  if (!action || action.kind !== "ui") throw new Error(`expected a UI action, got ${JSON.stringify(action)}`);
  return action;
}

describe("event text and choice titles", () => {
  test("The Library asks for a card without showing an event: id or English card names", () => {
    let s = enterEvent("THE_LIBRARY");
    s = advance(s, { cmd: "eventOption", i: 0 }, bundle);
    const req = s.pending?.request;
    if (req?.kind !== "option") throw new Error("expected the Library card option");
    let ui = runUi();
    let v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "choice") throw new Error("expected a choice overlay");
    expect(v.overlay.title).toBe("大图书馆");
    expect(v.overlay.title).not.toContain("event:");
    expect(v.overlay.title).not.toBe("Library");
    expect(req.cardIds?.length).toBe(20);
    expect(v.overlay.list.items.map((it) => it.label)).toEqual(req.cardIds!.slice(0, 10).map((id) => cardName(bundle, id!)));
    expect(v.overlay.list.items.map((it) => it.label)).toContain("交锋");
    // The list pages in tens, and every page is localized.
    ui = applyUiAction(ui, uiAction(mapKey(ch("n"), v)).act);
    v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "choice") throw new Error("expected the second page");
    expect(v.overlay.list.items.map((it) => it.label)).toEqual(req.cardIds!.slice(10).map((id) => cardName(bundle, id!)));
    ui = applyUiAction(ui, uiAction(mapKey(ch("b"), v)).act);
    v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "choice") throw new Error("expected the first page again");
    expect(v.inspect).toEqual({ source: { of: "choice" }, index: 0 });

    const opened = uiAction(mapKey(ch("i"), v));
    expect(opened.act).toEqual({ type: "openOverlay", overlay: { kind: "inspect", source: { of: "choice" }, index: 0 } });
    const vOpen = buildView(s, applyUiAction(ui, opened.act), bundle);
    if (vOpen.overlay?.kind !== "inspect") throw new Error("expected the inspector");
    expect(vOpen.overlay.name).toBe(cardName(bundle, req.cardIds![0]!));
    expect(vOpen.overlay.count).toBe(20);
  });

  test("Falling event prose uses the Chinese names for the cards it mentions", () => {
    const s = enterEvent("FALLING");
    const v = buildView(s, runUi(), bundle);
    if (v.screen.kind !== "event") throw new Error("expected an event screen");
    const text = [v.screen.title, ...v.screen.intro, ...v.screen.list.items.map((it) => it.label)].join("\n");
    expect(v.screen.title).toBe("坠落");
    expect(text).toContain("防御");
    expect(text).toContain("打击");
    expect(text).not.toMatch(/[A-Za-z]/);
  });

  test("N'loth's offers use Chinese relic names", () => {
    const s = enterEvent("NLOTH", ["ANCHOR"]);
    const v = buildView(s, runUi(), bundle);
    if (v.screen.kind !== "event") throw new Error("expected an event screen");
    const options = v.screen.list.items.map((it) => it.label);
    const text = [v.screen.title, ...v.screen.intro, ...options].join("\n");
    const anchor = relicName(bundle, "ANCHOR");
    expect(text).toContain("燃烧之血");
    expect(text).toContain(anchor);
    expect(text).not.toContain("Burning Blood");
    expect(text).not.toContain("Anchor");
    expect(text).not.toContain("Nloth's Gift");
    expect(options.filter((label) => label.includes("恩洛斯的礼物")).length).toBe(2);
  });

  test("an option without cards keeps its plain title and offers no inspector", () => {
    const s = usePotion("STANCE_POTION");
    const req = s.pending?.request;
    if (req?.kind !== "option") throw new Error("expected the stance choice");
    expect(req.cardIds).toBeUndefined();
    const ui = runUi();
    const v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "choice") throw new Error("expected a choice overlay");
    expect(v.overlay.title).toBe("姿态药水");
    expect(v.overlay.list.items.map((it) => it.label)).toEqual(["平静", "愤怒"]);
    expect(v.inspect).toBeNull();
    expect(v.hint).not.toContain("[i]");
    expect(mapKey(ch("i"), v)).toBeNull();
  });
});

describe("[i] card details from a pending choice", () => {
  test("Attack Potion offers all three cards; arrows move between them without choosing one", () => {
    let s = usePotion("ATTACK_POTION");
    const req = s.pending?.request;
    if (req?.kind !== "option") throw new Error("expected the Attack Potion choice");
    const ids = req.cardIds;
    expect(ids?.length).toBe(3);
    expect(ids).toEqual([...ids!]);
    expect(ids!.every((id) => id !== null && bundle.cards.has(id))).toBe(true);

    let ui = runUi();
    let v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "choice") throw new Error("expected a choice overlay");
    expect(v.mode).toBe("choice");
    expect(v.overlay.title).toBe("攻击药水");
    expect(v.hint).toContain("[i] 查看");
    expect(v.inspect).toEqual({ source: { of: "choice" }, index: 0 });

    const opened = uiAction(mapKey(ch("i"), v));
    ui = applyUiAction(ui, opened.act);
    v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "inspect") throw new Error("expected the inspector");
    expect(v.overlay.count).toBe(3);
    expect(v.overlay.name).toBe(cardName(bundle, ids![0]!));
    expect(v.hint).toContain("[上/下/左/右] 切换");
    expect(v.hint).toContain("[Esc] 关闭");

    // right and down move forward; left and up move back. The list clamps at
    // each end, and the pending choice is untouched while reading.
    const moves: [Key, number, number][] = [
      [{ kind: "right" }, 1, 1],
      [{ kind: "down" }, 1, 2],
      [{ kind: "left" }, -1, 1],
      [{ kind: "up" }, -1, 0],
      [{ kind: "up" }, -1, 0],
      [{ kind: "down" }, 1, 1],
    ];
    for (const [key, delta, want] of moves) {
      const act = mapKey(key, v);
      expect(act).toEqual({ kind: "ui", act: { type: "inspectMove", delta, count: 3 } });
      ui = applyUiAction(ui, uiAction(act).act);
      v = buildView(s, ui, bundle);
      if (v.overlay?.kind !== "inspect") throw new Error("expected the inspector to stay open");
      expect(v.overlay.index).toBe(want);
      expect(v.overlay.name).toBe(cardName(bundle, ids![want]!));
    }

    // Esc closes the reader and leaves the potion's choice waiting.
    const closed = uiAction(mapKey(ESC, v));
    expect(closed.act).toEqual({ type: "closeOverlay" });
    v = buildView(s, applyUiAction(ui, closed.act), bundle);
    expect(v.mode).toBe("choice");
    expect(v.overlay?.kind).toBe("choice");
    expect(s.pending?.request).toEqual(req);
    expect(mapKey(ENTER, v)).toBeNull();
    const chosen = mapKey(ch("2"), v);
    expect(chosen).toEqual({ kind: "cmd", cmd: { cmd: "choose", indices: [1] } });
  });

  test("Survivor's discard choice lets the player read each hand card before discarding one", () => {
    const f = fxCombat();
    const g = structuredClone(f.game!);
    const c = g.combat!;
    const first = c.player.piles.hand[0]!;
    c.cards[first] = { ...c.cards[first]!, defId: "SURVIVOR" };
    const s = advance(g, { cmd: "playCard", handIdx: 0 }, bundle);
    const req = s.pending?.request;
    if (req?.kind !== "cards") throw new Error("expected Survivor's discard choice");
    expect(req.reason).toBe("Survivor: discard a card");

    let ui = f.ui;
    let v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "choice") throw new Error("expected a choice overlay");
    expect(v.mode).toBe("choice");
    expect(v.hint).toContain("[i] 查看");
    expect(v.inspect).toEqual({ source: { of: "choice" }, index: 0 });

    const opened = uiAction(mapKey(ch("i"), v));
    ui = applyUiAction(ui, opened.act);
    v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "inspect") throw new Error("expected the inspector");
    expect(v.overlay.count).toBe(req.iids.length);
    const cardAt = (at: number) => {
      const card = c.cards[req.iids[at]!]!;
      return cardName(bundle, card.defId, card.upgrades);
    };
    expect(v.overlay.name).toBe(cardAt(0));
    ui = applyUiAction(ui, uiAction(mapKey({ kind: "right" }, v)).act);
    v = buildView(s, ui, bundle);
    if (v.overlay?.kind !== "inspect") throw new Error("expected the inspector");
    expect(v.overlay.name).toBe(cardAt(1));
    expect(v.overlay.index).toBe(1);
    expect(s.pending?.request).toEqual(req);
  });

  test("a non-card row such as Skip has no inspector and does not fall back to another card", () => {
    const g = structuredClone(fxCombat().game!);
    g.pending = {
      request: { kind: "option", options: ["Pummel", "Skip"], reason: "Test choice", cardIds: ["PUMMEL", null] },
      resume: "content:addChosenCardToHand",
      resumeArgs: { defIds: ["PUMMEL"], copies: 1, costZero: true },
    };
    const base = initialUiState({ seed: "SPIRE" });
    // No cursor: reading starts on the first card that is actually present.
    let v = buildView(g, { ...base, screen: "run" }, bundle);
    expect(v.inspect).toEqual({ source: { of: "choice" }, index: 0 });
    // Cursor on Skip: that row has nothing to read, so [i] stays silent even
    // though the same choice also offers a card.
    const onSkip: UiState = { ...base, screen: "run", focus: { scope: "choice", idx: 1 } };
    v = buildView(g, onSkip, bundle);
    expect(v.mode).toBe("choice");
    expect(v.focus?.inspect ?? null).toBeNull();
    expect(v.inspect).toBeNull();
    expect(mapKey(ch("i"), v)).toBeNull();
    expect(v.hint).not.toContain("[i]");
  });
});
