import React, { useMemo, useState } from 'react';
import { PokemonSpecies, PokemonType } from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import { buildMoveExplorerIndex, MoveExplorerRecord } from '../engine/moveExplorer';
import { ALL_TYPES, capitalizeType } from '../engine/typeChart';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { TypeBadge } from '../components/TypeBadge';
import { BookOpen, ChevronDown, ChevronUp, Search, Sparkles } from 'lucide-react';

interface MovesetExplorerViewProps {
  dataset: PokeDataset;
  onInspectPokemon: (sp: PokemonSpecies) => void;
}

export const MovesetExplorerView: React.FC<MovesetExplorerViewProps> = ({
  dataset,
  onInspectPokemon,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | 'fast' | 'charged'>('all');
  const [typeFilter, setTypeFilter] = useState<PokemonType | 'all'>('all');
  const [availability, setAvailability] = useState<'all' | 'elite' | 'buffs'>('all');
  const [sortBy, setSortBy] = useState<'power' | 'dpe' | 'ept' | 'learners' | 'name'>('power');
  const [expandedMoveId, setExpandedMoveId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(36);

  const catalog = useMemo(() => buildMoveExplorerIndex(dataset), [dataset]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog
      .filter((entry) => {
        if (category !== 'all' && entry.category !== category) return false;
        if (typeFilter !== 'all' && entry.move.type !== typeFilter) return false;
        if (availability === 'elite' && entry.eliteCount === 0 && entry.legacyCount === 0)
          return false;
        if (availability === 'buffs' && !entry.buffText) return false;
        if (q) {
          const hitName = entry.move.name.toLowerCase().includes(q);
          const hitType = entry.move.type.toLowerCase().includes(q);
          const hitLearner = entry.learners.some((l) =>
            l.species.speciesName.toLowerCase().includes(q)
          );
          if (!hitName && !hitType && !hitLearner) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.move.name.localeCompare(b.move.name);
        if (sortBy === 'learners') return b.learners.length - a.learners.length;
        if (sortBy === 'dpe') return (b.dpe ?? b.dpt ?? 0) - (a.dpe ?? a.dpt ?? 0);
        if (sortBy === 'ept') return (b.ept ?? 0) - (a.ept ?? 0);
        return b.move.power - a.move.power;
      });
  }, [catalog, search, category, typeFilter, availability, sortBy]);

  const pageItems = filtered.slice(0, visibleCount);

  const renderMoveCard = (entry: MoveExplorerRecord) => {
    const isExpanded = expandedMoveId === entry.move.moveId;
    const isFast = entry.category === 'fast';
    const previewUsers =
      entry.recommendedUsers.length > 0 ? entry.recommendedUsers : entry.learners;

    return (
      <div key={entry.move.moveId} className="surface-card rounded-2xl p-4">
        <div
          onClick={() => setExpandedMoveId(isExpanded ? null : entry.move.moveId)}
          className="cursor-pointer"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {entry.move.name}
                </h2>
                <TypeBadge type={entry.move.type} size="xs" />
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {isFast ? 'Fast Move' : 'Charged Move'}
                </span>
                {entry.eliteCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                    <Sparkles className="h-2.5 w-2.5" /> Elite TM ({entry.eliteCount})
                  </span>
                )}
                {entry.legacyCount > 0 && (
                  <span className="rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                    Legacy ({entry.legacyCount})
                  </span>
                )}
              </div>

              {entry.buffText && (
                <div className="mt-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                  Effect: {entry.buffText}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {entry.learners.length} Pokémon
              </span>
              {isExpanded ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </div>
          </div>

          {/* Separated PvP & PvE Stats */}
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-2.5 text-xs dark:border-blue-500/20 dark:bg-blue-950/15">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  PvP Battle Performance
                </span>
                <span className="rounded bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                  Tier {entry.pvpTier}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-3 font-mono text-slate-800 dark:text-slate-100">
                <span>
                  Dmg: <strong>{entry.move.power}</strong>
                </span>
                {isFast ? (
                  <>
                    <span>
                      Energy: <strong>+{entry.move.energyGain}</strong>
                    </span>
                    <span>
                      Turns: <strong>{entry.turns}</strong> ({entry.durationSec}s)
                    </span>
                    <span>
                      DPT/EPT: <strong>{entry.dpt}</strong> / <strong>{entry.ept}</strong>
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      Energy: <strong>{entry.move.energy}</strong>
                    </span>
                    <span>
                      DPE: <strong>{entry.dpe}</strong>
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                {entry.pvpSummary}
              </p>
            </div>

            <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-2.5 text-xs dark:border-amber-500/20 dark:bg-amber-950/15">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  PvE / Raid Rating (Separate from PvP)
                </span>
                <span className="rounded bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-slate-950">
                  Tier {entry.pveTier}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-700 dark:text-slate-200">
                {entry.pveSummary}
              </p>
            </div>
          </div>

          {/* Preview of Top Users with Artwork */}
          {previewUsers.length > 0 && !isExpanded && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Top Users:
              </span>
              {previewUsers.slice(0, 6).map((l) => (
                <button
                  key={l.species.speciesId}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectPokemon(l.species);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <PokemonArtwork
                    speciesId={l.species.speciesId}
                    speciesName={l.species.speciesName}
                    dex={l.species.dex}
                    spriteMap={dataset.spriteMap}
                    size="xs"
                  />
                  {l.species.speciesName}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Expanded Learner List with Official Artwork & Availability Tags */}
        {isExpanded && (
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="mb-2.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              Pokémon That Learn {entry.move.name} (Showing top {Math.min(18, entry.learners.length)}{' '}
              of {entry.learners.length})
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {entry.learners.slice(0, 18).map((l) => (
                <button
                  key={l.species.speciesId}
                  onClick={() => onInspectPokemon(l.species)}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2 text-left transition hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <PokemonArtwork
                    speciesId={l.species.speciesId}
                    speciesName={l.species.speciesName}
                    dex={l.species.dex}
                    spriteMap={dataset.spriteMap}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {l.species.speciesName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                      <span
                        className={`rounded px-1.5 py-0.5 font-bold ${
                          !l.isExclusive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                        }`}
                      >
                        {l.tmType}
                      </span>
                      {l.isRecommendedUser && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                          Meta Set
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Moveset Explorer
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Search all {catalog.length} authentic Pokémon GO Fast & Charged moves — damage,
              energy, turns, Elite TM / Legacy status, separate PvP vs PvE ratings, and top learners.
            </p>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Showing {filtered.length} moves
          </span>
        </div>

        {/* Search & Filter Row */}
        <div className="mt-4 grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(36);
              }}
              placeholder="Search move name, type, or Pokémon..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-base text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="all">Fast & Charged</option>
              <option value="fast">Fast Moves Only</option>
              <option value="charged">Charged Moves Only</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as PokemonType | 'all')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="all">All Types</option>
              {ALL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {capitalizeType(t)}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="power">Sort: Highest Power</option>
              <option value="dpe">Sort: Best DPE / DPT</option>
              <option value="ept">Sort: Highest Energy/Turn</option>
              <option value="learners">Sort: Most Learners</option>
              <option value="name">Sort: A–Z Name</option>
            </select>
          </div>
        </div>

        {/* Availability Pills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All Moves'],
              ['elite', 'Elite TM / Legacy Exclusive'],
              ['buffs', 'Stat Buff / Debuff Moves'],
            ] as [typeof availability, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setAvailability(id)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                availability === id
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Move Cards */}
      <div className="space-y-3">{pageItems.map((entry) => renderMoveCard(entry))}</div>

      {visibleCount < filtered.length && (
        <div className="flex justify-center">
          <button
            onClick={() => setVisibleCount((c) => c + 36)}
            className="rounded-xl border border-slate-200 bg-white px-6 py-2.5 text-xs font-bold text-blue-600 shadow-xs hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
          >
            Load More Moves ({filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
};
