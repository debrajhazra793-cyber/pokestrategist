import { PokeDataset } from '../data/dataStore';
import { MoveData, PokemonSpecies, TMAvailability } from '../types/pokemon';
import {
  formatBuffText,
  getChargedMoveMetrics,
  getFastMoveMetrics,
  getMoveTMAvailability,
  getMoveTurns,
} from './moves';

export interface MoveLearnerEntry {
  species: PokemonSpecies;
  tmType: TMAvailability;
  isExclusive: boolean;
  bestLeagueScore: number;
  isRecommendedUser: boolean;
}

export interface MoveExplorerRecord {
  move: MoveData;
  category: 'fast' | 'charged';
  turns: number;
  durationSec: number;
  dpt?: number;
  ept?: number;
  dpe?: number;
  buffText?: string;
  pvpTier: 'S' | 'A' | 'B' | 'C';
  pvpSummary: string;
  pveTier: 'S' | 'A' | 'B' | 'C';
  pveSummary: string;
  learners: MoveLearnerEntry[];
  recommendedUsers: MoveLearnerEntry[];
  eliteCount: number;
  legacyCount: number;
}

export function buildMoveExplorerIndex(dataset: PokeDataset): MoveExplorerRecord[] {
  const learnersByMove = new Map<string, MoveLearnerEntry[]>();

  for (const sp of dataset.pokemon) {
    if (sp.tags?.includes('gigantamax')) continue; // avoid duplicating base species move count
    const gl = dataset.rankingsById.great.get(sp.speciesId);
    const ul = dataset.rankingsById.ultra.get(sp.speciesId);
    const ml = dataset.rankingsById.master.get(sp.speciesId);
    const bestScore = Math.max(gl?.score ?? 0, ul?.score ?? 0, ml?.score ?? 0);
    const recommendedMoveIds = new Set([
      ...(gl?.moveset ?? []),
      ...(ul?.moveset ?? []),
      ...(ml?.moveset ?? []),
    ]);

    for (const mId of sp.fastMoves) {
      const { tmType, isExclusive } = getMoveTMAvailability(sp, mId, 'fast');
      const arr = learnersByMove.get(mId) ?? [];
      arr.push({
        species: sp,
        tmType,
        isExclusive,
        bestLeagueScore: bestScore,
        isRecommendedUser: recommendedMoveIds.has(mId) && bestScore >= 65,
      });
      learnersByMove.set(mId, arr);
    }

    for (const mId of sp.chargedMoves) {
      const { tmType, isExclusive } = getMoveTMAvailability(sp, mId, 'charged');
      const arr = learnersByMove.get(mId) ?? [];
      arr.push({
        species: sp,
        tmType,
        isExclusive,
        bestLeagueScore: bestScore,
        isRecommendedUser: recommendedMoveIds.has(mId) && bestScore >= 65,
      });
      learnersByMove.set(mId, arr);
    }
  }

  return dataset.moves.map((move) => {
    const category: 'fast' | 'charged' = move.energyGain > 0 || move.energy === 0 ? 'fast' : 'charged';
    const turns = getMoveTurns(move);
    const durationSec = Number(((move.cooldown || turns * 500) / 1000).toFixed(1));
    const buffText = formatBuffText(move);

    const learners = (learnersByMove.get(move.moveId) ?? []).sort(
      (a, b) => b.bestLeagueScore - a.bestLeagueScore || a.species.dex - b.species.dex
    );
    const recommendedUsers = learners.filter((l) => l.isRecommendedUser).slice(0, 12);
    const eliteCount = learners.filter(
      (l) => l.tmType === 'Elite Fast TM' || l.tmType === 'Elite Charged TM'
    ).length;
    const legacyCount = learners.filter(
      (l) => l.tmType === 'True Legacy (Unobtainable via TM)'
    ).length;

    if (category === 'fast') {
      const fm = getFastMoveMetrics(move);
      const pvpSum = fm.rawDpt + fm.ept;
      const pvpTier: MoveExplorerRecord['pvpTier'] =
        pvpSum >= 7.0 ? 'S' : pvpSum >= 6.2 ? 'A' : pvpSum >= 5.4 ? 'B' : 'C';
      const pvpSummary =
        fm.ept >= 4.0
          ? `Elite energy generator (${fm.ept} EPT) for rapid charged-move pacing.`
          : fm.rawDpt >= 4.0
          ? `Heavy fast-move pressure (${fm.rawDpt} DPT) that chunks through shields.`
          : `Balanced ${fm.rawDpt} DPT / ${fm.ept} EPT profile over ${turns} turn(s).`;

      const pveDps = move.power / Math.max(0.5, durationSec);
      const pveEps = move.energyGain / Math.max(0.5, durationSec);
      const pveScore = pveDps * 0.7 + pveEps * 0.6;
      const pveTier: MoveExplorerRecord['pveTier'] =
        pveScore >= 13.5 ? 'S' : pveScore >= 11 ? 'A' : pveScore >= 8.5 ? 'B' : 'C';
      const pveSummary = `Est. ${pveDps.toFixed(1)} base DPS / ${pveEps.toFixed(1)} EPS in Raids.`;

      return {
        move,
        category,
        turns,
        durationSec,
        dpt: fm.rawDpt,
        ept: fm.ept,
        buffText,
        pvpTier,
        pvpSummary,
        pveTier,
        pveSummary,
        learners,
        recommendedUsers,
        eliteCount,
        legacyCount,
      };
    } else {
      const cm = getChargedMoveMetrics(move);
      const buffBonus = move.buffs ? 0.3 : 0;
      const efficiency = cm.rawDpe + buffBonus + (move.energy <= 40 ? 0.2 : 0);
      const pvpTier: MoveExplorerRecord['pvpTier'] =
        move.moveId === 'FRUSTRATION'
          ? 'C'
          : efficiency >= 2.05
          ? 'S'
          : efficiency >= 1.75
          ? 'A'
          : efficiency >= 1.45
          ? 'B'
          : 'C';

      const pvpSummary =
        move.energy <= 40
          ? `Fast-charging (${move.energy}E) bait & shield-pressure move (${cm.rawDpe} DPE).`
          : move.energy <= 50
          ? `Efficient mid-cost (${move.energy}E) charged attack (${cm.rawDpe} DPE).`
          : `High-impact closer (${move.power} power / ${move.energy}E, ${cm.rawDpe} DPE).`;

      const pveScore = move.power * (cm.rawDpe / 1.5);
      const pveTier: MoveExplorerRecord['pveTier'] =
        move.moveId === 'FRUSTRATION'
          ? 'C'
          : pveScore >= 130
          ? 'S'
          : pveScore >= 95
          ? 'A'
          : pveScore >= 65
          ? 'B'
          : 'C';
      const pveSummary =
        move.power >= 100
          ? `High-damage Raid nuke (${move.power} base power).`
          : `Multi-bar / fast-cycle Raid move (${move.power} power).`;

      return {
        move,
        category,
        turns,
        durationSec,
        dpe: cm.rawDpe,
        buffText,
        pvpTier,
        pvpSummary,
        pveTier,
        pveSummary,
        learners,
        recommendedUsers,
        eliteCount,
        legacyCount,
      };
    }
  });
}
