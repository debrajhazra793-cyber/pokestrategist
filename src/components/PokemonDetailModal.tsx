import React, { useEffect, useMemo, useState } from 'react';
import { LeagueId, PokemonSpecies } from '../types/pokemon';
import { getEvolutionChain, PokeDataset } from '../data/dataStore';
import {
  getFormLabel,
  getGeneration,
  getGoAvailability,
  getPvpEligibility,
} from '../data/pokemonMeta';
import { cleanTypes, formatMultiplier, getDefensiveProfile } from '../engine/typeChart';
import { getMaxCP } from '../engine/stats';
import {
  formatBuffText,
  getBestMovesetIds,
  getChargedMoveMetrics,
  getFastMoveMetrics,
  getMoveTMAvailability,
} from '../engine/moves';
import { PokemonArtwork } from './PokemonArtwork';
import { TMBadge, TypeBadge } from './TypeBadge';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
  X,
  Zap,
} from 'lucide-react';

interface PokemonDetailModalProps {
  species: PokemonSpecies | null;
  dataset: PokeDataset;
  onClose: () => void;
  onSelectSpecies: (species: PokemonSpecies) => void;
  onAddToTeam?: (speciesId: string) => void;
  onOpenCounters?: (speciesId: string) => void;
  canAddToTeam?: boolean;
}

export const PokemonDetailModal: React.FC<PokemonDetailModalProps> = ({
  species,
  dataset,
  onClose,
  onSelectSpecies,
  onAddToTeam,
  onOpenCounters,
  canAddToTeam = true,
}) => {
  const [selectedLeague, setSelectedLeague] = useState<LeagueId>('great');

  useEffect(() => {
    if (!species) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [species, onClose]);

  const details = useMemo(() => {
    if (!species) return null;
    const types = cleanTypes(species.types);
    const defProfile = getDefensiveProfile(types);
    const maxCP40 = getMaxCP(species, 40);
    const maxCP50 = getMaxCP(species, 50);
    const generation = getGeneration(species);
    const formLabel = getFormLabel(species);
    const availability = getGoAvailability(species);
    const eligibility = getPvpEligibility(species);

    const leagueData = (['great', 'ultra', 'master'] as LeagueId[]).map((league) => {
      const entry = dataset.rankingsById[league].get(species.speciesId) ?? null;
      const rank = dataset.rankIndexById[league].get(species.speciesId) ?? null;
      return { league, entry, rank };
    });

    const activeLeagueObj =
      leagueData.find((l) => l.league === selectedLeague) ?? leagueData[0];

    const bestMoves = getBestMovesetIds(species, dataset.movesById, activeLeagueObj.entry);

    const bestOverallLeague = [...leagueData].sort(
      (a, b) => (b.entry?.score ?? 0) - (a.entry?.score ?? 0)
    )[0];
    const roleScores = bestOverallLeague?.entry?.scores;
    const bestRoles: { name: string; score: number }[] = [];
    if (roleScores) {
      bestRoles.push(
        ...[
          { name: 'Lead', score: roleScores[0] },
          { name: 'Closer', score: roleScores[1] },
          { name: 'Safe Switch', score: roleScores[2] },
          { name: 'Charger', score: roleScores[3] },
        ]
          .sort((a, b) => b.score - a.score)
          .slice(0, 3)
      );
    }

    const evolutions = getEvolutionChain(dataset, species);
    const fastMoves = species.fastMoves
      .map((id) => dataset.movesById.get(id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
    const chargedMoves = species.chargedMoves
      .map((id) => dataset.movesById.get(id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));

    const keyMatchups = (activeLeagueObj.entry?.matchups ?? [])
      .map((m) => ({ ...m, sp: dataset.pokemonById.get(m.opponent) }))
      .filter((m) => Boolean(m.sp))
      .slice(0, 5);

    const keyCounters = (activeLeagueObj.entry?.counters ?? [])
      .map((m) => ({ ...m, sp: dataset.pokemonById.get(m.opponent) }))
      .filter((m) => Boolean(m.sp))
      .slice(0, 5);

    return {
      types,
      defProfile,
      maxCP40,
      maxCP50,
      generation,
      formLabel,
      availability,
      eligibility,
      leagueData,
      activeLeagueObj,
      bestMoves,
      bestRoles,
      evolutions,
      fastMoves,
      chargedMoves,
      keyMatchups,
      keyCounters,
    };
  }, [species, dataset, selectedLeague]);

  if (!species || !details) return null;
  const isShadow = species.speciesId.endsWith('_shadow');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2.5 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111827] animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-20 flex items-start justify-between gap-2 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-[#111827]/95 sm:items-center sm:px-5 sm:py-4">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2.5">
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300 sm:px-2.5 sm:py-1 sm:text-xs">
              #{String(species.dex).padStart(4, '0')}
            </span>
            <h2 className="truncate text-lg font-extrabold text-slate-900 dark:text-white sm:text-xl">
              {species.speciesName}
            </h2>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 sm:px-2.5 sm:text-[11px]">
              {details.generation} · {details.formLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {onOpenCounters && details.availability.status === 'available' && (
              <button
                onClick={() => {
                  onOpenCounters(species.speciesId);
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:gap-1.5 sm:px-3 sm:text-xs"
              >
                <Target className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Find Counters</span>
                <span className="sm:hidden">Counters</span>
              </button>
            )}
            {onAddToTeam && details.availability.status === 'available' && (
              <button
                disabled={!canAddToTeam}
                onClick={() => {
                  onAddToTeam(species.speciesId);
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 sm:gap-1.5 sm:px-3.5 sm:text-xs"
              >
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Add to Team</span>
                <span className="sm:hidden">Add</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">
          {/* Hero: Prominent Artwork + Availability + Base Stats */}
          <div className="grid gap-5 md:grid-cols-12">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900/50 md:col-span-4">
              <PokemonArtwork
                speciesId={species.speciesId}
                speciesName={species.speciesName}
                dex={species.dex}
                spriteMap={dataset.spriteMap}
                shadowState={isShadow ? 'shadow' : 'normal'}
                size="2xl"
                pedestal
              />
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {details.types.map((t) => (
                  <TypeBadge key={t} type={t} size="md" />
                ))}
              </div>

              {/* Availability Status */}
              <div className="mt-3">
                {details.availability.status === 'available' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {details.availability.label}
                  </span>
                ) : details.availability.status === 'max_battles' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-3 py-1 text-[11px] font-semibold text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30">
                    <Sparkles className="h-3.5 w-3.5" />
                    {details.availability.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                    <Clock className="h-3.5 w-3.5" />
                    {details.availability.label}
                  </span>
                )}
              </div>

              <div className="mt-4 grid w-full grid-cols-2 gap-2 text-center">
                <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Max CP (Lv 40)</div>
                  <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {details.maxCP40.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Max CP (Lv 50)</div>
                  <div className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
                    {details.maxCP50.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="mt-2.5 flex w-full justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Buddy: {species.buddyDistance ?? '?'} km</span>
                <span>
                  2nd Move: {species.thirdMoveCost ? `${(species.thirdMoveCost / 1000).toFixed(0)}k Dust` : 'N/A'}
                </span>
              </div>
            </div>

            <div className="space-y-4 md:col-span-8">
              {/* Base Stats */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pokémon GO Base Stats
                  </h3>
                  {isShadow && (
                    <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                      Shadow: +20% Atk / -16.7% Def
                    </span>
                  )}
                </div>
                <div className="space-y-2.5">
                  {[
                    { label: 'Attack', val: species.baseStats.atk, max: 350, color: 'bg-rose-500' },
                    { label: 'Defense', val: species.baseStats.def, max: 350, color: 'bg-blue-500' },
                    { label: 'Stamina (HP)', val: species.baseStats.hp, max: 350, color: 'bg-emerald-500' },
                  ].map((st) => (
                    <div key={st.label} className="grid grid-cols-12 items-center gap-2">
                      <span className="col-span-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                        {st.label}
                      </span>
                      <div className="col-span-7 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${st.color}`}
                          style={{ width: `${Math.min(100, (st.val / st.max) * 100)}%` }}
                        />
                      </div>
                      <span className="col-span-2 text-right font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {st.val}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* League Rankings Selector */}
              <div className="grid gap-3 sm:grid-cols-3">
                {details.leagueData.map(({ league, entry, rank }) => {
                  const label =
                    league === 'great' ? 'Great League' : league === 'ultra' ? 'Ultra League' : 'Master League';
                  const active = selectedLeague === league;
                  return (
                    <button
                      key={league}
                      onClick={() => setSelectedLeague(league)}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/15'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {label}
                        </span>
                        <Trophy
                          className={`h-3.5 w-3.5 ${
                            active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                          }`}
                        />
                      </div>
                      {entry ? (
                        <>
                          <div className="mt-1.5 flex items-baseline gap-2">
                            <span className="font-mono text-lg font-extrabold text-slate-900 dark:text-white">
                              {entry.score.toFixed(1)}
                            </span>
                            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                              #{rank}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {entry.score >= 85
                              ? 'Top Meta'
                              : entry.score >= 75
                              ? 'Strong Pick'
                              : entry.score >= 65
                              ? 'Viable Option'
                              : 'Niche Pick'}
                          </div>
                        </>
                      ) : (
                        <div className="mt-2 text-xs text-slate-400">Unranked / Ineligible</div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Eligibility & Roles */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">PvP Eligibility:</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {details.eligibility.note}
                  </span>
                </div>
                {details.bestRoles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {details.bestRoles.map((r) => (
                      <span
                        key={r.name}
                        className="rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30"
                      >
                        {r.name} ({r.score.toFixed(0)})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Best Moveset */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-500/30 dark:bg-blue-950/20">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Recommended PvP Moveset ({selectedLeague === 'great' ? 'Great League' : selectedLeague === 'ultra' ? 'Ultra League' : 'Master League'})
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                PvPoke Gamemaster Data
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {details.bestMoves.map((moveId, idx) => {
                const mv = dataset.movesById.get(moveId);
                if (!mv) return null;
                const { tmType } = getMoveTMAvailability(species, mv.moveId, idx === 0 ? 'fast' : 'charged');
                return (
                  <div
                    key={`${moveId}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {idx === 0 ? 'Fast Attack' : idx === 1 ? 'Primary Charged' : 'Second Charged'}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{mv.name}</span>
                      <TypeBadge type={mv.type} size="xs" />
                    </div>
                    <div className="mt-2">
                      <TMBadge tmType={tmType} />
                    </div>
                  </div>
                );
              })}
            </div>

            {details.activeLeagueObj.entry?.editorNotes && (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-white/80 p-3 text-xs leading-relaxed text-slate-700 border border-slate-200/80 dark:bg-slate-900/70 dark:text-slate-300 dark:border-slate-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>{details.activeLeagueObj.entry.editorNotes}</span>
              </p>
            )}
          </div>

          {/* Type Weaknesses & Resistances */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="mb-3 flex items-center gap-2">
                <Swords className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Weaknesses (Pokémon GO)
                </h3>
              </div>
              <div className="space-y-2.5">
                {details.defProfile.doubleWeak.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                      Double Weak ({formatMultiplier(2.56)})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {details.defProfile.doubleWeak.map((x) => (
                        <TypeBadge key={x.type} type={x.type} />
                      ))}
                    </div>
                  </div>
                )}
                {details.defProfile.weak.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      Weak ({formatMultiplier(1.6)})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {details.defProfile.weak.map((x) => (
                        <TypeBadge key={x.type} type={x.type} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="mb-3 flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Resistances (Pokémon GO)
                </h3>
              </div>
              <div className="space-y-2.5">
                {details.defProfile.tripleResist.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                      Triple Resist ({formatMultiplier(0.244)})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {details.defProfile.tripleResist.map((x) => (
                        <TypeBadge key={x.type} type={x.type} />
                      ))}
                    </div>
                  </div>
                )}
                {details.defProfile.doubleResist.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      Double Resist ({formatMultiplier(0.390625)})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {details.defProfile.doubleResist.map((x) => (
                        <TypeBadge key={x.type} type={x.type} />
                      ))}
                    </div>
                  </div>
                )}
                {details.defProfile.resist.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Resist ({formatMultiplier(0.625)})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {details.defProfile.resist.map((x) => (
                        <TypeBadge key={x.type} type={x.type} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Key Wins & Main Counters (with Artwork!) */}
          {(details.keyMatchups.length > 0 || details.keyCounters.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {details.keyMatchups.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/50">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Key Wins ({selectedLeague.toUpperCase()})
                  </h3>
                  <div className="space-y-2">
                    {details.keyMatchups.map((m) => (
                      <button
                        key={m.opponent}
                        onClick={() => m.sp && onSelectSpecies(m.sp)}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-left transition hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-center gap-2.5">
                          <PokemonArtwork
                            speciesId={m.sp!.speciesId}
                            speciesName={m.sp!.speciesName}
                            dex={m.sp!.dex}
                            spriteMap={dataset.spriteMap}
                            size="xs"
                          />
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {m.sp!.speciesName}
                          </span>
                        </div>
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                          {m.rating}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {details.keyCounters.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/50">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Top Counters ({selectedLeague.toUpperCase()})
                  </h3>
                  <div className="space-y-2">
                    {details.keyCounters.map((m) => (
                      <button
                        key={m.opponent}
                        onClick={() => m.sp && onSelectSpecies(m.sp)}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-left transition hover:border-rose-300 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-center gap-2.5">
                          <PokemonArtwork
                            speciesId={m.sp!.speciesId}
                            speciesName={m.sp!.speciesName}
                            dex={m.sp!.dex}
                            spriteMap={dataset.spriteMap}
                            size="xs"
                          />
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {m.sp!.speciesName}
                          </span>
                        </div>
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 font-mono text-xs font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                          {m.rating}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Complete Moves */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="mb-3 flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Fast Attacks</h3>
              </div>
              <div className="space-y-2">
                {details.fastMoves.map((mv) => {
                  const m = getFastMoveMetrics(mv, species.types);
                  const { tmType } = getMoveTMAvailability(species, mv.moveId, 'fast');
                  return (
                    <div
                      key={mv.moveId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {mv.name}
                        </span>
                        <TypeBadge type={mv.type} size="xs" />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {m.dpt} DPT · {m.ept} EPT · {m.turns}T
                        </span>
                        <TMBadge tmType={tmType} compact />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="mb-3 flex items-center gap-2">
                <Swords className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Charged Attacks</h3>
              </div>
              <div className="space-y-2">
                {details.chargedMoves.map((mv) => {
                  const m = getChargedMoveMetrics(mv, species.types);
                  const { tmType } = getMoveTMAvailability(species, mv.moveId, 'charged');
                  const buff = formatBuffText(mv);
                  return (
                    <div
                      key={mv.moveId}
                      className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {mv.name}
                          </span>
                          <TypeBadge type={mv.type} size="xs" />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {m.power} Pwr · {m.energy} E · {m.dpe} DPE
                          </span>
                          <TMBadge tmType={tmType} compact />
                        </div>
                      </div>
                      {buff && (
                        <div className="mt-1 text-[11px] font-medium text-blue-600 dark:text-blue-300">
                          Effect: {buff}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Evolution Chain */}
          {details.evolutions.length > 1 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Evolution Family
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {details.evolutions.map((evo, idx) => (
                  <React.Fragment key={evo.speciesId}>
                    {idx > 0 && <ArrowRight className="h-4 w-4 text-slate-400" />}
                    <button
                      onClick={() => onSelectSpecies(evo)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition ${
                        evo.speciesId === species.speciesId
                          ? 'border-blue-500 bg-blue-50 text-blue-800 font-bold dark:bg-blue-500/20 dark:text-blue-200'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <PokemonArtwork
                        speciesId={evo.speciesId}
                        speciesName={evo.speciesName}
                        dex={evo.dex}
                        spriteMap={dataset.spriteMap}
                        size="sm"
                      />
                      <span>{evo.speciesName}</span>
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
