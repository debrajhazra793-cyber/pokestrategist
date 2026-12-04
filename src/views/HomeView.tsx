import React, { useMemo, useState } from 'react';
import {
  LeagueId,
  PokemonSpecies,
  SavedTeam,
  TeamSlot,
} from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import { cleanTypes } from '../engine/typeChart';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { LeagueBadge, TypeBadge } from '../components/TypeBadge';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Flame,
  Sparkles,
  Trophy,
  Wand2,
  Wrench,
} from 'lucide-react';

interface HomeViewProps {
  dataset: PokeDataset;
  activeSlots: TeamSlot[];
  savedTeams: SavedTeam[];
  recentlyViewedIds: string[];
  onNavigate: (tab: string) => void;
  onInspectPokemon: (species: PokemonSpecies) => void;
  onLoadSavedTeam: (team: SavedTeam) => void;
  onOpenCounters: (speciesId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  dataset,
  activeSlots,
  savedTeams,
  recentlyViewedIds,
  onNavigate,
  onInspectPokemon,
  onLoadSavedTeam,
}) => {
  const [topLeague, setTopLeague] = useState<LeagueId>('great');

  // Top-Ranked Pokémon straight from PvPoke for the selected league
  const topRanked = useMemo(() => {
    return dataset.rankings[topLeague]
      .slice(0, 6)
      .map((entry, idx) => ({
        rank: idx + 1,
        entry,
        species: dataset.pokemonById.get(entry.speciesId),
      }))
      .filter((x): x is { rank: number; entry: typeof x.entry; species: PokemonSpecies } =>
        Boolean(x.species)
      );
  }, [dataset, topLeague]);

  // Featured Pokémon: Top #1 from each of the 3 leagues (authentic PvPoke leaders)
  const featuredPokemon = useMemo(() => {
    const picks: { label: string; league: LeagueId; species: PokemonSpecies; score: number }[] = [];
    for (const [league, label] of [
      ['great', 'Great League #1'],
      ['ultra', 'Ultra League #1'],
      ['master', 'Master League #1'],
    ] as [LeagueId, string][]) {
      const top = dataset.rankings[league][0];
      const sp = top ? dataset.pokemonById.get(top.speciesId) : null;
      if (top && sp) picks.push({ label, league, species: sp, score: top.score });
    }
    return picks;
  }, [dataset]);

  // Trending Pokémon: Top Great/Ultra meta picks with high consistency & PvPoke editor notes
  const trendingPokemon = useMemo(() => {
    const seen = new Set<string>();
    const list: { species: PokemonSpecies; score: number; note: string; league: string }[] = [];
    for (const r of dataset.rankings.great.slice(0, 35)) {
      if (list.length >= 4) break;
      const base = r.speciesId.replace(/_shadow$/, '');
      if (seen.has(base)) continue;
      if (!r.editorNotes) continue;
      const sp = dataset.pokemonById.get(r.speciesId);
      if (!sp) continue;
      seen.add(base);
      list.push({
        species: sp,
        score: r.score,
        note: r.editorNotes,
        league: 'Great League',
      });
    }
    return list;
  }, [dataset]);

  // Recently Viewed Pokémon
  const recentlyViewed = useMemo(() => {
    return recentlyViewedIds
      .map((id) => dataset.pokemonById.get(id))
      .filter((sp): sp is PokemonSpecies => Boolean(sp))
      .slice(0, 6);
  }, [recentlyViewedIds, dataset]);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Clean Hero Welcome */}
      <section className="surface-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
              <Sparkles className="h-3.5 w-3.5" />
              Complete Pokémon GO PvP Strategy Companion
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Build Smarter Pokémon GO Battle Teams
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
              Analyze team synergy, explore all{' '}
              <strong className="font-semibold text-slate-900 dark:text-white">
                {(dataset.metadata.counts.uniqueSpecies ?? 1025).toLocaleString()} Pokémon species
              </strong>
              , compare rosters side by side, and check real Pokémon GO PvP matchups powered by
              official PvPoke rankings and PokéAPI artwork.
            </p>
          </div>

          {/* Active Team Quick Pill */}
          {activeSlots.length > 0 && (
            <div className="flex flex-col items-start rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/70 lg:items-end">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your Active Team
              </span>
              <div className="mt-2 flex items-center gap-2">
                {activeSlots.slice(0, 3).map((s) => {
                  const sp = dataset.pokemonById.get(s.speciesId);
                  if (!sp) return null;
                  return (
                    <button
                      key={s.id}
                      onClick={() => onInspectPokemon(sp)}
                      title={sp.speciesName}
                      className="rounded-xl border border-slate-200 bg-white p-1 transition hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <PokemonArtwork
                        speciesId={sp.speciesId}
                        speciesName={sp.speciesName}
                        dex={sp.dex}
                        spriteMap={dataset.spriteMap}
                        shadowState={s.shadowState}
                        size="sm"
                      />
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => onNavigate('check')}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                Check This Team <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* 4 Clean Primary Action Tiles */}
        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:mt-7 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {[
            {
              tab: 'builder',
              title: 'Build Your Team',
              desc: 'Pick 3 Pokémon, assign Lead/Switch/Closer roles, and customize moves & IVs.',
              icon: Wrench,
              accent: 'bg-blue-600 text-white',
            },
            {
              tab: 'check',
              title: 'Check Your Team',
              desc: 'Get an instant Good/Average/Weak verdict, 12-point report, and upgrades.',
              icon: CheckCircle2,
              accent: 'bg-emerald-600 text-white',
            },
            {
              tab: 'meta',
              title: 'PvP Meta Rankings',
              desc: 'Browse #1 ranked threats across Great, Ultra, and Master League.',
              icon: Trophy,
              accent: 'bg-amber-500 text-white',
            },
            {
              tab: 'find',
              title: 'Find My Team',
              desc: 'Select the Pokémon you own and let our synergy engine build teams for you.',
              icon: Wand2,
              accent: 'bg-indigo-600 text-white',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.tab}
                onClick={() => onNavigate(card.tab)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/50 p-5 text-left transition hover:border-blue-300 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-500/40 dark:hover:bg-slate-900"
              >
                <div>
                  <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.accent} shadow-xs`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-3.5 text-base font-bold text-slate-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                    {card.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {card.desc}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Pokémon (Current #1 Leaders Across Leagues) */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Featured Meta Leaders
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current #1 overall ranked Pokémon in each Pokémon GO Battle League.
            </p>
          </div>
          <button
            onClick={() => onNavigate('meta')}
            className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            View Full Meta →
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {featuredPokemon.map(({ label, species, score }) => (
            <div
              key={label}
              onClick={() => onInspectPokemon(species)}
              className="surface-card surface-card-hover flex cursor-pointer items-center gap-4 rounded-2xl p-5"
            >
              <PokemonArtwork
                speciesId={species.speciesId}
                speciesName={species.speciesName}
                dex={species.dex}
                spriteMap={dataset.spriteMap}
                size="lg"
                pedestal
              />
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                  {label}
                </span>
                <h3 className="mt-1.5 truncate text-lg font-extrabold text-slate-900 dark:text-white">
                  {species.speciesName}
                </h3>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {cleanTypes(species.types).map((t) => (
                    <TypeBadge key={t} type={t} size="xs" />
                  ))}
                </div>
                <div className="mt-2 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                  Meta Score: {score.toFixed(1)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Top-Ranked Pokémon Strip */}
      <section className="surface-card rounded-3xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Top-Ranked Pokémon
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Official PvPoke competitive rankings — click any Pokémon for movesets, stats & counters.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                ['great', 'Great'],
                ['ultra', 'Ultra'],
                ['master', 'Master'],
              ] as [LeagueId, string][]
            ).map(([l, label]) => (
              <button
                key={l}
                onClick={() => setTopLeague(l)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  topLeague === l
                    ? 'bg-white text-blue-700 shadow-xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 xl:grid-cols-6">
          {topRanked.map(({ rank, entry, species }) => (
            <button
              key={species.speciesId}
              onClick={() => onInspectPokemon(species)}
              className="group flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-center transition hover:border-blue-300 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-blue-500/40"
            >
              <div className="flex w-full items-center justify-between text-[11px]">
                <span className="font-mono font-extrabold text-blue-600 dark:text-blue-400">
                  #{rank}
                </span>
                <span className="font-mono font-bold text-slate-500 dark:text-slate-400">
                  {entry.score.toFixed(1)}
                </span>
              </div>
              <PokemonArtwork
                speciesId={species.speciesId}
                speciesName={species.speciesName}
                dex={species.dex}
                spriteMap={dataset.spriteMap}
                size="lg"
                pedestal
                className="my-2 group-hover:scale-105 transition-transform"
              />
              <div className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
                {species.speciesName}
              </div>
              <div className="mt-1.5 flex flex-wrap justify-center gap-1">
                {cleanTypes(species.types).map((t) => (
                  <TypeBadge key={t} type={t} size="xs" />
                ))}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Trending Spotlight + Recently Viewed */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Trending / Meta Spotlight */}
        <section className="surface-card rounded-3xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-rose-500" />
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Trending Meta Highlights
              </h2>
            </div>
            <button
              onClick={() => onNavigate('explorer')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              Explore All Pokémon →
            </button>
          </div>
          <div className="space-y-3">
            {trendingPokemon.map((item) => (
              <div
                key={item.species.speciesId}
                onClick={() => onInspectPokemon(item.species)}
                className="flex cursor-pointer items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5 transition hover:border-blue-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60"
              >
                <PokemonArtwork
                  speciesId={item.species.speciesId}
                  speciesName={item.species.speciesName}
                  dex={item.species.dex}
                  spriteMap={dataset.spriteMap}
                  size="md"
                  pedestal
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {item.species.speciesName}
                    </span>
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                      {item.league} · {item.score.toFixed(1)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.note}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right Column: Saved Teams + Recently Viewed + Balance Updates */}
        <div className="space-y-6 lg:col-span-5">
          {/* Recently Viewed Pokémon */}
          <section className="surface-card rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Recently Viewed
                </h2>
              </div>
              <button
                onClick={() => onNavigate('explorer')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400"
              >
                Pokédex →
              </button>
            </div>
            {recentlyViewed.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any Pokémon anywhere in PokéStrategist to inspect its stats, movesets, and counters —
                your recent lookups will appear here.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {recentlyViewed.map((sp) => (
                  <button
                    key={sp.speciesId}
                    onClick={() => onInspectPokemon(sp)}
                    className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-center transition hover:border-blue-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900"
                  >
                    <PokemonArtwork
                      speciesId={sp.speciesId}
                      speciesName={sp.speciesName}
                      dex={sp.dex}
                      spriteMap={dataset.spriteMap}
                      size="sm"
                    />
                    <span className="mt-1 line-clamp-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {sp.speciesName}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Saved Teams Quick Card */}
          <section className="surface-card rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Saved Teams ({savedTeams.length})
                </h2>
              </div>
              <button
                onClick={() => onNavigate('saved')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400"
              >
                Manage →
              </button>
            </div>
            {savedTeams.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No saved teams yet. Build and save a team to quickly re-analyze or compare it here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {savedTeams.slice(0, 3).map((team) => (
                  <button
                    key={team.id}
                    onClick={() => onLoadSavedTeam(team)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left transition hover:border-blue-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {team.name}
                      </div>
                      <div className="mt-1">
                        <LeagueBadge mode={team.mode} />
                      </div>
                    </div>
                    <div className="flex -space-x-1">
                      {team.slots.slice(0, 3).map((sl) => {
                        const sp = dataset.pokemonById.get(sl.speciesId);
                        if (!sp) return null;
                        return (
                          <PokemonArtwork
                            key={sl.id}
                            speciesId={sp.speciesId}
                            speciesName={sp.speciesName}
                            dex={sp.dex}
                            spriteMap={dataset.spriteMap}
                            size="xs"
                          />
                        );
                      })}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Authentic Latest Pokémon GO Gamemaster / Balance Updates */}
          {dataset.metadata.recentUpdates && dataset.metadata.recentUpdates.length > 0 && (
            <section className="surface-card rounded-3xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Latest Pokémon GO Data Updates
                  </h2>
                </div>
                <span className="text-[10px] font-semibold text-slate-400">PvPoke Gamemaster</span>
              </div>
              <div className="space-y-2">
                {dataset.metadata.recentUpdates.slice(0, 4).map((u) => (
                  <a
                    key={u.sha}
                    href={u.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="line-clamp-1 font-medium text-slate-800 dark:text-slate-200">
                        {u.message}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {u.date ? new Date(u.date).toLocaleDateString() : 'Recent'} · {u.sha}
                      </div>
                    </div>
                    <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
