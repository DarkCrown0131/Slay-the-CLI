// Powers introduced by act-1 monsters (beyond powers/core.ts). Audited against
// data/corpus/monsters-act1.json. SHARP_HIDE is owned by the act-3 workstream
// (The Guardian only applies it when the bundle carries it).
//
// Direct HP loss on a monster (poison, loseHp actions) fires wasHPLost from
// applyHpLoss, the same hook unblocked attack damage uses, so Lagavulin wakes,
// Mode Shift ticks and the slimes split on both paths.

import type { PowerDef } from "../../engine/content/defs";
import { getPower } from "../../engine/combat/powerRuntime";
import { replaceIntent } from "../monsters/act1/_shared";

/** Monster id -> its split move id (Split power interrupt targets). */
const SPLIT_MOVES: Record<string, string> = {
  ACID_SLIME_L: "ACID_SLIME_L_SPLIT",
  SPIKE_SLIME_L: "SPIKE_SLIME_L_SPLIT",
  SLIME_BOSS: "SLIME_BOSS_SPLIT",
};

export const act1MonsterPowers: PowerDef[] = [
  {
    // Red Slaver's Entangle: the player cannot play Attacks this turn.
    // Corpus: intensity stacking, turnBased false, so the expiry is
    // self-managed at the end of the round. justApplied is set by hand and
    // skips the round-end in which the monster applied it (the same courtesy
    // applyPower gives turn-based debuffs): a 1-stack Entangled still covers
    // exactly the player's next turn.
    id: "ENTANGLED",
    name: "Entangled",
    kind: "debuff",
    stacking: "intensity",
    turnBased: false,
    onApply: (ctx, target) => {
      const p = getPower(ctx, target, "ENTANGLED");
      if (p) p.justApplied = true;
    },
    hooks: {
      canPlayCard: (ctx, card) => ctx.bundle.cards.get(card.defId)?.type !== "attack",
      atEndOfRound: (ctx) => {
        const p = ctx.power!;
        if (p.justApplied) {
          p.justApplied = false;
          return;
        }
        ctx.queue.addToBottom({ kind: "removePower", target: ctx.owner, powerId: "ENTANGLED" });
      },
    },
  },
  {
    // Looter/Mugger marker: gold stolen per attack (15; asc>=17: 20). The steal
    // itself is executed by the thief's attack moves reading this amount.
    id: "THIEVERY",
    name: "Thievery",
    kind: "buff",
    stacking: "intensity",
    turnBased: false,
    hooks: {},
  },
  {
    // Lagavulin: any HP loss while asleep wakes it - ASLEEP removed and
    // METALLICIZE reduced by 8 (corpus adjudication: metallicize is lost on
    // BOTH wake paths; the natural turn-3 wake is handled in LAGAVULIN_SLEEP).
    // The already-queued SLEEP move still executes that turn.
    id: "ASLEEP",
    name: "Asleep",
    kind: "buff",
    stacking: "none",
    turnBased: false,
    hooks: {
      wasHPLost: (ctx) => {
        if (ctx.owner.kind !== "monster") return;
        // addToTop order: ASLEEP removal runs first, then the metallicize cut,
        // both before any further queued damage action.
        ctx.queue.addToTop({ kind: "reducePower", target: ctx.owner, powerId: "METALLICIZE", amount: 8 });
        ctx.queue.addToTop({ kind: "removePower", target: ctx.owner, powerId: "ASLEEP" });
      },
    },
  },
  {
    // The Guardian: amount is the live damage countdown. On every HP loss the
    // counter drops by the amount lost; at <= 0 the power is removed, 20 block
    // is gained, and the current intent becomes DEFENSIVE_MODE immediately.
    id: "MODE_SHIFT",
    name: "Mode Shift",
    kind: "buff",
    stacking: "intensity",
    turnBased: false,
    hooks: {
      wasHPLost: (ctx, _info, amount) => {
        if (ctx.owner.kind !== "monster") return;
        const p = ctx.power!;
        if (p.amount <= 0) return;
        p.amount -= amount;
        if (p.amount > 0) return;
        const m = ctx.combat!.monsters[ctx.owner.idx]!;
        // gainBlock lands after the removal (both addToTop, last-in-first-out)
        ctx.queue.addToTop({ kind: "gainBlock", target: ctx.owner, amount: 20, fromCard: false });
        ctx.queue.addToTop({ kind: "removePower", target: ctx.owner, powerId: "MODE_SHIFT" });
        // "the current intent is immediately replaced with DEFENSIVE_MODE"
        // (monsters-act1 ai.spec) - unconditionally, whoever's turn it is.
        // A shift in the group's pre-turn phase (poison) therefore replaces
        // the move BEFORE it executes, so the Guardian shifts instead of
        // getting its attack off.
        replaceIntent(m, "THE_GUARDIAN_DEFENSIVE_MODE");
      },
    },
  },
  {
    // Large slimes / Slime Boss: at <= 50% max HP the current intent is
    // immediately replaced with the SPLIT move (exactly once - the monster
    // leaves combat when SPLIT executes).
    id: "SPLIT",
    name: "Split",
    kind: "buff",
    stacking: "none",
    turnBased: false,
    hooks: {
      wasHPLost: (ctx) => {
        if (ctx.owner.kind !== "monster") return;
        const m = ctx.combat!.monsters[ctx.owner.idx]!;
        if (m.isDead || m.hp <= 0) return; // overkill: death wins over split
        if (m.hp > Math.floor(m.maxHp / 2)) return;
        const splitMove = SPLIT_MOVES[m.id];
        if (!splitMove || m.move === splitMove) return;
        if (ctx.combat!.playerTurn) replaceIntent(m, splitMove);
        // own-turn HP loss (thorns): getMove re-checks the threshold after the
        // move executes and returns the split move itself.
      },
    },
  },
];
