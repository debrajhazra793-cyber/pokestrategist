import React, { useEffect, useMemo, useState } from 'react';
import { LeagueId, PokemonSpecies, ShieldScenario } from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import { findCountersForPokemon } from '../engine/counterFinder';
import { cleanTypes, formatMultiplier, getDefensiveProfile } from '../engine/typeChart';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { TypeBadge } from '../components/TypeBadge';
import { Crosshair, Plus, Search, Shield, Sparkles } from 'lucide-react';

interface CountersViewProps {
  dataset: PokeDataset;
  initialTargetId?: string | null;
  canAddToTeam: boolean;
  onInspectPokemon: (sp: PokemonSpecies) => void;
  onAddToTeam: (speciesId: string, league: LeagueId) => void;
}

export const CountersView: React.FC<CountersViewProps> = ({
  dataset,
  initialTargetId,
  canAddToTeam,
  onInspectPokemon,
  onAddToTeam,
}) => {
  const [targetId, setTargetId] = useState<string>(initialTargetId || 'azumarill');
  const [league, setLeague] = useState<LeagueId>('great');
  const [shields, setShields] = useState<ShieldScenario>(1);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (initialTargetId && dataset.pokemonById.has(initialTargetId)) {
      setTargetId(initialTargetId);
    }
  }, [initialTargetId, dataset]);

  const searchSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dataset.pokemon
      .filter((p) => !q || p.speciesName.toLowerCase().includes(q) || String(p.dex) === q)
      .sort((a, b) => {
        const sa = dataset.rankingsById[league].get(a.speciesId)?.score ?? 0;
        const sb = dataset.rankingsById[league].get(b.speciesId)?.score ?? 0;
        return sb - sa || a.dex - b.dex;
      })
      .slice(0, 10);
  }, [query, dataset, league]);

  const report = useMemo(() => {
    const simulated = findCountersForPokemon(targetId, league, shields, dataset);
    if (simulated) return simulated;
    // Fallback for unreleased / Max-only species: still display exact GO type weaknesses & resistances!
    const fallbackTarget = dataset.pokemonById.get(targetId);
    if (!fallbackTarget) return null;
    const targetTypes = cleanTypes(fallbackTarget.types);
    return {
      target: fallbackTarget,
      targetTypes,
      targetMoveset: [],
      league,
      shields,
      defensiveProfile: getDefensiveProfile(targetTypes),
      strongCounters: [],
      softChecks: [],
      favorablePrey: [],
    };
  }, [targetId, dataset, league, shields]);

  const quickTargets = useMemo(() => {
    return dataset.rankings[league]
      .slice(0, 8)
      .map((r) => dataset.pokemonById.get(r.speciesId))
      .filter((s): s is PokemonSpecies => Boolean(s));
  }, [dataset, league]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Target Picker */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Crosshair className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Counters & Weaknesses
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select any target Pokémon to calculate its exact Pokémon GO weaknesses, resistances,
              and strongest live-simulated counters.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs dark:border-slate-800 dark:bg-slate-900">
              {(['great', 'ultra', 'master'] as LeagueId[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLeague(l)}
                  className={`rounded-lg px-3 py-1 font-bold capitalize transition ${
                    league === l
                      ? 'bg-white text-blue-700 shadow-2xs dark:bg-blue-600 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs dark:border-slate-800 dark:bg-slate-900">
              <Shield className="ml-1 h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              {([0, 1, 2] as ShieldScenario[]).map((sh) => (
                <button
                  key={sh}
                  onClick={() => setShields(sh)}
                  className={`rounded-lg px-2 py-1 font-mono font-bold transition ${
                    shields === sh
                      ? 'bg-white text-blue-700 shadow-2xs dark:bg-blue-600 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sh}v{sh}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative z-30 mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 180)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Select a target Pokémon (e.g., Azumarill, Clodsire, Dialga Origin, Dragonite, Giratina)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-base text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:text-sm"
          />
          {focused && (
            <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {searchSuggestions.map((sp) => (
                <button
                  key={sp.speciesId}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setTargetId(sp.speciesId);
                    setQuery('');
                    setFocused(false);
                  }}
                  className="flex w-full items-center justify-between gap-3 border-b border-slate-100 px-3.5 py-2.5 text-left hover:bg-blue-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <PokemonArtwork
                      speciesId={sp.speciesId}
                      speciesName={sp.speciesName}
                      dex={sp.dex}
                      spriteMap={dataset.spriteMap}
                      size="xs"
                    />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {sp.speciesName}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    {cleanTypes(sp.types).map((t) => (
                      <TypeBadge key={t} type={t} size="xs" />
                    ))}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick Meta Target Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Popular Targets:
          </span>
          {quickTargets.map((sp) => (
            <button
              key={sp.speciesId}
              onClick={() => setTargetId(sp.speciesId)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                targetId === sp.speciesId
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <PokemonArtwork
                speciesId={sp.speciesId}
                speciesName={sp.speciesName}
                dex={sp.dex}
                spriteMap={dataset.spriteMap}
                size="xs"
              />
              {sp.speciesName}
            </button>
          ))}
        </div>
      </div>

      {/* Report Content */}
      {report && (
        <>
          {/* Target Pokémon Card & Exact GO Defensive Profile */}
          <div className="surface-card rounded-3xl p-6">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="flex items-center gap-4 lg:col-span-5">
                <button onClick={() => onInspectPokemon(report.target)}>
                  <PokemonArtwork
                    speciesId={report.target.speciesId}
                    speciesName={report.target.speciesName}
                    dex={report.target.dex}
                    spriteMap={dataset.spriteMap}
                    size="xl"
                    pedestal
                  />
                </button>
                <div>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    #{String(report.target.dex).padStart(4, '0')}
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    {report.target.speciesName}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {report.targetTypes.map((t) => (
                      <TypeBadge key={t} type={t} size="sm" />
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {report.targetMoveset.length > 0
                      ? `Simulated with ${report.targetMoveset.map((m) => m.name).join(' / ')}.`
                      : 'Not yet active in Pokémon GO battle pools — authentic GO type multipliers shown.'}
                  </p>
                </div>
              </div>

              {/* Type Multipliers Grid */}
              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 dark:border-rose-500/30 dark:bg-rose-950/15">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    Weaknesses (Attack With These)
                  </div>
                  {report.defensiveProfile.doubleWeak.length > 0 && (
                    <div className="mt-2">
                      <span className="text-[10px] font-bold uppercase text-rose-600">
                        Double Weak (2.56×)
                      </span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {report.defensiveProfile.doubleWeak.map((e) => (
                          <TypeBadge key={e.type} type={e.type} size="xs" />
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="mt-2">
                    <span className="text-[10px] font-bold uppercase text-rose-500">
                      Single Weak (1.60×)
                    </span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {report.defensiveProfile.weak.length > 0 ? (
                        report.defensiveProfile.weak.map((e) => (
                          <TypeBadge key={e.type} type={e.type} size="xs" />
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/15">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Resistances (Avoid Using These)
                  </div>
                  {(report.defensiveProfile.tripleResist.length > 0 ||
                    report.defensiveProfile.doubleResist.length > 0) && (
                    <div className="mt-2">
                      <span className="text-[10px] font-bold uppercase text-emerald-600">
                        Double / Triple Resist (≤0.391×)
                      </span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {[
                          ...report.defensiveProfile.tripleResist,
                          ...report.defensiveProfile.doubleResist,
                        ].map((e) => (
                          <TypeBadge key={e.type} type={e.type} size="xs" />
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="mt-2">
                    <span className="text-[10px] font-bold uppercase text-emerald-500">
                      Single Resist (0.625×)
                    </span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {report.defensiveProfile.resist.length > 0 ? (
                        report.defensiveProfile.resist.map((e) => (
                          <TypeBadge key={e.type} type={e.type} size="xs" />
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Strongest Counters Grid */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Strongest {league.charAt(0).toUpperCase() + league.slice(1)} League Counters vs{' '}
                {report.target.speciesName} ({shields}v{shields} Shields)
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Simulated live against top league contenders
              </span>
            </div>

            {report.strongCounters.length === 0 && report.softChecks.length === 0 ? (
              <div className="surface-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No dominant live-simulated counters found in this league pool.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[...report.strongCounters, ...report.softChecks].slice(0, 12).map((c, idx) => (
                  <div
                    key={c.species.speciesId}
                    onClick={() => onInspectPokemon(c.species)}
                    className="surface-card surface-card-hover cursor-pointer rounded-2xl p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <PokemonArtwork
                          speciesId={c.species.speciesId}
                          speciesName={c.species.speciesName}
                          dex={c.species.dex}
                          spriteMap={dataset.spriteMap}
                          size="md"
                          pedestal
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-extrabold text-blue-600 dark:text-blue-400">
                              #{idx + 1}
                            </span>
                            <h4 className="font-extrabold text-slate-900 dark:text-white">
                              {c.species.speciesName}
                            </h4>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {c.types.map((t) => (
                              <TypeBadge key={t} type={t} size="xs" />
                            ))}
                          </div>
                        </div>
                      </div>

                      <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-extrabold text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/20 dark:text-emerald-300">
                        {c.sim.rating}
                      </span>
                    </div>

                    {/* Best Counter Moveset */}
                    <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Recommended Counter Moveset
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {c.moveset.map((m) => {
                          const isElite = c.species.eliteMoves?.includes(m.moveId);
                          return (
                            <span
                              key={m.moveId}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              {m.name}
                              {isElite && <Sparkles className="h-2.5 w-2.5 text-amber-500" />}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {c.reason}
                    </p>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                      <span className="font-mono text-slate-500">
                        Best Mult: <strong>{formatMultiplier(c.bestMoveEffectiveness)}</strong> ·{' '}
                        {Math.round(c.sim.hpPercentA)}% HP left
                      </span>
                      <button
                        type="button"
                        disabled={!canAddToTeam}
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToTeam(c.species.speciesId, league);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 font-bold text-blue-700 hover:bg-blue-600 hover:text-white disabled:opacity-40 dark:bg-blue-500/15 dark:text-blue-300"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
