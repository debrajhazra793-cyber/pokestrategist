import React, { useMemo, useState } from 'react';
import { GenerationName, LeagueId, PokemonSpecies, PokemonType } from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import {
  ALL_GENERATIONS,
  getFormLabel,
  getGeneration,
  getGoAvailability,
  getPvpEligibility,
  isGigantamax,
  isLegendary,
  isMegaOrPrimal,
  isMythical,
  isRegionalForm,
  isUltraBeast,
} from '../data/pokemonMeta';
import { ALL_TYPES, capitalizeType, cleanTypes } from '../engine/typeChart';
import { getMaxCP } from '../engine/stats';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { TypeBadge } from '../components/TypeBadge';
import { CheckCircle2, Clock, Plus, RotateCcw, Search, Sparkles } from 'lucide-react';

interface PokemonExplorerViewProps {
  dataset: PokeDataset;
  canAddToTeam: boolean;
  onInspectPokemon: (species: PokemonSpecies) => void;
  onAddToTeam: (speciesId: string) => void;
}

type CategoryFilter =
  | 'all'
  | 'legendary'
  | 'mythical'
  | 'ultrabeast'
  | 'regional'
  | 'mega'
  | 'gigantamax'
  | 'shadow';

export const PokemonExplorerView: React.FC<PokemonExplorerViewProps> = ({
  dataset,
  canAddToTeam,
  onInspectPokemon,
  onAddToTeam,
}) => {
  const [search, setSearch] = useState('');
  const [genFilter, setGenFilter] = useState<GenerationName | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<PokemonType | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [onlyAvailableInGo, setOnlyAvailableInGo] = useState(false);
  const [onlyPvpEligible, setOnlyPvpEligible] = useState(false);
  const [hideShadows, setHideShadows] = useState(true);
  const [sortBy, setSortBy] = useState<'dex' | 'score' | 'maxcp' | 'name'>('dex');
  const [rankLeague, setRankLeague] = useState<LeagueId>('great');
  const [visibleCount, setVisibleCount] = useState(48);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = dataset.pokemon.filter((sp) => {
      if (hideShadows && categoryFilter !== 'shadow' && sp.speciesId.endsWith('_shadow')) {
        return false;
      }
      if (genFilter !== 'all' && getGeneration(sp) !== genFilter) return false;
      if (typeFilter !== 'all' && !cleanTypes(sp.types).includes(typeFilter)) return false;

      if (categoryFilter === 'legendary' && !isLegendary(sp)) return false;
      if (categoryFilter === 'mythical' && !isMythical(sp)) return false;
      if (categoryFilter === 'ultrabeast' && !isUltraBeast(sp)) return false;
      if (categoryFilter === 'regional' && !isRegionalForm(sp)) return false;
      if (categoryFilter === 'mega' && !isMegaOrPrimal(sp)) return false;
      if (categoryFilter === 'gigantamax' && !isGigantamax(sp)) return false;
      if (categoryFilter === 'shadow' && !sp.speciesId.endsWith('_shadow')) return false;

      if (onlyAvailableInGo && getGoAvailability(sp).status === 'unreleased') return false;
      if (onlyPvpEligible && !getPvpEligibility(sp).eligible) return false;

      if (q) {
        const nameHit = sp.speciesName.toLowerCase().includes(q);
        const dexHit = String(sp.dex) === q || `#${sp.dex}` === q;
        const formHit = getFormLabel(sp).toLowerCase().includes(q);
        const genHit = getGeneration(sp).toLowerCase().includes(q);
        const moveHit =
          sp.fastMoves.some((m) => dataset.movesById.get(m)?.name.toLowerCase().includes(q)) ||
          sp.chargedMoves.some((m) => dataset.movesById.get(m)?.name.toLowerCase().includes(q));
        if (!nameHit && !dexHit && !formHit && !genHit && !moveHit) return false;
      }

      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'dex') return a.dex - b.dex || a.speciesName.localeCompare(b.speciesName);
      if (sortBy === 'name') return a.speciesName.localeCompare(b.speciesName);
      if (sortBy === 'maxcp') return getMaxCP(b, 50) - getMaxCP(a, 50);
      const sa = dataset.rankingsById[rankLeague].get(a.speciesId)?.score ?? -1;
      const sb = dataset.rankingsById[rankLeague].get(b.speciesId)?.score ?? -1;
      if (sb !== sa) return sb - sa;
      return a.dex - b.dex;
    });
  }, [
    dataset,
    search,
    genFilter,
    typeFilter,
    categoryFilter,
    onlyAvailableInGo,
    onlyPvpEligible,
    hideShadows,
    sortBy,
    rankLeague,
  ]);

  const resetFilters = () => {
    setSearch('');
    setGenFilter('all');
    setTypeFilter('all');
    setCategoryFilter('all');
    setOnlyAvailableInGo(false);
    setOnlyPvpEligible(false);
    setHideShadows(true);
    setSortBy('dex');
    setVisibleCount(48);
  };

  const pageItems = filtered.slice(0, visibleCount);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Pokémon Explorer
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Complete Pokédex covering all{' '}
              <strong className="text-slate-800 dark:text-slate-200">1,025 National Dex species</strong>{' '}
              (Kanto through Paldea) plus Regional, Mega, Primal, Gigantamax, and Shadow forms, with live
              Pokémon GO availability tracking.
            </p>
          </div>
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
          </button>
        </div>

        {/* Search & Primary Dropdowns */}
        <div className="mt-5 grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(48);
              }}
              placeholder="Search name, Dex #, region, form, or move (e.g., Rotom, Hisuian, Gigantamax)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-base text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={genFilter}
              onChange={(e) => {
                setGenFilter(e.target.value as GenerationName | 'all');
                setVisibleCount(48);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="all">All Generations</option>
              {ALL_GENERATIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as PokemonType | 'all');
                setVisibleCount(48);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="all">All 18 Types</option>
              {ALL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {capitalizeType(t)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="dex">Sort: Pokédex #</option>
              <option value="score">Sort: PvP Score</option>
              <option value="maxcp">Sort: Max CP</option>
              <option value="name">Sort: A → Z</option>
            </select>
            {sortBy === 'score' && (
              <select
                value={rankLeague}
                onChange={(e) => setRankLeague(e.target.value as LeagueId)}
                className="w-24 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="great">Great</option>
                <option value="ultra">Ultra</option>
                <option value="master">Master</option>
              </select>
            )}
          </div>
        </div>

        {/* Category Pills + GO Availability & PvP Toggles */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All Forms'],
                ['legendary', 'Legendary'],
                ['mythical', 'Mythical'],
                ['ultrabeast', 'Ultra Beast'],
                ['regional', 'Regional Forms'],
                ['mega', 'Mega / Primal'],
                ['gigantamax', 'Gigantamax'],
                ['shadow', 'Shadow'],
              ] as [CategoryFilter, string][]
            ).map(([cat, label]) => (
              <button
                key={cat}
                onClick={() => {
                  setCategoryFilter(cat);
                  setVisibleCount(48);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  categoryFilter === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={onlyAvailableInGo}
                onChange={(e) => {
                  setOnlyAvailableInGo(e.target.checked);
                  setVisibleCount(48);
                }}
                className="rounded border-slate-300 accent-blue-600"
              />
              Available in GO
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={onlyPvpEligible}
                onChange={(e) => {
                  setOnlyPvpEligible(e.target.checked);
                  setVisibleCount(48);
                }}
                className="rounded border-slate-300 accent-blue-600"
              />
              PvP Eligible
            </label>
            {categoryFilter !== 'shadow' && (
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={!hideShadows}
                  onChange={(e) => {
                    setHideShadows(!e.target.checked);
                    setVisibleCount(48);
                  }}
                  className="rounded border-slate-300 accent-blue-600"
                />
                Include Shadow Duplicates
              </label>
            )}
          </div>
        </div>

        <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Showing <strong className="text-slate-800 dark:text-slate-200">{pageItems.length}</strong> of{' '}
          <strong className="text-slate-800 dark:text-slate-200">{filtered.length.toLocaleString()}</strong>{' '}
          matching entries
        </div>
      </div>

      {/* Visual Pokédex Card Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {pageItems.map((sp) => {
          const types = cleanTypes(sp.types);
          const gen = getGeneration(sp);
          const avail = getGoAvailability(sp);
          const maxCP = getMaxCP(sp, 50);

          return (
            <div
              key={sp.speciesId}
              onClick={() => onInspectPokemon(sp)}
              className="surface-card surface-card-hover group flex cursor-pointer flex-col justify-between rounded-2xl p-3 sm:p-4"
            >
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono font-bold text-slate-400">
                    #{String(sp.dex).padStart(4, '0')}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {gen}
                  </span>
                </div>

                {/* Prominent Official Artwork */}
                <div className="my-3 flex justify-center">
                  <PokemonArtwork
                    speciesId={sp.speciesId}
                    speciesName={sp.speciesName}
                    dex={sp.dex}
                    spriteMap={dataset.spriteMap}
                    size="xl"
                    pedestal
                    className="group-hover:scale-105 transition-transform"
                  />
                </div>

                <h3 className="text-center text-sm font-extrabold text-slate-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                  {sp.speciesName}
                </h3>

                <div className="mt-2 flex flex-wrap justify-center gap-1">
                  {types.map((t) => (
                    <TypeBadge key={t} type={t} size="xs" />
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[11px]">
                  {avail.status === 'available' ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> In GO
                    </span>
                  ) : avail.status === 'max_battles' ? (
                    <span className="inline-flex items-center gap-1 font-medium text-purple-700 dark:text-purple-400">
                      <Sparkles className="h-3.5 w-3.5" /> Max Battles
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                      <Clock className="h-3.5 w-3.5" /> Unreleased
                    </span>
                  )}
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {maxCP.toLocaleString()} CP
                  </span>
                </div>

                {avail.status === 'available' && (
                  <button
                    type="button"
                    disabled={!canAddToTeam}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddToTeam(sp.speciesId);
                    }}
                    title="Add to Build Your Team"
                    className="inline-flex items-center gap-0.5 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700 transition hover:bg-blue-600 hover:text-white disabled:opacity-40 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {visibleCount < filtered.length && (
        <div className="flex justify-center">
          <button
            onClick={() => setVisibleCount((c) => c + 48)}
            className="rounded-xl border border-slate-200 bg-white px-6 py-2.5 text-xs font-bold text-blue-600 shadow-xs transition hover:border-blue-400 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
          >
            Load More Pokémon ({filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
};
