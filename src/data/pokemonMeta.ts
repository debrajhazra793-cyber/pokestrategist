import { GenerationName, PokemonSpecies } from '../types/pokemon';
import { getMaxCP } from '../engine/stats';

export const ALL_GENERATIONS: GenerationName[] = [
  'Kanto',
  'Johto',
  'Hoenn',
  'Sinnoh',
  'Unova',
  'Kalos',
  'Alola',
  'Galar',
  'Hisui',
  'Paldea',
];

export function getGeneration(species: PokemonSpecies): GenerationName {
  const id = species.speciesId;
  const tags = species.tags ?? [];
  if (tags.includes('hisuian') || id.includes('_hisuian')) return 'Hisui';
  if (tags.includes('alolan') || id.includes('_alolan')) return 'Alola';
  if (tags.includes('galarian') || id.includes('_galarian')) return 'Galar';
  if (tags.includes('paldean') || id.includes('_paldean')) return 'Paldea';

  const dex = species.dex;
  if (dex <= 151) return 'Kanto';
  if (dex <= 251) return 'Johto';
  if (dex <= 386) return 'Hoenn';
  if (dex <= 493) return 'Sinnoh';
  if (dex <= 649) return 'Unova';
  if (dex <= 721) return 'Kalos';
  if (dex <= 809) return 'Alola';
  if (dex <= 898) return 'Galar';
  if (dex <= 905) return 'Hisui';
  return 'Paldea';
}

export function getFormLabel(species: PokemonSpecies): string {
  const id = species.speciesId;
  const tags = species.tags ?? [];
  if (tags.includes('gigantamax') || id.endsWith('_gmax')) return 'Gigantamax';
  if (id.includes('_primal')) return 'Primal';
  if (tags.includes('mega') || id.includes('_mega')) return 'Mega Evolution';
  if (tags.includes('alolan') || id.includes('_alolan')) return 'Alolan Form';
  if (tags.includes('galarian') || id.includes('_galarian')) return 'Galarian Form';
  if (tags.includes('hisuian') || id.includes('_hisuian')) return 'Hisuian Form';
  if (tags.includes('paldean') || id.includes('_paldean')) return 'Paldean Form';
  if (id.endsWith('_shadow') || tags.includes('shadow')) return 'Shadow';
  const paren = species.speciesName.match(/\(([^)]+)\)/);
  if (paren) return paren[1];
  return 'Standard';
}

export function isRegionalForm(species: PokemonSpecies): boolean {
  const tags = species.tags ?? [];
  const id = species.speciesId;
  return (
    tags.includes('alolan') ||
    tags.includes('galarian') ||
    tags.includes('hisuian') ||
    tags.includes('paldean') ||
    id.includes('_alolan') ||
    id.includes('_galarian') ||
    id.includes('_hisuian') ||
    id.includes('_paldean')
  );
}

export function isMegaOrPrimal(species: PokemonSpecies): boolean {
  return Boolean(
    species.tags?.includes('mega') ||
      species.speciesId.includes('_mega') ||
      species.speciesId.includes('_primal')
  );
}

export function isGigantamax(species: PokemonSpecies): boolean {
  return Boolean(species.tags?.includes('gigantamax') || species.speciesId.endsWith('_gmax'));
}

export function isLegendary(species: PokemonSpecies): boolean {
  return Boolean(species.tags?.includes('legendary') || species.tags?.includes('wildlegendary'));
}

export function isMythical(species: PokemonSpecies): boolean {
  return Boolean(species.tags?.includes('mythical'));
}

export function isUltraBeast(species: PokemonSpecies): boolean {
  return Boolean(species.tags?.includes('ultrabeast'));
}

export type GoAvailability = 'available' | 'unreleased' | 'max_battles';

export function getGoAvailability(species: PokemonSpecies): {
  status: GoAvailability;
  label: string;
} {
  if (isGigantamax(species)) {
    return species.released !== false
      ? { status: 'max_battles', label: 'Available in Max Battles' }
      : { status: 'unreleased', label: 'Not Yet Released in GO' };
  }
  if (species.released === false) {
    return { status: 'unreleased', label: 'Not Yet Released in GO' };
  }
  return { status: 'available', label: 'Available in Pokémon GO' };
}

export function getPvpEligibility(species: PokemonSpecies): {
  eligible: boolean;
  leagues: string[];
  note: string;
} {
  if (species.released === false) {
    return {
      eligible: false,
      leagues: [],
      note: 'Not yet released in Pokémon GO',
    };
  }
  if (isGigantamax(species)) {
    return {
      eligible: false,
      leagues: [],
      note: 'Gigantamax forms are restricted to Max Battles (not GBL PvP)',
    };
  }
  if (isMegaOrPrimal(species)) {
    return {
      eligible: false,
      leagues: ['Mega Master League (Special Events)'],
      note: 'Mega/Primal forms are only allowed during special Mega GBL Cups',
    };
  }

  const max50 = getMaxCP(species, 50);
  const leagues: string[] = [];
  // Most released non-mega Pokemon can participate in Great League unless min catch CP exceeds 1500
  const minFloorCP = species.level25CP ? Math.round(species.level25CP * 0.56) : 500;
  if (minFloorCP <= 1500 && !species.tags?.includes('teambuilderexclude')) {
    leagues.push('Great League');
  }
  if (max50 >= 1800) leagues.push('Ultra League');
  if (max50 >= 2800) leagues.push('Master League');
  if (leagues.length === 0) leagues.push('Great League / Little Cup');

  return {
    eligible: true,
    leagues,
    note: `Eligible in ${leagues.join(', ')}`,
  };
}
