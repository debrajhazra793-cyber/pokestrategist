import React, { useMemo, useState } from 'react';
import {
  AppSettings,
  BattleMode,
  OpponentMatchupRow,
  PokemonSpecies,
  ShieldScenario,
  TeamAnalysisResult,
  TeamSlot,
} from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import {
  buildMetaFighter,
  buildSlotFighter,
  simulateTeamAgainstOpponent,
} from '../engine/analyzer';
import { formatMultiplier, getTypeEffectiveness } from '../engine/typeChart';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { LeagueBadge, TypeBadge } from '../components/TypeBadge';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  MinusCircle,
  Search,
  Shield,
  Swords,
} from 'lucide-react';

interface BattleMatchupsViewProps {
  dataset: PokeDataset;
  mode: BattleMode;
  slots: TeamSlot[];
  shields: ShieldScenario;
  settings: AppSettings;
  analysis: TeamAnalysisResult | null;
  onShieldsChange: (s: ShieldScenario) => void;
  onInspectPokemon: (species: PokemonSpecies) => void;
  onNavigateBuilder: () => void;
}

export const BattleMatchupsView: React.FC<BattleMatchupsViewProps> = ({
  dataset,
  mode,
  slots,
  shields,
  settings,
  analysis,
  onShieldsChange,
  onInspectPokemon,
  onNavigateBuilder,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | 'defeat' | 'threat' | 'neutral'>('all');
  const [search, setSearch] = useState('');
  const [selectedOppId, setSelectedOppId] = useState<string | null>(null);

  const teamFighters = useMemo(() => {
    return slots
      .map((s) => buildSlotFighter(s, dataset, mode, settings.customCPCap))
      .filter((f): f is NonNullable<typeof f> => Boolean(f));
  }, [slots, dataset, mode, settings.customCPCap]);

  const roleMap = useMemo(() => {
    const map = new Map<string, 'Lead' | 'Safe Swap' | 'Closer'>();
    analysis?.strengths.roleAssignments.forEach((r) => map.set(r.slotId, r.role));
    return map;
  }, [analysis]);

  const displayedRows = useMemo<OpponentMatchupRow[]>(() => {
    if (!analysis) return [];
    const q = search.trim().toLowerCase();

    if (!q) {
      return analysis.matchups.filter((m) => (filterCat === 'all' ? true : m.category === filterCat));
    }

    const existingById = new Map(analysis.matchups.map((m) => [m.opponentId, m]));
    const matchingSpecies = dataset.goReleasedPokemon
      .filter((p) => !p.tags?.includes('gigantamax'))
      .filter(
        (p) =>
          p.speciesName.toLowerCase().includes(q) ||
          p.speciesId.toLowerCase().includes(q) ||
          String(p.dex) === q ||
          p.types.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 24);

    const results: OpponentMatchupRow[] = [];
    for (const sp of matchingSpecies) {
      const cached = existingById.get(sp.speciesId);
      if (cached) {
        results.push(cached);
      } else if (teamFighters.length > 0) {
        const opp = buildMetaFighter(sp.speciesId, dataset, mode, settings.customCPCap);
        if (opp) {
          results.push(simulateTeamAgainstOpponent(slots, teamFighters, opp, shields, roleMap));
        }
      }
    }
    return results.filter((m) => (filterCat === 'all' ? true : m.category === filterCat));
  }, [analysis, search, filterCat, dataset, teamFighters, mode, settings.customCPCap, slots, shields, roleMap]);

  const activeSpotlightRow = useMemo(() => {
    if (selectedOppId) {
      return displayedRows.find((r) => r.opponentId === selectedOppId) ?? analysis?.matchups.find((r) => r.opponentId === selectedOppId) ?? null;
    }
    return displayedRows[0] ?? null;
  }, [selectedOppId, displayedRows, analysis]);

  if (slots.length === 0 || !analysis) {
    return (
      <div className="surface-card flex flex-col items-center justify-center rounded-3xl p-12 text-center animate-fade-in">
        <Swords className="h-12 w-12 text-slate-300 dark:text-slate-600" />
        <h2 className="mt-3 text-lg font-extrabold text-slate-900 dark:text-white">
          Build a Team to Simulate Matchups
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Select Pokémon in Build Your Team to see which teammate counters each opponent and which to avoid.
        </p>
        <button
          onClick={onNavigateBuilder}
          className="mt-4 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
        >
          Go to Build Your Team
        </button>
      </div>
    );
  }

  const counts = {
    all: analysis.matchups.length,
    defeat: analysis.matchups.filter((m) => m.category === 'defeat').length,
    neutral: analysis.matchups.filter((m) => m.category === 'neutral').length,
    threat: analysis.matchups.filter((m) => m.category === 'threat').length,
  };

  const getRatingBadgeCls = (rating: number) => {
    if (rating >= 600)
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40';
    if (rating >= 520)
      return 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-200 dark:border-teal-500/35';
    if (rating >= 480)
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/35';
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Search */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Battle Matchups
              </h1>
              <LeagueBadge mode={mode} />
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select any opponent below to see which of your Pokémon counters it, which should avoid
              fighting it, and exact Pokémon GO type & move effectiveness.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs dark:border-slate-800 dark:bg-slate-900">
            <Shield className="ml-1.5 h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span className="px-1 text-slate-500">Shields:</span>
            {([0, 1, 2] as ShieldScenario[]).map((sh) => (
              <button
                key={sh}
                onClick={() => onShieldsChange(sh)}
                className={`rounded-lg px-2.5 py-1 font-mono font-bold transition ${
                  shields === sh
                    ? 'bg-white text-blue-700 shadow-2xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {sh}v{sh}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Cards */}
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {[
            { id: 'all', label: 'All Meta Matchups', count: counts.all, icon: Swords, cls: 'text-blue-600 dark:text-blue-400' },
            { id: 'defeat', label: 'Your Team Beats', count: counts.defeat, icon: CheckCircle2, cls: 'text-emerald-600 dark:text-emerald-400' },
            { id: 'neutral', label: 'Close / Neutral', count: counts.neutral, icon: MinusCircle, cls: 'text-amber-600 dark:text-amber-400' },
            { id: 'threat', label: 'Dangerous Threats', count: counts.threat, icon: AlertTriangle, cls: 'text-rose-600 dark:text-rose-400' },
          ].map((b) => {
            const Icon = b.icon;
            const active = filterCat === b.id;
            return (
              <button
                key={b.id}
                onClick={() => setFilterCat(b.id as typeof filterCat)}
                className={`flex items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/15'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50'
                }`}
              >
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {b.label}
                  </div>
                  <div className={`mt-1 font-mono text-xl font-extrabold ${b.cls}`}>{b.count}</div>
                </div>
                <Icon className={`h-5 w-5 ${b.cls}`} />
              </button>
            );
          })}
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search any opponent Pokémon to simulate live (e.g., Dragonite, Azumarill, Talonflame, Clodsire)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-base text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:text-sm"
          />
        </div>
      </div>

      {/* Single Opponent Detailed Matchup Spotlight */}
      {activeSpotlightRow && (
        <div className="surface-card rounded-3xl border border-blue-200 p-6 dark:border-blue-500/30">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <PokemonArtwork
                speciesId={activeSpotlightRow.opponentId}
                speciesName={activeSpotlightRow.opponentName}
                dex={activeSpotlightRow.opponentDex}
                spriteMap={dataset.spriteMap}
                size="lg"
                pedestal
              />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Selected Opponent Matchup Breakdown
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  vs {activeSpotlightRow.opponentName}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {activeSpotlightRow.opponentTypes.map((t) => (
                    <TypeBadge key={t} type={t} size="xs" />
                  ))}
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    · Moves:{' '}
                    {activeSpotlightRow.opponentMoveset
                      .map((id) => dataset.movesById.get(id)?.name ?? id)
                      .join(' / ')}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-xs dark:border-blue-500/30 dark:bg-blue-950/20">
              <div className="font-bold text-blue-800 dark:text-blue-300">
                Recommended Matchup: {activeSpotlightRow.bestMemberName} ({activeSpotlightRow.bestRating})
              </div>
              <p className="mt-1 max-w-md text-slate-600 dark:text-slate-300">
                {activeSpotlightRow.switchingStrategy}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {activeSpotlightRow.memberResults.map((mr, idx) => {
              const fighter = teamFighters[idx];
              const isBest = mr.slotId === activeSpotlightRow.bestMemberSlotId;
              const avoid = mr.sim.rating < 450;
              const bestMoveMult = fighter
                ? Math.max(
                    ...[fighter.fastMove, ...fighter.chargedMoves].map((mv) =>
                      getTypeEffectiveness(mv.type, activeSpotlightRow.opponentTypes)
                    )
                  )
                : 1;
              const incomingMult = fighter
                ? Math.max(
                    ...activeSpotlightRow.opponentMoveset
                      .map((id) => dataset.movesById.get(id))
                      .filter((m): m is NonNullable<typeof m> => Boolean(m))
                      .map((mv) => getTypeEffectiveness(mv.type, fighter.species.types))
                  )
                : 1;

              return (
                <div
                  key={mr.slotId}
                  className={`rounded-2xl border p-4 ${
                    isBest
                      ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-500/40 dark:bg-emerald-950/15'
                      : avoid
                      ? 'border-rose-200 bg-rose-50/40 dark:border-rose-500/35 dark:bg-rose-950/15'
                      : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {fighter && (
                        <PokemonArtwork
                          speciesId={fighter.species.speciesId}
                          speciesName={fighter.species.speciesName}
                          dex={fighter.species.dex}
                          spriteMap={dataset.spriteMap}
                          size="sm"
                        />
                      )}
                      <div>
                        <div className="font-extrabold text-slate-900 dark:text-white">
                          {mr.speciesName}
                        </div>
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            isBest
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : avoid
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {isBest
                            ? '✓ Recommended Counter'
                            : avoid
                            ? '✕ Avoid Fighting'
                            : 'Neutral / Playable'}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-extrabold ${getRatingBadgeCls(
                        mr.sim.rating
                      )}`}
                    >
                      {mr.sim.rating}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-200/80 bg-white p-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-900">
                    <div>
                      <span className="text-slate-400 block">Your Best Move Eff.</span>
                      <strong className="font-mono text-slate-800 dark:text-slate-100">
                        {formatMultiplier(bestMoveMult)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Incoming Threat Eff.</span>
                      <strong className="font-mono text-slate-800 dark:text-slate-100">
                        {formatMultiplier(incomingMult)}
                      </strong>
                    </div>
                  </div>

                  <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span>{mr.sim.summary}</span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Multi-Matchup Interactive List */}
      <div className="surface-card overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Opponent (Click to Spotlight)</th>
                {analysis.memberCards.map((mc) => (
                  <th key={mc.slotId} className="px-3 py-3 text-center">
                    <div className="font-bold text-slate-800 dark:text-slate-200">
                      {mc.speciesName}
                    </div>
                  </th>
                ))}
                <th className="px-4 py-3">Recommended Answer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {displayedRows.map((row) => {
                const isSelected = activeSpotlightRow?.opponentId === row.opponentId;
                const oppSp = dataset.pokemonById.get(row.opponentId);
                return (
                  <tr
                    key={row.opponentId}
                    onClick={() => setSelectedOppId(row.opponentId)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <PokemonArtwork
                          speciesId={row.opponentId}
                          speciesName={row.opponentName}
                          dex={row.opponentDex}
                          spriteMap={dataset.spriteMap}
                          size="xs"
                        />
                        <div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (oppSp) onInspectPokemon(oppSp);
                            }}
                            className="font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                          >
                            {row.opponentName}
                          </button>
                          <div className="mt-0.5 flex flex-wrap gap-1">
                            {row.opponentTypes.map((t) => (
                              <TypeBadge key={t} type={t} size="xs" />
                            ))}
                          </div>
                        </div>
                      </div>
                    </td>

                    {row.memberResults.map((mr) => (
                      <td key={mr.slotId} className="px-3 py-3 text-center">
                        <span
                          className={`inline-block min-w-[52px] rounded-lg border px-2 py-1 font-mono text-xs font-bold ${getRatingBadgeCls(
                            mr.sim.rating
                          )}`}
                        >
                          {mr.sim.rating}
                        </span>
                      </td>
                    ))}

                    <td className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-blue-700 dark:text-blue-400">
                          {row.bestMemberName} ({row.bestRating})
                        </span>
                        {isSelected ? (
                          <ChevronUp className="h-4 w-4 text-blue-600" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
