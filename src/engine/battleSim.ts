import {
  BattleSimResult,
  ComputedStats,
  MoveData,
  PokemonSpecies,
  ShieldScenario,
} from '../types/pokemon';
import { cleanTypes, getTypeEffectiveness } from './typeChart';
import { getMoveTurns } from './moves';

export interface SimFighter {
  species: PokemonSpecies;
  stats: ComputedStats;
  fastMove: MoveData;
  chargedMoves: MoveData[];
}

const STAGE_MULTIPLIERS: Record<number, number> = {
  [-4]: 4 / 8,
  [-3]: 4 / 7,
  [-2]: 4 / 6,
  [-1]: 4 / 5,
  0: 1,
  1: 5 / 4,
  2: 6 / 4,
  3: 7 / 4,
  4: 8 / 4,
};

function clampStage(val: number): number {
  return Math.max(-4, Math.min(4, val));
}

function getStageMult(stage: number): number {
  return STAGE_MULTIPLIERS[clampStage(stage)] ?? 1;
}

function calcDamage(
  move: MoveData,
  attacker: SimFighter,
  defender: SimFighter,
  atkStage: number,
  defStage: number
): number {
  const atkTypes = cleanTypes(attacker.species.types);
  const defTypes = cleanTypes(defender.species.types);
  const stab = atkTypes.includes(move.type) ? 1.2 : 1.0;
  const eff = getTypeEffectiveness(move.type, defTypes);
  const atk = attacker.stats.effectiveAtk * getStageMult(atkStage);
  const def = defender.stats.effectiveDef * getStageMult(defStage);
  // Official Pokémon GO PvP Trainer Battle Damage Formula (1.3x PvP multiplier)
  const raw = Math.floor(0.5 * move.power * (atk / def) * stab * eff * 1.3) + 1;
  return Math.max(1, raw);
}

interface ActiveState {
  fighter: SimFighter;
  hp: number;
  maxHp: number;
  energy: number;
  shields: number;
  shieldsUsed: number;
  atkStage: number;
  defStage: number;
  cooldown: number; // turns until next action
  fastTurns: number;
  chargedUsed: string[];
}

function chooseChargedMove(
  me: ActiveState,
  opp: ActiveState
): MoveData | null {
  const validMoves = me.fighter.chargedMoves.filter((m) => m.energy > 0);
  if (validMoves.length === 0) return null;

  const readyMoves = validMoves.filter((m) => me.energy >= m.energy);
  if (readyMoves.length === 0) return null;

  // Evaluate damage of every move
  const scored = validMoves.map((m) => {
    const dmg = calcDamage(m, me.fighter, opp.fighter, me.atkStage, opp.defStage);
    const dpe = dmg / m.energy;
    const isBuff = Boolean(m.buffs && m.buffTarget);
    const buffChance = m.buffApplyChance ? parseFloat(m.buffApplyChance) : 0;
    const isSelfDebuff =
      m.buffTarget === 'self' && m.buffs && (m.buffs[0] < 0 || m.buffs[1] < 0);
    return { move: m, dmg, dpe, isBuff, buffChance, isSelfDebuff, ready: me.energy >= m.energy };
  });

  // If any ready move KOs when opponent has 0 shields, take the KO immediately
  if (opp.shields === 0) {
    const koMoves = scored
      .filter((s) => s.ready && s.dmg >= opp.hp)
      .sort((a, b) => a.move.energy - b.move.energy);
    if (koMoves.length > 0) return koMoves[0].move;
  }

  // Find best overall DPE move
  const bestOverall = [...scored].sort((a, b) => {
    const aScore = a.dpe * (a.isSelfDebuff && opp.shields > 0 ? 0.72 : 1);
    const bScore = b.dpe * (b.isSelfDebuff && opp.shields > 0 ? 0.72 : 1);
    return bScore - aScore;
  })[0];

  // If opponent has shields left, prefer cheapest non-self-debuffing shield-pressure move
  if (opp.shields > 0) {
    const cheapOptions = scored
      .filter((s) => s.ready && !s.isSelfDebuff)
      .sort((a, b) => {
        // Favor cheaper moves for shield pressure, unless damage/DPE difference is huge
        const aVal = a.dpe * 1.15 - a.move.energy * 0.025;
        const bVal = b.dpe * 1.15 - b.move.energy * 0.025;
        return bVal - aVal;
      });
    if (cheapOptions.length > 0) {
      // If a slightly costlier move has massively better DPE and we're close to it without dying, hold briefly
      if (
        !bestOverall.ready &&
        !bestOverall.isSelfDebuff &&
        bestOverall.move.energy - me.energy <= me.fighter.fastMove.energyGain * 2 &&
        bestOverall.dpe > cheapOptions[0].dpe * 1.35 &&
        me.hp > me.maxHp * 0.3
      ) {
        return null;
      }
      return cheapOptions[0].move;
    }
  }

  // Opponent has 0 shields (or only self-debuff moves left)
  if (!bestOverall.ready) {
    // Wait for higher-DPE nuke if reachable in <= 3 fast moves and not in immediate danger of fainting
    const energyNeeded = bestOverall.move.energy - me.energy;
    const fastGain = Math.max(1, me.fighter.fastMove.energyGain);
    const fastsNeeded = Math.ceil(energyNeeded / fastGain);
    const oppFastDmg = calcDamage(opp.fighter.fastMove, opp.fighter, me.fighter, opp.atkStage, me.defStage);
    const estIncoming = oppFastDmg * Math.ceil((fastsNeeded * me.fastTurns) / Math.max(1, opp.fastTurns));

    if (fastsNeeded <= 3 && me.hp > estIncoming * 1.45 && me.energy < 95) {
      return null;
    }
  }

  // Fire best currently ready move
  const readySorted = scored
    .filter((s) => s.ready)
    .sort((a, b) => {
      if (opp.shields === 0) return b.dmg - a.dmg;
      return b.dpe - a.dpe;
    });

  // Avoid firing a heavy self-debuff move immediately if we can stack energy first
  const top = readySorted[0];
  if (
    top &&
    top.isSelfDebuff &&
    me.energy < Math.min(95, top.move.energy * 1.6) &&
    me.hp > me.maxHp * 0.35 &&
    top.dmg < opp.hp
  ) {
    return null;
  }

  return top?.move ?? null;
}

function shouldShield(
  defender: ActiveState,
  attacker: ActiveState,
  incomingMove: MoveData
): boolean {
  if (defender.shields <= 0) return false;
  const dmg = calcDamage(incomingMove, attacker.fighter, defender.fighter, attacker.atkStage, defender.defStage);
  // Shield if move deals meaningful damage (>= 24% of max HP or KOs defender)
  if (dmg >= defender.hp) return true;
  if (dmg >= defender.maxHp * 0.24) return true;
  // Also shield strong debuff moves if they still hit for >12% HP
  if (incomingMove.buffTarget === 'opponent' && dmg >= defender.maxHp * 0.14) return true;
  return false;
}

function applyBuffs(move: MoveData, user: ActiveState, target: ActiveState) {
  if (!move.buffs || !move.buffTarget) return;
  const chance = move.buffApplyChance ? parseFloat(move.buffApplyChance) : 1;
  // Deterministic simulation for consistency: apply guaranteed/high-probability buffs (>= 50%)
  if (chance < 0.5) return;
  const [atkDelta, defDelta] = move.buffs;
  const recipient = move.buffTarget === 'self' ? user : target;
  recipient.atkStage = clampStage(recipient.atkStage + atkDelta);
  recipient.defStage = clampStage(recipient.defStage + defDelta);
}

function executeChargedMove(
  move: MoveData,
  attacker: ActiveState,
  defender: ActiveState
) {
  attacker.energy = Math.max(0, attacker.energy - move.energy);
  attacker.chargedUsed.push(move.name);

  if (shouldShield(defender, attacker, move)) {
    defender.shields -= 1;
    defender.shieldsUsed += 1;
    defender.hp = Math.max(0, defender.hp - 1);
  } else {
    const dmg = calcDamage(move, attacker.fighter, defender.fighter, attacker.atkStage, defender.defStage);
    defender.hp = Math.max(0, defender.hp - dmg);
  }

  applyBuffs(move, attacker, defender);
}

/**
 * Simulates a 1v1 Pokémon GO PvP battle in 0.5s turns.
 */
export function simulatePvPBattle(
  fighterA: SimFighter,
  fighterB: SimFighter,
  shieldsA: ShieldScenario = 1,
  shieldsB: ShieldScenario = 1
): BattleSimResult {
  const a: ActiveState = {
    fighter: fighterA,
    hp: fighterA.stats.hp,
    maxHp: fighterA.stats.hp,
    energy: 0,
    shields: shieldsA,
    shieldsUsed: 0,
    atkStage: 0,
    defStage: 0,
    cooldown: 0,
    fastTurns: getMoveTurns(fighterA.fastMove),
    chargedUsed: [],
  };

  const b: ActiveState = {
    fighter: fighterB,
    hp: fighterB.stats.hp,
    maxHp: fighterB.stats.hp,
    energy: 0,
    shields: shieldsB,
    shieldsUsed: 0,
    atkStage: 0,
    defStage: 0,
    cooldown: 0,
    fastTurns: getMoveTurns(fighterB.fastMove),
    chargedUsed: [],
  };

  const MAX_TURNS = 480; // 240 seconds (4 min max Pokémon GO battle timer)
  let turn = 0;

  while (a.hp > 0 && b.hp > 0 && turn < MAX_TURNS) {
    turn++;

    const aReady = a.cooldown <= 0;
    const bReady = b.cooldown <= 0;

    const aCharged = aReady ? chooseChargedMove(a, b) : null;
    const bCharged = bReady ? chooseChargedMove(b, a) : null;

    if (aCharged && bCharged) {
      // CMP Tie: higher effective Attack fires first
      const aFirst = a.fighter.stats.effectiveAtk >= b.fighter.stats.effectiveAtk;
      if (aFirst) {
        executeChargedMove(aCharged, a, b);
        if (b.hp > 0) executeChargedMove(bCharged, b, a);
      } else {
        executeChargedMove(bCharged, b, a);
        if (a.hp > 0) executeChargedMove(aCharged, a, b);
      }
      a.cooldown = 1;
      b.cooldown = 1;
      continue;
    }

    if (aCharged) {
      executeChargedMove(aCharged, a, b);
      a.cooldown = 1;
      if (b.hp <= 0) break;
      if (bReady) {
        // Opponent sneaks a fast move in while charged move resolves
        const dmg = calcDamage(b.fighter.fastMove, b.fighter, a.fighter, b.atkStage, a.defStage);
        a.hp = Math.max(0, a.hp - dmg);
        b.energy = Math.min(100, b.energy + b.fighter.fastMove.energyGain);
        b.cooldown = b.fastTurns;
      } else {
        b.cooldown = Math.max(0, b.cooldown - 1);
      }
      continue;
    }

    if (bCharged) {
      executeChargedMove(bCharged, b, a);
      b.cooldown = 1;
      if (a.hp <= 0) break;
      if (aReady) {
        const dmg = calcDamage(a.fighter.fastMove, a.fighter, b.fighter, a.atkStage, b.defStage);
        b.hp = Math.max(0, b.hp - dmg);
        a.energy = Math.min(100, a.energy + a.fighter.fastMove.energyGain);
        a.cooldown = a.fastTurns;
      } else {
        a.cooldown = Math.max(0, a.cooldown - 1);
      }
      continue;
    }

    // Standard fast move turn resolution
    let dmgToB = 0;
    let dmgToA = 0;

    if (aReady) {
      dmgToB = calcDamage(a.fighter.fastMove, a.fighter, b.fighter, a.atkStage, b.defStage);
      a.energy = Math.min(100, a.energy + a.fighter.fastMove.energyGain);
      a.cooldown = a.fastTurns - 1;
    } else {
      a.cooldown -= 1;
    }

    if (bReady) {
      dmgToA = calcDamage(b.fighter.fastMove, b.fighter, a.fighter, b.atkStage, a.defStage);
      b.energy = Math.min(100, b.energy + b.fighter.fastMove.energyGain);
      b.cooldown = b.fastTurns - 1;
    } else {
      b.cooldown -= 1;
    }

    b.hp = Math.max(0, b.hp - dmgToB);
    a.hp = Math.max(0, a.hp - dmgToA);
  }

  const hpPctA = a.maxHp > 0 ? a.hp / a.maxHp : 0;
  const hpPctB = b.maxHp > 0 ? b.hp / b.maxHp : 0;

  // PvPoke Battle Rating Formula: 500 * (% HP remaining A) + 500 * (% HP dealt to B)
  const rating = Math.max(0, Math.min(1000, Math.round(500 * hpPctA + 500 * (1 - hpPctB))));
  const winner: 'a' | 'b' | 'tie' = rating > 500 ? 'a' : rating < 500 ? 'b' : 'tie';

  const durationSec = (turn * 0.5).toFixed(1);
  let summary = '';
  if (winner === 'a') {
    summary = `${fighterA.species.speciesName} wins in ${durationSec}s with ${Math.round(hpPctA * 100)}% HP remaining (${a.shieldsUsed} shields used vs ${b.shieldsUsed}).`;
  } else if (winner === 'b') {
    summary = `${fighterB.species.speciesName} wins in ${durationSec}s with ${Math.round(hpPctB * 100)}% HP remaining (${b.shieldsUsed} shields used vs ${a.shieldsUsed}).`;
  } else {
    summary = `Simultaneous KO / tie in ${durationSec}s (${a.shieldsUsed}–${b.shieldsUsed} shields used).`;
  }

  return {
    rating,
    winner,
    hpRemainingA: a.hp,
    maxHpA: a.maxHp,
    hpPercentA: Math.round(hpPctA * 100),
    hpRemainingB: b.hp,
    maxHpB: b.maxHp,
    hpPercentB: Math.round(hpPctB * 100),
    turnsElapsed: turn,
    shieldsUsedA: a.shieldsUsed,
    shieldsUsedB: b.shieldsUsed,
    chargedMovesUsedA: a.chargedUsed,
    chargedMovesUsedB: b.chargedUsed,
    summary,
  };
}
