// The engine throws plain Error messages so its own tests can assert on them.
// Players see those messages in the toast, so the io layer translates the ones
// a player can actually reach. Anything still English after this is an
// invariant a player is not supposed to trip, and stays that way on purpose:
// it is a bug report, not UI copy.

const EXACT: Readonly<Record<string, string>> = {
  "not enough energy": "能量不足",
  "unplayable card": "这张牌无法打出",
  "card cannot be used now": "这张牌现在不能打出",
  "a power or relic prevents playing this card": "能力或遗物阻止打出这张牌",
  "target required": "需要选择目标",
  "invalid target": "目标无效",
  "not in combat": "当前不在战斗中",
  "a choice is pending": "请先完成当前选择",
  "nothing to choose": "没有可选的项",
  "game is over": "对局已结束",
  "potion slots are full": "药水槽已满",
  "not enough gold": "金币不足",
  "reward already taken": "该奖励已领取",
  "card slot unavailable": "该卡牌已售出",
  "relic slot unavailable": "该遗物已售出",
  "potion slot unavailable": "该药水已售出",
  "removal already used this visit": "本次已用过移除服务",
  "a bottled card cannot be removed": "瓶装牌不能移除",
  "rest site already used": "休息点已使用",
  "chest already opened": "宝箱已打开",
  "sapphire key not available": "没有蓝宝石钥匙",
  "not at the map": "不在地图上",
  "not at Neow": "不在涅奥处",
  "not in a shop": "不在商店里",
  "not at a rest site": "不在休息点",
  "not in a treasure room": "不在宝箱房",
  "not in an event": "不在事件中",
  "not on a rewards screen": "不在奖励界面",
  "cannot re-enter Neow": "无法再次进入涅奥",
  "nothing to remove": "没有可移除的牌",
  "smith requires deckIdx": "锻造需要先选一张牌",
  "boss is not reachable yet": "还不能前往首领",
  "off the map": "超出地图范围",
  "no room at that position": "该位置没有房间",
  "must start on row 0": "只能从第一行开始",
  "can only move up one row": "只能向上一行移动",
  "no path to that room": "没有通往该房间的路径",
  "a potion cannot be used here": "现在不能使用这个药水",
};

const PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^.+ cannot be used here$/, "现在不能使用这个药水"],
  [/^deck card \d+ cannot be upgraded$/, "这张牌无法升级"],
  [/^no reward \d+$/, "没有该奖励"],
  [/^no Neow option \d+$/, "没有该选项"],
  [/^no potion in slot \d+$/, "该药水槽是空的"],
  [/^no card at hand index \d+$/, "手牌中没有这张牌"],
  [/^no event option \d+$/, "没有该选项"],
  [/^event option \d+ is unavailable$/, "该选项当前不可用"],
  [/.+ is not available here$/, "这个选项现在不可用"],
];

/** Player-facing Chinese for an engine error, or the original message. */
export function zhEngineError(message: string): string {
  const plain = message.trim();
  const exact = EXACT[plain];
  if (exact !== undefined) return exact;
  for (const [re, zh] of PATTERNS) if (re.test(plain)) return zh;
  return plain;
}
