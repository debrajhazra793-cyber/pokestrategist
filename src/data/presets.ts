import { AppSettings, BattleMode, SavedTeam, TeamSlot } from '../types/pokemon';
import { PokeDataset, getRankingForPokemon } from './dataStore';
import { getDefaultIVsForMode } from '../engine/stats';
import { getBestMovesetIds } from '../engine/moves';

export const STORAGE_KEYS = {
  SAVED_TEAMS: 'pokestrategist_saved_teams_v1',
  ACTIVE_TEAM: 'pokestrategist_active_team_v1',
  SETTINGS: 'pokestrategist_settings_v2',
  RECENTLY_VIEWED: 'pokestrategist_recent_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  defaultShields: 1,
  includeShadowSuggestions: true,
  preferBudgetMovesets: false,
  customCPCap: 1500,
};

export interface PresetTeamDef {
  id: string;
  name: string;
  mode: BattleMode;
  description: string;
  speciesIds: string[];
}

export const META_PRESET_TEAMS: PresetTeamDef[] = [
  {
    id: 'preset-gl-balanced',
    name: 'GL Balanced Core (Azumarill / Clodsire / Skarmory)',
    mode: 'great',
    description: 'High-bulk Great League defensive core with strong Poison/Ground and Water/Fairy synergy.',
    speciesIds: ['azumarill', 'clodsire', 'skarmory'],
  },
  {
    id: 'preset-gl-classic',
    name: 'GL Classic Trio (Swampert / Altaria / Registeel)',
    mode: 'great',
    description: 'Iconic Great League core blending spammy Hydro Cannon pressure with steel/dragon bulk.',
    speciesIds: ['swampert', 'altaria', 'registeel'],
  },
  {
    id: 'preset-ul-meta',
    name: 'UL Meta Trio (Giratina Altered / Swampert / Talonflame)',
    mode: 'ultra',
    description: 'Ultra League powerhouse core balancing Ghost/Dragon safe-swap durability with Fire/Water sweeps.',
    speciesIds: ['giratina_altered', 'swampert', 'talonflame'],
  },
  {
    id: 'preset-ml-legends',
    name: 'ML Titans (Dialga Origin / Ho-Oh / Landorus Therian)',
    mode: 'master',
    description: 'Top-tier Master League Dragon/Fire/Ground legendary core.',
    speciesIds: ['dialga_origin', 'ho_oh', 'landorus_therian'],
  },
  {
    id: 'preset-gl-weak-test',
    name: 'GL Vulnerability Demo (Triple Electric-Weak)',
    mode: 'great',
    description: 'Intentionally flawed Water/Flying roster to showcase Weakness & Improvement diagnostics.',
    speciesIds: ['azumarill', 'skarmory', 'pelipper'],
  },
  {
    id: 'preset-raid-dragon',
    name: 'Raid PvE Counter Squad (Mewtwo / Rayquaza / Tyranitar)',
    mode: 'raid',
    description: 'High-Attack PvE Raid squad optimized for DPS against 5-Star Raid Bosses.',
    speciesIds: ['mewtwo', 'rayquaza', 'tyranitar'],
  },
];

export function createTeamSlotFromSpecies(
  speciesId: string,
  dataset: PokeDataset,
  mode: BattleMode,
  preferBudget = false
): TeamSlot | null {
  const species = dataset.pokemonById.get(speciesId);
  if (!species) return null;

  const isShadow = species.speciesId.endsWith('_shadow') || Boolean(species.tags?.includes('shadow'));
  const iv = getDefaultIVsForMode(species, mode);
  const { entry } = getRankingForPokemon(dataset, species.speciesId, mode, isShadow);
  const [fastMove, chargedMove1, chargedMove2] = getBestMovesetIds(
    species,
    dataset.movesById,
    entry,
    preferBudget
  );

  return {
    id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    speciesId: species.speciesId,
    shadowState: isShadow ? 'shadow' : 'normal',
    customCP: null,
    assignedRole: 'Auto',
    ivs: { atk: iv.atk, def: iv.def, hp: iv.hp },
    fastMove,
    chargedMove1,
    chargedMove2,
    hasSecondMove: Boolean(chargedMove2),
  };
}

export function loadRecentlyViewed(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RECENTLY_VIEWED);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function persistRecentlyViewed(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.RECENTLY_VIEWED, JSON.stringify(ids.slice(0, 10)));
  } catch {
    // ignore
  }
}

export function loadSavedTeams(): SavedTeam[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SAVED_TEAMS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedTeams(teams: SavedTeam[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.SAVED_TEAMS, JSON.stringify(teams));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function persistSettings(settings: AppSettings) {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadActiveTeam(): { mode: BattleMode; slots: TeamSlot[] } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVE_TEAM);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.slots) && parsed.slots.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function persistActiveTeam(mode: BattleMode, slots: TeamSlot[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TEAM, JSON.stringify({ mode, slots }));
  } catch {
    // ignore
  }
}
