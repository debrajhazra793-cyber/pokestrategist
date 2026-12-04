import {
  MemberMovesetAnalysis,
  MoveData,
  MoveRecommendationDetail,
  PokemonSpecies,
  RankingEntry,
  TeamSlot,
  TMAvailability,
} from '../types/pokemon';
import { capitalizeType, cleanTypes, getTypeEffectiveness } from './typeChart';

export function getMoveTurns(move: MoveData): number {
  if (move.turns && move.turns > 0) return move.turns;
  if (move.cooldown && move.cooldown > 0) return Math.max(1, Math.round(move.cooldown / 500));
  return 1;
}

export function getFastMoveMetrics(move: MoveData, speciesTypes?: string[]) {
  const turns = getMoveTurns(move);
  const stab = speciesTypes && cleanTypes(speciesTypes).includes(move.type) ? 1.2 : 1.0;
  const dpt = Number(((move.power * stab) / turns).toFixed(2));
  const rawDpt = Number((move.power / turns).toFixed(2));
  const ept = Number((move.energyGain / turns).toFixed(2));
  return { turns, dpt, rawDpt, ept, stab: stab > 1 };
}

export function getChargedMoveMetrics(move: MoveData, speciesTypes?: string[]) {
  const stab = speciesTypes && cleanTypes(speciesTypes).includes(move.type) ? 1.2 : 1.0;
  const dpe = move.energy > 0 ? Number(((move.power * stab) / move.energy).toFixed(2)) : 0;
  const rawDpe = move.energy > 0 ? Number((move.power / move.energy).toFixed(2)) : 0;
  return { dpe, rawDpe, energy: move.energy, power: move.power, stab: stab > 1 };
}

export function formatBuffText(move: MoveData): string | undefined {
  if (!move.buffs || !move.buffTarget) return undefined;
  const [atkBuff, defBuff] = move.buffs;
  const parts: string[] = [];
  if (atkBuff !== 0) parts.push(`${atkBuff > 0 ? '+' : ''}${atkBuff} Atk`);
  if (defBuff !== 0) parts.push(`${defBuff > 0 ? '+' : ''}${defBuff} Def`);
  if (!parts.length) return undefined;
  const chance = move.buffApplyChance ? Math.round(parseFloat(move.buffApplyChance) * 100) : 100;
  const target = move.buffTarget === 'self' ? 'Self' : 'Opponent';
  return `${chance}% ${parts.join(', ')} (${target})`;
}

/**
 * Classifies exact TM / availability requirement for a move on a specific Pokémon species.
 */
export function getMoveTMAvailability(
  species: PokemonSpecies,
  moveId: string,
  category: 'fast' | 'charged'
): { tmType: TMAvailability; isExclusive: boolean } {
  if (moveId === 'RETURN') {
    return { tmType: 'Purified Exclusive (Return)', isExclusive: true };
  }
  if (moveId === 'FRUSTRATION') {
    return { tmType: 'Shadow Exclusive (Frustration)', isExclusive: true };
  }
  if (species.legacyMoves?.includes(moveId)) {
    return { tmType: 'True Legacy (Unobtainable via TM)', isExclusive: true };
  }
  if (species.eliteMoves?.includes(moveId)) {
    return {
      tmType: category === 'fast' ? 'Elite Fast TM' : 'Elite Charged TM',
      isExclusive: true,
    };
  }
  return {
    tmType: category === 'fast' ? 'Regular Fast TM' : 'Regular Charged TM',
    isExclusive: false,
  };
}

export function scoreFastMoveForPvP(move: MoveData, species: PokemonSpecies): number {
  const { dpt, ept } = getFastMoveMetrics(move, species.types);
  // In Pokémon GO PvP, energy generation is heavily weighted alongside fast-move pressure
  return dpt * 1.15 + ept * 1.45;
}

export function scoreChargedMoveForPvP(move: MoveData, species: PokemonSpecies): number {
  if (move.moveId === 'FRUSTRATION') return -100;
  const { dpe } = getChargedMoveMetrics(move, species.types);
  let score = dpe * 40;
  // Low energy moves (35-45) add crucial pacing & shield pressure
  if (move.energy <= 40) score += 16;
  else if (move.energy <= 45) score += 11;
  else if (move.energy <= 50) score += 6;
  else if (move.energy >= 70) score -= 8;

  // Stat buff/debuff bonus
  if (move.buffs && move.buffTarget) {
    const chance = move.buffApplyChance ? parseFloat(move.buffApplyChance) : 1;
    const [atk, def] = move.buffs;
    const netValue = move.buffTarget === 'self' ? atk + def : -(atk + def);
    score += netValue * chance * 10;
  }
  return score;
}

export function getBestMovesetIds(
  species: PokemonSpecies,
  movesMap: Map<string, MoveData>,
  ranking?: RankingEntry | null,
  preferBudget = false
): [string, string, string] {
  // Prefer PvPoke's battle-tested recommended moveset unless user asks for budget (no Elite TM)
  if (ranking?.moveset && ranking.moveset.length >= 2) {
    const [rFast, rCh1, rCh2] = ranking.moveset;
    const fastOk = !preferBudget || !species.eliteMoves?.includes(rFast);
    const ch1Ok = !preferBudget || !species.eliteMoves?.includes(rCh1);
    const ch2Ok = !preferBudget || !rCh2 || !species.eliteMoves?.includes(rCh2);

    if (fastOk && ch1Ok && ch2Ok && movesMap.has(rFast) && movesMap.has(rCh1)) {
      return [rFast, rCh1, rCh2 && movesMap.has(rCh2) ? rCh2 : ''];
    }
  }

  // Fallback / budget computation using Pokémon GO PvP move stats
  const fastCandidates = species.fastMoves
    .map((id) => movesMap.get(id))
    .filter((m): m is MoveData => Boolean(m))
    .filter((m) => !species.legacyMoves?.includes(m.moveId))
    .filter((m) => !preferBudget || !species.eliteMoves?.includes(m.moveId))
    .sort((a, b) => scoreFastMoveForPvP(b, species) - scoreFastMoveForPvP(a, species));

  const fallbackFast = fastCandidates[0]?.moveId ?? species.fastMoves[0] ?? '';

  const chargedCandidates = species.chargedMoves
    .map((id) => movesMap.get(id))
    .filter((m): m is MoveData => Boolean(m))
    .filter((m) => m.moveId !== 'FRUSTRATION' && m.moveId !== 'RETURN')
    .filter((m) => !species.legacyMoves?.includes(m.moveId))
    .filter((m) => !preferBudget || !species.eliteMoves?.includes(m.moveId))
    .sort((a, b) => scoreChargedMoveForPvP(b, species) - scoreChargedMoveForPvP(a, species));

  const ch1 = chargedCandidates[0]?.moveId ?? species.chargedMoves[0] ?? '';
  // Pick a second charged move that maximizes type coverage & pacing synergy
  const ch1Move = movesMap.get(ch1);
  let ch2 = '';
  if (chargedCandidates.length > 1) {
    const rest = chargedCandidates.slice(1).sort((a, b) => {
      const aDiffType = ch1Move && a.type !== ch1Move.type ? 10 : 0;
      const bDiffType = ch1Move && b.type !== ch1Move.type ? 10 : 0;
      return scoreChargedMoveForPvP(b, species) + bDiffType - (scoreChargedMoveForPvP(a, species) + aDiffType);
    });
    ch2 = rest[0]?.moveId ?? '';
  }

  return [fallbackFast, ch1, ch2];
}

function buildFastDetail(
  species: PokemonSpecies,
  move: MoveData,
  isPrimary: boolean
): MoveRecommendationDetail {
  const { dpt, ept, turns, stab } = getFastMoveMetrics(move, species.types);
  const { tmType, isExclusive } = getMoveTMAvailability(species, move.moveId, 'fast');

  const reasons: string[] = [];
  if (ept >= 4.0) reasons.push(`rapid ${ept} EPT energy generation to reach charged attacks quickly`);
  else if (dpt >= 4.0) reasons.push(`heavy ${dpt} DPT fast-move pressure`);
  else reasons.push(`balanced ${dpt} DPT / ${ept} EPT profile`);

  if (stab) reasons.push(`STAB (${capitalizeType(move.type)})`);
  if (turns <= 2) reasons.push(`responsive ${turns}-turn (${turns * 0.5}s) cadence for easy timing & catches`);
  if (isExclusive) reasons.push(`requires ${tmType}`);

  return {
    moveId: move.moveId,
    name: move.name,
    type: move.type,
    tmType,
    isExclusive,
    dpt,
    ept,
    turns,
    power: move.power,
    reason: isPrimary
      ? `Optimal fast move offering ${reasons.join(', ')}.`
      : `Viable alternative with ${reasons.join(', ')}.`,
  };
}

function buildChargedDetail(
  species: PokemonSpecies,
  move: MoveData,
  roleLabel: 'primary' | 'secondary' | 'alternative',
  partnerMove?: MoveData
): MoveRecommendationDetail {
  const { dpe, energy, power, stab } = getChargedMoveMetrics(move, species.types);
  const { tmType, isExclusive } = getMoveTMAvailability(species, move.moveId, 'charged');
  const buffText = formatBuffText(move);

  const reasons: string[] = [];
  if (energy <= 40) reasons.push(`low ${energy}-energy cost for shield pressure & baiting`);
  else if (energy <= 50) reasons.push(`efficient ${energy}-energy pacing`);
  else reasons.push(`high-impact ${power}-power closing threat (${energy} energy)`);

  reasons.push(`${dpe} DPE${stab ? ' with STAB' : ''}`);

  if (buffText) reasons.push(`stat effect: ${buffText}`);

  if (partnerMove && partnerMove.type !== move.type) {
    // Find notable types this move hits SE that the partner does not
    const speciesTypes = cleanTypes(species.types);
    const hitsWeaknesses = ['water', 'ground', 'grass', 'flying', 'steel', 'dragon', 'fairy', 'fire', 'fighting', 'ice', 'dark', 'ghost'].filter(
      (t) => getTypeEffectiveness(move.type, [t]) > 1.05 && getTypeEffectiveness(partnerMove.type, [t]) <= 1.05
    );
    if (hitsWeaknesses.length > 0 && !speciesTypes.includes(move.type)) {
      reasons.push(
        `expands coverage against ${hitsWeaknesses.slice(0, 3).map(capitalizeType).join(', ')} types`
      );
    }
  }
  if (isExclusive) reasons.push(`requires ${tmType}`);

  const prefix =
    roleLabel === 'primary'
      ? 'Core charged move providing'
      : roleLabel === 'secondary'
      ? 'Recommended second move delivering'
      : 'Alternative option offering';

  return {
    moveId: move.moveId,
    name: move.name,
    type: move.type,
    tmType,
    isExclusive,
    dpe,
    energy,
    power,
    buffText,
    reason: `${prefix} ${reasons.join('; ')}.`,
  };
}

export function analyzeMemberMoveset(
  slot: TeamSlot,
  species: PokemonSpecies,
  movesMap: Map<string, MoveData>,
  ranking?: RankingEntry | null,
  preferBudget = false
): MemberMovesetAnalysis {
  const [recFastId, recCh1Id, recCh2Id] = getBestMovesetIds(species, movesMap, ranking, preferBudget);
  const recFastMove = movesMap.get(recFastId) ?? movesMap.get(species.fastMoves[0])!;
  const recCh1Move = movesMap.get(recCh1Id) ?? movesMap.get(species.chargedMoves[0])!;
  const recCh2Move = recCh2Id ? movesMap.get(recCh2Id) ?? null : null;

  const recommendedFast = buildFastDetail(species, recFastMove, true);
  const recommendedCharged1 = buildChargedDetail(species, recCh1Move, 'primary', recCh2Move ?? undefined);
  const recommendedCharged2 = recCh2Move
    ? buildChargedDetail(species, recCh2Move, 'secondary', recCh1Move)
    : null;

  // Alternatives from PvPoke usage or top scoring remaining moves
  const altFastIds = (ranking?.moves?.fastMoves ?? [])
    .map((m) => m.moveId)
    .filter((id) => id !== recFastMove.moveId && species.fastMoves.includes(id));

  for (const id of species.fastMoves) {
    if (id !== recFastMove.moveId && !altFastIds.includes(id)) altFastIds.push(id);
  }

  const altFast = altFastIds
    .slice(0, 2)
    .map((id) => movesMap.get(id))
    .filter((m): m is MoveData => Boolean(m))
    .map((m) => buildFastDetail(species, m, false));

  const altChargedIds = (ranking?.moves?.chargedMoves ?? [])
    .map((m) => m.moveId)
    .filter(
      (id) =>
        id !== recCh1Move.moveId &&
        id !== recCh2Move?.moveId &&
        id !== 'FRUSTRATION' &&
        species.chargedMoves.includes(id)
    );

  for (const id of species.chargedMoves) {
    if (
      id !== recCh1Move.moveId &&
      id !== recCh2Move?.moveId &&
      id !== 'FRUSTRATION' &&
      !altChargedIds.includes(id)
    ) {
      altChargedIds.push(id);
    }
  }

  const altCharged = altChargedIds
    .slice(0, 3)
    .map((id) => movesMap.get(id))
    .filter((m): m is MoveData => Boolean(m))
    .map((m) => buildChargedDetail(species, m, 'alternative', recCh1Move));

  // Compare user's currently selected moves vs recommended
  const userNotes: string[] = [];
  const userChargedSet = new Set(
    [slot.chargedMove1, slot.hasSecondMove ? slot.chargedMove2 : ''].filter(Boolean)
  );
  const recChargedSet = new Set([recCh1Move.moveId, recCh2Move?.moveId ?? ''].filter(Boolean));

  const fastMatches = slot.fastMove === recFastMove.moveId;
  if (!fastMatches) {
    const currName = movesMap.get(slot.fastMove)?.name ?? slot.fastMove;
    userNotes.push(
      `Your Fast Attack (${currName}) differs from the recommended ${recFastMove.name} (${recommendedFast.tmType}).`
    );
  }

  if (!slot.hasSecondMove && recCh2Move) {
    userNotes.push(
      `Unlocking a second Charged Attack (${recCh2Move.name}) is strongly recommended for PvP coverage and shield baiting (${species.thirdMoveCost ? `${species.thirdMoveCost.toLocaleString()} Stardust` : 'Stardust + Candy'}).`
    );
  }

  if (slot.chargedMove1 === 'FRUSTRATION' || (slot.hasSecondMove && slot.chargedMove2 === 'FRUSTRATION')) {
    userNotes.push(
      `Frustration deals minimal damage in PvP — remove it with a Regular Charged TM during a Team GO Rocket Takeover event.`
    );
  }

  const chargedMatches =
    recChargedSet.size === userChargedSet.size &&
    [...recChargedSet].every((id) => userChargedSet.has(id));

  if (!chargedMatches && slot.hasSecondMove) {
    userNotes.push(
      `Consider switching Charged Attacks to ${recCh1Move.name}${recCh2Move ? ` + ${recCh2Move.name}` : ''} for optimal meta pacing and coverage.`
    );
  }

  const exclusiveMoves = [recommendedFast, recommendedCharged1, recommendedCharged2]
    .filter((m): m is MoveRecommendationDetail => Boolean(m && m.isExclusive));

  if (exclusiveMoves.length > 0) {
    userNotes.push(
      `Event / Elite TM notice: ${exclusiveMoves.map((m) => `${m.name} (${m.tmType})`).join(', ')}.`
    );
  }

  const overallRationale = ranking?.editorNotes
    ? ranking.editorNotes
    : `${recommendedFast.name} provides optimal energy/damage pacing to fuel ${recommendedCharged1.name}${
        recommendedCharged2 ? ` paired with ${recommendedCharged2.name} for dual-type coverage and baiting flexibility` : ''
      }.`;

  return {
    slotId: slot.id,
    speciesId: species.speciesId,
    speciesName: species.speciesName,
    recommendedFast,
    recommendedCharged1,
    recommendedCharged2,
    alternatives: {
      fast: altFast,
      charged: altCharged,
    },
    userMatchesOptimal: fastMatches && chargedMatches,
    userNotes,
    editorNotes: ranking?.editorNotes,
    overallRationale,
  };
}
