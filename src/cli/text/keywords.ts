// Keyword glossary for the inspector: the short definitions that make a
// card's rules text legible to someone who does not already know the game.
//
// Keywords are read from the RAW corpus markup rather than the resolved
// prose, because "$Vulnerable" is an unambiguous token while the word
// "vulnerable" in a sentence is not. cardtext/relictext/potiontext each own
// their corpus import and hand their raw string here.
//
// Definitions never come from memory. Anything with a number in it is
// composed from data/corpus (powers.json via powerText, stances.json,
// orbs.json); only the numberless mechanics words are written out here.

import stancesCorpus from "../../../data/corpus/stances.json";
import orbsCorpus from "../../../data/corpus/orbs.json";
import { powerText } from "./powertext";

export interface Keyword {
  name: string;
  text: string;
}

/** Keywords whose token spans two words, tried before the single-word form. */
const MULTIWORD = new Set(["Plated Armor", "Lock On"]);

/** Inflections the corpus uses, folded onto the word we define. */
const ALIAS: Record<string, string> = {
  Exhausted: "Exhaust",
  Weakened: "Weak",
  Retained: "Retain",
  Channeled: "Channel",
  Evoked: "Evoke",
  Upgraded: "Upgrade",
  Orbs: "Orb",
  Stances: "Stance",
};

/** Words the player reads on every screen already - explaining them is noise. */
const TOO_BASIC = new Set(["Block", "Energy"]);

/** Keyword -> the power whose corpus text defines it. */
const POWER_OF: Record<string, string> = {
  Strength: "STRENGTH",
  Dexterity: "DEXTERITY",
  Focus: "FOCUS",
  Weak: "WEAK",
  Vulnerable: "VULNERABLE",
  Frail: "FRAIL",
  Poison: "POISON",
  Artifact: "ARTIFACT",
  Intangible: "INTANGIBLE",
  Thorns: "THORNS",
  Confused: "CONFUSED",
  Mantra: "MANTRA",
  Ritual: "RITUAL",
  Metallicize: "METALLICIZE",
  Regeneration: "REGEN",
  "Plated Armor": "PLATED_ARMOR",
  "Lock On": "LOCK_ON",
};

/** Mechanics words that carry no number, so there is nothing to source. */
const MECHANIC: Record<string, string> = {
  Exhaust: "本场战斗内从你的牌组中移除。",
  Ethereal: "回合结束时若仍在手牌中则被消耗。",
  Innate: "每场战斗开始时必定在手牌中。",
  Retain: "回合结束时保留在手牌中而不弃置。",
  Unplayable: "无法被打出。",
  Scry: "查看抽牌堆顶的牌，弃置你想要的任意张。",
  Channel: "生成一个充能球并放入空的充能球槽。",
  Evoke: "触发充能球的激发效果，然后移除它。",
  Orb: "存放在槽位中的效果，每回合触发直到被激发。",
  Stance: "改变你造成与受到的伤害的姿态。",
  Fatal: "当攻击击杀敌人时该条件成立。",
  Transform: "将一张牌替换为另一张随机牌。",
  Upgrade: "将牌升级为 + 版本。",
};

/** Keyword names as the glossary box shows them. Anything missing falls back
 *  to the corpus name, which is at least the word the text uses. */
const NAME_ZH: Record<string, string> = {
  Strength: "力量",
  Dexterity: "敏捷",
  Focus: "集中",
  Weak: "虚弱",
  Vulnerable: "易伤",
  Frail: "脆弱",
  Poison: "中毒",
  Artifact: "人工制品",
  Intangible: "无实体",
  Thorns: "荆棘",
  Confused: "混乱",
  Mantra: "真言",
  Ritual: "仪式",
  Metallicize: "金属化",
  Regeneration: "再生",
  "Plated Armor": "镀甲",
  "Lock On": "锁定",
  Exhaust: "消耗",
  Ethereal: "虚无",
  Innate: "固有",
  Retain: "保留",
  Unplayable: "无法打出",
  Scry: "预见",
  Channel: "生成",
  Evoke: "激发",
  Orb: "充能球",
  Stance: "姿态",
  Fatal: "致命",
  Transform: "转化",
  Upgrade: "升级",
  Calm: "平静",
  Wrath: "愤怒",
  Divinity: "神格",
  Lightning: "闪电",
  Frost: "寒冰",
  Dark: "黑暗",
  Plasma: "等离子",
};

/** Numbers still come from the corpus; only the frame is Chinese. */
function timesZh(n: number): string {
  if (n === 2) return "双倍";
  if (n === 3) return "三倍";
  return `${n} 倍`;
}

/** Stances whose corpus sentences are English; the numbers here match the
 *  corpus multipliers and energy grants, and the corpus still drives the rest. */
const STANCE_ZH: Record<string, string> = {
  CALM: "一种姿态。退出时，获得 2 点能量（持有紫莲花遗物时为 3 点）。",
  WRATH: "一种姿态。造成双倍伤害。受到双倍伤害。",
  DIVINITY: "一种姿态。你的攻击造成三倍伤害。进入时获得 3 点能量。在你的下个回合开始时退出该姿态。",
};

const STANCE: Record<string, string> = {};
for (const s of stancesCorpus.stances) {
  if (s.id === "NEUTRAL") continue;
  const fixed = STANCE_ZH[s.id];
  if (fixed !== undefined) {
    STANCE[s.name] = fixed;
    continue;
  }
  const parts = ["一种姿态。"];
  if (s.attackDamageDealtMultiplier !== 1) parts.push(`造成${timesZh(s.attackDamageDealtMultiplier)}伤害。`);
  if (s.attackDamageReceivedMultiplier !== 1) parts.push(`受到${timesZh(s.attackDamageReceivedMultiplier)}伤害。`);
  STANCE[s.name] = parts.join("");
}

const TIMING: Record<string, string> = { endOfTurn: "回合结束时", startOfTurn: "回合开始时" };

/** Orb prose, with the corpus base numbers filled in so they stay sourced. */
const ORB_ZH: Record<string, (o: (typeof orbsCorpus)[number], when: string) => string> = {
  LIGHTNING: (o, when) =>
    `一个充能球。${when}：对随机一名敌人造成 ${o.passive.base} 点伤害。激发：对随机一名敌人造成 ${o.evoke.base} 点伤害。`,
  FROST: (o, when) => `一个充能球。${when}：获得 ${o.passive.base} 点格挡。激发：获得 ${o.evoke.base} 点格挡。`,
  DARK: (o, when) =>
    `一个充能球。${when}：该球储存的激发伤害增加 ${o.passive.base} 点。激发：对生命值最低的敌人造成储存的伤害（初始 ${o.evoke.base} 点）。`,
  PLASMA: (o, when) => `一个充能球。${when}：获得 ${o.passive.base} 点能量。激发：获得 ${o.evoke.base} 点能量。`,
};

const ORB: Record<string, string> = {};
for (const o of orbsCorpus) {
  const when = TIMING[o.passive.timing] ?? "被动";
  const build = ORB_ZH[o.id];
  ORB[o.name] = build !== undefined ? build(o, when) : "一个充能球。";
}

/** Definition for one keyword, or "" when there is nothing worth saying.
 *  A power's corpus text writes its stack count as a bare X; when the text we
 *  came from said how many ("Apply 2 $Vulnerable"), fill it in. */
function define(name: string, amount: number | undefined): string {
  const powerId = POWER_OF[name];
  const text = powerId !== undefined ? powerText(powerId, amount) : (MECHANIC[name] ?? STANCE[name] ?? ORB[name] ?? "");
  // a definition is one line; the box it lands in does the wrapping
  return text.split("\n").join(" ");
}

interface Mention {
  name: string;
  /** the count written immediately before the token, when there was one */
  amount: number | undefined;
}

/** The keywords a raw corpus string names, canonical and in source order. */
function scan(raw: string): Mention[] {
  const out: Mention[] = [];
  const seen = new Set<string>();
  for (const m of raw.matchAll(/(?:(\d+) )?\$([A-Za-z-]+)(?: ([A-Za-z-]+))?/g)) {
    const pair = m[3] !== undefined ? `${m[2]} ${m[3]}` : "";
    const token = MULTIWORD.has(pair) ? pair : m[2]!;
    const name = ALIAS[token] ?? token;
    if (TOO_BASIC.has(name) || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, amount: m[1] !== undefined ? Number(m[1]) : undefined });
  }
  return out;
}

/** The keywords a raw corpus string names, canonical and in source order. */
export function keywordsIn(raw: string): string[] {
  return scan(raw).map((m) => m.name);
}

/** How many definitions an inspector box is willing to carry. */
export const KEYWORD_LIMIT = 5;

/** Defined keywords for one or more raw corpus strings, capped and sanitized for rendering. */
export function glossary(raws: string[]): Keyword[] {
  const out: Keyword[] = [];
  const seen = new Set<string>();
  for (const raw of raws) {
    for (const { name, amount } of scan(raw)) {
      if (seen.has(name)) continue;
      seen.add(name);
      const text = define(name, amount);
      if (text.length === 0) continue;
      out.push({ name: NAME_ZH[name] ?? name, text });
      if (out.length >= KEYWORD_LIMIT) return out;
    }
  }
  return out;
}
