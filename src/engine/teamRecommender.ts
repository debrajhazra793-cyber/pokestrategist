import { PokeDataset, getRankingForPokemon } from '../data/dataStore';
import {
  LeagueId,
  PokemonSpecies,
  PokemonType,
  ShieldScenario,
} from '../types/pokemon';
import { buildMetaFighter, getMetaPool } from './analyzer';
import { simulatePvPBattle } from './battleSim';
import { ALL_TYPES, capitalizeType, cleanTypes, getTypeEffectiveness } from './typeChart';

export type BattleStyle = 'balanced' | 'bulky' | 'aggressive' | 'abb';

export interface RecommendedTeam {
  id: string;
  speciesIds: [string, string, string];
  lead: PokemonSpecies;
  safeSwitch: PokemonSpecies;
  closer: PokemonSpecies;
  synergyScore: number;
  metaCoveragePct: number;
  corebreakersCount: number;
  offensiveCoverageCount: number;
  defensiveCoverageCount: number;
  whyItWorks: string;
  mainThreats: { speciesId: string; speciesName: string; dex: number }[];
  overallCoverageSummary: string;
  styleTag: string;
}

export function recommendTeamsFromPool(
  availableSpeciesIds: string[],
  league: LeagueId,
  style: BattleStyle,
  shields: ShieldScenario,
  dataset: PokeDataset
): RecommendedTeam[] {
  // Deduplicate by base species so we don't pair Swampert + Shadow Swampert on the same team
  const uniqueIds = [...new Set(availableSpeciesIds)].slice(0, 18);
  if (uniqueIds.length < 3) return [];

  const metaPool = getMetaPool(dataset, league, 32);

  // Build fighters & pre-simulate each candidate against Top 32 meta ONCE
  const poolData = uniqueIds
    .map((id) => {
      const built = buildMetaFighter(id, dataset, league);
      if (!built) return null;
      const { entry } = getRankingForPokemon(dataset, id, league);
      const scores = entry?.scores ?? [60, 60, 60, 60, 60, 60];
      const ratings = metaPool.map(
        (opp) => simulatePvPBattle(built.fighter, opp.fighter, shields, shields).rating
      );
      const allMoves = [built.fighter.fastMove, ...built.fighter.chargedMoves];
      const offHitTypes = new Set<PokemonType>(
        ALL_TYPES.filter((t) => allMoves.some((mv) => getTypeEffectiveness(mv.type, [t]) > 1.05))
      );
      const defResTypes = new Set<PokemonType>(
        ALL_TYPES.filter((t) => getTypeEffectiveness(t, built.fighter.species.types) < 0.95)
      );
      const defWeakTypes = new Set<PokemonType>(
        ALL_TYPES.filter((t) => getTypeEffectiveness(t, built.fighter.species.types) > 1.05)
      );
      const avgEnergy =
        built.fighter.chargedMoves.reduce((a, m) => a + m.energy, 0) /
        Math.max(1, built.fighter.chargedMoves.length);

      return {
        id,
        baseId: id.replace(/_shadow$/, ''),
        fighter: built.fighter,
        leagueScore: built.score,
        leadScore: scores[0],
        closerScore: scores[1],
        swapScore: scores[2],
        statProduct: built.fighter.stats.statProduct,
        avgEnergy,
        ratings,
        offHitTypes,
        defResTypes,
        defWeakTypes,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (poolData.length < 3) return [];

  const results: { rankMetric: number; team: RecommendedTeam }[] = [];
  const bulkBenchmark = league === 'master' ? 7200 : league === 'ultra' ? 3800 : 1850;

  for (let i = 0; i < poolData.length; i++) {
    for (let j = i + 1; j < poolData.length; j++) {
      if (poolData[i].baseId === poolData[j].baseId) continue;
      for (let k = j + 1; k < poolData.length; k++) {
        if (
          poolData[k].baseId === poolData[i].baseId ||
          poolData[k].baseId === poolData[j].baseId
        ) {
          continue;
        }

        const trio = [poolData[i], poolData[j], poolData[k]];

        // Evaluate shared weaknesses, defensive resists, offensive coverage
        let unmitigatedShared = 0;
        let sharedPairs = 0;
        let defCovered = 0;
        let offCovered = 0;
        let abbPatternBonus = 0;

        for (const t of ALL_TYPES) {
          let weaks = 0;
          let resists = 0;
          let hits = 0;
          for (const m of trio) {
            if (m.defWeakTypes.has(t)) weaks++;
            if (m.defResTypes.has(t)) resists++;
            if (m.offHitTypes.has(t)) hits++;
          }
          if (resists > 0) defCovered++;
          if (hits > 0) offCovered++;
          if (weaks >= 2 && resists === 0) unmitigatedShared += weaks === 3 ? 2.5 : 1.3;
          if (weaks === 2 && resists === 1) {
            sharedPairs++;
            // ABB structure: 2 Pokémon share a weakness that the 3rd Pokémon resists!
            abbPatternBonus += 12;
          }
        }

        // Evaluate live meta coverage & corebreakers across Top 32 meta
        let handled = 0;
        let corebreakers = 0;
        const threatList: { speciesId: string; speciesName: string; dex: number; best: number }[] = [];

        for (let mIdx = 0; mIdx < metaPool.length; mIdx++) {
          const r0 = trio[0].ratings[mIdx];
          const r1 = trio[1].ratings[mIdx];
          const r2 = trio[2].ratings[mIdx];
          const best = Math.max(r0, r1, r2);
          const losses = (r0 <= 460 ? 1 : 0) + (r1 <= 460 ? 1 : 0) + (r2 <= 460 ? 1 : 0);
          if (best >= 520) handled++;
          if (losses >= 3 || (losses >= 2 && best < 530)) {
            corebreakers++;
            threatList.push({
              speciesId: metaPool[mIdx].fighter.species.speciesId,
              speciesName: metaPool[mIdx].fighter.species.speciesName,
              dex: metaPool[mIdx].fighter.species.dex,
              best,
            });
          }
        }

        const metaCoveragePct = Math.round((handled / Math.max(1, metaPool.length)) * 100);

        // Assign optimal Lead / Safe Switch / Closer permutation
        const perms = [
          [0, 1, 2],
          [0, 2, 1],
          [1, 0, 2],
          [1, 2, 0],
          [2, 0, 1],
          [2, 1, 0],
        ];
        let bestPerm = perms[0];
        let bestRoleSum = -1;
        for (const p of perms) {
          let roleSum = trio[p[0]].leadScore + trio[p[1]].swapScore * 1.05 + trio[p[2]].closerScore;
          if (style === 'abb') {
            // In ABB, lead should resist the shared weakness of the backline pair
            const back0 = trio[p[1]];
            const back1 = trio[p[2]];
            const lead = trio[p[0]];
            let abbLeadCover = 0;
            for (const t of ALL_TYPES) {
              if (back0.defWeakTypes.has(t) && back1.defWeakTypes.has(t) && lead.defResTypes.has(t)) {
                abbLeadCover += 20;
              }
            }
            roleSum += abbLeadCover;
          }
          if (roleSum > bestRoleSum) {
            bestRoleSum = roleSum;
            bestPerm = p;
          }
        }

        const leadM = trio[bestPerm[0]];
        const swapM = trio[bestPerm[1]];
        const closerM = trio[bestPerm[2]];

        // True Synergy Score (explicitly penalizes shared holes & corebreakers!)
        const rawSynergy =
          (metaCoveragePct / 100) * 54 +
          (defCovered / 18) * 24 +
          (offCovered / 18) * 22 -
          unmitigatedShared * 8.5 -
          corebreakers * 3.8;
        const synergyScore = Math.max(20, Math.min(99, Math.round(rawSynergy)));

        // Style modifier (never overrides synergy, only steers preference among synergistic teams!)
        const avgStatProd = (trio[0].statProduct + trio[1].statProduct + trio[2].statProduct) / 3;
        const bulkBonus = Math.min(18, (avgStatProd / bulkBenchmark) * 14);
        const aggroBonus =
          trio.reduce((acc, m) => acc + (m.avgEnergy <= 45 ? 6 : 0) + (m.fighter.species.speciesId.endsWith('_shadow') ? 5 : 0), 0);

        let rankMetric = synergyScore * 1.35 + (bestRoleSum / 3) * 0.25 - corebreakers * 2.5;
        if (style === 'bulky') rankMetric += bulkBonus;
        else if (style === 'aggressive') rankMetric += aggroBonus;
        else if (style === 'abb') rankMetric += Math.min(22, abbPatternBonus);
        else rankMetric += sharedPairs * 2 - unmitigatedShared * 4;

        // Explain why it works in plain language
        const leadCoversBack = ALL_TYPES.filter(
          (t) =>
            (swapM.defWeakTypes.has(t) || closerM.defWeakTypes.has(t)) && leadM.defResTypes.has(t)
        );
        const backCoversLead = ALL_TYPES.filter(
          (t) =>
            leadM.defWeakTypes.has(t) && (swapM.defResTypes.has(t) || closerM.defResTypes.has(t))
        );

        const whyParts: string[] = [];
        if (backCoversLead.length > 0) {
          whyParts.push(
            `${swapM.fighter.species.speciesName} and ${closerM.fighter.species.speciesName} shield ${leadM.fighter.species.speciesName}'s ${backCoversLead
              .slice(0, 2)
              .map(capitalizeType)
              .join(' & ')} weaknesses`
          );
        }
        if (leadCoversBack.length > 0) {
          whyParts.push(
            `${leadM.fighter.species.speciesName} protects the backline from ${leadCoversBack
              .slice(0, 2)
              .map(capitalizeType)
              .join(' & ')} threats`
          );
        }
        if (whyParts.length === 0) {
          whyParts.push(
            `Provides broad neutral play covering ${metaCoveragePct}% of top league meta threats`
          );
        }

        const styleLabel =
          style === 'abb'
            ? 'ABB Bait-Switch Core'
            : style === 'bulky'
            ? 'Defensive High-Bulk Core'
            : style === 'aggressive'
            ? 'High-Pressure Offensive Core'
            : 'Balanced Synergy Core';

        results.push({
          rankMetric,
          team: {
            id: `rec-${leadM.id}-${swapM.id}-${closerM.id}`,
            speciesIds: [leadM.id, swapM.id, closerM.id],
            lead: leadM.fighter.species,
            safeSwitch: swapM.fighter.species,
            closer: closerM.fighter.species,
            synergyScore,
            metaCoveragePct,
            corebreakersCount: corebreakers,
            offensiveCoverageCount: offCovered,
            defensiveCoverageCount: defCovered,
            whyItWorks: `${whyParts.join(', while ')}. Handles ${metaCoveragePct}% of top ${league} league opponents with only ${corebreakers} corebreaker${corebreakers === 1 ? '' : 's'}.`,
            mainThreats: threatList
              .sort((a, b) => a.best - b.best)
              .slice(0, 4)
              .map(({ speciesId, speciesName, dex }) => ({ speciesId, speciesName, dex })),
            overallCoverageSummary: `Hits ${offCovered}/18 types super effectively and resists ${defCovered}/18 types defensively.`,
            styleTag: styleLabel,
          },
        });
      }
    }
  }

  // Pick top 5 diverse recommendations (avoid returning 5 near-identical teams sharing the same 2 members)
  results.sort((a, b) => b.rankMetric - a.rankMetric);
  const picked: RecommendedTeam[] = [];
  for (const item of results) {
    if (picked.length >= 5) break;
    const tooSimilar = picked.some((p) => {
      const overlap = item.team.speciesIds.filter((id) => p.speciesIds.includes(id)).length;
      return overlap >= 2 && picked.length >= 2;
    });
    if (!tooSimilar || results.length <= 5) {
      picked.push(item.team);
    }
  }

  return picked;
}
