import { PokemonType } from '../types/pokemon';

export const ALL_TYPES: PokemonType[] = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
];

// Official Pokémon GO PvP & PvE type effectiveness multipliers
export const GO_SE = 1.6;
export const GO_RESIST = 0.625;
export const GO_IMMUNE = 0.390625; // 0.625 * 0.625 (double resistance in Pokémon GO)

interface TypeRelations {
  se: PokemonType[];
  resist: PokemonType[];
  immune?: PokemonType[];
}

export const TYPE_CHART: Record<PokemonType, TypeRelations> = {
  normal: {
    se: [],
    resist: ['rock', 'steel'],
    immune: ['ghost'],
  },
  fire: {
    se: ['grass', 'ice', 'bug', 'steel'],
    resist: ['fire', 'water', 'rock', 'dragon'],
  },
  water: {
    se: ['fire', 'ground', 'rock'],
    resist: ['water', 'grass', 'dragon'],
  },
  electric: {
    se: ['water', 'flying'],
    resist: ['electric', 'grass', 'dragon'],
    immune: ['ground'],
  },
  grass: {
    se: ['water', 'ground', 'rock'],
    resist: ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'],
  },
  ice: {
    se: ['grass', 'ground', 'flying', 'dragon'],
    resist: ['fire', 'water', 'ice', 'steel'],
  },
  fighting: {
    se: ['normal', 'ice', 'rock', 'dark', 'steel'],
    resist: ['poison', 'flying', 'psychic', 'bug', 'fairy'],
    immune: ['ghost'],
  },
  poison: {
    se: ['grass', 'fairy'],
    resist: ['poison', 'ground', 'rock', 'ghost'],
    immune: ['steel'],
  },
  ground: {
    se: ['fire', 'electric', 'poison', 'rock', 'steel'],
    resist: ['grass', 'bug'],
    immune: ['flying'],
  },
  flying: {
    se: ['grass', 'fighting', 'bug'],
    resist: ['electric', 'rock', 'steel'],
  },
  psychic: {
    se: ['fighting', 'poison'],
    resist: ['psychic', 'steel'],
    immune: ['dark'],
  },
  bug: {
    se: ['grass', 'psychic', 'dark'],
    resist: ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'],
  },
  rock: {
    se: ['fire', 'ice', 'flying', 'bug'],
    resist: ['fighting', 'ground', 'steel'],
  },
  ghost: {
    se: ['psychic', 'ghost'],
    resist: ['dark'],
    immune: ['normal'],
  },
  dragon: {
    se: ['dragon'],
    resist: ['steel'],
    immune: ['fairy'],
  },
  dark: {
    se: ['psychic', 'ghost'],
    resist: ['fighting', 'dark', 'fairy'],
  },
  steel: {
    se: ['ice', 'rock', 'fairy'],
    resist: ['fire', 'water', 'electric', 'steel'],
  },
  fairy: {
    se: ['fighting', 'dragon', 'dark'],
    resist: ['fire', 'poison', 'steel'],
  },
};

export const TYPE_COLORS: Record<PokemonType, { bg: string; text: string; border: string; hex: string }> = {
  normal: { bg: 'bg-stone-500/20', text: 'text-stone-200', border: 'border-stone-400/40', hex: '#A8A77A' },
  fire: { bg: 'bg-orange-500/20', text: 'text-orange-200', border: 'border-orange-400/40', hex: '#EE8130' },
  water: { bg: 'bg-blue-500/20', text: 'text-blue-200', border: 'border-blue-400/40', hex: '#6390F0' },
  electric: { bg: 'bg-yellow-500/20', text: 'text-yellow-200', border: 'border-yellow-400/40', hex: '#F7D02C' },
  grass: { bg: 'bg-emerald-500/20', text: 'text-emerald-200', border: 'border-emerald-400/40', hex: '#7AC74C' },
  ice: { bg: 'bg-cyan-400/20', text: 'text-cyan-200', border: 'border-cyan-300/40', hex: '#96D9D6' },
  fighting: { bg: 'bg-red-600/25', text: 'text-red-200', border: 'border-red-500/40', hex: '#C22E28' },
  poison: { bg: 'bg-purple-500/20', text: 'text-purple-200', border: 'border-purple-400/40', hex: '#A33EA1' },
  ground: { bg: 'bg-amber-600/25', text: 'text-amber-200', border: 'border-amber-500/40', hex: '#E2BF65' },
  flying: { bg: 'bg-indigo-400/20', text: 'text-indigo-200', border: 'border-indigo-300/40', hex: '#A98FF3' },
  psychic: { bg: 'bg-pink-500/20', text: 'text-pink-200', border: 'border-pink-400/40', hex: '#F95587' },
  bug: { bg: 'bg-lime-500/20', text: 'text-lime-200', border: 'border-lime-400/40', hex: '#A6B91A' },
  rock: { bg: 'bg-yellow-700/25', text: 'text-amber-100', border: 'border-yellow-600/40', hex: '#B6A136' },
  ghost: { bg: 'bg-violet-600/25', text: 'text-violet-200', border: 'border-violet-500/40', hex: '#735797' },
  dragon: { bg: 'bg-indigo-600/25', text: 'text-indigo-200', border: 'border-indigo-500/40', hex: '#6F35FC' },
  dark: { bg: 'bg-slate-600/35', text: 'text-slate-200', border: 'border-slate-500/40', hex: '#705746' },
  steel: { bg: 'bg-slate-400/20', text: 'text-slate-200', border: 'border-slate-300/40', hex: '#B7B7CE' },
  fairy: { bg: 'bg-rose-400/20', text: 'text-rose-200', border: 'border-rose-300/40', hex: '#D685AD' },
};

export function capitalizeType(type: string): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

/**
 * Exact Pokémon GO single-type effectiveness multiplier.
 */
export function getSingleTypeEffectiveness(attackType: PokemonType, defendType: PokemonType): number {
  const rel = TYPE_CHART[attackType];
  if (!rel) return 1;
  if (rel.se.includes(defendType)) return GO_SE;
  if (rel.immune?.includes(defendType)) return GO_IMMUNE;
  if (rel.resist.includes(defendType)) return GO_RESIST;
  return 1;
}

/**
 * Exact Pokémon GO multiplicative effectiveness against a single- or dual-type defender.
 * Filters out 'none' placeholders used in PvPoke JSON for single-type Pokémon.
 */
export function getTypeEffectiveness(attackType: PokemonType, defenderTypes: (PokemonType | string)[]): number {
  let mult = 1;
  for (const t of defenderTypes) {
    if (!t || t === 'none') continue;
    mult *= getSingleTypeEffectiveness(attackType, t as PokemonType);
  }
  return Number(mult.toFixed(6));
}

export function cleanTypes(types: (PokemonType | string)[]): PokemonType[] {
  return types.filter((t): t is PokemonType => Boolean(t && t !== 'none' && ALL_TYPES.includes(t as PokemonType)));
}

export interface DefensiveProfile {
  doubleWeak: { type: PokemonType; mult: number }[];
  weak: { type: PokemonType; mult: number }[];
  neutral: { type: PokemonType; mult: number }[];
  resist: { type: PokemonType; mult: number }[];
  doubleResist: { type: PokemonType; mult: number }[];
  tripleResist: { type: PokemonType; mult: number }[];
}

export function getDefensiveProfile(types: (PokemonType | string)[]): DefensiveProfile {
  const valid = cleanTypes(types);
  const profile: DefensiveProfile = {
    doubleWeak: [],
    weak: [],
    neutral: [],
    resist: [],
    doubleResist: [],
    tripleResist: [],
  };

  for (const atkType of ALL_TYPES) {
    const mult = getTypeEffectiveness(atkType, valid);
    if (mult >= 2.5) profile.doubleWeak.push({ type: atkType, mult });
    else if (mult > 1.05) profile.weak.push({ type: atkType, mult });
    else if (mult <= 0.25) profile.tripleResist.push({ type: atkType, mult });
    else if (mult <= 0.4) profile.doubleResist.push({ type: atkType, mult });
    else if (mult < 0.95) profile.resist.push({ type: atkType, mult });
    else profile.neutral.push({ type: atkType, mult });
  }

  return profile;
}

export function formatMultiplier(mult: number): string {
  if (mult >= 2.5) return '2.56×';
  if (mult > 1.05) return '1.60×';
  if (mult <= 0.25) return '0.24×';
  if (mult <= 0.4) return '0.39×';
  if (mult < 0.95) return '0.625×';
  return '1.00×';
}
