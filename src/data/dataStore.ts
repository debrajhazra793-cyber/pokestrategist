import {
  BattleMode,
  DataMetadata,
  LeagueId,
  MoveData,
  PokemonSpecies,
  RankingEntry,
} from '../types/pokemon';

export interface PokeDataset {
  pokemon: PokemonSpecies[]; // Complete universe (all 1,025 species + regional, Mega, Shadow, Gigantamax)
  goReleasedPokemon: PokemonSpecies[]; // Available in Pokémon GO
  pokemonById: Map<string, PokemonSpecies>;
  moves: MoveData[];
  movesById: Map<string, MoveData>;
  rankings: Record<LeagueId, RankingEntry[]>;
  rankingsById: Record<LeagueId, Map<string, RankingEntry>>;
  rankIndexById: Record<LeagueId, Map<string, number>>;
  spriteMap: Record<string, number>;
  metadata: DataMetadata;
}

const PVPOKE_BASE = 'https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data';
const ARTWORK_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork';

export function buildDataset(
  pokemonRaw: PokemonSpecies[],
  movesRaw: MoveData[],
  r1500: RankingEntry[],
  r2500: RankingEntry[],
  r10000: RankingEntry[],
  spriteMap: Record<string, number>,
  metadata: DataMetadata
): PokeDataset {
  const pokemon = pokemonRaw;
  const goReleasedPokemon = pokemonRaw.filter((p) => p.released !== false);
  const pokemonById = new Map<string, PokemonSpecies>();
  for (const p of pokemonRaw) {
    pokemonById.set(p.speciesId, p);
  }

  const movesById = new Map<string, MoveData>();
  for (const m of movesRaw) {
    movesById.set(m.moveId, m);
  }

  const rankings: Record<LeagueId, RankingEntry[]> = {
    great: r1500,
    ultra: r2500,
    master: r10000,
  };

  const rankingsById: Record<LeagueId, Map<string, RankingEntry>> = {
    great: new Map(),
    ultra: new Map(),
    master: new Map(),
  };

  const rankIndexById: Record<LeagueId, Map<string, number>> = {
    great: new Map(),
    ultra: new Map(),
    master: new Map(),
  };

  for (const league of ['great', 'ultra', 'master'] as LeagueId[]) {
    rankings[league].forEach((entry, idx) => {
      rankingsById[league].set(entry.speciesId, entry);
      rankIndexById[league].set(entry.speciesId, idx + 1);
    });
  }

  return {
    pokemon,
    goReleasedPokemon,
    pokemonById,
    moves: movesRaw,
    movesById,
    rankings,
    rankingsById,
    rankIndexById,
    spriteMap,
    metadata,
  };
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Failed to load ${path} (HTTP ${res.status})`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error(`Expected JSON from ${path}, got HTML`);
  }
  return res.json() as Promise<T>;
}

export async function loadBundledDataset(): Promise<PokeDataset> {
  const base = import.meta.env.BASE_URL;
  const dataBase = `${base}data/`;
  const [pokemon, moves, r1500, r2500, r10000, spriteMap, metadata] = await Promise.all([
    fetchJson<PokemonSpecies[]>(`${dataBase}pokemon.json`),
    fetchJson<MoveData[]>(`${dataBase}moves.json`),
    fetchJson<RankingEntry[]>(`${dataBase}rankings-1500.json`),
    fetchJson<RankingEntry[]>(`${dataBase}rankings-2500.json`),
    fetchJson<RankingEntry[]>(`${dataBase}rankings-10000.json`),
    fetchJson<Record<string, number>>(`${dataBase}sprite-map.json`),
    fetchJson<DataMetadata>(`${dataBase}metadata.json`),
  ]);

  return buildDataset(pokemon, moves, r1500, r2500, r10000, spriteMap, metadata);
}

export async function syncLiveFromPvPoke(currentSpriteMap: Record<string, number>): Promise<PokeDataset> {
  const [pokemon, moves, r1500, r2500, r10000] = await Promise.all([
    fetch(`${PVPOKE_BASE}/gamemaster/pokemon.json`).then((r) => {
      if (!r.ok) throw new Error(`PvPoke pokemon.json HTTP ${r.status}`);
      return r.json();
    }),
    fetch(`${PVPOKE_BASE}/gamemaster/moves.json`).then((r) => {
      if (!r.ok) throw new Error(`PvPoke moves.json HTTP ${r.status}`);
      return r.json();
    }),
    fetch(`${PVPOKE_BASE}/rankings/all/overall/rankings-1500.json`).then((r) => {
      if (!r.ok) throw new Error(`PvPoke rankings-1500.json HTTP ${r.status}`);
      return r.json();
    }),
    fetch(`${PVPOKE_BASE}/rankings/all/overall/rankings-2500.json`).then((r) => {
      if (!r.ok) throw new Error(`PvPoke rankings-2500.json HTTP ${r.status}`);
      return r.json();
    }),
    fetch(`${PVPOKE_BASE}/rankings/all/overall/rankings-10000.json`).then((r) => {
      if (!r.ok) throw new Error(`PvPoke rankings-10000.json HTTP ${r.status}`);
      return r.json();
    }),
  ]);

  const metadata: DataMetadata = {
    syncedAt: new Date().toISOString(),
    isLiveSynced: true,
    sources: {
      gamemaster: `${PVPOKE_BASE}/gamemaster/`,
      rankings: `${PVPOKE_BASE}/rankings/all/overall/`,
      artwork: `${ARTWORK_BASE}/`,
    },
    counts: {
      pokemon: pokemon.length,
      moves: moves.length,
      rankings1500: r1500.length,
      rankings2500: r2500.length,
      rankings10000: r10000.length,
      alternateSprites: Object.keys(currentSpriteMap).length,
    },
  };

  return buildDataset(pokemon, moves, r1500, r2500, r10000, currentSpriteMap, metadata);
}

export function getArtworkUrl(
  speciesId: string,
  dex: number,
  spriteMap: Record<string, number>
): string {
  const baseId = speciesId.replace(/_shadow$/, '');
  const mapped = spriteMap[baseId];
  const id = mapped ?? dex;
  return `${ARTWORK_BASE}/${id}.png`;
}

export function getFallbackArtworkUrl(dex: number): string {
  return `${ARTWORK_BASE}/${dex}.png`;
}

export function getRankingLeagueForMode(mode: BattleMode): LeagueId {
  if (mode === 'great') return 'great';
  if (mode === 'ultra') return 'ultra';
  return 'master';
}

export function getRankingForPokemon(
  dataset: PokeDataset,
  speciesId: string,
  mode: BattleMode,
  isShadow = false
): { entry: RankingEntry | null; rank: number | null } {
  const league = getRankingLeagueForMode(mode);
  const lookupId = isShadow && !speciesId.endsWith('_shadow') ? `${speciesId}_shadow` : speciesId;
  const entry =
    dataset.rankingsById[league].get(lookupId) ??
    dataset.rankingsById[league].get(speciesId) ??
    null;
  const rank =
    dataset.rankIndexById[league].get(lookupId) ??
    dataset.rankIndexById[league].get(speciesId) ??
    null;
  return { entry, rank };
}

export function getEvolutionChain(
  dataset: PokeDataset,
  species: PokemonSpecies
): PokemonSpecies[] {
  if (!species.family?.id) return [species];
  const isShadow = species.speciesId.endsWith('_shadow');
  const familyMembers = dataset.pokemon.filter(
    (p) =>
      p.family?.id === species.family?.id &&
      p.speciesId.endsWith('_shadow') === isShadow &&
      !p.tags?.includes('mega')
  );
  if (familyMembers.length === 0) return [species];

  // Order from root ancestor -> children -> grandchildren
  const roots = familyMembers.filter((p) => !p.family?.parent);
  const ordered: PokemonSpecies[] = [];
  const visited = new Set<string>();

  const visit = (node: PokemonSpecies) => {
    if (visited.has(node.speciesId)) return;
    visited.add(node.speciesId);
    ordered.push(node);
    const evos = node.family?.evolutions ?? [];
    for (const evoId of evos) {
      const child = familyMembers.find((m) => m.speciesId === evoId);
      if (child) visit(child);
    }
  };

  if (roots.length > 0) {
    roots.forEach(visit);
  }
  familyMembers.forEach(visit);
  return ordered;
}
