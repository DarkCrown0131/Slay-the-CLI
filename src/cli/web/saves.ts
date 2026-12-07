// Browser persistence: the SaveIo shape backed by localStorage, so a player's
// run never leaves the machine. Storage keys mirror the file backend one for
// one, which is what makes export and import a straight JSON handoff with the
// CLI's save.json.

import type { SaveIo, Prefs } from "../io/saves";
import type { GameState } from "../../engine/game";
import { clampAscension, isCharacterId, validateSavedRun } from "../text/runlogic";

const SAVE_KEY = "slay-the-cli:save";
const BACKUP_KEY = "slay-the-cli:save.bak";
const PREFS_KEY = "slay-the-cli:prefs";

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readJson(key: string): unknown {
  const raw = readRaw(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked: the game keeps playing, just unsaved
  }
}

/** Copy the current save into the backup slot before it is replaced. */
function keepBackup(): void {
  const previous = readRaw(SAVE_KEY);
  if (previous === null) return;
  try {
    localStorage.setItem(BACKUP_KEY, previous);
  } catch {
    /* ignore */
  }
}

export function makeWebSaveIo(): SaveIo {
  return {
    dir: "localStorage",
    readSave(): GameState | null {
      const main = validateSavedRun(readJson(SAVE_KEY));
      if (main) return main;
      return validateSavedRun(readJson(BACKUP_KEY));
    },
    writeSave(g: GameState): void {
      keepBackup();
      writeJson(SAVE_KEY, g);
    },
    deleteSave(): void {
      try {
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem(BACKUP_KEY);
      } catch {
        /* ignore */
      }
    },
    readPrefs(): Prefs {
      const raw = readJson(PREFS_KEY);
      if (typeof raw !== "object" || raw === null) return {};
      const p = raw as Record<string, unknown>;
      const out: Prefs = {};
      if (typeof p.seed === "string" && p.seed.trim().length > 0) out.seed = p.seed;
      if (isCharacterId(p.character)) out.character = p.character;
      if (p.ascension !== undefined) out.ascension = clampAscension(p.ascension);
      if (typeof p.color === "boolean") out.color = p.color;
      if (typeof p.vimKeys === "boolean") out.vimKeys = p.vimKeys;
      // the page theme is a preference too: without it the browser build
      // forgot the player's pick on every reload
      if (p.theme === "light" || p.theme === "dark") out.theme = p.theme;
      return out;
    },
    writePrefs(p: Prefs): void {
      writeJson(PREFS_KEY, p);
    },
  };
}

/** The save exactly as the CLI would write it to save.json, or null. */
export function exportSaveText(): string | null {
  return readRaw(SAVE_KEY);
}

/** Validate and adopt a save file; true when it was accepted. */
export function importSaveText(text: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return false;
  }
  const game = validateSavedRun(parsed);
  if (!game) return false;
  keepBackup();
  writeJson(SAVE_KEY, game);
  return true;
}
