export type PokemonType =
  | 'normal'
  | 'fire'
  | 'water'
  | 'electric'
  | 'grass'
  | 'ice'
  | 'fighting'
  | 'poison'
  | 'ground'
  | 'flying'
  | 'psychic'
  | 'bug'
  | 'rock'
  | 'ghost'
  | 'dragon'
  | 'dark'
  | 'steel'
  | 'fairy';

export type BattleMode = 'great' | 'ultra' | 'master' | 'custom' | 'raid';

export type LeagueId = 'great' | 'ultra' | 'master';

export type ShieldScenario = 0 | 1 | 2;

export type ShadowState = 'normal' | 'shadow' | 'purified';

export type TMAvailability =
  | 'Regular Fast TM'
  | 'Regular Charged TM'
  | 'Elite Fast TM'
  | 'Elite Charged TM'
  | 'True Legacy (Unobtainable via TM)'
  | 'Purified Exclusive (Return)'
  | 'Shadow Exclusive (Frustration)';

export interface BaseStats {
  atk: number;
  def: number;
  hp: number;
}

export interface PokemonFamily {
  id: string;
  parent?: string;
  evolutions?: string[];
}

export interface PokemonSpecies {
  dex: number;
  speciesName: string;
  speciesId: string;
  baseStats: BaseStats;
  types: [PokemonType] | [PokemonType, PokemonType] | PokemonType[];
  fastMoves: string[];
  chargedMoves: string[];
  tags?: string[];
  defaultIVs?: {
    cp500?: [number, number, number, number];
    cp1500?: [number, number, number, number];
    cp2500?: [number, number, number, number];
  };
  level25CP?: number;
  eliteMoves?: string[];
  legacyMoves?: string[];
  searchPriority?: number;
  buddyDistance?: number;
  thirdMoveCost?: number;
  released?: boolean;
  family?: PokemonFamily;
  nicknames?: string[];
}

export interface MoveData {
  moveId: string;
  name: string;
  type: PokemonType;
  power: number;
  energy: number;
  energyGain: number;
  cooldown: number;
  turns?: number;
  archetype?: string;
  buffs?: [number, number];
  buffTarget?: 'self' | 'opponent';
  buffApplyChance?: string;
}

export interface RankingEntry {
  speciesId: string;
  speciesName: string;
  rating: number;
  score: number;
  scores: [number, number, number, number, number, number]; // [Lead, Closer, Switch, Charger, Attacker, Consistency]
  moveset: string[];
  moves?: {
    fastMoves?: { moveId: string; uses: number }[];
    chargedMoves?: { moveId: string; uses: number }[];
  };
  matchups?: { opponent: string; rating: number }[];
  counters?: { opponent: string; rating: number }[];
  editorScore?: number;
  editorNotes?: string;
  stats?: {
    product: number;
    atk: number;
    def: number;
    hp: number;
  };
}

export type RolePreference = 'Auto' | 'Lead' | 'Safe Swap' | 'Closer';

export interface TeamSlot {
  id: string;
  speciesId: string;
  shadowState: ShadowState;
  customCP?: number | null;
  assignedRole?: RolePreference;
  ivs: {
    atk: number;
    def: number;
    hp: number;
  };
  fastMove: string;
  chargedMove1: string;
  chargedMove2: string;
  hasSecondMove: boolean;
}

export interface ComputedStats {
  level: number;
  cp: number;
  atk: number;
  def: number;
  hp: number;
  effectiveAtk: number;
  effectiveDef: number;
  statProduct: number;
  maxCP40: number;
  maxCP50: number;
}

export interface BattleSimResult {
  rating: number; // 0 - 1000 (500 = tie, >500 = win for A, <500 = loss for A)
  winner: 'a' | 'b' | 'tie';
  hpRemainingA: number;
  maxHpA: number;
  hpPercentA: number;
  hpRemainingB: number;
  maxHpB: number;
  hpPercentB: number;
  turnsElapsed: number;
  shieldsUsedA: number;
  shieldsUsedB: number;
  chargedMovesUsedA: string[];
  chargedMovesUsedB: string[];
  summary: string;
}

export interface MoveRecommendationDetail {
  moveId: string;
  name: string;
  type: PokemonType;
  tmType: TMAvailability;
  isExclusive: boolean;
  reason: string;
  dpt?: number;
  ept?: number;
  dpe?: number;
  energy?: number;
  power?: number;
  turns?: number;
  buffText?: string;
}

export interface MemberMovesetAnalysis {
  slotId: string;
  speciesId: string;
  speciesName: string;
  recommendedFast: MoveRecommendationDetail;
  recommendedCharged1: MoveRecommendationDetail;
  recommendedCharged2: MoveRecommendationDetail | null;
  alternatives: {
    fast: MoveRecommendationDetail[];
    charged: MoveRecommendationDetail[];
  };
  userMatchesOptimal: boolean;
  userNotes: string[];
  editorNotes?: string;
  overallRationale: string;
}

export interface RoleAssignment {
  role: 'Lead' | 'Safe Swap' | 'Closer';
  slotId: string;
  speciesId: string;
  speciesName: string;
  roleScore: number;
  reason: string;
}

export interface OpponentMatchupRow {
  opponentId: string;
  opponentName: string;
  opponentDex: number;
  opponentTypes: PokemonType[];
  opponentScore: number;
  opponentMoveset: string[];
  memberResults: {
    slotId: string;
    speciesId: string;
    speciesName: string;
    sim: BattleSimResult;
  }[];
  winsCount: number;
  lossesCount: number;
  neutralCount: number;
  bestMemberSlotId: string;
  bestMemberName: string;
  bestRating: number;
  worstRating: number;
  category: 'defeat' | 'neutral' | 'threat';
  isCorebreaker: boolean;
  threatSeverity: 'critical' | 'high' | 'moderate' | 'low';
  switchingStrategy: string;
}

export interface ThreatArchetype {
  type: PokemonType;
  label: string;
  severity: 'critical' | 'high' | 'moderate';
  weakMembers: string[];
  resistingMembers: string[];
  dangerousOpponents: {
    speciesId: string;
    speciesName: string;
    dex: number;
    score: number;
    beatsCount: number;
  }[];
  explanation: string;
}

export interface TeamImprovementSuggestion {
  id: string;
  replaceSlotId: string;
  replacedSpeciesId: string;
  replacedName: string;
  suggestedSpeciesId: string;
  suggestedName: string;
  suggestedDex: number;
  suggestedTypes: PokemonType[];
  suggestedMoveset: string[];
  headline: string;
  weaknessesFixed: string[];
  advantagesAdded: string[];
  newWeaknessesIntroduced: string[];
  synergyBefore: number;
  synergyAfter: number;
  balanceBefore: number;
  balanceAfter: number;
  corebreakersBefore: number;
  corebreakersAfter: number;
  metaWinRateBefore: number;
  metaWinRateAfter: number;
  improvesSynergy: boolean;
  requiresEliteTM: boolean;
}

export interface TypeCoverageMetric {
  type: PokemonType;
  offensiveHits: number; // how many team members hit this type super effectively
  defensiveResists: number; // how many team members resist this type
  defensiveWeaknesses: number; // how many team members are weak to this type
  defensiveNet: number; // resists - weaknesses
  memberMultipliers: {
    slotId: string;
    speciesName: string;
    defensiveMult: number;
    bestOffensiveMult: number;
  }[];
}

export interface MemberPerformanceCard {
  slotId: string;
  speciesId: string;
  speciesName: string;
  dex: number;
  types: PokemonType[];
  shadowState: ShadowState;
  stats: ComputedStats;
  leagueScore: number;
  leagueRank: number | null;
  roleScores: {
    lead: number;
    closer: number;
    safeSwap: number;
    charger: number;
    attacker: number;
    consistency: number;
  };
  assignedRole: 'Lead' | 'Safe Swap' | 'Closer';
  metaWinRate: number;
  metaWins: number;
  metaLosses: number;
  metaDraws: number;
  offensiveTypesCovered: PokemonType[];
  defensiveTypesResisted: PokemonType[];
  weaknessCount: number;
  isStrongest: boolean;
  isMostVulnerable: boolean;
}

export type GenerationName =
  | 'Kanto'
  | 'Johto'
  | 'Hoenn'
  | 'Sinnoh'
  | 'Unova'
  | 'Kalos'
  | 'Alola'
  | 'Galar'
  | 'Hisui'
  | 'Paldea';

export interface AnalysisCriterion {
  id: string;
  label: string;
  score: number;
  status: 'Strong' | 'Solid' | 'Needs Work';
  explanation: string;
}

export type TeamVerdict = 'EXCELLENT' | 'GOOD' | 'AVERAGE' | 'WEAK';

export interface TeamAnalysisResult {
  mode: BattleMode;
  shields: ShieldScenario;
  timestamp: number;
  verdict: TeamVerdict;
  verdictSummary: string;
  overallScore: number;
  criteriaBreakdown: AnalysisCriterion[];
  synergyScore: number;
  synergyGrade: string;
  synergyExplanation: string;
  balanceScore: number;
  balanceGrade: string;
  balanceExplanation: string;
  threatLevel: 'Low' | 'Moderate' | 'High' | 'Critical';
  threatExplanation: string;
  radarMetrics: {
    metric: string;
    score: number;
    fullMark: number;
    explanation: string;
  }[];
  typeCoverage: TypeCoverageMetric[];
  memberCards: MemberPerformanceCard[];
  strengths: {
    strongestPokemon: { speciesId: string; speciesName: string; reason: string };
    bestOffensiveCoverage: { speciesId: string; speciesName: string; types: PokemonType[]; summary: string };
    bestDefensiveCoverage: { speciesId: string; speciesName: string; types: PokemonType[]; summary: string };
    typeAdvantages: PokemonType[];
    complementaryPairs: {
      memberA: string;
      memberB: string;
      synergyDescription: string;
    }[];
    roleAssignments: RoleAssignment[];
  };
  weaknesses: {
    threateningTypes: {
      type: PokemonType;
      weakMembers: string[];
      severity: 'critical' | 'high' | 'moderate';
      explanation: string;
    }[];
    sharedWeaknesses: {
      type: PokemonType;
      members: { name: string; multiplier: number }[];
    }[];
    missingOffensiveCoverage: PokemonType[];
    multiMemberCounters: OpponentMatchupRow[];
    vulnerableMember: {
      speciesName: string;
      reason: string;
    } | null;
    defensiveBalanceVerdict: {
      sufficient: boolean;
      summary: string;
      avgStatProduct: number;
    };
  };
  movesetRecommendations: MemberMovesetAnalysis[];
  matchups: OpponentMatchupRow[];
  encounterPredictions: {
    disclaimer: string;
    archetypes: ThreatArchetype[];
    topCorebreakers: OpponentMatchupRow[];
  };
  improvements: TeamImprovementSuggestion[];
}

export interface SavedTeam {
  id: string;
  name: string;
  mode: BattleMode;
  notes?: string;
  slots: TeamSlot[];
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  defaultShields: ShieldScenario;
  includeShadowSuggestions: boolean;
  preferBudgetMovesets: boolean;
  customCPCap: number;
}

export interface DataUpdateEntry {
  sha: string;
  date: string;
  message: string;
  url: string;
}

export interface DataMetadata {
  syncedAt: string;
  isLiveSynced?: boolean;
  sources: {
    gamemaster: string;
    rankings: string;
    artwork: string;
  };
  counts: {
    pokemon: number;
    uniqueSpecies?: number;
    releasedInGo?: number;
    gigantamaxForms?: number;
    moves: number;
    rankings1500: number;
    rankings2500: number;
    rankings10000: number;
    alternateSprites: number;
  };
  recentUpdates?: DataUpdateEntry[];
}
