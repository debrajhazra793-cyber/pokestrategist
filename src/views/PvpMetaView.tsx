import React, { useMemo, useState } from 'react';
import { LeagueId, PokemonSpecies, PokemonType } from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import { ALL_TYPES, capitalizeType, cleanTypes, getDefensiveProfile } from '../engine/typeChart';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { TypeBadge } from '../components/TypeBadge';
import { Plus, Search, Sparkles, Trophy } from 'lucide-react';

type MetaCategory =
  | 'overall'
  | 'leads'
  | 'switches'
  | 'closers'
  | 'attackers'
  | 'defenders'
  | 'antimeta';

interface PvpMetaViewProps {
  dataset: PokeDataset;
  canAddToTeam: boolean;
  onInspectPokemon: (sp: PokemonSpecies) => void;
  onAddToTeam: (speciesId: string, league: LeagueId) => void;
}

export const PvpMetaView: React.FC<PvpMetaViewProps> = ({
  dataset,
  canAddToTeam,
  onInspectPokemon,
  onAddToTeam,
}) => {
  const [league, setLeague] = useState<LeagueId>('great');
  const [category, setCategory] = useState<MetaCategory>('overall');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<PokemonType | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(30);

  const rankedList = useMemo(() => {
    const raw = dataset.rankings[league];
    const top25Ids = new Set(raw.slice(0, 25).map((r) => r.speciesId));

    const enriched = raw
      .map((entry) => {
        const sp = dataset.pokemonById.get(entry.speciesId);
        if (!sp) return null;

        // Determine display metric based on selected Meta category (all grounded in real PvPoke data)
        let metric = entry.score;
        if (category === 'leads') metric = entry.scores[0];
        else if (category === 'closers') metric = entry.scores[1];
        else if (category === 'switches') metric = entry.scores[2];
        else if (category === 'attackers') metric = entry.scores[4];
        else if (category === 'defenders') {
          // Real bulk (stat product) weighted by league viability so unviable bulk walls don't flood top ranks
          const prod = entry.stats?.product ?? 0;
          const normProd = league === 'master' ? prod / 95 : league === 'ultra' ? prod / 52 : prod / 26;
          metric = Number((Math.min(100, normProd) * 0.55 + entry.score * 0.45).toFixed(1));
        } else if (category === 'antimeta') {
          // Anti-meta: high win ratings against Top 25 overall meta entries (excluding top 15 staples themselves)
          const winsVsTop = (entry.matchups ?? []).filter(
            (m) => top25Ids.has(m.opponent) && m.rating >= 540
          ).length;
          const isNotTop15 = !raw.slice(0, 15).some((x) => x.speciesId === entry.speciesId);
          metric = Number(
            (entry.score * 0.68 + winsVsTop * 8 + (isNotTop15 ? 7 : 0)).toFixed(1)
          );
        }

        // Primary role derived from PvPoke role scores
        const rolePairs = [
          { label: 'Lead', val: entry.scores[0] },
          { label: 'Closer', val: entry.scores[1] },
          { label: 'Safe Switch', val: entry.scores[2] },
          { label: 'Charger', val: entry.scores[3] },
        ].sort((a, b) => b.val - a.val);

        return {
          entry,
          species: sp,
          types: cleanTypes(sp.types),
          metric,
          primaryRole: rolePairs[0].label,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.metric - a.metric || b.entry.score - a.entry.score);

    // Assign true descending ranks within the selected category before text/type filtering
    const withRanks = enriched.map((item, idx) => ({ ...item, rank: idx + 1 }));

    const q = search.trim().toLowerCase();
    return withRanks.filter((item) => {
      if (typeFilter !== 'all' && !item.types.includes(typeFilter)) return false;
      if (q) {
        const hitName = item.species.speciesName.toLowerCase().includes(q);
        const hitMove = item.entry.moveset.some((m) =>
          dataset.movesById.get(m)?.name.toLowerCase().includes(q)
        );
        if (!hitName && !hitMove) return false;
      }
      return true;
    });
  }, [dataset, league, category, search, typeFilter]);

  const pageItems = rankedList.slice(0, visibleCount);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & League Selector */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                PvP Meta Rankings
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Source:{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                PvPoke Official Battle Rankings
              </strong>{' '}
              · Last updated:{' '}
              <span className="font-mono">
                {new Date(dataset.metadata.syncedAt).toLocaleDateString()}
              </span>
            </p>
          </div>

          {/* 3 League Tabs */}
          <div className="grid w-full grid-cols-3 items-center gap-1 rounded-2xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900 sm:flex sm:w-auto sm:gap-1.5 sm:p-1.5">
            {(
              [
                ['great', 'Great League'],
                ['ultra', 'Ultra League'],
                ['master', 'Master League'],
              ] as [LeagueId, string][]
            ).map(([l, label]) => (
              <button
                key={l}
                onClick={() => {
                  setLeague(l);
                  setVisibleCount(30);
                }}
                className={`rounded-xl px-2 py-2 text-center text-[11px] font-bold transition sm:px-4 sm:text-xs ${
                  league === l
                    ? 'bg-white text-blue-700 shadow-xs dark:bg-blue-600 dark:text-white sm:bg-blue-600 sm:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 7 Meta Role Filters */}
        <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-1 sm:mt-5 sm:flex-wrap sm:overflow-visible">
          {(
            [
              ['overall', 'Overall'],
              ['leads', 'Best Leads'],
              ['switches', 'Best Safe Switches'],
              ['closers', 'Best Closers'],
              ['attackers', 'Best Attackers'],
              ['defenders', 'Best Defenders'],
              ['antimeta', 'Best Anti-Meta'],
            ] as [MetaCategory, string][]
          ).map(([cat, label]) => (
            <button
              key={cat}
              onClick={() => {
                setCategory(cat);
                setVisibleCount(30);
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                category === cat
                  ? 'bg-slate-900 text-white dark:bg-blue-500 dark:text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Search & Type Filter */}
        <div className="mt-4 grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-8">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ranked Pokémon or move name..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-base text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as PokemonType | 'all')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="all">Filter by Type (All 18)</option>
              {ALL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {capitalizeType(t)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Descending Ranked Meta Cards */}
      <div className="space-y-3.5">
        {pageItems.map(({ rank, entry, species, types, metric, primaryRole }) => {
          const defProf = getDefensiveProfile(types);
          const weakList = [...defProf.doubleWeak, ...defProf.weak].slice(0, 4);
          const resistList = [...defProf.tripleResist, ...defProf.doubleResist, ...defProf.resist].slice(0, 4);
          const counters = (entry.counters ?? [])
            .map((c) => dataset.pokemonById.get(c.opponent))
            .filter((s): s is PokemonSpecies => Boolean(s))
            .slice(0, 3);

          const rankBadgeCls =
            rank === 1
              ? 'bg-amber-400 text-slate-950'
              : rank === 2
              ? 'bg-slate-300 text-slate-900'
              : rank === 3
              ? 'bg-amber-700 text-white'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

          return (
            <div
              key={species.speciesId}
              onClick={() => onInspectPokemon(species)}
              className="surface-card surface-card-hover cursor-pointer rounded-3xl p-5"
            >
              <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
                {/* Rank + Artwork + Name + Types */}
                <div className="flex items-center gap-4 lg:col-span-4">
                  <div
                    className={`flex h-10 w-12 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-extrabold ${rankBadgeCls}`}
                  >
                    #{rank}
                  </div>
                  <PokemonArtwork
                    speciesId={species.speciesId}
                    speciesName={species.speciesName}
                    dex={species.dex}
                    spriteMap={dataset.spriteMap}
                    size="lg"
                    pedestal
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                        {species.speciesName}
                      </h2>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {types.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" />
                      ))}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                        {primaryRole}
                      </span>
                      <span className="font-mono font-bold text-slate-600 dark:text-slate-300">
                        Rating {metric.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recommended Moveset + Key Strengths & Weaknesses */}
                <div className="space-y-2 lg:col-span-5">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Recommended Moveset
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {entry.moveset.map((mId) => {
                        const mv = dataset.movesById.get(mId);
                        const isElite = species.eliteMoves?.includes(mId);
                        return (
                          <span
                            key={mId}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {mv?.name ?? mId}
                            {isElite && (
                              <span title="Elite TM required">
                                <Sparkles className="h-3 w-3 text-amber-500" />
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-2 text-[11px] sm:grid-cols-2">
                    <div>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        Key Strengths:{' '}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {resistList.length > 0
                          ? `Resists ${resistList.map((r) => capitalizeType(r.type)).join(', ')}`
                          : 'Strong neutral bulk'}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-rose-600 dark:text-rose-400">
                        Weaknesses:{' '}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {weakList.map((w) => capitalizeType(w.type)).join(', ') || 'None'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Main Counters (with Artwork!) + Quick Add */}
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 lg:col-span-3 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                  <div className="text-left lg:text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Main Counters
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 lg:justify-end">
                      {counters.map((c) => (
                        <button
                          key={c.speciesId}
                          type="button"
                          title={`Counter: ${c.speciesName}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectPokemon(c);
                          }}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-1 transition hover:border-rose-400 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <PokemonArtwork
                            speciesId={c.speciesId}
                            speciesName={c.speciesName}
                            dex={c.dex}
                            spriteMap={dataset.spriteMap}
                            size="xs"
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAddToTeam}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddToTeam(species.speciesId, league);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-600 hover:text-white disabled:opacity-40 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add to Team
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {visibleCount < rankedList.length && (
        <div className="flex justify-center">
          <button
            onClick={() => setVisibleCount((c) => c + 30)}
            className="rounded-xl border border-slate-200 bg-white px-6 py-2.5 text-xs font-bold text-blue-600 shadow-xs hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
          >
            Load More Ranked Pokémon ({rankedList.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
};
