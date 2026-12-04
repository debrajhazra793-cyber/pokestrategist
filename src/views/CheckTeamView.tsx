import React, { useState } from 'react';
import {
  BattleMode,
  PokemonSpecies,
  ShieldScenario,
  TeamAnalysisResult,
  TeamImprovementSuggestion,
  TeamSlot,
} from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import {
  OffensiveDefensiveChart,
  ScoreKpiRow,
  TeamRadarChart,
  WeaknessDistributionChart,
} from '../components/AnalyticsCharts';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { LeagueBadge, TMBadge, TypeBadge } from '../components/TypeBadge';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Crown,
  Flame,
  Info,
  Shield,
  Sparkles,
  Swords,
  TrendingUp,
  Wand2,
  Zap,
} from 'lucide-react';

type CheckTab = 'verdict' | 'strengths_weaknesses' | 'movesets' | 'changes';

interface CheckTeamViewProps {
  dataset: PokeDataset;
  mode: BattleMode;
  slots: TeamSlot[];
  shields: ShieldScenario;
  analysis: TeamAnalysisResult | null;
  onShieldsChange: (s: ShieldScenario) => void;
  onApplyMoveset: (slotId: string, fast: string, ch1: string, ch2: string) => void;
  onApplyReplacement: (suggestion: TeamImprovementSuggestion) => void;
  onCompareSuggestion: (suggestion: TeamImprovementSuggestion) => void;
  onInspectPokemon: (species: PokemonSpecies) => void;
  onNavigateBuilder: () => void;
}

export const CheckTeamView: React.FC<CheckTeamViewProps> = ({
  dataset,
  mode,
  slots,
  shields,
  analysis,
  onShieldsChange,
  onApplyMoveset,
  onApplyReplacement,
  onCompareSuggestion,
  onInspectPokemon,
  onNavigateBuilder,
}) => {
  const [tab, setTab] = useState<CheckTab>('verdict');

  if (slots.length === 0 || !analysis) {
    return (
      <div className="surface-card flex flex-col items-center justify-center rounded-3xl p-12 text-center animate-fade-in">
        <Swords className="h-12 w-12 text-slate-300 dark:text-slate-600" />
        <h2 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">
          No Team Selected Yet
        </h2>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Head over to Build Your Team to select up to 3 Pokémon, then come back here for your
          complete team verdict, weaknesses, and recommended changes.
        </p>
        <button
          onClick={onNavigateBuilder}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
        >
          Go to Build Your Team <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const verdictStyle =
    analysis.verdict === 'EXCELLENT'
      ? {
          badge: 'bg-emerald-600 text-white',
          ring: 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-950/20',
          scoreColor: 'text-emerald-600 dark:text-emerald-400',
        }
      : analysis.verdict === 'GOOD'
      ? {
          badge: 'bg-blue-600 text-white',
          ring: 'border-blue-200 bg-blue-50/50 dark:border-blue-500/30 dark:bg-blue-950/20',
          scoreColor: 'text-blue-600 dark:text-blue-400',
        }
      : analysis.verdict === 'AVERAGE'
      ? {
          badge: 'bg-amber-500 text-white',
          ring: 'border-amber-200 bg-amber-50/50 dark:border-amber-500/30 dark:bg-amber-950/20',
          scoreColor: 'text-amber-600 dark:text-amber-400',
        }
      : {
          badge: 'bg-rose-600 text-white',
          ring: 'border-rose-200 bg-rose-50/50 dark:border-rose-500/30 dark:bg-rose-950/20',
          scoreColor: 'text-rose-600 dark:text-rose-400',
        };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Clear Team Verdict Hero */}
      <section className={`surface-card rounded-3xl border p-6 ${verdictStyle.ring}`}>
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`rounded-full px-3.5 py-1 text-xs font-extrabold tracking-wider ${verdictStyle.badge}`}
              >
                TEAM VERDICT: {analysis.verdict}
              </span>
              <LeagueBadge mode={mode} />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className={`font-mono text-4xl font-extrabold ${verdictStyle.scoreColor}`}>
                {analysis.overallScore}
              </span>
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                / 100 Overall Team Score
              </span>
            </div>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {analysis.verdictSummary}
            </p>
          </div>

          {/* Team Artwork Strip + Shield Selector */}
          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div className="flex items-center gap-2.5">
              {analysis.memberCards.map((mc) => {
                const sp = dataset.pokemonById.get(mc.speciesId);
                return (
                  <button
                    key={mc.slotId}
                    onClick={() => sp && onInspectPokemon(sp)}
                    className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-2xs transition hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <PokemonArtwork
                      speciesId={mc.speciesId}
                      speciesName={mc.speciesName}
                      dex={mc.dex}
                      spriteMap={dataset.spriteMap}
                      shadowState={mc.shadowState}
                      size="sm"
                    />
                    <span className="mt-1 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                      {mc.assignedRole === 'Safe Swap' ? 'Switch' : mc.assignedRole}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 text-xs dark:border-slate-700 dark:bg-slate-900">
              <span className="px-2 text-slate-500">Shields:</span>
              {([0, 1, 2] as ShieldScenario[]).map((sh) => (
                <button
                  key={sh}
                  onClick={() => onShieldsChange(sh)}
                  className={`rounded-lg px-2.5 py-1 font-mono font-bold transition ${
                    shields === sh
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {sh}v{sh}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean 4-Tab Bar */}
        <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto border-t border-slate-200/80 pt-4 pb-1 dark:border-slate-800 sm:mt-6 sm:flex-wrap sm:overflow-visible">
          {(
            [
              { id: 'verdict', label: '12-Point Report & Charts' },
              {
                id: 'strengths_weaknesses',
                label: 'Strengths, Weaknesses & Threats',
              },
              { id: 'movesets', label: 'Recommended Movesets' },
              {
                id: 'changes',
                label: `Recommended Changes (${analysis.improvements.length})`,
              },
            ] as { id: CheckTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition sm:px-4 ${
                tab === t.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300 hover:text-blue-700 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: 12-POINT REPORT & CHARTS */}
      {tab === 'verdict' && (
        <div className="space-y-6">
          <ScoreKpiRow analysis={analysis} />

          {/* 12-Criteria Scorecard (A through L) */}
          <section className="surface-card rounded-3xl p-6">
            <div className="mb-4">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Complete 12-Factor Team Evaluation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every score below is calculated directly from Pokémon GO type multipliers, move stats,
                and live meta battle simulations.
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {analysis.criteriaBreakdown.map((c) => {
                const statusCls =
                  c.status === 'Strong'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                    : c.status === 'Solid'
                    ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                    : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
                const barCls =
                  c.status === 'Strong'
                    ? 'bg-emerald-500'
                    : c.status === 'Solid'
                    ? 'bg-blue-600'
                    : 'bg-amber-500';
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {c.label}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusCls}`}>
                        {c.status} · {c.score}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div className={`h-full rounded-full ${barCls}`} style={{ width: `${c.score}%` }} />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {c.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <TeamRadarChart analysis={analysis} />
            </div>
            <div className="lg:col-span-7">
              <OffensiveDefensiveChart analysis={analysis} />
            </div>
          </div>

          <WeaknessDistributionChart analysis={analysis} />
        </div>
      )}

      {/* TAB 2: STRENGTHS, WEAKNESSES, DANGEROUS OPPONENTS & MISSING COVERAGE */}
      {tab === 'strengths_weaknesses' && (
        <div className="space-y-6">
          {/* Team Strengths + Recommended Roles */}
          <section className="surface-card rounded-3xl p-6">
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Team Strengths & Battle Roles
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {analysis.strengths.roleAssignments.map((r) => {
                const sp = dataset.pokemonById.get(r.speciesId);
                return (
                  <div
                    key={r.role}
                    onClick={() => sp && onInspectPokemon(sp)}
                    className="cursor-pointer rounded-2xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30">
                        {r.role === 'Safe Swap' ? 'Safe Switch' : r.role}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-500">
                        Score {r.roleScore.toFixed(1)}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      {sp && (
                        <PokemonArtwork
                          speciesId={sp.speciesId}
                          speciesName={sp.speciesName}
                          dex={sp.dex}
                          spriteMap={dataset.spriteMap}
                          size="md"
                          pedestal
                        />
                      )}
                      <div className="font-extrabold text-slate-900 dark:text-white">
                        {r.speciesName}
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {r.reason}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <Crown className="h-4 w-4" /> Strongest Performer
                </div>
                <div className="mt-1.5 text-base font-extrabold text-slate-900 dark:text-white">
                  {analysis.strengths.strongestPokemon.speciesName}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {analysis.strengths.strongestPokemon.reason}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400">
                  <Swords className="h-4 w-4" /> Best Offensive Coverage
                </div>
                <div className="mt-1.5 text-base font-extrabold text-slate-900 dark:text-white">
                  {analysis.strengths.bestOffensiveCoverage.speciesName}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {analysis.strengths.bestOffensiveCoverage.summary}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <Shield className="h-4 w-4" /> Best Defensive Anchor
                </div>
                <div className="mt-1.5 text-base font-extrabold text-slate-900 dark:text-white">
                  {analysis.strengths.bestDefensiveCoverage.speciesName}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {analysis.strengths.bestDefensiveCoverage.summary}
                </p>
              </div>
            </div>

            {analysis.strengths.complementaryPairs.length > 0 && (
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {analysis.strengths.complementaryPairs.map((p, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs dark:border-emerald-500/25 dark:bg-emerald-950/15"
                  >
                    <div className="font-bold text-emerald-800 dark:text-emerald-300">
                      {p.memberA} + {p.memberB}
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{p.synergyDescription}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Team Weaknesses & Missing Coverage */}
          <div className="grid gap-5 lg:grid-cols-12">
            <section className="surface-card rounded-3xl p-6 lg:col-span-7">
              <div className="mb-4 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Team Weaknesses
                </h2>
              </div>
              {analysis.weaknesses.threateningTypes.length === 0 ? (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/20 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  No major unmitigated shared type weaknesses found across your team!
                </div>
              ) : (
                <div className="space-y-3">
                  {analysis.weaknesses.threateningTypes.map((wt) => (
                    <div
                      key={wt.type}
                      className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-500/30 dark:bg-rose-950/15"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <TypeBadge type={wt.type} />
                          <span className="text-xs font-bold uppercase text-rose-700 dark:text-rose-300">
                            {wt.severity} Threat
                          </span>
                        </div>
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          {wt.weakMembers.join(' · ')}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                        {wt.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="surface-card rounded-3xl p-6 lg:col-span-5">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Missing Coverage
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Types none of your equipped moves currently hit for 1.6× super-effective damage:
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {analysis.weaknesses.missingOffensiveCoverage.length === 0 ? (
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Your moveset covers all 18 types super effectively!
                  </span>
                ) : (
                  analysis.weaknesses.missingOffensiveCoverage.map((t) => (
                    <TypeBadge key={t} type={t} size="md" />
                  ))
                )}
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Defensive Balance Check
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {analysis.weaknesses.defensiveBalanceVerdict.summary}
                </p>
              </div>
            </section>
          </div>

          {/* Dangerous Opponents (with Prominent Artwork!) */}
          <section className="surface-card rounded-3xl p-6">
            <div className="mb-3 flex items-center gap-2">
              <Flame className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Dangerous Opponents (Defeating Multiple Teammates)
              </h2>
            </div>

            <div className="mb-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <span>{analysis.encounterPredictions.disclaimer}</span>
            </div>

            {analysis.encounterPredictions.topCorebreakers.length === 0 ? (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Great news! No top meta Pokémon cleanly defeats multiple members of this team.
              </p>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {analysis.encounterPredictions.topCorebreakers.slice(0, 9).map((cb) => {
                  const sp = dataset.pokemonById.get(cb.opponentId);
                  return (
                    <div
                      key={cb.opponentId}
                      onClick={() => sp && onInspectPokemon(sp)}
                      className="cursor-pointer rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-rose-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="flex items-center gap-3">
                        <PokemonArtwork
                          speciesId={cb.opponentId}
                          speciesName={cb.opponentName}
                          dex={cb.opponentDex}
                          spriteMap={dataset.spriteMap}
                          size="md"
                          pedestal
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-bold text-slate-900 dark:text-white">
                              {cb.opponentName}
                            </span>
                            <span className="shrink-0 rounded-md bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700 border border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30">
                              Beats {cb.lossesCount}/{slots.length}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {cb.opponentTypes.map((t) => (
                              <TypeBadge key={t} type={t} size="xs" />
                            ))}
                          </div>
                          <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Best answer:{' '}
                            <strong className="text-slate-800 dark:text-slate-200">
                              {cb.bestMemberName} ({cb.bestRating})
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: RECOMMENDED MOVESETS */}
      {tab === 'movesets' && (
        <div className="space-y-5">
          {analysis.movesetRecommendations.map((rec) => {
            const sp = dataset.pokemonById.get(rec.speciesId);
            return (
              <div key={rec.slotId} className="surface-card rounded-3xl p-6">
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3.5">
                    {sp && (
                      <PokemonArtwork
                        speciesId={sp.speciesId}
                        speciesName={sp.speciesName}
                        dex={sp.dex}
                        spriteMap={dataset.spriteMap}
                        size="md"
                        pedestal
                      />
                    )}
                    <div>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {rec.speciesName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {rec.overallRationale}
                      </p>
                    </div>
                  </div>
                  <div>
                    {rec.userMatchesOptimal ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" /> Optimal Set Equipped
                      </span>
                    ) : (
                      <button
                        onClick={() =>
                          onApplyMoveset(
                            rec.slotId,
                            rec.recommendedFast.moveId,
                            rec.recommendedCharged1.moveId,
                            rec.recommendedCharged2?.moveId ?? ''
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                      >
                        <Wand2 className="h-3.5 w-3.5" /> Apply Optimal Set
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  {[
                    { label: 'Best Fast Attack', move: rec.recommendedFast, isFast: true },
                    { label: 'Best Charged Attack #1', move: rec.recommendedCharged1, isFast: false },
                    ...(rec.recommendedCharged2
                      ? [{ label: 'Best 2nd Charged Attack', move: rec.recommendedCharged2, isFast: false }]
                      : []),
                  ].map(({ label, move, isFast }) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                          {label}
                        </span>
                        <TypeBadge type={move.type} size="xs" />
                      </div>
                      <div className="mt-1.5 text-base font-extrabold text-slate-900 dark:text-white">
                        {move.name}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <TMBadge tmType={move.tmType} />
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {isFast
                            ? `${move.dpt} DPT · ${move.ept} EPT`
                            : `${move.power} Pwr · ${move.energy} E`}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {move.reason}
                      </p>
                    </div>
                  ))}
                </div>

                {rec.userNotes.length > 0 && (
                  <div className="mt-4 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-200">
                    {rec.userNotes.map((note, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>{note}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: RECOMMENDED CHANGES */}
      {tab === 'changes' && (
        <div className="space-y-4">
          {analysis.improvements.length === 0 ? (
            <div className="surface-card rounded-3xl p-8 text-center text-sm text-slate-600 dark:text-slate-300">
              Add at least 2 Pokémon to receive live-simulated replacement suggestions.
            </div>
          ) : (
            analysis.improvements.map((imp) => {
              const sugSp = dataset.pokemonById.get(imp.suggestedSpeciesId);
              const oldSp = dataset.pokemonById.get(imp.replacedSpeciesId);
              return (
                <div key={imp.id} className="surface-card rounded-3xl p-6">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        {oldSp && (
                          <PokemonArtwork
                            speciesId={oldSp.speciesId}
                            speciesName={oldSp.speciesName}
                            dex={oldSp.dex}
                            spriteMap={dataset.spriteMap}
                            size="sm"
                            className="opacity-65"
                          />
                        )}
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                        <PokemonArtwork
                          speciesId={imp.suggestedSpeciesId}
                          speciesName={imp.suggestedName}
                          dex={imp.suggestedDex}
                          spriteMap={dataset.spriteMap}
                          size="lg"
                          pedestal
                        />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-rose-600 line-through dark:text-rose-400">
                            {imp.replacedName}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                          <button
                            onClick={() => sugSp && onInspectPokemon(sugSp)}
                            className="text-base font-extrabold text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            {imp.suggestedName}
                          </button>
                          {imp.suggestedTypes.map((t) => (
                            <TypeBadge key={t} type={t} size="xs" />
                          ))}
                        </div>
                        <p className="mt-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                          {imp.headline}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        onClick={() => onCompareSuggestion(imp)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" /> Compare Side by Side
                      </button>
                      <button
                        onClick={() => onApplyReplacement(imp)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                      >
                        Apply Change
                      </button>
                    </div>
                  </div>

                  {/* Impact Delta Pills */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-500/25 dark:bg-emerald-950/15">
                      <div className="text-[11px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                        Weaknesses Fixed
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {imp.weaknessesFixed.map((w, i) => (
                          <li key={i}>✓ {w}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3.5 dark:border-blue-500/25 dark:bg-blue-950/15">
                      <div className="text-[11px] font-bold uppercase text-blue-800 dark:text-blue-300">
                        Advantages Added
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {imp.advantagesAdded.map((a, i) => (
                          <li key={i}>+ {a}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 dark:border-amber-500/25 dark:bg-amber-950/15">
                      <div className="text-[11px] font-bold uppercase text-amber-800 dark:text-amber-300">
                        Trade-offs to Watch
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {imp.newWeaknessesIntroduced.map((n, i) => (
                          <li key={i}>! {n}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 font-mono text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                      Synergy: <strong>{imp.synergyBefore} → {imp.synergyAfter}</strong>
                    </span>
                    <span>
                      Corebreakers: <strong>{imp.corebreakersBefore} → {imp.corebreakersAfter}</strong>
                    </span>
                    <span>
                      Meta Handled: <strong>{imp.metaWinRateBefore}% → {imp.metaWinRateAfter}%</strong>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
