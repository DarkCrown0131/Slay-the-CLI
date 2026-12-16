// Engine-event -> readable log sentence. Harvested from the web UI's
// pushEvents ticker (src/ui/main.ts) plus the full emit() inventory of
// src/engine + src/content. Unknown events fall back to the web UI's raw
// format: `event + clipped payload JSON`. Pure - no Bun/node APIs.

import type { GameEvent } from "../../engine/game";
import type { ContentBundle } from "../../engine/content/defs";
import { cardTargetsEnemy } from "../../engine/content/defs";
import { titleCase, potionName, cardName, orbName, powerName, monsterName, stanceName, relicName } from "./runlogic";
import { MONSTER_ZH } from "./zh-names";
import { toAscii } from "./ascii";

interface ActorRefish {
  kind?: string;
  idx?: number;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

/** The monster's own name when the roster is known, else "敌人 N". Slot
 *  numbers are what the panels key off, so they stay the fallback. */
function enemyLabel(names: readonly string[], idx: number): string {
  const raw = names[idx];
  if (raw === undefined) return `敌人 ${idx + 1}`;
  // Engine events carry the display name; map it back through the id table.
  if (/[A-Za-z]/.test(raw)) {
    const id = raw.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    return MONSTER_ZH[id] ?? raw;
  }
  return raw;
}

/** "你" / the monster's name from an ActorRef payload field. */
function actorText(v: unknown, names: readonly string[] = []): string {
  const a = v as ActorRefish;
  if (isObj(v) && a.kind === "player") return "你";
  if (isObj(v) && a.kind === "monster" && typeof a.idx === "number") return enemyLabel(names, a.idx);
  return "某人";
}

function powerIdName(bundle: ContentBundle, id: unknown): string {
  return powerName(bundle, str(id) ?? "?");
}

function monsterIdName(bundle: ContentBundle, id: unknown): string {
  return monsterName(bundle, str(id) ?? "?");
}

/** Name of whatever forced an autoplay: a card, a power, a relic or a potion. */
function cardishName(bundle: ContentBundle, id: string): string {
  if (bundle.cards.has(id)) return cardName(bundle, id);
  if (bundle.powers.has(id)) return powerName(bundle, id);
  if (bundle.relics.has(id)) return relicName(bundle, id);
  if (bundle.potions.has(id)) return potionName(bundle, id);
  return titleCase(id);
}

/** Fallback: `event + clipped payload JSON` (mirrors the web UI's pushEvents,
 *  with an ASCII ellipsis). */
function rawFormat(ev: GameEvent): string {
  let s = ev.event;
  if (ev.payload !== undefined) {
    let p: string;
    try {
      p = JSON.stringify(ev.payload) ?? "";
    } catch {
      p = String(ev.payload);
    }
    if (p.length > 44) p = `${p.slice(0, 41)}...`;
    s += ` ${p}`;
  }
  return s;
}

/** One readable sentence per engine event. */
export function formatEvent(ev: GameEvent, bundle: ContentBundle, names: readonly string[] = []): string {
  const p = isObj(ev.payload) ? ev.payload : {};
  let out: string | null = null;
  switch (ev.event) {
    case "turnStarted":
      out = `第 ${num(p.turn) ?? "?"} 回合`;
      break;
    case "damaged": {
      const who = actorText(p.target, names);
      const n = num(p.amount) ?? 0;
      out = who === "你" ? `你受到 ${n} 点伤害` : `${who} 受到 ${n} 点伤害`;
      break;
    }
    case "victory":
      out = "胜利！";
      break;
    case "defeat":
      out = "你被杀死了";
      break;
    case "combatEnded":
      out = ev.payload === "victory" ? "战斗胜利" : `战斗结束（${String(ev.payload)}）`;
      break;
    case "monsterDeath":
      out = `${enemyLabel(names, num(p.idx) ?? 0)} 死亡`;
      break;
    case "monsterEscaped":
      out = `${enemyLabel(names, num(p.idx) ?? 0)} 逃跑了`;
      break;
    case "monsterSpawned":
      out = `${monsterIdName(bundle, p.monsterId)} 出现`;
      break;
    case "powerApplied":
      out = `${actorText(p.target, names)} 获得 ${powerIdName(bundle, p.powerId)} ${num(p.amount) ?? ""} 层`;
      break;
    case "powerRemoved":
      out = `${powerIdName(bundle, p.powerId)} 消退（${actorText(p.target, names)}）`;
      break;
    case "powerVetoed":
      out = `${powerIdName(bundle, p.powerId)} 被阻止`;
      break;
    case "artifactNegated":
      out = `人工制品抵消了 ${powerIdName(bundle, p.powerId)}（${actorText(p.target, names)}）`;
      break;
    case "combatStarted": {
      const ids = Array.isArray(p.monsters) ? p.monsters : [];
      const roster = ids.map((m) => monsterIdName(bundle, m));
      out = `== ${roster.length > 0 ? roster.join("、") : titleCase(str(p.encounterId) ?? "战斗")} ==`;
      break;
    }
    case "cardPlayed": {
      const defId = str(p.defId) ?? "?";
      const name = cardName(bundle, defId, num(p.upgrades) ?? 0);
      // an autoplay rolls a target even for untargeted cards, so only say where
      // it went when the card actually aims (PlayTopCardAction parity)
      const aims = cardTargetsEnemy(bundle.cards.get(defId));
      const at = aims && num(p.target) !== null ? ` 对 ${enemyLabel(names, num(p.target) ?? 0)}` : "";
      const via = str(p.via);
      // an autoplay says who forced it (Havoc, Mayhem, Double Tap...)
      out = via !== null ? `${cardishName(bundle, via)} 打出 ${name}${at}` : `你打出 ${name}${at}`;
      break;
    }
    case "deckCardObtained":
      out = `${cardName(bundle, str(p.defId) ?? "?", num(p.upgrades) ?? 0)} 加入你的牌组`;
      break;
    case "cardDrawn":
      out = "抽了 1 张牌";
      break;
    case "cardDiscarded":
      out = p.manual === true ? "弃置了 1 张牌" : "1 张牌被弃置";
      break;
    case "cardExhausted":
      out = "1 张牌被消耗";
      break;
    case "cardCreated":
      out = `生成了 ${cardName(bundle, str(p.defId) ?? "?")}${str(p.dest) ? `（${str(p.dest)}）` : ""}`;
      break;
    case "cardUpgraded":
      out = "本场战斗中升级了 1 张牌";
      break;
    case "deckCardUpgraded":
      out = "升级了牌组中的 1 张牌";
      break;
    case "cardCostModified":
      out = "一张牌的费用发生变化";
      break;
    case "shuffle":
      out = "弃牌堆洗入抽牌堆";
      break;
    case "drawFizzled":
      out = "没有牌可抽";
      break;
    case "stanceChanged":
      out = `姿态：${stanceName(bundle, str(p.from) ?? "?")} -> ${stanceName(bundle, str(p.to) ?? "?")}`;
      break;
    case "mantraGained":
      out = `真言 +${num(p.n) ?? 0}（${num(p.total) ?? "?"}/10）`;
      break;
    case "orbChanneled":
      out = `引导 ${orbName(bundle, str(p.orbId) ?? "?")}`;
      break;
    case "orbEvoked": {
      const t = num(p.times) ?? 1;
      out = `激发 ${orbName(bundle, str(p.orbId) ?? "?")}${t > 1 ? ` ${t} 次` : ""}`;
      break;
    }
    case "darkOrbGrew":
      out = `黑暗充能球成长至 ${num(p.amount) ?? "?"}`;
      break;
    case "goldStolen":
      out = `${enemyLabel(names, num(p.idx) ?? 0)} 偷走了 ${num(p.amount) ?? "?"} 金币`;
      break;
    case "potionObtained":
      out = `获得药水：${potionName(bundle, str(p.id) ?? "?")}`;
      break;
    case "stasisCardStolen":
      out = `${enemyLabel(names, num(p.idx) ?? 0)} 将一张牌困在停滞中`;
      break;
    case "stasisCardReturned":
      out = "一张牌从停滞中返回";
      break;
    case "eventReveal": {
      const cards = Array.isArray(p.cards) ? p.cards : [];
      out = `揭示：${cards.map((c) => cardName(bundle, str(c) ?? "?")).join("、")}`;
      break;
    }
    default:
      out = rawFormat(ev);
  }
  return toAscii(out);
}
