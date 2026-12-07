import { test, expect } from "bun:test";
import { cardRulesText } from "../../src/cli/text/cardtext";

test("resolves [base|upgraded] by upgrade level", () => {
  expect(cardRulesText("STRIKE_RED", 0)).toBe("造成 6 点伤害。");
  expect(cardRulesText("STRIKE_RED", 1)).toBe("造成 9 点伤害。");
  expect(cardRulesText("BASH", 0)).toBe("造成 8 点伤害。\n给予 2 层易伤。");
  expect(cardRulesText("BASH", 1)).toBe("造成 10 点伤害。\n给予 3 层易伤。");
});

test("strips wiki markup: keywords, links, energy glyphs, <br>", () => {
  // $Block keyword
  expect(cardRulesText("DEFEND_RED", 0)).toBe("获得 5 点格挡。");
  // @GE energy glyph + $Exhaust keyword + <br> breaks
  expect(cardRulesText("ADRENALINE", 0)).toBe("获得[E]。\n抽 2 张牌。\n消耗。");
  // {{C|Shiv|Shivs}} card link -> the id's Chinese name, not the English plural
  expect(cardRulesText("ACCURACY", 0)).toBe("小刀额外造成 4 点伤害。");
});

test("handles empty-base upgrade segments spanning line breaks", () => {
  // AFTER_IMAGE text: "[|$Innate. <br>]Whenever you play a card, gain 1 $Block."
  expect(cardRulesText("AFTER_IMAGE", 0)).toBe("每当打出一张牌时，获得 1 点格挡。");
  expect(cardRulesText("AFTER_IMAGE", 1)).toBe("固有。\n每当打出一张牌时，获得 1 点格挡。");
});

test("unknown ids fall back to empty string", () => {
  expect(cardRulesText("NOT_A_CARD", 0)).toBe("");
});
