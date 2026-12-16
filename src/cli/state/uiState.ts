// UI-only state (never serialized into the run save) + the pure reducer over
// UiAction. The app owns one UiState next to the GameState; buildView folds
// both into the render-ready View.

import type { UICharacterId } from "../text/runlogic";
import { clampAscension, MAX_ASCENSION, isCharacterId, CHARACTER_IDS } from "../text/runlogic";
import type { PureUiAction } from "../input/actions";
import type { GameEvent } from "../../engine/game";
import type { ContentBundle } from "../../engine/content/defs";
import { formatEvent } from "../text/logfmt";
import type { CompendiumCategoryId } from "../text/compendium";

export type PileName = "draw" | "discard" | "exhaust";
export type DeckOverlayMode = "view" | "smith" | "remove";

/** A collection of inspectable things (cards, relics, potions), named rather
 *  than captured: buildView resolves it against the live game state every
 *  frame, so an inspect overlay can never hold a stale item. */
export type InspectSource =
  | { of: "hand" }
  | { of: "deck" }
  | { of: "pile"; pile: PileName }
  | { of: "relics" }
  | { of: "potions" }
  | { of: "reward" }
  | { of: "shop" }
  | { of: "choice" };

export type Overlay =
  | { kind: "deck"; mode: DeckOverlayMode; page: number }
  | { kind: "relics"; page: number }
  | { kind: "pile"; pile: PileName; page: number }
  | { kind: "potions" }
  | { kind: "potionMenu"; slot: number }
  /** the status-effect browser: [powers] picks who, [powerList] picks one
   *  effect on them, [powerDetail] reads it against the live combat state */
  | { kind: "powers"; page: number }
  | { kind: "powerList"; actor: PowerActor; page: number }
  | { kind: "powerDetail"; actor: PowerActor; powerId: string }
  /** index is a position within the source, in the order the source lists it */
  | { kind: "inspect"; source: InspectSource; index: number }
  | { kind: "log" }
  /** the act map as a read-only overlay (no travel) */
  | { kind: "map" }
  | { kind: "settings" }
  /** the main-menu compendium: categories -> entries -> one entry's details.
   *  Each layer is its own overlay, so Esc simply pops back to the one below. */
  | { kind: "compendium" }
  /** `from` is the root category row to return the cursor to */
  | { kind: "compendiumList"; category: CompendiumCategoryId; page: number; from?: number }
  /** `index` is the entry's position in its category list, restored on Esc */
  | { kind: "compendiumDetail"; category: CompendiumCategoryId; entryId: string; index?: number }
  | { kind: "confirmQuit" };

/** A combatant named rather than captured, like InspectSource: the viewer
 *  always reads the combat state of the frame it is drawn in. */
export type PowerActor = { of: "player" } | { of: "enemy"; idx: number };

export type Targeting =
  | { kind: "card"; handIdx: number }
  | { kind: "potion"; slot: number };

export const LOG_LIMIT = 200;

/** One log line, stamped with the combat it belongs to: era 0 is everything
 *  before the first fight, and every combatStarted bumps it. The UI reads it to
 *  keep the fight you are in separate from the ones behind you. */
export interface LogLine {
  text: string;
  era: number;
}

export interface UiState {
  screen: "menu" | "run";
  // menu selections (persisted in prefs.json by the app)
  seed: string;
  character: UICharacterId;
  ascension: number;
  /** seed text-entry buffer; null = not editing */
  seedEdit: { value: string } | null;
  /** menu "continue" line, refreshed by the app from the save file */
  menuSave: { desc: string } | null;
  /** how far behind origin/main the checkout is, from the startup update check
   *  (io/update.ts). null when repo-less, offline, or opted out. */
  update: { behind: number } | null;
  /** hjkl move the cursor instead of typing (persisted in prefs.json). Off by
   *  default; the settings overlay flips it. */
  vimKeys: boolean;
  /** page palette (persisted in prefs.json). White page by default. */
  theme: "light" | "dark";
  // run-screen UI
  overlays: Overlay[];
  targeting: Targeting | null;
  /** read-only hover focus for the bottom info panel: which focusable the
   *  tooltip describes. Scoped by view mode so a stale index from another
   *  screen never leaks (buildView ignores mismatched scopes and clamps). */
  focus: { scope: string; idx: number } | null;
  choiceSel: number[];
  /** pagination for the active screen list (shop/event/rewards...) */
  page: number;
  /** pagination for a pending-choice picker */
  choicePage: number;
  /** map viewport offset in node rows, relative to the auto-follow anchor */
  mapScroll: number;
  /** rolling formatted engine-event log (ring of LOG_LIMIT) */
  log: LogLine[];
  /** current combat counter; log lines are stamped with it */
  logEra: number;
  toast: string | null;
  /** treasure-room open result (display only) */
  lastLoot: string | null;
}

export function initialUiState(opts: {
  seed?: string;
  character?: UICharacterId;
  ascension?: number;
  update?: { behind: number } | null;
  vimKeys?: boolean;
  theme?: "light" | "dark";
} = {}): UiState {
  return {
    screen: "menu",
    seed: opts.seed ?? "SPIRE",
    character: opts.character ?? "IRONCLAD",
    ascension: clampAscension(opts.ascension ?? 0),
    seedEdit: null,
    menuSave: null,
    update: opts.update ?? null,
    vimKeys: opts.vimKeys ?? false,
    theme: opts.theme ?? "light",
    overlays: [],
    targeting: null,
    focus: null,
    choiceSel: [],
    page: 0,
    choicePage: 0,
    mapScroll: 0,
    log: [],
    logEra: 0,
    toast: null,
    lastLoot: null,
  };
}

/** Clear the transient run-screen UI (on new run / continue / back to menu). */
export function resetRunUi(ui: UiState): UiState {
  return {
    ...ui,
    overlays: [],
    targeting: null,
    focus: null,
    choiceSel: [],
    page: 0,
    choicePage: 0,
    mapScroll: 0,
    toast: null,
    lastLoot: null,
    seedEdit: null,
  };
}

/** Append already-formatted lines to the current era (synthetic UI notes). */
export function pushLogLines(ui: UiState, lines: string[]): UiState {
  if (lines.length === 0) return ui;
  const log = [...ui.log, ...lines.map((text) => ({ text, era: ui.logEra }))];
  if (log.length > LOG_LIMIT) log.splice(0, log.length - LOG_LIMIT);
  return { ...ui, log };
}

/** Power events about engine bookkeeping (Channel Tally and friends) are noise. */
const POWER_EVENTS = new Set(["powerApplied", "powerRemoved", "powerVetoed", "artifactNegated"]);

function isHiddenPowerEvent(ev: GameEvent, bundle: ContentBundle): boolean {
  if (!POWER_EVENTS.has(ev.event)) return false;
  const p = ev.payload as { powerId?: unknown } | null | undefined;
  const id = typeof p?.powerId === "string" ? p.powerId : null;
  return id !== null && bundle.powers.get(id)?.hidden === true;
}

/** Format and append an engine event batch. The era bump lives here so every
 *  caller (app, fixtures, tests) splits combats the same way. `names` is the
 *  monster roster by slot, so the log can say "Spike Slime (S)" not "Enemy 1". */
export function pushLog(
  ui: UiState,
  events: GameEvent[],
  bundle: ContentBundle,
  names: readonly string[] = [],
): UiState {
  let next = ui;
  for (const ev of events) {
    if (ev.event === "combatStarted") next = { ...next, logEra: next.logEra + 1 };
    if (isHiddenPowerEvent(ev, bundle)) continue;
    next = pushLogLines(next, [formatEvent(ev, bundle, names)]);
  }
  return next;
}

/** Index of the first line of the current era (where the log overlay stops
 *  dimming). log.length when the current era has no lines yet. */
export function currentEraStart(ui: UiState): number {
  let i = ui.log.length;
  while (i > 0 && ui.log[i - 1]!.era === ui.logEra) i--;
  return i;
}

/** Pure reducer over the UI-only actions (engine commands and app-effectful
 *  actions are handled by app.ts). */
export function applyUiAction(ui: UiState, act: PureUiAction): UiState {
  switch (act.type) {
    case "openOverlay":
      return { ...ui, overlays: [...ui.overlays, act.overlay], targeting: null, focus: null };
    case "closeOverlay": {
      const closing = ui.overlays[ui.overlays.length - 1];
      const rest = ui.overlays.slice(0, -1);
      // Leaving the compendium returns the menu cursor to the row that opened
      // it, so the next Enter re-opens the book instead of starting a run.
      if (ui.screen === "menu" && closing) {
        if (closing.kind === "compendium") {
          return {
            ...ui,
            overlays: rest,
            focus: { scope: "menu", idx: menuCompendiumIdx(ui.menuSave !== null) },
          };
        }
        // Stepping out of an entry returns to the row and page it was read
        // from; stepping out of a category returns to that category's row.
        if (closing.kind === "compendiumDetail" && closing.index !== undefined) {
          return { ...ui, overlays: rest, focus: { scope: "overlay", idx: closing.index } };
        }
        if (closing.kind === "compendiumList") {
          return { ...ui, overlays: rest, focus: { scope: "overlay", idx: closing.from ?? 0 } };
        }
      }
      return { ...ui, overlays: rest, focus: null };
    }
    case "closeAllOverlays":
      return { ...ui, overlays: [], focus: null };
    case "page": {
      // pages the top overlay's list when one is open, else the screen list
      const top = ui.overlays[ui.overlays.length - 1];
      if (top && "page" in top) {
        const overlays = [...ui.overlays];
        overlays[overlays.length - 1] = { ...top, page: Math.max(0, top.page + act.delta) };
        return { ...ui, overlays };
      }
      return { ...ui, page: Math.max(0, ui.page + act.delta) };
    }
    case "choicePage":
      return { ...ui, choicePage: Math.max(0, ui.choicePage + act.delta) };
    case "mapScroll":
      return { ...ui, mapScroll: ui.mapScroll + act.delta };
    case "toggleChoice": {
      const at = ui.choiceSel.indexOf(act.i);
      if (at >= 0) return { ...ui, choiceSel: ui.choiceSel.filter((v) => v !== act.i) };
      if (ui.choiceSel.length >= act.max) {
        if (act.max === 1) return { ...ui, choiceSel: [act.i] };
        return { ...ui, toast: `Select at most ${act.max}` };
      }
      return { ...ui, choiceSel: [...ui.choiceSel, act.i] };
    }
    case "setTargeting":
      // entering targeting auto-focuses the first candidate target
      return {
        ...ui,
        targeting: act.targeting,
        overlays: act.targeting ? [] : ui.overlays,
        focus: act.targeting ? { scope: "targeting", idx: 0 } : null,
      };
    case "focusSet": {
      const next = { ...ui, focus: { scope: act.scope, idx: Math.max(0, act.idx) } };
      // on the menu, the cursor IS the character selection: pointing at a
      // hero row selects that hero (one unified highlight)
      if (act.scope === "menu" && act.idx < CHARACTER_IDS.length) {
        next.character = CHARACTER_IDS[act.idx]!;
      }
      return next;
    }
    case "focusClear":
      return { ...ui, focus: null };
    case "inspectMove": {
      const top = ui.overlays[ui.overlays.length - 1];
      if (!top || top.kind !== "inspect") return ui;
      const overlays = [...ui.overlays];
      const next = Math.max(0, Math.min(Math.max(0, act.count - 1), top.index + act.delta));
      overlays[overlays.length - 1] = { ...top, index: next };
      return { ...ui, overlays };
    }
    case "compendiumMove": {
      const top = ui.overlays[ui.overlays.length - 1];
      if (!top || top.kind !== "compendiumDetail") return ui;
      const overlays = [...ui.overlays];
      overlays[overlays.length - 1] = { ...top, entryId: act.entryId, index: act.index };
      return { ...ui, overlays };
    }
    case "menuChar":
      return isCharacterId(act.id) ? { ...ui, character: act.id } : ui;
    case "menuAsc":
      return { ...ui, ascension: Math.max(0, Math.min(MAX_ASCENSION, ui.ascension + act.delta)) };
    case "toggleVimKeys":
      return { ...ui, vimKeys: !ui.vimKeys };
    case "toggleTheme":
      return { ...ui, theme: ui.theme === "light" ? "dark" : "light" };
    case "seedEditStart":
      return { ...ui, seedEdit: { value: ui.seed } };
    case "seedEditChar": {
      if (!ui.seedEdit) return ui;
      if (ui.seedEdit.value.length >= 24) return ui;
      const ch = act.ch.toUpperCase();
      if (!/^[A-Z0-9 _-]$/.test(ch)) return ui;
      return { ...ui, seedEdit: { value: ui.seedEdit.value + ch } };
    }
    case "seedEditBackspace":
      return ui.seedEdit ? { ...ui, seedEdit: { value: ui.seedEdit.value.slice(0, -1) } } : ui;
    case "seedEditCommit": {
      if (!ui.seedEdit) return ui;
      const v = ui.seedEdit.value.trim();
      return { ...ui, seed: v.length > 0 ? v : ui.seed, seedEdit: null };
    }
    case "seedEditCancel":
      return { ...ui, seedEdit: null };
    case "toast":
      return { ...ui, toast: act.text };
  }
}

/** Menu cursor index of the compendium row: after the run actions. */
export function menuCompendiumIdx(hasContinue: boolean): number {
  return hasContinue ? 6 : 5;
}
