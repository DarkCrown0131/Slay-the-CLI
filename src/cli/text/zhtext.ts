// Chinese rules text. The corpus keeps its English sentences; this layer maps
// each of them to a translated line (zh-data.ts) and then resolves the same
// markup the English path does, except that $Keywords and {{C|Id}} links come
// out in Chinese.
//
// Why a sentence table and not a translator: the corpus is a fixed set of
// sentences, and a lookup gives an exact, reviewable, offline mapping. A
// sentence the table does not know falls back to the English line, which shows
// up immediately in the UI instead of failing somewhere quiet.

import { pickUpgrade } from "./markup";
import { CARD_ZH, POWER_ZH } from "./zh-names";
import { SENTENCES } from "./zh-data";

/** $Keyword -> the word the Chinese client prints. */
const KEYWORD_ZH: Record<string, string> = {
  Block: "格挡",
  Strength: "力量",
  Dexterity: "敏捷",
  Weak: "虚弱",
  Vulnerable: "易伤",
  Frail: "脆弱",
  Poison: "中毒",
  Focus: "集中",
  Artifact: "人工制品",
  Intangible: "无实体",
  Thorns: "荆棘",
  Metallicize: "金属化",
  PlatedArmor: "多层护甲",
  Ritual: "仪式",
  Vigor: "活力",
  Exhaust: "消耗",
  Exhausted: "消耗",
  Ethereal: "虚无",
  Innate: "固有",
  Retain: "保留",
  Unplayable: "不能被打出",
  Upgraded: "升级",
  Channel: "生成",
  Scry: "预见",
  Calm: "平静",
  Wrath: "狂怒",
  Divinity: "神格",
  Mark: "标记",
  Blocked: "格挡",
  OrbSlot: "充能球栏位",
  LockOn: "跟踪锁定",
  ExhaustPile: "消耗堆",
  Evoke: "激发",
  Evoked: "激发",
  Regeneration: "再生",
  Blur: "模糊",
  NextTurnBlock: "下回合格挡",
  Dark: "黑暗",
  Frost: "冰霜",
  Lightning: "闪电",
  Plasma: "等离子",
  Mantra: "真言",
  Energy: "能量",
  Stance: "姿态",
  Stances: "姿态",
  Retained: "保留",
  Upgrade: "升级",
  Fatal: "斩杀",
  Orb: "充能球",
};

/** A link whose display half the table left English: [[Gold]] / [[Potions]]. */
const LABEL_ZH: Record<string, string> = {
  Gold: "金币",
  Potions: "药水",
  potions: "药水",
  Cards: "卡牌",
  cards: "卡牌",
  Relics: "遗物",
  relics: "遗物",
  Debuffs: "负面效果",
  Debuff: "负面效果",
  Buffs: "增益",
  Buff: "增益",
  Curse: "诅咒",
  Curses: "诅咒牌",
  Status: "状态",
  Statuses: "状态牌",
  Attacks: "攻击牌",
  Attack: "攻击牌",
  Skills: "技能牌",
  Skill: "技能牌",
  Powers: "能力牌",
  Power: "能力牌",
  SkillsandPowers: "技能牌或能力牌",
};

/** {{QueryLink|Cards|type:Attack|Attack}} carries the card type in a field the
 *  display name cannot be relied on for (the corpus writes "Attack" or
 *  "Attacks" and translated lines may keep either). The prefix is exact. */
const TYPE_ZH: Record<string, string> = {
  "type:Attack": "攻击牌",
  "type:Skill": "技能牌",
  "type:Power": "能力牌",
  "type:Curse": "诅咒牌",
  "type:Status": "状态牌",
  "color:Colorless": "无色牌",
  "rarity:Rare": "稀有",
};

/** "Dazed" / "Lock-On" -> "DAZED" / "LOCK_ON", the id shape the name tables use. */
function toId(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Every English keyword token the sentence table may have kept, longest name
 *  first so "Strength" wins over "Str". */
const KEYWORD_NAMES = Object.keys(KEYWORD_ZH).sort((a, b) => b.length - a.length);

/** One corpus line, translated. Unknown lines are returned untouched. */
export function zhLine(line: string): string {
  const trimmed = line.replace(/\s+/g, " ").trim();
  if (trimmed.length === 0) return "";
  return SENTENCES[trimmed] ?? trimmed;
}

/** Corpus text -> Chinese display text: upgrade branch picked, sentences
 *  translated, then markup resolved with Chinese keyword and card names. */
export function zhResolveMarkup(text: string, upgraded: boolean): string {
  // <br> first, then the sentence table on the raw line so a corpus key that
  // still carries [[Gold]] is looked up intact (pickUpgrade would strip it and
  // leave the English word behind).
  let s = text.replace(/<br\s*\/?>/gi, "\n");
  s = s
    .split("\n")
    .map((line) => zhLine(line))
    .join("\n");
  // whatever link survived (an untranslated line, or a value that kept one)
  s = s.replace(/\[\[([^[\]]*)\]\]/g, (_m, inner: string) => {
    const parts = inner.split("|");
    const shown = parts.length > 1 ? (parts[parts.length - 1] ?? inner) : inner;
    return LABEL_ZH[shown] ?? CARD_ZH[toId(shown)] ?? shown;
  });
  s = pickUpgrade(s, upgraded);
  // the picked upgrade branch may be a sentence the table knows
  s = s
    .split("\n")
    .map((line) => zhLine(line))
    .join("\n");
  // {{C|Id|Display}} / {{QueryLink|..|Display}} -> the Chinese display name.
  // The middle field is the real id; the display half is often an English
  // plural ("Wounds") that no table has, so try the id first.
  s = s.replace(/\{\{([^{}]*)\}\}/g, (_m, inner: string) => {
    const parts = inner.split("|");
    for (const c of parts) {
      const typed = TYPE_ZH[c];
      if (typed) return typed;
    }
    const candidates = parts.slice(1).reverse();
    for (const c of candidates) {
      const hit = CARD_ZH[c] ?? CARD_ZH[toId(c)] ?? LABEL_ZH[c];
      if (hit) return hit;
    }
    return parts[parts.length - 1] ?? inner;
  });
  // $Keyword -> Chinese word
  s = s.replace(/\$([A-Za-z-]+)/g, (whole, name: string) => KEYWORD_ZH[name] ?? POWER_ZH[toId(name)] ?? name);
  // a translated line may still carry a bare English keyword (the table kept
  // it without the dollar sign); map those too
  for (const name of KEYWORD_NAMES) {
    s = s.replace(new RegExp(`\\b${name}\\b`, "g"), KEYWORD_ZH[name]!);
  }
  // a $ left in front of a Chinese word is the table's own highlight marker
  s = s.replace(/\$(?=[\u4e00-\u9fa5])/g, "");
  // energy glyphs
  s = s.replace(/@[A-Z]+/g, "[E]");
  // no space between two Chinese characters
  s = s.replace(/([\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])/g, "$1");
  return s
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n")
    .trim();
}
