// Power (buff/debuff) description text from the corpus
// (data/corpus/powers.json), imported at build time (UI-only privilege; the
// engine never touches the corpus). Same markup resolution as cardtext.ts.
// The corpus uses a bare "X" for the stack amount; substitute when asked.

import powersCorpus from "../../../data/corpus/powers.json";
import { zhResolveMarkup } from "./zhtext";

const textById = new Map<string, string>();
for (const p of powersCorpus) {
  if (typeof p.text === "string" && p.text.length > 0 && !textById.has(p.id)) {
    textById.set(p.id, p.text);
  }
}

// Engine-side ids whose behaviour is described by a corpus power under
// another name. The corpus keeps the player-facing power; the engine splits
// the same mechanic into its own bookkeeping id.
const CORPUS_ID: Record<string, string> = {
  A_THOUSAND_CUTS: "THOUSAND_CUTS",
  WRAITH_FORM_POWER: "WRAITH_FORM",
  CORPSE_EXPLOSION_POWER: "CORPSE_EXPLOSION",
  NIGHTMARE_POWER: "NIGHTMARE",
  STRENGTH_UP: "GENERIC_STRENGTH_UP",
  REGROW: "LIFE_LINK",
};

// Text for powers that have no corpus entry. Three are engine bookkeeping and
// hidden from every list; the rest state the behaviour the engine actually
// implements (Wraith Form ticks down at end of turn, not start).
const ENGINE_TEXT: Record<string, string> = {
  HEAL_FOR_UNBLOCKED_DAMAGE: "每造成一次未被格挡的攻击伤害，回复等量生命。",
  PLATED_ARMOR_BREAK_STUN: "多层护甲被攻击打破时，使敌人眩晕。",
  AWAKENED_REBIRTH: "死亡后经过一段延迟重生。",
  WRAITH_FORM_POWER: "At the end of your turn, lose X $Dexterity.",
  WELL_LAID_PLANS: "At the end of your turn, $Retain up to X cards.",
  REGROW: "只要还有其他同伴存活，死亡后会在 2 回合后以 50% 生命值复活。",
};

// Strength Up repeats a flat amount every turn; the corpus template omits the
// stack amount, so pin it to the engine's wording with X.
const PLAYER_TEXT: Record<string, string> = {
  STRENGTH_UP: "At the end of its turn, gains X $Strength.",
};

// Duplication has a singular line for one charge and a counted line for two or
// more (Sacred Bark). The generic compendium view keeps the X template.
const AMOUNT_TEXT: Record<string, (amount: number) => string> = {
  DUPLICATION: (amount) =>
    amount === 1 ? "本回合你的下一张牌被打出两次。" : `本回合你的下 ${amount} 张牌被打出两次。`,
};

/** Raw markup for a power id, checking engine-owned wording before aliases. */
function rawText(defId: string): string {
  return PLAYER_TEXT[defId] ?? ENGINE_TEXT[defId] ?? textById.get(CORPUS_ID[defId] ?? defId) ?? "";
}

/** Display description for a power def ("" if unknown id). When `amount` is
 *  given, the corpus's standalone X placeholder becomes that number. */
export function powerText(defId: string, amount?: number): string {
  if (amount !== undefined) {
    const specific = AMOUNT_TEXT[defId];
    if (specific) return specific(amount);
  }
  const raw = rawText(defId);
  if (raw.length === 0) return "";
  let s = zhResolveMarkup(raw, false);
  if (amount !== undefined) s = s.replace(/\bX\b/g, String(amount));
  return s;
}

/** Raw corpus markup for a power ("" if unknown id): what the keyword
 *  glossary scans for its $Tokens. */
export function powerRawText(defId: string): string {
  return rawText(defId);
}
