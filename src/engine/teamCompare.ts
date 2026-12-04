import { TeamAnalysisResult } from '../types/pokemon';

export interface ComparisonRow {
  category: string;
  valueA: string;
  valueB: string;
  scoreA: number;
  scoreB: number;
  winner: 'A' | 'B' | 'Tie';
  insight: string;
}

export interface TeamComparisonResult {
  teamA: TeamAnalysisResult;
  teamB: TeamAnalysisResult;
  overallWinner: 'A' | 'B' | 'Tie';
  winsA: number;
  winsB: number;
  ties: number;
  rows: ComparisonRow[];
  summary: string;
}

function decideWinner(a: number, b: number, threshold = 2, lowerIsBetter = false): 'A' | 'B' | 'Tie' {
  const diff = lowerIsBetter ? b - a : a - b;
  if (Math.abs(diff) < threshold) return 'Tie';
  return diff > 0 ? 'A' : 'B';
}

export function compareTeamAnalyses(
  a: TeamAnalysisResult,
  b: TeamAnalysisResult
): TeamComparisonResult {
  const getCrit = (res: TeamAnalysisResult, id: string) =>
    res.criteriaBreakdown.find((c) => c.id === id)?.score ?? 50;

  const avgRankA = Math.round(
    a.memberCards.reduce((acc, m) => acc + m.leagueScore, 0) / Math.max(1, a.memberCards.length)
  );
  const avgRankB = Math.round(
    b.memberCards.reduce((acc, m) => acc + m.leagueScore, 0) / Math.max(1, b.memberCards.length)
  );

  const metaWinA = Math.round(
    (a.matchups.filter((m) => m.bestRating >= 520).length / Math.max(1, a.matchups.length)) * 100
  );
  const metaWinB = Math.round(
    (b.matchups.filter((m) => m.bestRating >= 520).length / Math.max(1, b.matchups.length)) * 100
  );

  const sharedA = a.weaknesses.sharedWeaknesses.length;
  const sharedB = b.weaknesses.sharedWeaknesses.length;

  const rows: ComparisonRow[] = [
    {
      category: 'Overall Team Quality',
      valueA: `${a.overallScore}/100 (${a.verdict})`,
      valueB: `${b.overallScore}/100 (${b.verdict})`,
      scoreA: a.overallScore,
      scoreB: b.overallScore,
      winner: decideWinner(a.overallScore, b.overallScore, 2),
      insight: 'Combines live meta synergy, defensive/offensive balance, and corebreaker resilience.',
    },
    {
      category: 'Type Coverage',
      valueA: `${getCrit(a, 'type-coverage')}/100`,
      valueB: `${getCrit(b, 'type-coverage')}/100`,
      scoreA: getCrit(a, 'type-coverage'),
      scoreB: getCrit(b, 'type-coverage'),
      winner: decideWinner(getCrit(a, 'type-coverage'), getCrit(b, 'type-coverage'), 3),
      insight: 'Total offensive super-effective reach plus defensive type resistances across all 18 types.',
    },
    {
      category: 'Shared Weaknesses',
      valueA: `${sharedA} shared (${a.weaknesses.threateningTypes.length} threats)`,
      valueB: `${sharedB} shared (${b.weaknesses.threateningTypes.length} threats)`,
      scoreA: getCrit(a, 'shared-weaknesses'),
      scoreB: getCrit(b, 'shared-weaknesses'),
      winner: decideWinner(getCrit(a, 'shared-weaknesses'), getCrit(b, 'shared-weaknesses'), 4),
      insight: 'Fewer unmitigated shared weaknesses means opponents cannot sweep multiple teammates with one type.',
    },
    {
      category: 'Offensive Coverage',
      valueA: `${18 - a.weaknesses.missingOffensiveCoverage.length}/18 types SE`,
      valueB: `${18 - b.weaknesses.missingOffensiveCoverage.length}/18 types SE`,
      scoreA: getCrit(a, 'offensive-coverage'),
      scoreB: getCrit(b, 'offensive-coverage'),
      winner: decideWinner(getCrit(a, 'offensive-coverage'), getCrit(b, 'offensive-coverage'), 3),
      insight: 'Measures how many defending types the equipped movesets hit for 1.6× super-effective damage.',
    },
    {
      category: 'Defensive Coverage',
      valueA: `${getCrit(a, 'defensive-balance')}/100`,
      valueB: `${getCrit(b, 'defensive-balance')}/100`,
      scoreA: getCrit(a, 'defensive-balance'),
      scoreB: getCrit(b, 'defensive-balance'),
      winner: decideWinner(getCrit(a, 'defensive-balance'), getCrit(b, 'defensive-balance'), 3),
      insight: 'Accounts for resistance breadth, team Stat Product bulk, and defensive switching safety.',
    },
    {
      category: 'Matchup Performance',
      valueA: `${metaWinA}% meta handled`,
      valueB: `${metaWinB}% meta handled`,
      scoreA: metaWinA,
      scoreB: metaWinB,
      winner: decideWinner(metaWinA, metaWinB, 2),
      insight: 'Percentage of Top 60 league meta opponents where at least one teammate wins reliably.',
    },
    {
      category: 'Individual Pokémon Rankings',
      valueA: `${avgRankA} avg PvPoke`,
      valueB: `${avgRankB} avg PvPoke`,
      scoreA: avgRankA,
      scoreB: avgRankB,
      winner: decideWinner(avgRankA, avgRankB, 2),
      insight: 'Average PvPoke league score of the individual Pokémon in each roster.',
    },
    {
      category: 'Lead Option',
      valueA: `${a.strengths.roleAssignments[0]?.speciesName ?? '-'} (${getCrit(a, 'lead-potential')})`,
      valueB: `${b.strengths.roleAssignments[0]?.speciesName ?? '-'} (${getCrit(b, 'lead-potential')})`,
      scoreA: getCrit(a, 'lead-potential'),
      scoreB: getCrit(b, 'lead-potential'),
      winner: decideWinner(getCrit(a, 'lead-potential'), getCrit(b, 'lead-potential'), 2),
      insight: 'Opening match pressure and alignment control in 2-shield / early-game scenarios.',
    },
    {
      category: 'Safe Switch Option',
      valueA: `${a.strengths.roleAssignments.find((r) => r.role === 'Safe Swap')?.speciesName ?? '-'} (${getCrit(a, 'safe-switch-potential')})`,
      valueB: `${b.strengths.roleAssignments.find((r) => r.role === 'Safe Swap')?.speciesName ?? '-'} (${getCrit(b, 'safe-switch-potential')})`,
      scoreA: getCrit(a, 'safe-switch-potential'),
      scoreB: getCrit(b, 'safe-switch-potential'),
      winner: decideWinner(getCrit(a, 'safe-switch-potential'), getCrit(b, 'safe-switch-potential'), 2),
      insight: 'Ability to pivot out of a lost lead without surrendering switch or shield advantage.',
    },
    {
      category: 'Closer Option',
      valueA: `${a.strengths.roleAssignments.find((r) => r.role === 'Closer')?.speciesName ?? '-'} (${getCrit(a, 'closer-potential')})`,
      valueB: `${b.strengths.roleAssignments.find((r) => r.role === 'Closer')?.speciesName ?? '-'} (${getCrit(b, 'closer-potential')})`,
      scoreA: getCrit(a, 'closer-potential'),
      scoreB: getCrit(b, 'closer-potential'),
      winner: decideWinner(getCrit(a, 'closer-potential'), getCrit(b, 'closer-potential'), 2),
      insight: 'Shields-down sweeping potential and late-game closing power.',
    },
  ];

  const winsA = rows.filter((r) => r.winner === 'A').length;
  const winsB = rows.filter((r) => r.winner === 'B').length;
  const ties = rows.filter((r) => r.winner === 'Tie').length;

  let overallWinner: 'A' | 'B' | 'Tie' = 'Tie';
  if (a.overallScore - b.overallScore >= 3 || (winsA > winsB && a.overallScore >= b.overallScore)) {
    overallWinner = 'A';
  } else if (b.overallScore - a.overallScore >= 3 || (winsB > winsA && b.overallScore >= a.overallScore)) {
    overallWinner = 'B';
  }

  const summary =
    overallWinner === 'A'
      ? `Team A edges out Team B (${a.overallScore} vs ${b.overallScore}), winning ${winsA} of ${rows.length} comparison categories.`
      : overallWinner === 'B'
      ? `Team B outperforms Team A (${b.overallScore} vs ${a.overallScore}), winning ${winsB} of ${rows.length} comparison categories.`
      : `Team A and Team B are closely matched (${a.overallScore} vs ${b.overallScore}) with different matchup strengths.`;

  return {
    teamA: a,
    teamB: b,
    overallWinner,
    winsA,
    winsB,
    ties,
    rows,
    summary,
  };
}
