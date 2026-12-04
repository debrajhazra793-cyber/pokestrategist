import { PokeDataset } from '../data/dataStore';
import {
  BattleSimResult,
  LeagueId,
  MoveData,
  PokemonSpecies,
  PokemonType,
  ShieldScenario,
} from '../types/pokemon';
import { buildMetaFighter } from './analyzer';
import { simulatePvPBattle } from './battleSim';
import { cleanTypes, DefensiveProfile, getDefensiveProfile, getTypeEffectiveness } from './typeChart';

export interface CounterCandidate {
  species: PokemonSpecies;
  types: PokemonType[];
  leagueScore: number;
  leagueRank: number | null;
  moveset: MoveData[];
  sim: BattleSimResult;
  bestMoveEffectiveness: number;
  takesMultiplierFromTarget: number;
  reason: string;
}

export interface CounterAnalysisResult {
  target: PokemonSpecies;
  targetTypes: PokemonType[];
  targetMoveset: MoveData[];
  league: LeagueId;
  shields: ShieldScenario;
  defensiveProfile: DefensiveProfile;
  strongCounters: CounterCandidate[];
  softChecks: CounterCandidate[];
  favorablePrey: CounterCandidate[]; // Pokemon the target beats strongly
}

export function findCountersForPokemon(
  targetSpeciesId: string,
  league: LeagueId,
  shields: ShieldScenario,
  dataset: PokeDataset
): CounterAnalysisResult | null {
  const targetBuilt = buildMetaFighter(targetSpeciesId, dataset, league);
  if (!targetBuilt) return null;

  const target = targetBuilt.fighter.species;
  const targetTypes = cleanTypes(target.types);
  const defensiveProfile = getDefensiveProfile(targetTypes);
  const targetMoveset = [targetBuilt.fighter.fastMove, ...targetBuilt.fighter.chargedMoves];

  // Simulate top 120 ranked Pokemon in the league against this target
  const rankings = dataset.rankings[league];
  const candidates: CounterCandidate[] = [];
  const seenBase = new Set<string>();

  for (let i = 0; i < rankings.length && candidates.length < 115; i++) {
    const r = rankings[i];
    if (r.speciesId === targetSpeciesId) continue;
    const base = r.speciesId.replace(/_shadow$/, '');
    if (seenBase.has(base) && i > 35) continue;
    const built = buildMetaFighter(r.speciesId, dataset, league);
    if (!built) continue;
    seenBase.add(base);

    // Sim fighter A = counter candidate, fighter B = target
    const sim = simulatePvPBattle(built.fighter, targetBuilt.fighter, shields, shields);
    const candMoves = [built.fighter.fastMove, ...built.fighter.chargedMoves];
    const bestMoveEff = Math.max(
      ...candMoves.map((m) => getTypeEffectiveness(m.type, targetTypes))
    );
    const targetMaxEff = Math.max(
      ...targetMoveset.map((m) => getTypeEffectiveness(m.type, cleanTypes(built.fighter.species.types)))
    );

    const seMove = candMoves.find((m) => getTypeEffectiveness(m.type, targetTypes) > 1.05);
    const resistsTarget = targetMaxEff < 0.95;

    let reason = '';
    if (bestMoveEff >= 2.5) {
      reason = `Exploits ${target.speciesName}'s 2.56× double weakness with ${seMove?.name ?? 'super-effective moves'}${
        resistsTarget ? ' while resisting incoming attacks' : ''
      }.`;
    } else if (bestMoveEff > 1.05 && resistsTarget) {
      reason = `Hits super effectively (1.6×) with ${seMove?.name ?? 'SE moves'} and resists ${target.speciesName}'s primary attacks.`;
    } else if (bestMoveEff > 1.05) {
      reason = `Pressures ${target.speciesName} with super-effective ${seMove?.name ?? 'attacks'} (1.6×).`;
    } else if (resistsTarget) {
      reason = `Walls ${target.speciesName}'s moveset defensively and wins through consistent neutral pressure.`;
    } else {
      reason = `Outpaces or out-bulks ${target.speciesName} in neutral ${shields}v${shields} shield play.`;
    }

    candidates.push({
      species: built.fighter.species,
      types: cleanTypes(built.fighter.species.types),
      leagueScore: r.score,
      leagueRank: i + 1,
      moveset: candMoves,
      sim,
      bestMoveEffectiveness: bestMoveEff,
      takesMultiplierFromTarget: targetMaxEff,
      reason,
    });
  }

  const strongCounters = candidates
    .filter((c) => c.sim.rating >= 580)
    .sort((a, b) => b.sim.rating - a.sim.rating || b.leagueScore - a.leagueScore)
    .slice(0, 15);

  const softChecks = candidates
    .filter((c) => c.sim.rating >= 505 && c.sim.rating < 580)
    .sort((a, b) => b.sim.rating - a.sim.rating)
    .slice(0, 10);

  const favorablePrey = candidates
    .filter((c) => c.sim.rating <= 420)
    .sort((a, b) => a.sim.rating - b.sim.rating)
    .slice(0, 10);

  return {
    target,
    targetTypes,
    targetMoveset,
    league,
    shields,
    defensiveProfile,
    strongCounters,
    softChecks,
    favorablePrey,
  };
}
