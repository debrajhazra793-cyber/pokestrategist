import React, { useMemo, useState } from 'react';
import { LeagueId, PokemonSpecies, ShieldScenario, TeamSlot } from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import { createTeamSlotFromSpecies } from '../data/presets';
import {
  BattleStyle,
  RecommendedTeam,
  recommendTeamsFromPool,
} from '../engine/teamRecommender';
import { cleanTypes } from '../engine/typeChart';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { TypeBadge } from '../components/TypeBadge';
import { AlertTriangle, CheckCircle2, Plus, Search, Sparkles, Wand2, X } from 'lucide-react';

interface FindMyTeamViewProps {
  dataset: PokeDataset;
  shields: ShieldScenario;
  onLoadTeam: (slots: TeamSlot[], league: LeagueId) => void;
  onInspectPokemon: (sp: PokemonSpecies) => void;
}

export const FindMyTeamView: React.FC<FindMyTeamViewProps> = ({
  dataset,
  shields,
  onLoadTeam,
  onInspectPokemon,
}) => {
  const [league, setLeague] = useState<LeagueId>('great');
  const [style, setStyle] = useState<BattleStyle>('balanced');
  const [poolIds, setPoolIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<RecommendedTeam[] | null>(null);

  const searchSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dataset.goReleasedPokemon
      .filter((p) => !p.tags?.includes('mega') && !p.tags?.includes('gigantamax'))
      .filter((p) => !poolIds.includes(p.speciesId))
      .filter((p) => !q || p.speciesName.toLowerCase().includes(q))
      .sort((a, b) => {
        const sa = dataset.rankingsById[league].get(a.speciesId)?.score ?? 0;
        const sb = dataset.rankingsById[league].get(b.speciesId)?.score ?? 0;
        return sb - sa;
      })
      .slice(0, 10);
  }, [query, dataset, league, poolIds]);

  const quickStaples = useMemo(() => {
    return dataset.rankings[league]
      .slice(0, 12)
      .map((r) => dataset.pokemonById.get(r.speciesId))
      .filter((s): s is PokemonSpecies => Boolean(s));
  }, [dataset, league]);

  const togglePool = (id: string) => {
    setPoolIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 15 ? [...prev, id] : prev
    );
  };

  const handleGenerate = () => {
    // If user picked fewer than 3, automatically supplement with top league meta partners
    const effectivePool =
      poolIds.length >= 3
        ? poolIds
        : [
            ...poolIds,
            ...dataset.rankings[league]
              .slice(0, 15)
              .map((r) => r.speciesId)
              .filter((id) => !poolIds.includes(id)),
          ].slice(0, 14);

    const recs = recommendTeamsFromPool(effectivePool, league, style, shields, dataset);
    // If user selected 1-2 anchor Pokémon, prefer teams containing at least one of their picks
    const prioritized =
      poolIds.length > 0 && poolIds.length < 3
        ? recs.sort((a, b) => {
            const aHits = a.speciesIds.filter((id) => poolIds.includes(id)).length;
            const bHits = b.speciesIds.filter((id) => poolIds.includes(id)).length;
            return bHits - aHits || b.synergyScore - a.synergyScore;
          })
        : recs;

    setResults(prioritized.slice(0, 5));
  };

  const buildSlotsFromRec = (rec: RecommendedTeam): TeamSlot[] => {
    const ordered: { sp: PokemonSpecies; role: 'Lead' | 'Safe Swap' | 'Closer' }[] = [
      { sp: rec.lead, role: 'Lead' },
      { sp: rec.safeSwitch, role: 'Safe Swap' },
      { sp: rec.closer, role: 'Closer' },
    ];
    const built: TeamSlot[] = [];
    for (const { sp, role } of ordered) {
      const slot = createTeamSlotFromSpecies(sp.speciesId, dataset, league);
      if (slot) built.push({ ...slot, assignedRole: role });
    }
    return built;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Configuration */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex items-center gap-2">
          <Wand2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Find My Team
          </h1>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Select Pokémon from your storage (or leave empty to discover top league cores), choose
          your league & style, and generate synergy-prioritized 3-Pokémon teams with Lead / Safe
          Switch / Closer roles.
        </p>

        {/* Step 1 & 2: League & Battle Style */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              1. Target League
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  ['great', 'Great League', '1500 CP'],
                  ['ultra', 'Ultra League', '2500 CP'],
                  ['master', 'Master League', 'Unlimited'],
                ] as [LeagueId, string, string][]
              ).map(([l, label, sub]) => (
                <button
                  key={l}
                  onClick={() => {
                    setLeague(l);
                    setResults(null);
                  }}
                  className={`rounded-2xl border p-3 text-left transition ${
                    league === l
                      ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/15'
                      : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              2. Preferred Battle Style
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  ['balanced', 'Balanced Core', 'All-around synergy & coverage'],
                  ['bulky', 'Bulky / Defensive', 'High stat product & endurance'],
                  ['aggressive', 'Aggressive Pressure', 'Fast shields & attack power'],
                  ['abb', 'ABB Core', 'Lead covers two similar backline picks'],
                ] as [BattleStyle, string, string][]
              ).map(([id, label, desc]) => (
                <button
                  key={id}
                  onClick={() => setStyle(id)}
                  className={`rounded-2xl border p-2.5 text-left transition ${
                    style === id
                      ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/15'
                      : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {label}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">{desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Step 3: Available Pokémon Pool */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              3. Pokémon You Have / Want to Build Around ({poolIds.length}/15 selected — optional)
            </label>
            {poolIds.length > 0 && (
              <button
                onClick={() => setPoolIds([])}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Clear Pool
              </button>
            )}
          </div>

          <div className="relative z-30 mt-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 180)}
              onChange={(e) => setQuery(e.target.value)}
            placeholder="Add Pokémon from your storage (or leave empty to discover top synergy teams)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-base text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:text-sm"
          />
          {focused && (
            <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {searchSuggestions.map((sp) => (
                <button
                  key={sp.speciesId}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    togglePool(sp.speciesId);
                    setQuery('');
                  }}
                    className="flex w-full items-center justify-between gap-3 border-b border-slate-100 px-3.5 py-2 text-left hover:bg-blue-50 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <div className="flex items-center gap-2.5">
                      <PokemonArtwork
                        speciesId={sp.speciesId}
                        speciesName={sp.speciesName}
                        dex={sp.dex}
                        spriteMap={dataset.spriteMap}
                        size="xs"
                      />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {sp.speciesName}
                      </span>
                    </div>
                    <Plus className="h-3.5 w-3.5 text-blue-600" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {poolIds.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {poolIds.map((id) => {
                const sp = dataset.pokemonById.get(id);
                if (!sp) return null;
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-blue-300 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800 dark:border-blue-500/40 dark:bg-blue-500/20 dark:text-blue-200"
                  >
                    <PokemonArtwork
                      speciesId={sp.speciesId}
                      speciesName={sp.speciesName}
                      dex={sp.dex}
                      spriteMap={dataset.spriteMap}
                      size="xs"
                    />
                    {sp.speciesName}
                    <button onClick={() => togglePool(id)} className="ml-0.5 hover:text-rose-600">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400">Quick Pick:</span>
            {quickStaples.map((sp) => {
              const selected = poolIds.includes(sp.speciesId);
              return (
                <button
                  key={sp.speciesId}
                  onClick={() => togglePool(sp.speciesId)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    selected
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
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
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Sparkles className="h-4 w-4" />
            Generate Recommended Teams
          </button>
        </div>
      </div>

      {/* Generated Recommendations */}
      {results && (
        <div className="space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Recommended {league.charAt(0).toUpperCase() + league.slice(1)} League Teams (Prioritized
            by Real Team Synergy)
          </h2>

          {results.map((rec, idx) => {
            const members: { role: string; sp: PokemonSpecies }[] = [
              { role: 'Lead', sp: rec.lead },
              { role: 'Safe Switch', sp: rec.safeSwitch },
              { role: 'Closer', sp: rec.closer },
            ];
            return (
              <div key={rec.id} className="surface-card rounded-3xl p-6">
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-blue-600 px-3 py-0.5 text-xs font-extrabold text-white">
                        Recommendation #{idx + 1}
                      </span>
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                        Synergy {rec.synergyScore}/100 · {rec.metaCoveragePct}% Meta Coverage
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {rec.styleTag}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                      {rec.whyItWorks}
                    </p>
                  </div>

                  <button
                    onClick={() => onLoadTeam(buildSlotsFromRec(rec), league)}
                    className="shrink-0 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-blue-700"
                  >
                    Load & Check Team
                  </button>
                </div>

                {/* 3 Pokémon with Roles & Official Artwork */}
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  {members.map(({ role, sp }) => (
                    <div
                      key={`${rec.id}-${sp.speciesId}`}
                      onClick={() => onInspectPokemon(sp)}
                      className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900/50"
                    >
                      <PokemonArtwork
                        speciesId={sp.speciesId}
                        speciesName={sp.speciesName}
                        dex={sp.dex}
                        spriteMap={dataset.spriteMap}
                        size="md"
                        pedestal
                      />
                      <div className="min-w-0">
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                          {role}
                        </span>
                        <div className="mt-1 truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {sp.speciesName}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {cleanTypes(sp.types).map((t) => (
                            <TypeBadge key={t} type={t} size="xs" />
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coverage & Threats */}
                <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 dark:border-emerald-500/25 dark:bg-emerald-950/15">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <strong className="text-emerald-800 dark:text-emerald-300">
                        Overall Coverage:{' '}
                      </strong>
                      <span className="text-slate-700 dark:text-slate-300">
                        {rec.overallCoverageSummary}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/40 p-3 dark:border-amber-500/25 dark:bg-amber-950/15">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <strong className="text-amber-800 dark:text-amber-300">Main Threats: </strong>
                      <span className="text-slate-700 dark:text-slate-300">
                        {rec.mainThreats.length > 0
                          ? rec.mainThreats.map((t) => t.speciesName).join(', ')
                          : 'No major unanswerable corebreakers in Top 32 meta.'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
