// The compendium: every collectible and every visible power, grouped for
// browsing from the main menu. This module only orders and names entries;
// their rule text is rendered by the view layer from the same corpus-backed
// helpers the live game uses.

import type { ContentBundle } from "../../engine/content/defs";
import { cardName, potionName, powerName, relicName } from "./runlogic";

export type CompendiumCategoryId =
  | "red"
  | "green"
  | "blue"
  | "purple"
  | "colorless"
  | "status"
  | "curse"
  | "potion"
  | "relic"
  | "power";

export interface CompendiumCategory {
  id: CompendiumCategoryId;
  label: string;
  unit: string;
}

/** Root order, exactly as the menu presents it. */
export const COMPENDIUM_CATEGORIES: readonly CompendiumCategory[] = [
  { id: "red", label: "红色牌", unit: "张" },
  { id: "green", label: "绿色牌", unit: "张" },
  { id: "blue", label: "蓝色牌", unit: "张" },
  { id: "purple", label: "紫色牌", unit: "张" },
  { id: "colorless", label: "无色牌", unit: "张" },
  { id: "status", label: "状态牌", unit: "张" },
  { id: "curse", label: "诅咒牌", unit: "张" },
  { id: "potion", label: "药水", unit: "瓶" },
  { id: "relic", label: "遗物", unit: "件" },
  { id: "power", label: "效果", unit: "项" },
];

export const TYPE_ZH: Readonly<Record<string, string>> = {
  attack: "攻击",
  skill: "技能",
  power: "能力",
  status: "状态",
  curse: "诅咒",
};

export const RARITY_ZH: Readonly<Record<string, string>> = {
  basic: "基础",
  common: "普通",
  uncommon: "罕见",
  rare: "稀有",
  boss: "首领",
  special: "特殊",
  starter: "初始",
  shop: "商店",
  event: "事件",
  curse: "诅咒",
};

/** One row in a category list. `name` never carries an upgrade suffix. */
export interface CompendiumEntry {
  id: string;
  name: string;
  sub: string;
}

const CARD_COLOR: Partial<Record<CompendiumCategoryId, string>> = {
  red: "red",
  green: "green",
  blue: "blue",
  purple: "purple",
  colorless: "colorless",
};

const CARD_RANK: Readonly<Record<string, number>> = {
  basic: 0,
  common: 1,
  uncommon: 2,
  rare: 3,
  special: 4,
  curse: 5,
};

const RELIC_RANK: Readonly<Record<string, number>> = {
  starter: 0,
  common: 1,
  uncommon: 2,
  rare: 3,
  boss: 4,
  shop: 5,
  event: 6,
  special: 7,
};

const POTION_RANK: Readonly<Record<string, number>> = {
  common: 0,
  uncommon: 1,
  rare: 2,
};

const POWER_RANK: Readonly<Record<string, number>> = {
  buff: 0,
  debuff: 1,
};

/** Array.prototype.sort is stable, so entries inside one group keep the
 *  content bundle's own order. */
function byRank<T>(items: readonly T[], rank: (item: T) => string, table: Readonly<Record<string, number>>): T[] {
  return [...items].sort((a, b) => {
    const ra = table[rank(a)] ?? Number.MAX_SAFE_INTEGER;
    const rb = table[rank(b)] ?? Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
}

export function compendiumCategory(id: CompendiumCategoryId): CompendiumCategory {
  return COMPENDIUM_CATEGORIES.find((c) => c.id === id)!;
}

export function isCompendiumCardCategory(id: CompendiumCategoryId): boolean {
  return CARD_COLOR[id] !== undefined || id === "status" || id === "curse";
}

export function compendiumEntries(categoryId: CompendiumCategoryId, bundle: ContentBundle): CompendiumEntry[] {
  if (isCompendiumCardCategory(categoryId)) {
    const cards = [...bundle.cards.values()].filter((c) => {
      if (categoryId === "status") return c.type === "status";
      if (categoryId === "curse") return c.type === "curse";
      if (c.type === "status" || c.type === "curse") return false;
      return c.color === CARD_COLOR[categoryId];
    });
    return byRank(cards, (c) => c.rarity, CARD_RANK).map((c) => ({
      id: c.id,
      name: cardName(bundle, c.id, 0),
      sub: `${TYPE_ZH[c.type] ?? "?"} - ${RARITY_ZH[c.rarity] ?? "?"}`,
    }));
  }
  if (categoryId === "relic") {
    const relics = byRank([...bundle.relics.values()], (r) => r.tier, RELIC_RANK);
    return relics.map((r) => ({
      id: r.id,
      name: relicName(bundle, r.id),
      sub: RARITY_ZH[r.tier] ?? "?",
    }));
  }
  if (categoryId === "potion") {
    const potions = byRank([...bundle.potions.values()], (p) => p.rarity, POTION_RANK);
    return potions.map((p) => ({
      id: p.id,
      name: potionName(bundle, p.id),
      sub: RARITY_ZH[p.rarity] ?? "?",
    }));
  }
  const powers = [...bundle.powers.values()].filter((p) => p.hidden !== true);
  return byRank(powers, (p) => p.kind, POWER_RANK).map((p) => ({
    id: p.id,
    name: powerName(bundle, p.id),
    sub: p.kind === "debuff" ? "减益" : "增益",
  }));
}
