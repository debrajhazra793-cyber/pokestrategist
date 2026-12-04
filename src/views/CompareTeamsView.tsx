import React, { useMemo, useState } from 'react';
import {
  AppSettings,
  LeagueId,
  PokemonSpecies,
  SavedTeam,
  ShieldScenario,
  TeamSlot,
} from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import { createTeamSlotFromSpecies, META_PRESET_TEAMS } from '../data/presets';
import { analyzeTeam } from '../engine/analyzer';
import { compareTeamAnalyses } from '../engine/teamCompare';
import { cleanTypes } from '../engine/typeChart';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { TypeBadge } from '../components/TypeBadge';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeftRight, Plus, Search, Trash2, Trophy } from 'lucide-react';

interface CompareTeamsViewProps {
  dataset: PokeDataset;
  activeSlots: TeamSlot[];
  savedTeams: SavedTeam[];
  teamASlots: TeamSlot[];
  teamBSlots: TeamSlot[];
  league: LeagueId;
  shields: ShieldScenario;
  settings: AppSettings;
  onSetTeamA: (slots: TeamSlot[]) => void;
  onSetTeamB: (slots: TeamSlot[]) => void;
  onLeagueChange: (l: LeagueId) => void;
  onShieldsChange: (s: ShieldScenario) => void;
  onInspectPokemon: (sp: PokemonSpecies) => void;
}

const TeamPickerPanel: React.FC<{
  label: string;
  accent: 'blue' | 'indigo';
  slots: TeamSlot[];
  dataset: PokeDataset;
  league: LeagueId;
  activeSlots: TeamSlot[];
  savedTeams: SavedTeam[];
  onChange: (slots: TeamSlot[]) => void;
  onInspectPokemon: (sp: PokemonSpecies) => void;
}> = ({
  label,
  accent,
  slots,
  dataset,
  league,
  activeSlots,
  savedTeams,
  onChange,
  onInspectPokemon,
}) => {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dataset.goReleasedPokemon
      .filter((p) => !p.tags?.includes('mega') && !p.tags?.includes('gigantamax'))
      .filter((p) => !q || p.speciesName.toLowerCase().includes(q))
      .sort((a, b) => {
        const sa = dataset.rankingsById[league].get(a.speciesId)?.score ?? 0;
        const sb = dataset.rankingsById[league].get(b.speciesId)?.score ?? 0;
        return sb - sa;
      })
      .slice(0, 8);
  }, [query, dataset, league]);

  const addMon = (speciesId: string) => {
    if (slots.length >= 3) return;
    const slot = createTeamSlotFromSpecies(speciesId, dataset, league);
    if (slot) onChange([...slots, slot]);
    setQuery('');
    setFocused(false);
  };

  const loadSource = (value: string) => {
    if (!value) return;
    if (value === '__active__') {
      onChange(activeSlots.slice(0, 3).map((s) => ({ ...s, ivs: { ...s.ivs } })));
      return;
    }
    const saved = savedTeams.find((t) => t.id === value);
    if (saved) {
      onChange(saved.slots.slice(0, 3).map((s) => ({ ...s, ivs: { ...s.ivs } })));
      return;
    }
    const preset = META_PRESET_TEAMS.find((p) => p.id === value);
    if (preset) {
      const built = preset.speciesIds
        .map((id) => createTeamSlotFromSpecies(id, dataset, league))
        .filter((s): s is TeamSlot => Boolean(s));
      onChange(built);
    }
  };

  const badgeCls =
    accent === 'blue'
      ? 'bg-blue-600 text-white'
      : 'bg-indigo-600 text-white';

  return (
    <div className="surface-card rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${badgeCls}`}>{label}</span>
        <select
          defaultValue=""
          onChange={(e) => {
            loadSource(e.target.value);
            e.target.value = '';
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="">Load Team...</option>
          {activeSlots.length > 0 && <option value="__active__">Active Team</option>}
          {savedTeams.map((t) => (
            <option key={t.id} value={t.id}>
              Saved: {t.name}
            </option>
          ))}
          {META_PRESET_TEAMS.filter((p) => p.mode !== 'raid').map((p) => (
            <option key={p.id} value={p.id}>
              Preset: {p.name.split('(')[0].trim()}
            </option>
          ))}
        </select>
      </div>

      {/* 3 Artwork Slots */}
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-2.5">
        {slots.map((slot) => {
          const sp = dataset.pokemonById.get(slot.speciesId);
          if (!sp) return null;
          return (
            <div
              key={slot.id}
              className="relative flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-2 pt-7 text-center dark:border-slate-800 dark:bg-slate-900/60 sm:p-3 sm:pt-3"
            >
              <button
                onClick={() => onChange(slots.filter((s) => s.id !== slot.id))}
                title="Remove"
                aria-label={`Remove ${sp.speciesName}`}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => onInspectPokemon(sp)}>
                <PokemonArtwork
                  speciesId={sp.speciesId}
                  speciesName={sp.speciesName}
                  dex={sp.dex}
                  spriteMap={dataset.spriteMap}
                  shadowState={slot.shadowState}
                  size="sm"
                  pedestal
                />
              </button>
              <div className="mt-1.5 line-clamp-1 w-full text-[11px] font-bold text-slate-900 dark:text-white sm:text-xs">
                {sp.speciesName}
              </div>
              <div className="mt-1 flex flex-wrap justify-center gap-0.5">
                {cleanTypes(sp.types).map((t) => (
                  <TypeBadge key={t} type={t} size="xs" />
                ))}
              </div>
            </div>
          );
        })}

        {Array.from({ length: Math.max(0, 3 - slots.length) }).map((_, i) => (
          <div
            key={`empty-${i}`}
            className="flex min-h-[126px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/40 p-2 text-center text-[11px] text-slate-400 dark:border-slate-800 dark:bg-slate-900/20"
          >
            <Plus className="h-4 w-4" />
            <span className="mt-1">Empty</span>
          </div>
        ))}
      </div>

      {/* Add Pokémon Input */}
      {slots.length < 3 && (
        <div className="relative z-30 mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 160)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Add Pokémon to ${label}...`}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-base text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white sm:text-xs"
          />
          {focused && (
            <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {suggestions.map((sp) => (
                <button
                  key={sp.speciesId}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    addMon(sp.speciesId);
                  }}
                  className="flex w-full items-center gap-2.5 border-b border-slate-100 px-3 py-2 text-left text-xs hover:bg-blue-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <PokemonArtwork
                    speciesId={sp.speciesId}
                    speciesName={sp.speciesName}
                    dex={sp.dex}
                    spriteMap={dataset.spriteMap}
                    size="xs"
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {sp.speciesName}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const CompareTeamsView: React.FC<CompareTeamsViewProps> = ({
  dataset,
  activeSlots,
  savedTeams,
  teamASlots,
  teamBSlots,
  league,
  shields,
  settings,
  onSetTeamA,
  onSetTeamB,
  onLeagueChange,
  onShieldsChange,
  onInspectPokemon,
}) => {
  const comparison = useMemo(() => {
    if (teamASlots.length === 0 || teamBSlots.length === 0) return null;
    const analysisA = analyzeTeam(teamASlots, dataset, league, shields, settings);
    const analysisB = analyzeTeam(teamBSlots, dataset, league, shields, settings);
    if (!analysisA || !analysisB) return null;
    return compareTeamAnalyses(analysisA, analysisB);
  }, [teamASlots, teamBSlots, dataset, league, shields, settings]);

  const chartData = useMemo(() => {
    if (!comparison) return [];
    return comparison.rows.slice(0, 7).map((r) => ({
      name: r.category.replace('Overall Team ', '').replace('Individual Pokémon ', 'Ind. '),
      teamA: r.scoreA,
      teamB: r.scoreB,
    }));
  }, [comparison]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Controls */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Compare Teams
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Load or build two teams side by side to compare overall quality, type coverage,
              weaknesses, matchup performance, and battle roles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs dark:border-slate-800 dark:bg-slate-900">
              {(['great', 'ultra', 'master'] as LeagueId[]).map((l) => (
                <button
                  key={l}
                  onClick={() => onLeagueChange(l)}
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
              {([0, 1, 2] as ShieldScenario[]).map((sh) => (
                <button
                  key={sh}
                  onClick={() => onShieldsChange(sh)}
                  className={`rounded-lg px-2.5 py-1 font-mono font-bold transition ${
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
      </div>

      {/* Team A vs Team B Builders */}
      <div className="grid gap-5 lg:grid-cols-2">
        <TeamPickerPanel
          label="Team A"
          accent="blue"
          slots={teamASlots}
          dataset={dataset}
          league={league}
          activeSlots={activeSlots}
          savedTeams={savedTeams}
          onChange={onSetTeamA}
          onInspectPokemon={onInspectPokemon}
        />
        <TeamPickerPanel
          label="Team B"
          accent="indigo"
          slots={teamBSlots}
          dataset={dataset}
          league={league}
          activeSlots={activeSlots}
          savedTeams={savedTeams}
          onChange={onSetTeamB}
          onInspectPokemon={onInspectPokemon}
        />
      </div>

      {/* Comparison Results */}
      {comparison && (
        <>
          {/* Overall Winner Banner */}
          <div className="surface-card rounded-3xl border border-blue-200 bg-blue-50/40 p-6 dark:border-blue-500/30 dark:bg-blue-950/20">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
                  <Trophy className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                    Comparison Verdict
                  </div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {comparison.overallWinner === 'Tie'
                      ? 'Evenly Matched (Tie)'
                      : `Winner: Team ${comparison.overallWinner}`}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {comparison.summary}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 font-mono text-sm">
                <div className="rounded-2xl border border-blue-200 bg-white px-4 py-2.5 text-center dark:border-slate-700 dark:bg-slate-900">
                  <div className="text-[10px] font-bold uppercase text-blue-600">Team A</div>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {comparison.teamA.overallScore}
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-400">VS</span>
                <div className="rounded-2xl border border-indigo-200 bg-white px-4 py-2.5 text-center dark:border-slate-700 dark:bg-slate-900">
                  <div className="text-[10px] font-bold uppercase text-indigo-600">Team B</div>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {comparison.teamB.overallScore}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Visual Comparison Chart */}
          <div className="surface-card rounded-3xl p-6">
            <h3 className="mb-1 text-sm font-extrabold text-slate-900 dark:text-white">
              Head-to-Head Category Scores
            </h3>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Visual breakdown across key competitive dimensions (0–100 scale).
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.45} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="teamA" name="Team A" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="teamB" name="Team B" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 10-Category Comparison Table */}
          <div className="surface-card overflow-hidden rounded-3xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-4 py-3.5 text-center text-blue-700 dark:text-blue-400">
                      Team A
                    </th>
                    <th className="px-4 py-3.5 text-center text-indigo-700 dark:text-indigo-400">
                      Team B
                    </th>
                    <th className="px-4 py-3.5 text-center">Winner</th>
                    <th className="px-5 py-3.5">Why It Matters</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {comparison.rows.map((row) => (
                    <tr key={row.category} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white">
                        {row.category}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-center font-mono ${
                          row.winner === 'A'
                            ? 'font-extrabold text-blue-700 dark:text-blue-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {row.valueA}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-center font-mono ${
                          row.winner === 'B'
                            ? 'font-extrabold text-indigo-700 dark:text-indigo-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {row.valueB}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            row.winner === 'A'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/20 dark:text-blue-300'
                              : row.winner === 'B'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {row.winner === 'Tie' ? 'Tie' : `Team ${row.winner}`}
                        </span>
                      </td>
                      <td className="max-w-xs px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        {row.insight}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
