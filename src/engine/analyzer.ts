import { PokeDataset, getRankingForPokemon, getRankingLeagueForMode } from '../data/dataStore';
import {
  AnalysisCriterion,
  AppSettings,
  BattleMode,
  MoveData,
  OpponentMatchupRow,
  PokemonSpecies,
  PokemonType,
  RoleAssignment,
  ShieldScenario,
  TeamAnalysisResult,
  TeamImprovementSuggestion,
  TeamSlot,
  TeamVerdict,
  ThreatArchetype,
  TypeCoverageMetric,
} from '../types/pokemon';
import { SimFighter, simulatePvPBattle } from './battleSim';
import { analyzeMemberMoveset, getBestMovesetIds, getFastMoveMetrics } from './moves';
import { computePokemonStats, getDefaultIVsForMode } from './stats';
import {
  ALL_TYPES,
  capitalizeType,
  cleanTypes,
  formatMultiplier,
  getDefensiveProfile,
  getTypeEffectiveness,
} from './typeChart';

function scoreToGrade(score: number): string {
  if (score >= 92) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 78) return 'A-';
  if (score >= 72) return 'B+';
  if (score >= 65) return 'B';
  if (score >= 58) return 'B-';
  if (score >= 50) return 'C+';
  if (score >= 42) return 'C';
  return 'D';
}

export function buildSlotFighter(
  slot: TeamSlot,
  dataset: PokeDataset,
  mode: BattleMode,
  customCap?: number
): SimFighter | null {
  const species = dataset.pokemonById.get(slot.speciesId);
  if (!species) return null;

  const stats = computePokemonStats(
    species,
    mode,
    slot.ivs,
    slot.shadowState,
    slot.customCP,
    customCap
  );

  const { entry } = getRankingForPokemon(dataset, species.speciesId, mode, slot.shadowState === 'shadow');
  const [bestFast, bestCh1, bestCh2] = getBestMovesetIds(species, dataset.movesById, entry);

  const fastMove =
    dataset.movesById.get(slot.fastMove) ??
    dataset.movesById.get(bestFast) ??
    dataset.movesById.get(species.fastMoves[0]);

  if (!fastMove) return null;

  const ch1 =
    dataset.movesById.get(slot.chargedMove1) ??
    dataset.movesById.get(bestCh1) ??
    dataset.movesById.get(species.chargedMoves[0]);

  const ch2 = slot.hasSecondMove
    ? dataset.movesById.get(slot.chargedMove2) ?? (bestCh2 ? dataset.movesById.get(bestCh2) : undefined)
    : undefined;

  const chargedMoves: MoveData[] = [];
  if (ch1) chargedMoves.push(ch1);
  if (ch2 && ch2.moveId !== ch1?.moveId) chargedMoves.push(ch2);

  return {
    species,
    stats,
    fastMove,
    chargedMoves,
  };
}

export function buildMetaFighter(
  speciesId: string,
  dataset: PokeDataset,
  mode: BattleMode,
  customCap?: number
): { fighter: SimFighter; score: number; moveset: string[] } | null {
  const species = dataset.pokemonById.get(speciesId);
  if (!species) return null;

  const league = getRankingLeagueForMode(mode);
  const rankEntry = dataset.rankingsById[league].get(speciesId);
  const defIV = getDefaultIVsForMode(species, mode);
  const isShadow = species.speciesId.endsWith('_shadow') || Boolean(species.tags?.includes('shadow'));

  const stats = computePokemonStats(
    species,
    mode,
    { atk: defIV.atk, def: defIV.def, hp: defIV.hp },
    isShadow ? 'shadow' : 'normal',
    null,
    customCap
  );

  const [fastId, ch1Id, ch2Id] = getBestMovesetIds(species, dataset.movesById, rankEntry);
  const fastMove = dataset.movesById.get(fastId) ?? dataset.movesById.get(species.fastMoves[0]);
  if (!fastMove) return null;

  const chargedMoves: MoveData[] = [];
  const m1 = dataset.movesById.get(ch1Id);
  const m2 = ch2Id ? dataset.movesById.get(ch2Id) : undefined;
  if (m1) chargedMoves.push(m1);
  if (m2 && m2.moveId !== m1?.moveId) chargedMoves.push(m2);

  return {
    fighter: { species, stats, fastMove, chargedMoves },
    score: rankEntry?.score ?? 50,
    moveset: [fastMove.moveId, ...chargedMoves.map((m) => m.moveId)],
  };
}

export function getMetaPool(
  dataset: PokeDataset,
  mode: BattleMode,
  count = 60,
  customCap?: number
): { fighter: SimFighter; score: number; moveset: string[] }[] {
  const league = getRankingLeagueForMode(mode);
  const rankings = dataset.rankings[league];
  const pool: { fighter: SimFighter; score: number; moveset: string[] }[] = [];
  const seenBase = new Set<string>();

  for (const r of rankings) {
    if (pool.length >= count) break;
    // Keep top meta diverse — avoid having both shadow & normal of every species unless top 25
    const base = r.speciesId.replace(/_shadow$/, '');
    if (seenBase.has(base) && pool.length > 25) continue;
    const built = buildMetaFighter(r.speciesId, dataset, mode, customCap);
    if (built) {
      pool.push(built);
      seenBase.add(base);
    }
  }
  return pool;
}

export function simulateTeamAgainstOpponent(
  teamSlots: TeamSlot[],
  teamFighters: SimFighter[],
  opponent: { fighter: SimFighter; score: number; moveset: string[] },
  shields: ShieldScenario,
  roleMap?: Map<string, 'Lead' | 'Safe Swap' | 'Closer'>
): OpponentMatchupRow {
  const memberResults = teamFighters.map((fighter, idx) => {
    const sim = simulatePvPBattle(fighter, opponent.fighter, shields, shields);
    return {
      slotId: teamSlots[idx].id,
      speciesId: fighter.species.speciesId,
      speciesName: fighter.species.speciesName,
      sim,
    };
  });

  let winsCount = 0;
  let lossesCount = 0;
  let neutralCount = 0;

  for (const r of memberResults) {
    if (r.sim.rating >= 540) winsCount++;
    else if (r.sim.rating <= 460) lossesCount++;
    else neutralCount++;
  }

  const sorted = [...memberResults].sort((a, b) => b.sim.rating - a.sim.rating);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  const isCorebreaker =
    (teamFighters.length >= 2 && lossesCount >= teamFighters.length) ||
    (teamFighters.length === 3 && lossesCount >= 2 && best.sim.rating < 540);

  let category: 'defeat' | 'neutral' | 'threat' = 'neutral';
  if (best.sim.rating >= 550 && lossesCount < teamFighters.length) {
    category = lossesCount >= 2 && best.sim.rating < 600 ? 'threat' : 'defeat';
  } else if (best.sim.rating < 480 || isCorebreaker) {
    category = 'threat';
  }

  let threatSeverity: 'critical' | 'high' | 'moderate' | 'low' = 'low';
  if (lossesCount === teamFighters.length && best.sim.rating < 460) {
    threatSeverity = 'critical';
  } else if (isCorebreaker || (lossesCount >= 2 && best.sim.rating < 550)) {
    threatSeverity = 'high';
  } else if (lossesCount >= 2 || best.sim.rating < 520) {
    threatSeverity = 'moderate';
  }

  // Generate actionable switching strategy
  const leadMember = memberResults.find((m) => roleMap?.get(m.slotId) === 'Lead') ?? memberResults[0];
  const swapMember =
    memberResults.find((m) => roleMap?.get(m.slotId) === 'Safe Swap') ??
    memberResults[1] ??
    memberResults[0];

  let switchingStrategy = '';
  if (best.sim.rating >= 600) {
    if (best.slotId === leadMember.slotId) {
      switchingStrategy = `Strong Lead matchup: stay in with ${best.speciesName} (Rating ${best.sim.rating}) and maintain switch advantage.`;
    } else if (leadMember.sim.rating < 450) {
      switchingStrategy = `Dangerous on Lead (${leadMember.speciesName}: ${leadMember.sim.rating}): pivot to ${swapMember.speciesName} as Safe Swap to bait counters, then align ${best.speciesName} (${best.sim.rating}) later.`;
    } else {
      switchingStrategy = `Chip with ${leadMember.speciesName}, and preserve ${best.speciesName} (${best.sim.rating}) to cleanly handle ${opponent.fighter.species.speciesName}.`;
    }
  } else if (best.sim.rating >= 500) {
    switchingStrategy = `Playable matchup: align ${best.speciesName} (${best.sim.rating}) with shield/energy advantage; avoid locking ${worst.speciesName} (${worst.sim.rating}) into it.`;
  } else {
    switchingStrategy = `Corebreaker alert: no teammate wins cleanly (best: ${best.speciesName} at ${best.sim.rating}). Team-effort chip + farm down with ${best.speciesName} and invest shields strategically.`;
  }

  return {
    opponentId: opponent.fighter.species.speciesId,
    opponentName: opponent.fighter.species.speciesName,
    opponentDex: opponent.fighter.species.dex,
    opponentTypes: cleanTypes(opponent.fighter.species.types),
    opponentScore: opponent.score,
    opponentMoveset: opponent.moveset,
    memberResults,
    winsCount,
    lossesCount,
    neutralCount,
    bestMemberSlotId: best.slotId,
    bestMemberName: best.speciesName,
    bestRating: best.sim.rating,
    worstRating: worst.sim.rating,
    category,
    isCorebreaker,
    threatSeverity,
    switchingStrategy,
  };
}

function computeTypeCoverage(
  teamSlots: TeamSlot[],
  teamFighters: SimFighter[]
): TypeCoverageMetric[] {
  return ALL_TYPES.map((type) => {
    let offensiveHits = 0;
    let defensiveResists = 0;
    let defensiveWeaknesses = 0;

    const memberMultipliers = teamFighters.map((fighter, idx) => {
      const defTypes = cleanTypes(fighter.species.types);
      const defensiveMult = getTypeEffectiveness(type, defTypes);
      if (defensiveMult < 0.95) defensiveResists++;
      if (defensiveMult > 1.05) defensiveWeaknesses++;

      // Check best offensive move against this single type
      const allEquippedMoves = [fighter.fastMove, ...fighter.chargedMoves];
      let bestOffensiveMult = 1;
      for (const mv of allEquippedMoves) {
        const eff = getTypeEffectiveness(mv.type, [type]);
        if (eff > bestOffensiveMult) bestOffensiveMult = eff;
      }
      if (bestOffensiveMult > 1.05) offensiveHits++;

      return {
        slotId: teamSlots[idx].id,
        speciesName: fighter.species.speciesName,
        defensiveMult,
        bestOffensiveMult,
      };
    });

    return {
      type,
      offensiveHits,
      defensiveResists,
      defensiveWeaknesses,
      defensiveNet: defensiveResists - defensiveWeaknesses,
      memberMultipliers,
    };
  });
}

function assignOptimalRoles(
  teamSlots: TeamSlot[],
  teamFighters: SimFighter[],
  dataset: PokeDataset,
  mode: BattleMode
): RoleAssignment[] {
  const members = teamFighters.map((f, idx) => {
    const { entry } = getRankingForPokemon(
      dataset,
      f.species.speciesId,
      mode,
      teamSlots[idx].shadowState === 'shadow'
    );
    const scores = entry?.scores ?? [60, 60, 60, 60, 60, 60];
    return {
      slotId: teamSlots[idx].id,
      speciesId: f.species.speciesId,
      speciesName: f.species.speciesName,
      leadScore: scores[0],
      closerScore: scores[1],
      swapScore: scores[2],
      statProduct: f.stats.statProduct,
      chargedEnergies: f.chargedMoves.map((m) => m.energy),
      types: cleanTypes(f.species.types),
    };
  });

  if (members.length === 1) {
    return [
      {
        role: 'Lead',
        slotId: members[0].slotId,
        speciesId: members[0].speciesId,
        speciesName: members[0].speciesName,
        roleScore: members[0].leadScore,
        reason: 'Only Pokémon currently in the roster.',
      },
    ];
  }

  if (members.length === 2) {
    const firstLead = members[0].leadScore + members[1].closerScore >= members[1].leadScore + members[0].closerScore;
    const lead = firstLead ? members[0] : members[1];
    const closer = firstLead ? members[1] : members[0];
    return [
      {
        role: 'Lead',
        slotId: lead.slotId,
        speciesId: lead.speciesId,
        speciesName: lead.speciesName,
        roleScore: lead.leadScore,
        reason: `Higher Lead rating (${lead.leadScore.toFixed(1)}) for opening shield pressure.`,
      },
      {
        role: 'Closer',
        slotId: closer.slotId,
        speciesId: closer.speciesId,
        speciesName: closer.speciesName,
        roleScore: closer.closerScore,
        reason: `Stronger Closer profile (${closer.closerScore.toFixed(1)}) for endgame sweeps.`,
      },
    ];
  }

  // Test all 6 permutations of [Lead, Safe Swap, Closer]
  const perms = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];

  let bestPerm = perms[0];
  let bestSum = -1;
  for (const p of perms) {
    const sum = members[p[0]].leadScore + members[p[1]].swapScore * 1.05 + members[p[2]].closerScore;
    if (sum > bestSum) {
      bestSum = sum;
      bestPerm = p;
    }
  }

  const lead = members[bestPerm[0]];
  const swap = members[bestPerm[1]];
  const closer = members[bestPerm[2]];

  const hasCheapMove = (m: typeof lead) => m.chargedEnergies.some((e) => e <= 45);
  const hasNuke = (m: typeof lead) => m.chargedEnergies.some((e) => e >= 55);

  return [
    {
      role: 'Lead',
      slotId: lead.slotId,
      speciesId: lead.speciesId,
      speciesName: lead.speciesName,
      roleScore: lead.leadScore,
      reason: `Highest Lead efficiency (${lead.leadScore.toFixed(1)})${
        hasCheapMove(lead) ? ' with quick shield-pressuring charged moves' : ''
      } to control early tempo and dictate alignment.`,
    },
    {
      role: 'Safe Swap',
      slotId: swap.slotId,
      speciesId: swap.speciesId,
      speciesName: swap.speciesName,
      roleScore: swap.swapScore,
      reason: `Best Safe Swap score (${swap.swapScore.toFixed(1)}) with neutral play across the meta to pivot out of bad leads and win back shields or switch.`,
    },
    {
      role: 'Closer',
      slotId: closer.slotId,
      speciesId: closer.speciesId,
      speciesName: closer.speciesName,
      roleScore: closer.closerScore,
      reason: `Strongest shields-down Closer (${closer.closerScore.toFixed(1)})${
        hasNuke(closer) ? ' with high-damage closing moves' : ''
      } to sweep once opponent shields are down.`,
    },
  ];
}

function computeScores(
  typeCoverage: TypeCoverageMetric[],
  matchups: OpponentMatchupRow[],
  teamFighters: SimFighter[],
  memberLeagueScores: number[]
) {
  const n = teamFighters.length;
  // 1. Defensive synergy: penalize shared unmitigated weaknesses
  let sharedUnmitigatedCount = 0;
  let coveredDefTypes = 0;
  let coveredOffTypes = 0;

  for (const tc of typeCoverage) {
    if (tc.defensiveResists > 0) coveredDefTypes++;
    if (tc.offensiveHits > 0) coveredOffTypes++;
    if (tc.defensiveWeaknesses >= 2 && tc.defensiveResists === 0) {
      sharedUnmitigatedCount += tc.defensiveWeaknesses === 3 ? 2.5 : 1.25;
    } else if (tc.defensiveWeaknesses >= 2 && tc.defensiveResists > 0) {
      sharedUnmitigatedCount += 0.35;
    }
  }

  const corebreakers = matchups.filter((m) => m.isCorebreaker);
  const criticalCorebreakers = matchups.filter((m) => m.threatSeverity === 'critical');
  const teamHandledCount = matchups.filter((m) => m.bestRating >= 520).length;
  const metaCoverageRatio = matchups.length > 0 ? teamHandledCount / matchups.length : 0.5;

  // Team Synergy Score (0-100): How well members cover each other's holes + handle meta together
  const rawSynergy =
    metaCoverageRatio * 56 +
    (coveredDefTypes / 18) * 26 +
    (coveredOffTypes / 18) * 22 -
    sharedUnmitigatedCount * 7.5 -
    criticalCorebreakers.length * 4.0 -
    Math.max(0, corebreakers.length - criticalCorebreakers.length) * 1.1;

  const synergyScore = Math.max(15, Math.min(99, Math.round(rawSynergy)));

  // Team Balance Score (0-100): Bulk + Offensive Breadth + Defensive Breadth + Individual Meta Viability
  const avgStatProd =
    teamFighters.reduce((acc, f) => acc + f.stats.statProduct, 0) / Math.max(1, n);
  // Normalize bulk roughly per league scale (Great ~1800, Ultra ~3800, Master ~7500+)
  const bulkTarget = teamFighters[0]?.stats.cp > 2600 ? 7200 : teamFighters[0]?.stats.cp > 1600 ? 3800 : 1850;
  const bulkNorm = Math.min(100, Math.round((avgStatProd / bulkTarget) * 82));

  const avgLeagueScore =
    memberLeagueScores.reduce((a, b) => a + b, 0) / Math.max(1, memberLeagueScores.length);

  const offenseScore = Math.min(100, Math.round((coveredOffTypes / 15) * 100));
  const defenseScore = Math.min(
    100,
    Math.max(18, Math.round((coveredDefTypes / 16) * 85 + bulkNorm * 0.25 - sharedUnmitigatedCount * 11))
  );

  const balanceScore = Math.max(
    15,
    Math.min(
      99,
      Math.round(
        offenseScore * 0.24 +
          defenseScore * 0.34 +
          bulkNorm * 0.16 +
          avgLeagueScore * 0.26 -
          criticalCorebreakers.length * 2.5
      )
    )
  );

  let threatLevel: 'Low' | 'Moderate' | 'High' | 'Critical' = 'Low';
  if (criticalCorebreakers.length >= 4 || corebreakers.length >= 14) threatLevel = 'Critical';
  else if (criticalCorebreakers.length >= 2 || corebreakers.length >= 8) threatLevel = 'High';
  else if (criticalCorebreakers.length >= 1 || corebreakers.length >= 4) threatLevel = 'Moderate';

  return {
    synergyScore,
    balanceScore,
    threatLevel,
    offenseScore,
    defenseScore,
    bulkNorm,
    avgStatProd: Math.round(avgStatProd),
    metaCoveragePct: Math.round(metaCoverageRatio * 100),
    corebreakersCount: corebreakers.length,
    criticalCorebreakersCount: criticalCorebreakers.length,
  };
}

function generateImprovements(
  teamSlots: TeamSlot[],
  teamFighters: SimFighter[],
  dataset: PokeDataset,
  mode: BattleMode,
  shields: ShieldScenario,
  metaPool: { fighter: SimFighter; score: number; moveset: string[] }[],
  baselineMatchups: OpponentMatchupRow[],
  baselineScores: ReturnType<typeof computeScores>,
  settings: AppSettings
): TeamImprovementSuggestion[] {
  if (teamSlots.length < 2) return [];

  const league = getRankingLeagueForMode(mode);
  const currentSpeciesBase = new Set(teamSlots.map((s) => s.speciesId.replace(/_shadow$/, '')));

  // Build candidate replacement pool from top 35 meta Pokémon
  const candidateRankings = dataset.rankings[league]
    .filter((r) => {
      const base = r.speciesId.replace(/_shadow$/, '');
      if (currentSpeciesBase.has(base)) return false;
      const isShadow = r.speciesId.endsWith('_shadow');
      if (isShadow && !settings.includeShadowSuggestions) return false;
      const sp = dataset.pokemonById.get(r.speciesId);
      if (!sp || sp.tags?.includes('mega')) return false;
      return true;
    })
    .slice(0, 32);

  // Use a fast subset of top 30 meta opponents + all current corebreakers for fast, accurate comparison
  const corebreakerIds = new Set(
    baselineMatchups.filter((m) => m.isCorebreaker || m.threatSeverity === 'high').map((m) => m.opponentId)
  );
  const evalMeta = metaPool.filter(
    (m, idx) => idx < 28 || corebreakerIds.has(m.fighter.species.speciesId)
  );

  // Pre-compute baseline stats on evalMeta for fair apples-to-apples comparison
  const baseEvalMatchups = evalMeta.map((opp) =>
    simulateTeamAgainstOpponent(teamSlots, teamFighters, opp, shields)
  );
  const baseEvalCorebreakers = baseEvalMatchups.filter((m) => m.isCorebreaker).length;
  const baseEvalWinPct = Math.round(
    (baseEvalMatchups.filter((m) => m.bestRating >= 520).length / Math.max(1, baseEvalMatchups.length)) * 100
  );

  const baseTypeCov = computeTypeCoverage(teamSlots, teamFighters);
  const baseWeakTypes = new Set(
    baseTypeCov
      .filter((t) => t.defensiveWeaknesses >= 2 && t.defensiveResists === 0)
      .map((t) => t.type)
  );
  const baseMemberScores = teamFighters.map((f, idx) => {
    const { entry } = getRankingForPokemon(
      dataset,
      f.species.speciesId,
      mode,
      teamSlots[idx].shadowState === 'shadow'
    );
    return entry?.score ?? 60;
  });

  // Pre-build candidate fighters and simulate them once against evalMeta!
  const candidateSimCache = new Map<
    string,
    {
      fighter: SimFighter;
      score: number;
      moveset: string[];
      simsByOpp: Map<string, ReturnType<typeof simulatePvPBattle>>;
      requiresEliteTM: boolean;
    }
  >();

  for (const r of candidateRankings) {
    const built = buildMetaFighter(r.speciesId, dataset, mode, settings.customCPCap);
    if (!built) continue;
    const sp = built.fighter.species;
    const requiresEliteTM = built.moveset.some((m) => sp.eliteMoves?.includes(m));
    if (settings.preferBudgetMovesets && requiresEliteTM) continue;

    const simsByOpp = new Map<string, ReturnType<typeof simulatePvPBattle>>();
    for (const opp of evalMeta) {
      simsByOpp.set(
        opp.fighter.species.speciesId,
        simulatePvPBattle(built.fighter, opp.fighter, shields, shields)
      );
    }
    candidateSimCache.set(r.speciesId, {
      ...built,
      simsByOpp,
      requiresEliteTM,
    });
  }

  // Also cache existing members' sims against evalMeta
  const existingSims = teamFighters.map((fighter) => {
    const map = new Map<string, ReturnType<typeof simulatePvPBattle>>();
    for (const opp of evalMeta) {
      map.set(opp.fighter.species.speciesId, simulatePvPBattle(fighter, opp.fighter, shields, shields));
    }
    return map;
  });

  const bestPerSlot: TeamImprovementSuggestion[] = [];

  for (let slotIdx = 0; slotIdx < teamSlots.length; slotIdx++) {
    const replacedSlot = teamSlots[slotIdx];
    const replacedFighter = teamFighters[slotIdx];

    let bestCandidate: {
      gainScore: number;
      suggestion: TeamImprovementSuggestion;
    } | null = null;

    for (const [candId, cand] of candidateSimCache.entries()) {
      const newFighters = teamFighters.map((f, i) => (i === slotIdx ? cand.fighter : f));
      const newSlots = teamSlots.map((s, i) =>
        i === slotIdx
          ? {
              ...s,
              speciesId: candId,
              shadowState: (candId.endsWith('_shadow') ? 'shadow' : 'normal') as TeamSlot['shadowState'],
              fastMove: cand.moveset[0] ?? '',
              chargedMove1: cand.moveset[1] ?? '',
              chargedMove2: cand.moveset[2] ?? '',
              hasSecondMove: Boolean(cand.moveset[2]),
            }
          : s
      );

      // Reconstruct matchups instantaneously from cached sims!
      const newMatchups: OpponentMatchupRow[] = evalMeta.map((opp) => {
        const oppId = opp.fighter.species.speciesId;
        const memberResults = newFighters.map((f, i) => {
          const sim = i === slotIdx ? cand.simsByOpp.get(oppId)! : existingSims[i].get(oppId)!;
          return {
            slotId: newSlots[i].id,
            speciesId: f.species.speciesId,
            speciesName: f.species.speciesName,
            sim,
          };
        });
        let winsCount = 0;
        let lossesCount = 0;
        let neutralCount = 0;
        for (const r of memberResults) {
          if (r.sim.rating >= 540) winsCount++;
          else if (r.sim.rating <= 460) lossesCount++;
          else neutralCount++;
        }
        const sorted = [...memberResults].sort((a, b) => b.sim.rating - a.sim.rating);
        const best = sorted[0];
        const worst = sorted[sorted.length - 1];
        const isCorebreaker =
          lossesCount >= newFighters.length ||
          (newFighters.length === 3 && lossesCount >= 2 && best.sim.rating < 540);
        const threatSeverity: OpponentMatchupRow['threatSeverity'] =
          lossesCount === newFighters.length && best.sim.rating < 460
            ? 'critical'
            : isCorebreaker
            ? 'high'
            : 'low';

        return {
          opponentId: oppId,
          opponentName: opp.fighter.species.speciesName,
          opponentDex: opp.fighter.species.dex,
          opponentTypes: cleanTypes(opp.fighter.species.types),
          opponentScore: opp.score,
          opponentMoveset: opp.moveset,
          memberResults,
          winsCount,
          lossesCount,
          neutralCount,
          bestMemberSlotId: best.slotId,
          bestMemberName: best.speciesName,
          bestRating: best.sim.rating,
          worstRating: worst.sim.rating,
          category: best.sim.rating >= 550 ? 'defeat' : isCorebreaker ? 'threat' : 'neutral',
          isCorebreaker,
          threatSeverity,
          switchingStrategy: '',
        };
      });

      const newTypeCov = computeTypeCoverage(newSlots, newFighters);
      const newMemberScores = baseMemberScores.map((sc, i) => (i === slotIdx ? cand.score : sc));
      const newScores = computeScores(newTypeCov, newMatchups, newFighters, newMemberScores);

      const newCorebreakers = newMatchups.filter((m) => m.isCorebreaker).length;
      const newWinPct = Math.round(
        (newMatchups.filter((m) => m.bestRating >= 520).length / Math.max(1, newMatchups.length)) * 100
      );

      const synergyDelta = newScores.synergyScore - baselineScores.synergyScore;
      const balanceDelta = newScores.balanceScore - baselineScores.balanceScore;
      const cbDelta = baseEvalCorebreakers - newCorebreakers;

      const gainScore = synergyDelta * 1.4 + balanceDelta * 0.9 + cbDelta * 5 + (newWinPct - baseEvalWinPct) * 0.8;

      if (!bestCandidate || gainScore > bestCandidate.gainScore) {
        // Identify exact weaknesses fixed & introduced
        const newWeakTypes = new Set(
          newTypeCov
            .filter((t) => t.defensiveWeaknesses >= 2 && t.defensiveResists === 0)
            .map((t) => t.type)
        );

        const weaknessesFixed: string[] = [];
        for (const wt of baseWeakTypes) {
          if (!newWeakTypes.has(wt)) {
            weaknessesFixed.push(`Eliminates unmitigated shared ${capitalizeType(wt)} weakness`);
          }
        }

        // Corebreakers flipped from threat to handled
        const flippedOpps: string[] = [];
        for (let mIdx = 0; mIdx < evalMeta.length; mIdx++) {
          if (baseEvalMatchups[mIdx].isCorebreaker && !newMatchups[mIdx].isCorebreaker) {
            flippedOpps.push(evalMeta[mIdx].fighter.species.speciesName);
          }
        }
        if (flippedOpps.length > 0) {
          weaknessesFixed.push(`Neutralizes corebreakers: ${flippedOpps.slice(0, 3).join(', ')}`);
        }

        // New offensive coverage gained
        const advantagesAdded: string[] = [];
        const newOffTypes = newTypeCov
          .filter((tc, idx) => tc.offensiveHits > 0 && baseTypeCov[idx].offensiveHits === 0)
          .map((tc) => capitalizeType(tc.type));
        if (newOffTypes.length > 0) {
          advantagesAdded.push(`Adds super-effective coverage vs ${newOffTypes.slice(0, 4).join(', ')}`);
        }
        const newResTypes = newTypeCov
          .filter((tc, idx) => tc.defensiveResists > 0 && baseTypeCov[idx].defensiveResists === 0)
          .map((tc) => capitalizeType(tc.type));
        if (newResTypes.length > 0) {
          advantagesAdded.push(`Adds defensive resistance to ${newResTypes.slice(0, 4).join(', ')}`);
        }
        if (newWinPct > baseEvalWinPct) {
          advantagesAdded.push(`Improves team meta coverage from ${baseEvalWinPct}% to ${newWinPct}%`);
        }

        // New weaknesses introduced (honest trade-offs)
        const newWeaknessesIntroduced: string[] = [];
        for (const nwt of newWeakTypes) {
          if (!baseWeakTypes.has(nwt)) {
            newWeaknessesIntroduced.push(`Introduces shared ${capitalizeType(nwt)} vulnerability`);
          }
        }
        const newThreats: string[] = [];
        for (let mIdx = 0; mIdx < evalMeta.length; mIdx++) {
          if (!baseEvalMatchups[mIdx].isCorebreaker && newMatchups[mIdx].isCorebreaker) {
            newThreats.push(evalMeta[mIdx].fighter.species.speciesName);
          }
        }
        if (newThreats.length > 0) {
          newWeaknessesIntroduced.push(`Creates tougher matchups vs ${newThreats.slice(0, 3).join(', ')}`);
        }
        if (cand.requiresEliteTM) {
          newWeaknessesIntroduced.push(`Recommended moveset uses an Elite TM / event-exclusive move`);
        }
        if (newWeaknessesIntroduced.length === 0) {
          newWeaknessesIntroduced.push('No major new shared type weaknesses introduced');
        }

        if (weaknessesFixed.length === 0) {
          weaknessesFixed.push(
            cbDelta > 0
              ? `Reduces corebreaker threats from ${baseEvalCorebreakers} to ${newCorebreakers}`
              : `Improves overall defensive stability and matchup spread`
          );
        }
        if (advantagesAdded.length === 0) {
          advantagesAdded.push(`Higher league meta consistency (${cand.score.toFixed(1)} PvPoke score)`);
        }

        // Build natural readable headline
        const strongTypes = baseTypeCov
          .filter((t) => t.offensiveHits >= 2)
          .slice(0, 2)
          .map((t) => capitalizeType(t.type));
        const weakList = [...baseWeakTypes].slice(0, 2).map(capitalizeType);
        const headline =
          weakList.length > 0
            ? `Your team ${
                strongTypes.length > 0 ? `has strong ${strongTypes.join(' & ')} pressure, but ` : ''
              }struggles against ${weakList.join(' & ')}-type opponents. Consider replacing ${
                replacedFighter.species.speciesName
              } with ${cand.fighter.species.speciesName}.`
            : flippedOpps.length > 0
            ? `Replacing ${replacedFighter.species.speciesName} with ${
                cand.fighter.species.speciesName
              } directly patches threats like ${flippedOpps.slice(0, 2).join(' & ')} while boosting synergy.`
            : `Consider replacing ${replacedFighter.species.speciesName} with ${cand.fighter.species.speciesName} for stronger overall meta balance and coverage.`;

        bestCandidate = {
          gainScore,
          suggestion: {
            id: `imp-${replacedSlot.id}-${candId}`,
            replaceSlotId: replacedSlot.id,
            replacedSpeciesId: replacedFighter.species.speciesId,
            replacedName: replacedFighter.species.speciesName,
            suggestedSpeciesId: candId,
            suggestedName: cand.fighter.species.speciesName,
            suggestedDex: cand.fighter.species.dex,
            suggestedTypes: cleanTypes(cand.fighter.species.types),
            suggestedMoveset: cand.moveset,
            headline,
            weaknessesFixed,
            advantagesAdded,
            newWeaknessesIntroduced,
            synergyBefore: baselineScores.synergyScore,
            synergyAfter: Math.max(15, Math.min(99, baselineScores.synergyScore + Math.round(synergyDelta))),
            balanceBefore: baselineScores.balanceScore,
            balanceAfter: Math.max(15, Math.min(99, baselineScores.balanceScore + Math.round(balanceDelta))),
            corebreakersBefore: baselineScores.corebreakersCount,
            corebreakersAfter: Math.max(0, baselineScores.corebreakersCount - cbDelta),
            metaWinRateBefore: baseEvalWinPct,
            metaWinRateAfter: newWinPct,
            improvesSynergy: synergyDelta > 0 || cbDelta > 0,
            requiresEliteTM: cand.requiresEliteTM,
          },
        };
      }
    }

    if (bestCandidate && bestCandidate.gainScore > -2) {
      bestPerSlot.push(bestCandidate.suggestion);
    }
  }

  return bestPerSlot.sort(
    (a, b) =>
      b.synergyAfter - b.synergyBefore + (b.corebreakersBefore - b.corebreakersAfter) * 4 -
      (a.synergyAfter - a.synergyBefore + (a.corebreakersBefore - a.corebreakersAfter) * 4)
  );
}

/**
 * Main Complete Team Analysis entry point.
 */
export function analyzeTeam(
  slots: TeamSlot[],
  dataset: PokeDataset,
  mode: BattleMode,
  shields: ShieldScenario,
  settings: AppSettings
): TeamAnalysisResult | null {
  const validSlots: TeamSlot[] = [];
  const teamFighters: SimFighter[] = [];

  for (const s of slots) {
    const f = buildSlotFighter(s, dataset, mode, settings.customCPCap);
    if (f) {
      validSlots.push(s);
      teamFighters.push(f);
    }
  }

  if (teamFighters.length === 0) return null;

  // 1. Optimal role assignment
  const roleAssignments = assignOptimalRoles(validSlots, teamFighters, dataset, mode);
  const roleMap = new Map<string, 'Lead' | 'Safe Swap' | 'Closer'>();
  roleAssignments.forEach((r) => roleMap.set(r.slotId, r.role));

  // 2. Type coverage matrix
  const typeCoverage = computeTypeCoverage(validSlots, teamFighters);

  // 3. Live battle simulations against Top 60 Meta Pokémon in the selected league
  const metaPool = getMetaPool(dataset, mode, 60, settings.customCPCap);
  const matchups = metaPool.map((opp) =>
    simulateTeamAgainstOpponent(validSlots, teamFighters, opp, shields, roleMap)
  );

  // 4. Individual performance cards
  const memberLeagueScores: number[] = [];
  const rawCards = teamFighters.map((f, idx) => {
    const slot = validSlots[idx];
    const { entry, rank } = getRankingForPokemon(
      dataset,
      f.species.speciesId,
      mode,
      slot.shadowState === 'shadow'
    );
    const leagueScore = entry?.score ?? 55;
    memberLeagueScores.push(leagueScore);

    let metaWins = 0;
    let metaLosses = 0;
    let metaDraws = 0;
    for (const m of matchups) {
      const r = m.memberResults[idx].sim.rating;
      if (r >= 520) metaWins++;
      else if (r <= 480) metaLosses++;
      else metaDraws++;
    }
    const metaWinRate = matchups.length > 0 ? Math.round((metaWins / matchups.length) * 100) : 50;

    const allMoves = [f.fastMove, ...f.chargedMoves];
    const offensiveTypesCovered = ALL_TYPES.filter((t) =>
      allMoves.some((mv) => getTypeEffectiveness(mv.type, [t]) > 1.05)
    );
    const defProfile = getDefensiveProfile(f.species.types);
    const defensiveTypesResisted = [
      ...defProfile.tripleResist,
      ...defProfile.doubleResist,
      ...defProfile.resist,
    ].map((x) => x.type);
    const weaknessCount = defProfile.doubleWeak.length + defProfile.weak.length;

    const sc = entry?.scores ?? [55, 55, 55, 55, 55, 55];

    return {
      slotId: slot.id,
      speciesId: f.species.speciesId,
      speciesName: f.species.speciesName,
      dex: f.species.dex,
      types: cleanTypes(f.species.types),
      shadowState: slot.shadowState,
      stats: f.stats,
      leagueScore,
      leagueRank: rank,
      roleScores: {
        lead: sc[0],
        closer: sc[1],
        safeSwap: sc[2],
        charger: sc[3],
        attacker: sc[4],
        consistency: sc[5],
      },
      assignedRole: roleMap.get(slot.id) ?? 'Lead',
      metaWinRate,
      metaWins,
      metaLosses,
      metaDraws,
      offensiveTypesCovered,
      defensiveTypesResisted,
      weaknessCount,
      isStrongest: false,
      isMostVulnerable: false,
    };
  });

  // Identify strongest & most vulnerable members
  const byStrength = [...rawCards].sort(
    (a, b) => b.metaWinRate * 0.55 + b.leagueScore * 0.45 - (a.metaWinRate * 0.55 + a.leagueScore * 0.45)
  );
  const strongestCard = byStrength[0];
  strongestCard.isStrongest = true;

  const byVulnerability = [...rawCards].sort((a, b) => {
    const aRisk = a.weaknessCount * 7 - a.metaWinRate * 0.6 - a.leagueScore * 0.4;
    const bRisk = b.weaknessCount * 7 - b.metaWinRate * 0.6 - b.leagueScore * 0.4;
    return bRisk - aRisk;
  });
  const mostVulnerableCard = rawCards.length > 1 ? byVulnerability[0] : null;
  if (mostVulnerableCard && mostVulnerableCard.slotId !== strongestCard.slotId) {
    mostVulnerableCard.isMostVulnerable = true;
  }

  // 5. Team Strengths
  const bestOffCard = [...rawCards].sort(
    (a, b) => b.offensiveTypesCovered.length - a.offensiveTypesCovered.length
  )[0];
  const bestDefCard = [...rawCards].sort(
    (a, b) =>
      b.defensiveTypesResisted.length -
      b.weaknessCount -
      (a.defensiveTypesResisted.length - a.weaknessCount)
  )[0];

  const typeAdvantages = typeCoverage
    .filter((tc) => tc.offensiveHits >= 1 && tc.defensiveResists >= 1 && tc.defensiveWeaknesses === 0)
    .map((tc) => tc.type);

  // Complementary core pairs
  const complementaryPairs: { memberA: string; memberB: string; synergyDescription: string }[] = [];
  for (let i = 0; i < teamFighters.length; i++) {
    for (let j = i + 1; j < teamFighters.length; j++) {
      const a = teamFighters[i];
      const b = teamFighters[j];
      const aWeak = ALL_TYPES.filter((t) => getTypeEffectiveness(t, a.species.types) > 1.05);
      const bWeak = ALL_TYPES.filter((t) => getTypeEffectiveness(t, b.species.types) > 1.05);
      const bCoversA = aWeak.filter((t) => getTypeEffectiveness(t, b.species.types) < 0.95);
      const aCoversB = bWeak.filter((t) => getTypeEffectiveness(t, a.species.types) < 0.95);

      if (bCoversA.length > 0 || aCoversB.length > 0) {
        const parts: string[] = [];
        if (bCoversA.length > 0) {
          parts.push(
            `${b.species.speciesName} resists ${a.species.speciesName}'s ${bCoversA
              .slice(0, 3)
              .map(capitalizeType)
              .join(', ')} weaknesses`
          );
        }
        if (aCoversB.length > 0) {
          parts.push(
            `${a.species.speciesName} resists ${b.species.speciesName}'s ${aCoversB
              .slice(0, 3)
              .map(capitalizeType)
              .join(', ')} weaknesses`
          );
        }
        complementaryPairs.push({
          memberA: a.species.speciesName,
          memberB: b.species.speciesName,
          synergyDescription: parts.join(', while ') + '.',
        });
      }
    }
  }

  // 6. Team Weaknesses
  const sharedWeaknesses = typeCoverage
    .filter((tc) => tc.defensiveWeaknesses >= 2)
    .map((tc) => ({
      type: tc.type,
      members: tc.memberMultipliers
        .filter((m) => m.defensiveMult > 1.05)
        .map((m) => ({ name: m.speciesName, multiplier: m.defensiveMult })),
    }))
    .sort((a, b) => b.members.length - a.members.length);

  const threateningTypes = typeCoverage
    .filter((tc) => tc.defensiveWeaknesses >= 2 || (tc.defensiveWeaknesses >= 1 && tc.defensiveResists === 0 && tc.memberMultipliers.some((m) => m.defensiveMult >= 2.5)))
    .map((tc) => {
      const weakMembers = tc.memberMultipliers
        .filter((m) => m.defensiveMult > 1.05)
        .map((m) => `${m.speciesName} (${formatMultiplier(m.defensiveMult)})`);
      const severity: 'critical' | 'high' | 'moderate' =
        tc.defensiveWeaknesses === teamFighters.length && tc.defensiveResists === 0
          ? 'critical'
          : tc.defensiveWeaknesses >= 2 && tc.defensiveResists === 0
          ? 'high'
          : 'moderate';
      const explanation =
        tc.defensiveResists === 0
          ? `No teammate resists ${capitalizeType(tc.type)} attacks; ${weakMembers.join(', ')} take super-effective damage.`
          : `${weakMembers.length} teammates are weak to ${capitalizeType(tc.type)}, putting heavy pressure on your sole resist.`;
      return { type: tc.type, weakMembers, severity, explanation };
    })
    .sort((a, b) => {
      const order = { critical: 3, high: 2, moderate: 1 };
      return order[b.severity] - order[a.severity];
    });

  const missingOffensiveCoverage = typeCoverage
    .filter((tc) => tc.offensiveHits === 0)
    .map((tc) => tc.type);

  const multiMemberCounters = [...matchups]
    .filter((m) => m.lossesCount >= 2 || m.isCorebreaker)
    .sort((a, b) => {
      if (b.lossesCount !== a.lossesCount) return b.lossesCount - a.lossesCount;
      return a.bestRating - b.bestRating;
    });

  // 7. Scores & Visual Explanations
  const scoreBundle = computeScores(typeCoverage, matchups, teamFighters, memberLeagueScores);

  const synergyGrade = scoreToGrade(scoreBundle.synergyScore);
  const balanceGrade = scoreToGrade(scoreBundle.balanceScore);

  const synergyExplanation = `Handles ${scoreBundle.metaCoveragePct}% of top ${matchups.length} league meta threats with ${
    scoreBundle.corebreakersCount
  } multi-member corebreaker${scoreBundle.corebreakersCount === 1 ? '' : 's'} and ${
    threateningTypes.filter((t) => t.severity !== 'moderate').length
  } unmitigated shared type hole${
    threateningTypes.filter((t) => t.severity !== 'moderate').length === 1 ? '' : 's'
  }.`;

  const balanceExplanation = `Combines ${scoreBundle.offenseScore}/100 offensive type reach, ${scoreBundle.defenseScore}/100 defensive breadth, and ${scoreBundle.bulkNorm}/100 average bulk (Stat Product ${scoreBundle.avgStatProd.toLocaleString()}).`;

  const threatExplanation =
    scoreBundle.threatLevel === 'Low'
      ? 'Very few meta Pokémon can sweep multiple teammates; safe alignment play is reliable.'
      : scoreBundle.threatLevel === 'Moderate'
      ? `${scoreBundle.corebreakersCount} meta threats pressure multiple teammates — shield & alignment management is key.`
      : scoreBundle.threatLevel === 'High'
      ? `${scoreBundle.corebreakersCount} corebreakers (${scoreBundle.criticalCorebreakersCount} severe) can beat 2–3 teammates; consider a roster adjustment.`
      : `Severe vulnerability: ${scoreBundle.criticalCorebreakersCount} top meta Pokémon sweep the entire team in even shields.`;

  const defensiveBalanceVerdict = {
    sufficient: scoreBundle.defenseScore >= 65 && scoreBundle.bulkNorm >= 62 && threateningTypes.filter((t) => t.severity === 'critical').length === 0,
    avgStatProduct: scoreBundle.avgStatProd,
    summary:
      scoreBundle.defenseScore >= 65 && scoreBundle.bulkNorm >= 62
        ? `Strong defensive balance (avg Stat Product ${scoreBundle.avgStatProd.toLocaleString()}) with broad type resistances across the roster.`
        : `Defensive balance needs attention: ${
            scoreBundle.bulkNorm < 62 ? 'the roster is relatively glassy and shield-dependent' : 'unmitigated shared type weaknesses leave your safe swap exposed'
          }.`,
  };

  // Radar Chart 5 Axes
  const avgSwapScore = Math.round(
    rawCards.reduce((acc, c) => acc + c.roleScores.safeSwap, 0) / Math.max(1, rawCards.length)
  );
  const avgConsistency = Math.round(
    rawCards.reduce((acc, c) => acc + c.roleScores.consistency, 0) / Math.max(1, rawCards.length)
  );

  const radarMetrics = [
    {
      metric: 'Offense',
      score: scoreBundle.offenseScore,
      fullMark: 100,
      explanation: `Equipped moves hit ${18 - missingOffensiveCoverage.length}/18 types super effectively.`,
    },
    {
      metric: 'Defense & Bulk',
      score: Math.round((scoreBundle.defenseScore + scoreBundle.bulkNorm) / 2),
      fullMark: 100,
      explanation: `Average Stat Product ${scoreBundle.avgStatProd.toLocaleString()} with ${
        typeCoverage.filter((t) => t.defensiveResists > 0).length
      }/18 types resisted.`,
    },
    {
      metric: 'Synergy',
      score: scoreBundle.synergyScore,
      fullMark: 100,
      explanation: synergyExplanation,
    },
    {
      metric: 'Flexibility',
      score: Math.min(100, avgSwapScore),
      fullMark: 100,
      explanation: `Average Safe Swap & pivot resilience across neutral meta matchups.`,
    },
    {
      metric: 'Consistency',
      score: Math.min(100, avgConsistency),
      fullMark: 100,
      explanation: `Reliability of moveset pacing without heavy bait dependency.`,
    },
  ];

  // 8. Moveset Recommendations
  const movesetRecommendations = validSlots.map((slot, idx) => {
    const sp = teamFighters[idx].species;
    const { entry } = getRankingForPokemon(dataset, sp.speciesId, mode, slot.shadowState === 'shadow');
    return analyzeMemberMoveset(slot, sp, dataset.movesById, entry, settings.preferBudgetMovesets);
  });

  // 9. Opponent Encounter Archetype Analysis
  const archetypes: ThreatArchetype[] = [];
  for (const t of threateningTypes.slice(0, 6)) {
    const tc = typeCoverage.find((x) => x.type === t.type)!;
    const resistingMembers = tc.memberMultipliers
      .filter((m) => m.defensiveMult < 0.95)
      .map((m) => m.speciesName);

    const dangerousOpps = matchups
      .filter((m) => m.opponentTypes.includes(t.type) && (m.lossesCount >= 2 || m.bestRating < 530))
      .sort((a, b) => b.lossesCount - a.lossesCount || a.bestRating - b.bestRating)
      .slice(0, 5)
      .map((m) => ({
        speciesId: m.opponentId,
        speciesName: m.opponentName,
        dex: m.opponentDex,
        score: m.opponentScore,
        beatsCount: m.lossesCount,
      }));

    if (dangerousOpps.length > 0 || t.severity !== 'moderate') {
      archetypes.push({
        type: t.type,
        label: `${capitalizeType(t.type)}-Type Pressure`,
        severity: t.severity,
        weakMembers: t.weakMembers,
        resistingMembers,
        dangerousOpponents: dangerousOpps,
        explanation:
          dangerousOpps.length > 0
            ? `Common ${capitalizeType(t.type)}-type meta staples like ${dangerousOpps
                .slice(0, 3)
                .map((d) => d.speciesName)
                .join(', ')} threaten ${t.weakMembers.length} of your Pokémon.`
            : t.explanation,
      });
    }
  }

  // Also detect dominant non-shared-weakness corebreaker types (e.g., neutral bulk threats)
  if (archetypes.length < 3 && multiMemberCounters.length > 0) {
    const typeCounts = new Map<PokemonType, OpponentMatchupRow[]>();
    for (const c of multiMemberCounters.slice(0, 12)) {
      for (const ty of c.opponentTypes) {
        if (archetypes.some((a) => a.type === ty)) continue;
        const arr = typeCounts.get(ty) ?? [];
        arr.push(c);
        typeCounts.set(ty, arr);
      }
    }
    const topExtra = [...typeCounts.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 2);

    for (const [ty, list] of topExtra) {
      const tc = typeCoverage.find((x) => x.type === ty)!;
      archetypes.push({
        type: ty,
        label: `${capitalizeType(ty)}-Type Meta Corebreakers`,
        severity: list.some((x) => x.threatSeverity === 'critical') ? 'high' : 'moderate',
        weakMembers: tc.memberMultipliers
          .filter((m) => m.defensiveMult > 1.05)
          .map((m) => `${m.speciesName} (${formatMultiplier(m.defensiveMult)})`),
        resistingMembers: tc.memberMultipliers
          .filter((m) => m.defensiveMult < 0.95)
          .map((m) => m.speciesName),
        dangerousOpponents: list.slice(0, 4).map((m) => ({
          speciesId: m.opponentId,
          speciesName: m.opponentName,
          dex: m.opponentDex,
          score: m.opponentScore,
          beatsCount: m.lossesCount,
        })),
        explanation: `Even without a pure type sweep, high-ranking ${capitalizeType(ty)} threats (${list
          .slice(0, 3)
          .map((x) => x.opponentName)
          .join(', ')}) outpace or overpower multiple teammates in simulated ${shields}v${shields} shield battles.`,
      });
    }
  }

  // 10. Team Improvement Suggestions (Live Simulation Optimizer!)
  const improvements = generateImprovements(
    validSlots,
    teamFighters,
    dataset,
    mode,
    shields,
    metaPool,
    matchups,
    scoreBundle,
    settings
  );

  // 11. Compute all 12 plain-English analysis criteria (A–L) and overall verdict
  const overallScore = Math.round(scoreBundle.synergyScore * 0.54 + scoreBundle.balanceScore * 0.46);
  const verdict: TeamVerdict =
    overallScore >= 82 && scoreBundle.threatLevel !== 'Critical'
      ? 'EXCELLENT'
      : overallScore >= 68 && scoreBundle.threatLevel !== 'Critical'
      ? 'GOOD'
      : overallScore >= 52
      ? 'AVERAGE'
      : 'WEAK';

  const verdictSummary =
    verdict === 'EXCELLENT'
      ? `Well-rounded, high-synergy roster handling ${scoreBundle.metaCoveragePct}% of top meta threats with strong role balance.`
      : verdict === 'GOOD'
      ? `Solid, competitive team covering ${scoreBundle.metaCoveragePct}% of top meta threats with manageable weaknesses.`
      : verdict === 'AVERAGE'
      ? `Playable team with clear gaps — ${scoreBundle.corebreakersCount} meta threats pressure multiple teammates.`
      : `Vulnerable team structure with major shared weaknesses or ${scoreBundle.corebreakersCount} corebreakers; roster changes strongly recommended.`;

  const statusOf = (sc: number): AnalysisCriterion['status'] =>
    sc >= 78 ? 'Strong' : sc >= 58 ? 'Solid' : 'Needs Work';

  const fastHitTypes = new Set<PokemonType>();
  const chargedHitTypes = new Set<PokemonType>();
  let totalEpt = 0;
  let cheapChargedCount = 0;
  let totalChargedCount = 0;

  for (const f of teamFighters) {
    const fm = getFastMoveMetrics(f.fastMove, f.species.types);
    totalEpt += fm.ept;
    for (const t of ALL_TYPES) {
      if (getTypeEffectiveness(f.fastMove.type, [t]) > 1.05) fastHitTypes.add(t);
    }
    for (const cm of f.chargedMoves) {
      totalChargedCount++;
      if (cm.energy <= 45) cheapChargedCount++;
      for (const t of ALL_TYPES) {
        if (getTypeEffectiveness(cm.type, [t]) > 1.05) chargedHitTypes.add(t);
      }
    }
  }

  const avgEpt = totalEpt / Math.max(1, teamFighters.length);
  const fastCovScore = Math.min(100, Math.round((fastHitTypes.size / 10) * 100));
  const chargedCovScore = Math.min(100, Math.round((chargedHitTypes.size / 14) * 100));
  const energyGenScore = Math.min(100, Math.round((avgEpt / 4.2) * 95));
  const shieldPressureScore = Math.min(
    100,
    Math.round((cheapChargedCount / Math.max(1, teamFighters.length)) * 55 + energyGenScore * 0.45)
  );
  const sharedWeakScore = Math.max(
    15,
    100 -
      threateningTypes.filter((t) => t.severity === 'critical').length * 38 -
      threateningTypes.filter((t) => t.severity === 'high').length * 22 -
      threateningTypes.filter((t) => t.severity === 'moderate').length * 10
  );

  const leadObj = roleAssignments.find((r) => r.role === 'Lead');
  const swapObj = roleAssignments.find((r) => r.role === 'Safe Swap');
  const closerObj = roleAssignments.find((r) => r.role === 'Closer');
  const leadScoreVal = Math.min(100, Math.round(leadObj?.roleScore ?? 60));
  const swapScoreVal = Math.min(100, Math.round(swapObj?.roleScore ?? 60));
  const closerScoreVal = Math.min(100, Math.round(closerObj?.roleScore ?? 60));

  const coveredDefCount = typeCoverage.filter((t) => t.defensiveResists > 0).length;
  const coveredOffCount = 18 - missingOffensiveCoverage.length;
  const typeCovScore = Math.round((coveredDefCount / 18) * 50 + (coveredOffCount / 18) * 50);

  const criteriaBreakdown: AnalysisCriterion[] = [
    {
      id: 'type-coverage',
      label: 'Type Coverage',
      score: typeCovScore,
      status: statusOf(typeCovScore),
      explanation: `Resists ${coveredDefCount}/18 types defensively and hits ${coveredOffCount}/18 types super effectively.`,
    },
    {
      id: 'shared-weaknesses',
      label: 'Shared Weaknesses',
      score: sharedWeakScore,
      status: statusOf(sharedWeakScore),
      explanation:
        sharedWeaknesses.length === 0
          ? 'No shared weaknesses across your roster.'
          : `${sharedWeaknesses.length} shared weakness type(s): ${sharedWeaknesses
              .slice(0, 3)
              .map((s) => capitalizeType(s.type))
              .join(', ')}.`,
    },
    {
      id: 'defensive-balance',
      label: 'Defensive Balance',
      score: scoreBundle.defenseScore,
      status: statusOf(scoreBundle.defenseScore),
      explanation: defensiveBalanceVerdict.summary,
    },
    {
      id: 'offensive-coverage',
      label: 'Offensive Coverage',
      score: scoreBundle.offenseScore,
      status: statusOf(scoreBundle.offenseScore),
      explanation: `Equipped attacks deal super-effective 1.6× damage to ${coveredOffCount} of 18 types.`,
    },
    {
      id: 'team-synergy',
      label: 'Team Synergy',
      score: scoreBundle.synergyScore,
      status: statusOf(scoreBundle.synergyScore),
      explanation: synergyExplanation,
    },
    {
      id: 'fast-move-coverage',
      label: 'Fast Move Coverage',
      score: fastCovScore,
      status: statusOf(fastCovScore),
      explanation: `Fast attacks hit ${fastHitTypes.size} types super effectively (${teamFighters
        .map((f) => f.fastMove.name)
        .join(', ')}).`,
    },
    {
      id: 'charged-move-coverage',
      label: 'Charged Move Coverage',
      score: chargedCovScore,
      status: statusOf(chargedCovScore),
      explanation: `${totalChargedCount} equipped charged move(s) threaten ${chargedHitTypes.size} types super effectively.`,
    },
    {
      id: 'shield-pressure',
      label: 'Shield Pressure',
      score: shieldPressureScore,
      status: statusOf(shieldPressureScore),
      explanation: `${cheapChargedCount} fast-charging (≤45 energy) charged move(s) help force shields early.`,
    },
    {
      id: 'energy-generation',
      label: 'Energy Generation',
      score: energyGenScore,
      status: statusOf(energyGenScore),
      explanation: `Average fast-move energy gain is ${avgEpt.toFixed(2)} EPT across the roster.`,
    },
    {
      id: 'lead-potential',
      label: 'Lead Potential',
      score: leadScoreVal,
      status: statusOf(leadScoreVal),
      explanation: leadObj
        ? `${leadObj.speciesName} leads with a ${leadObj.roleScore.toFixed(1)} PvPoke Lead rating.`
        : 'Add Pokémon to assess Lead strength.',
    },
    {
      id: 'safe-switch-potential',
      label: 'Safe Switch Potential',
      score: swapScoreVal,
      status: statusOf(swapScoreVal),
      explanation: swapObj
        ? `${swapObj.speciesName} pivots safely with a ${swapObj.roleScore.toFixed(1)} Switch rating.`
        : 'Add a 3rd Pokémon to evaluate Safe Switch coverage.',
    },
    {
      id: 'closer-potential',
      label: 'Closer Potential',
      score: closerScoreVal,
      status: statusOf(closerScoreVal),
      explanation: closerObj
        ? `${closerObj.speciesName} closes endgame matches with a ${closerObj.roleScore.toFixed(1)} Closer rating.`
        : 'Add more Pokémon to evaluate Closing power.',
    },
  ];

  return {
    mode,
    shields,
    timestamp: Date.now(),
    verdict,
    verdictSummary,
    overallScore,
    criteriaBreakdown,
    synergyScore: scoreBundle.synergyScore,
    synergyGrade,
    synergyExplanation,
    balanceScore: scoreBundle.balanceScore,
    balanceGrade,
    balanceExplanation,
    threatLevel: scoreBundle.threatLevel,
    threatExplanation,
    radarMetrics,
    typeCoverage,
    memberCards: rawCards,
    strengths: {
      strongestPokemon: {
        speciesId: strongestCard.speciesId,
        speciesName: strongestCard.speciesName,
        reason: `Leads the roster with a ${strongestCard.metaWinRate}% simulated meta win rate and ${strongestCard.leagueScore.toFixed(
          1
        )} PvPoke league rating${strongestCard.leagueRank ? ` (#${strongestCard.leagueRank} overall)` : ''}.`,
      },
      bestOffensiveCoverage: {
        speciesId: bestOffCard.speciesId,
        speciesName: bestOffCard.speciesName,
        types: bestOffCard.offensiveTypesCovered,
        summary: `Equipped moveset hits ${bestOffCard.offensiveTypesCovered.length} types super effectively (${bestOffCard.offensiveTypesCovered
          .slice(0, 5)
          .map(capitalizeType)
          .join(', ')}${bestOffCard.offensiveTypesCovered.length > 5 ? '…' : ''}).`,
      },
      bestDefensiveCoverage: {
        speciesId: bestDefCard.speciesId,
        speciesName: bestDefCard.speciesName,
        types: bestDefCard.defensiveTypesResisted,
        summary: `Resists ${bestDefCard.defensiveTypesResisted.length} types while carrying only ${bestDefCard.weaknessCount} weakness${
          bestDefCard.weaknessCount === 1 ? '' : 'es'
        }, anchoring your defensive switches.`,
      },
      typeAdvantages,
      complementaryPairs,
      roleAssignments,
    },
    weaknesses: {
      threateningTypes,
      sharedWeaknesses,
      missingOffensiveCoverage,
      multiMemberCounters,
      vulnerableMember: mostVulnerableCard
        ? {
            speciesName: mostVulnerableCard.speciesName,
            reason: `Carries ${mostVulnerableCard.weaknessCount} defensive weaknesses and posts the roster's lowest simulated meta win rate (${mostVulnerableCard.metaWinRate}%), requiring careful alignment.`,
          }
        : null,
      defensiveBalanceVerdict,
    },
    movesetRecommendations,
    matchups,
    encounterPredictions: {
      disclaimer:
        'PokéStrategist does not predict actual GO Battle League matchmaking or guarantee which opponents you will face. This analysis identifies high-frequency meta threats and team archetypes that exploit your team’s simulated weaknesses.',
      archetypes,
      topCorebreakers: multiMemberCounters.slice(0, 10),
    },
    improvements,
  };
}
