import React, { useMemo, useState } from 'react';
import {
  AppSettings,
  BattleMode,
  PokemonSpecies,
  RolePreference,
  ShadowState,
  TeamSlot,
} from '../types/pokemon';
import { getRankingForPokemon, getRankingLeagueForMode, PokeDataset } from '../data/dataStore';
import { cleanTypes } from '../engine/typeChart';
import { computePokemonStats, getDefaultIVsForMode } from '../engine/stats';
import { getBestMovesetIds, getMoveTMAvailability } from '../engine/moves';
import { META_PRESET_TEAMS, PresetTeamDef } from '../data/presets';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { LeagueBadge, TMBadge, TypeBadge } from '../components/TypeBadge';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  RefreshCw,
  Search,
  Trash2,
  Wand2,
} from 'lucide-react';

interface TeamBuilderViewProps {
  dataset: PokeDataset;
  mode: BattleMode;
  slots: TeamSlot[];
  settings: AppSettings;
  onModeChange: (mode: BattleMode) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onAddPokemon: (speciesId: string, replaceSlotId?: string) => void;
  onRemoveSlot: (slotId: string) => void;
  onMoveSlot: (slotId: string, direction: 'left' | 'right') => void;
  onUpdateSlot: (slotId: string, updates: Partial<TeamSlot>) => void;
  onClearTeam: () => void;
  onSaveTeam: (name: string, notes: string) => void;
  onLoadPreset: (preset: PresetTeamDef) => void;
  onAnalyze: () => void;
  onInspectPokemon: (species: PokemonSpecies) => void;
}

export const TeamBuilderView: React.FC<TeamBuilderViewProps> = ({
  dataset,
  mode,
  slots,
  settings,
  onModeChange,
  onUpdateSettings,
  onAddPokemon,
  onRemoveSlot,
  onMoveSlot,
  onUpdateSlot,
  onClearTeam,
  onSaveTeam,
  onLoadPreset,
  onAnalyze,
  onInspectPokemon,
}) => {
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [openConfig, setOpenConfig] = useState<Record<string, boolean>>({});
  const [showVisualPicker, setShowVisualPicker] = useState(true);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveNotes, setSaveNotes] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  const maxSlots = 3;

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = dataset.goReleasedPokemon.filter((p) => {
      if (p.tags?.includes('gigantamax')) return false;
      if (mode !== 'custom' && p.tags?.includes('mega')) return false;
      if (!q) return true;
      return (
        p.speciesName.toLowerCase().includes(q) ||
        p.speciesId.toLowerCase().includes(q) ||
        String(p.dex) === q ||
        p.types.some((t) => t.toLowerCase().includes(q)) ||
        p.nicknames?.some((n) => n.toLowerCase().includes(q))
      );
    });

    return list
      .sort((a, b) => {
        if (q) {
          const aStarts = a.speciesName.toLowerCase().startsWith(q) ? 1 : 0;
          const bStarts = b.speciesName.toLowerCase().startsWith(q) ? 1 : 0;
          if (aStarts !== bStarts) return bStarts - aStarts;
        }
        const aRank = getRankingForPokemon(dataset, a.speciesId, mode).entry?.score ?? 0;
        const bRank = getRankingForPokemon(dataset, b.speciesId, mode).entry?.score ?? 0;
        return bRank - aRank;
      })
      .slice(0, 12);
  }, [query, dataset, mode]);

  // Visual quick-browse top league picks with artwork
  const visualBrowsePicks = useMemo(() => {
    const league = getRankingLeagueForMode(mode);
    const seen = new Set<string>();
    const list: { species: PokemonSpecies; score: number; rank: number }[] = [];
    dataset.rankings[league].forEach((r, idx) => {
      if (list.length >= 12) return;
      const base = r.speciesId.replace(/_shadow$/, '');
      if (seen.has(base)) return;
      const sp = dataset.pokemonById.get(r.speciesId);
      if (!sp || sp.released === false) return;
      seen.add(base);
      list.push({ species: sp, score: r.score, rank: idx + 1 });
    });
    return list;
  }, [dataset, mode]);

  const handleSelectPokemon = (speciesId: string) => {
    if (replaceTargetId) {
      onAddPokemon(speciesId, replaceTargetId);
      setReplaceTargetId(null);
    } else if (slots.length < maxSlots) {
      onAddPokemon(speciesId);
    }
    setQuery('');
    setSearchFocused(false);
  };

  const handleApplyOptimalMoves = (slot: TeamSlot, species: PokemonSpecies) => {
    const { entry } = getRankingForPokemon(
      dataset,
      species.speciesId,
      mode,
      slot.shadowState === 'shadow'
    );
    const [fast, ch1, ch2] = getBestMovesetIds(
      species,
      dataset.movesById,
      entry,
      settings.preferBudgetMovesets
    );
    onUpdateSlot(slot.id, {
      fastMove: fast,
      chargedMove1: ch1,
      chargedMove2: ch2,
      hasSecondMove: Boolean(ch2),
    });
  };

  const handleAutoLeagueIVs = (slot: TeamSlot, species: PokemonSpecies) => {
    const defIV = getDefaultIVsForMode(species, mode);
    onUpdateSlot(slot.id, {
      customCP: null,
      ivs: { atk: defIV.atk, def: defIV.def, hp: defIV.hp },
    });
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveName.trim() || slots.length === 0) return;
    onSaveTeam(saveName.trim(), saveNotes.trim());
    setSaveName('');
    setSaveNotes('');
    setShowSaveForm(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & League Selector */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Build Your Team
              </h1>
              <LeagueBadge mode={mode} />
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Choose a league, select up to 3 Pokémon, arrange their positions & roles, and customize
              movesets or IVs before checking your team.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              disabled={slots.length === 0}
              onClick={() => setShowSaveForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {savedToast ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" /> Saved!
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Save Team
                </>
              )}
            </button>
            <button
              disabled={slots.length === 0}
              onClick={onClearTeam}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-rose-300 hover:text-rose-600 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
            <button
              disabled={slots.length === 0}
              onClick={onAnalyze}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-40"
            >
              Check Your Team
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4 Clean Battle League Cards */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              { id: 'great', title: 'Great League', sub: '1500 CP Cap' },
              { id: 'ultra', title: 'Ultra League', sub: '2500 CP Cap' },
              { id: 'master', title: 'Master League', sub: 'No CP Limit' },
              { id: 'custom', title: 'Custom Team', sub: 'Flexible CP Ceiling' },
            ] as { id: BattleMode; title: string; sub: string }[]
          ).map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onModeChange(item.id)}
                className={`rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? 'border-blue-600 bg-blue-50/80 text-blue-900 dark:border-blue-400 dark:bg-blue-500/15 dark:text-white'
                    : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300'
                }`}
              >
                <div className="text-sm font-bold">{item.title}</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.sub}</div>
              </button>
            );
          })}
        </div>

        {mode === 'custom' && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs dark:border-emerald-500/30 dark:bg-emerald-950/20">
            <span className="font-bold text-emerald-800 dark:text-emerald-300">Custom CP Cap:</span>
            <input
              type="number"
              min={500}
              max={10000}
              step={100}
              value={settings.customCPCap}
              onChange={(e) =>
                onUpdateSettings({
                  customCPCap: Math.max(500, Math.min(10000, Number(e.target.value) || 1500)),
                })
              }
              className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <span className="text-slate-600 dark:text-slate-400">
              Use 500 for Little Cup, 1500/2500 for themed cups, or 10000 for uncapped.
            </span>
          </div>
        )}

        {showSaveForm && (
          <form
            onSubmit={handleSaveSubmit}
            className="mt-4 grid gap-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-500/30 dark:bg-slate-900 sm:grid-cols-12"
          >
            <input
              type="text"
              required
              placeholder="Team Name (e.g., Great League Main Core)"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white sm:col-span-5"
            />
            <input
              type="text"
              placeholder="Optional strategy notes..."
              value={saveNotes}
              onChange={(e) => setSaveNotes(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white sm:col-span-5"
            />
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 sm:col-span-2"
            >
              Save Roster
            </button>
          </form>
        )}
      </div>

      {/* Selected 3 Team Slots (Large Prominent Artwork!) */}
      <div className="grid gap-5 lg:grid-cols-3">
        {slots.map((slot, idx) => {
          const sp = dataset.pokemonById.get(slot.speciesId);
          if (!sp) return null;
          const types = cleanTypes(sp.types);
          const stats = computePokemonStats(
            sp,
            mode,
            slot.ivs,
            slot.shadowState,
            slot.customCP,
            settings.customCPCap
          );
          const { rank } = getRankingForPokemon(
            dataset,
            sp.speciesId,
            mode,
            slot.shadowState === 'shadow'
          );
          const isOpen = openConfig[slot.id] ?? false;

          const availableChargedIds = [...sp.chargedMoves];
          if (slot.shadowState === 'purified' && !availableChargedIds.includes('RETURN')) {
            availableChargedIds.push('RETURN');
          }

          const fastMoveObj = dataset.movesById.get(slot.fastMove);
          const ch1Obj = dataset.movesById.get(slot.chargedMove1);
          const ch2Obj = slot.hasSecondMove ? dataset.movesById.get(slot.chargedMove2) : null;

          const fastTM = getMoveTMAvailability(sp, slot.fastMove, 'fast').tmType;
          const ch1TM = getMoveTMAvailability(sp, slot.chargedMove1, 'charged').tmType;
          const ch2TM = slot.chargedMove2
            ? getMoveTMAvailability(sp, slot.chargedMove2, 'charged').tmType
            : null;

          return (
            <div
              key={slot.id}
              className={`surface-card flex flex-col rounded-3xl p-5 transition ${
                replaceTargetId === slot.id
                  ? 'ring-2 ring-amber-400 border-amber-400'
                  : ''
              }`}
            >
              {/* Top Slot Controls: Position Reorder + Actions */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Slot {idx + 1}
                  </span>
                  <button
                    disabled={idx === 0}
                    title="Move Left"
                    onClick={() => onMoveSlot(slot.id, 'left')}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    disabled={idx === slots.length - 1}
                    title="Move Right"
                    onClick={() => onMoveSlot(slot.id, 'right')}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-800"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    title="Inspect Details"
                    onClick={() => onInspectPokemon(sp)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                  >
                    <Info className="h-4 w-4" />
                  </button>
                  <button
                    title="Replace Pokémon"
                    onClick={() => setReplaceTargetId(slot.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                  <button
                    title="Remove"
                    onClick={() => onRemoveSlot(slot.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Large Prominent Artwork */}
              <div className="my-3 flex flex-col items-center text-center">
                <button onClick={() => onInspectPokemon(sp)} className="group">
                  <PokemonArtwork
                    speciesId={sp.speciesId}
                    speciesName={sp.speciesName}
                    dex={sp.dex}
                    spriteMap={dataset.spriteMap}
                    shadowState={slot.shadowState}
                    size="xl"
                    pedestal
                    className="group-hover:scale-105 transition-transform"
                  />
                </button>
                <button
                  onClick={() => onInspectPokemon(sp)}
                  className="mt-2 text-lg font-extrabold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                >
                  {sp.speciesName}
                </button>
                <div className="mt-1.5 flex flex-wrap justify-center gap-1.5">
                  {types.map((t) => (
                    <TypeBadge key={t} type={t} size="xs" />
                  ))}
                </div>
                <div className="mt-2 font-mono text-xs text-slate-500 dark:text-slate-400">
                  <strong className="text-blue-600 dark:text-blue-400">CP {stats.cp}</strong> · Lv{' '}
                  {stats.level}
                  {rank ? ` · Rank #${rank}` : ''}
                </div>
              </div>

              {/* Role Assignment Selector */}
              <div className="mb-3">
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Team Role
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {(['Auto', 'Lead', 'Safe Swap', 'Closer'] as RolePreference[]).map((role) => (
                    <button
                      key={role}
                      onClick={() => onUpdateSlot(slot.id, { assignedRole: role })}
                      className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                        (slot.assignedRole ?? 'Auto') === role
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {role === 'Safe Swap' ? 'Switch' : role}
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact Equipped Moveset Summary */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                  <span>Equipped Moves</span>
                  <button
                    onClick={() => handleApplyOptimalMoves(slot, sp)}
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <Wand2 className="h-3 w-3" /> Optimal
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {fastMoveObj && (
                    <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
                      {fastMoveObj.name}
                    </span>
                  )}
                  {ch1Obj && (
                    <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
                      {ch1Obj.name}
                    </span>
                  )}
                  {ch2Obj && (
                    <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
                      {ch2Obj.name}
                    </span>
                  )}
                </div>
              </div>

              {/* Expandable Moveset, IV & Form Customization */}
              <button
                onClick={() => setOpenConfig((prev) => ({ ...prev, [slot.id]: !isOpen }))}
                className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <span>Edit Moves, IVs & Form</span>
                {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {isOpen && (
                <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  {/* Normal / Shadow / Purified */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['normal', 'shadow', 'purified'] as ShadowState[]).map((st) => (
                      <button
                        key={st}
                        onClick={() => onUpdateSlot(slot.id, { shadowState: st })}
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold capitalize ${
                          slot.shadowState === st
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-200'
                            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  {/* Fast Move */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Fast Attack</span>
                      <TMBadge tmType={fastTM} compact />
                    </div>
                    <select
                      value={slot.fastMove}
                      onChange={(e) => onUpdateSlot(slot.id, { fastMove: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {sp.fastMoves.map((mId) => {
                        const mv = dataset.movesById.get(mId);
                        const isElite = sp.eliteMoves?.includes(mId);
                        return (
                          <option key={mId} value={mId}>
                            {mv?.name ?? mId} ({mv?.type ?? '?'}) {isElite ? '★ Elite TM' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Charged 1 */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        Charged Attack 1
                      </span>
                      <TMBadge tmType={ch1TM} compact />
                    </div>
                    <select
                      value={slot.chargedMove1}
                      onChange={(e) => onUpdateSlot(slot.id, { chargedMove1: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {availableChargedIds.map((mId) => {
                        const mv = dataset.movesById.get(mId);
                        const isElite = sp.eliteMoves?.includes(mId);
                        return (
                          <option key={mId} value={mId}>
                            {mv?.name ?? mId} ({mv?.type ?? '?'}) {isElite ? '★ Elite TM' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Charged 2 */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={slot.hasSecondMove}
                          onChange={(e) =>
                            onUpdateSlot(slot.id, { hasSecondMove: e.target.checked })
                          }
                          className="rounded accent-blue-600"
                        />
                        2nd Charged Attack
                      </label>
                      {slot.hasSecondMove && ch2TM && <TMBadge tmType={ch2TM} compact />}
                    </div>
                    {slot.hasSecondMove && (
                      <select
                        value={slot.chargedMove2}
                        onChange={(e) => onUpdateSlot(slot.id, { chargedMove2: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        {availableChargedIds.map((mId) => {
                          const mv = dataset.movesById.get(mId);
                          const isElite = sp.eliteMoves?.includes(mId);
                          return (
                            <option key={mId} value={mId}>
                              {mv?.name ?? mId} ({mv?.type ?? '?'}) {isElite ? '★ Elite TM' : ''}
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>

                  {/* IVs & Optional CP */}
                  <div className="space-y-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        Optional IVs & CP
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAutoLeagueIVs(slot, sp)}
                          className="text-[10px] font-bold text-blue-600 dark:text-blue-400"
                        >
                          PvP IVs
                        </button>
                        <button
                          onClick={() =>
                            onUpdateSlot(slot.id, {
                              customCP: null,
                              ivs: { atk: 15, def: 15, hp: 15 },
                            })
                          }
                          className="text-[10px] font-bold text-slate-500 hover:text-slate-800"
                        >
                          15/15/15
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['atk', 'def', 'hp'] as const).map((k) => (
                        <div key={k}>
                          <label className="block text-[10px] uppercase text-slate-400">{k}</label>
                          <input
                            type="number"
                            min={0}
                            max={15}
                            value={slot.ivs[k]}
                            onChange={(e) =>
                              onUpdateSlot(slot.id, {
                                ivs: {
                                  ...slot.ivs,
                                  [k]: Math.max(0, Math.min(15, Number(e.target.value) || 0)),
                                },
                              })
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          />
                        </div>
                      ))}
                      <div>
                        <label className="block text-[10px] uppercase text-slate-400">CP</label>
                        <input
                          type="number"
                          min={10}
                          max={9999}
                          placeholder={String(stats.cp)}
                          value={slot.customCP ?? ''}
                          onChange={(e) =>
                            onUpdateSlot(slot.id, {
                              customCP:
                                e.target.value === ''
                                  ? null
                                  : Math.max(10, Number(e.target.value) || 10),
                            })
                          }
                          className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Empty Slot Cards */}
        {Array.from({ length: Math.max(0, maxSlots - slots.length) }).map((_, i) => (
          <div
            key={`empty-${i}`}
            className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-6 text-center dark:border-slate-800 dark:bg-slate-900/30"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 font-mono text-sm font-bold text-slate-400 dark:bg-slate-800">
              #{slots.length + i + 1}
            </div>
            <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-300">
              Add Pokémon #{slots.length + i + 1}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Search or pick visually from the browser below.
            </p>
          </div>
        ))}
      </div>

      {/* Search & Visual Pokémon Browser */}
      <div className="surface-card relative z-20 rounded-3xl p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              {replaceTargetId ? (
                <span className="text-amber-600 dark:text-amber-400">
                  Select Replacement Pokémon
                </span>
              ) : (
                'Add Pokémon to Your Team'
              )}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Search any Pokémon available in Pokémon GO or pick visually from top league contenders.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {replaceTargetId && (
              <button
                onClick={() => setReplaceTargetId(null)}
                className="rounded-lg bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
              >
                Cancel Replace
              </button>
            )}
            <button
              onClick={() => setShowVisualPicker((v) => !v)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400"
            >
              {showVisualPicker ? 'Hide Visual Grid' : 'Show Visual Grid'}
            </button>
          </div>
        </div>

        {/* Autocomplete Search */}
        <div className="relative z-30">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            disabled={!replaceTargetId && slots.length >= maxSlots}
            value={query}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchFocused(true);
            }}
            placeholder="Search Pokémon by name, form, type, or Dex # (e.g., Azumarill, Clodsire, Shadow Feraligatr)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-4 text-base text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:text-sm"
          />

          {searchFocused && (replaceTargetId || slots.length < maxSlots) && (
            <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl ring-1 ring-slate-900/5 dark:border-slate-700 dark:bg-[#111827] dark:ring-white/10">
              {suggestions.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No Pokémon found matching "{query}".
                </div>
              ) : (
                suggestions.map((sp) => {
                  const { entry, rank } = getRankingForPokemon(dataset, sp.speciesId, mode);
                  return (
                    <button
                      key={sp.speciesId}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handleSelectPokemon(sp.speciesId);
                      }}
                      className="flex w-full items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5 text-left transition last:border-b-0 hover:bg-blue-50/60 dark:border-slate-800 dark:hover:bg-slate-800"
                    >
                      <div className="flex items-center gap-3">
                        <PokemonArtwork
                          speciesId={sp.speciesId}
                          speciesName={sp.speciesName}
                          dex={sp.dex}
                          spriteMap={dataset.spriteMap}
                          size="xs"
                        />
                        <div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {sp.speciesName}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1">
                            {cleanTypes(sp.types).map((t) => (
                              <TypeBadge key={t} type={t} size="xs" />
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs">
                        {entry ? (
                          <span className="font-bold text-blue-600 dark:text-blue-400">
                            #{rank} · {entry.score.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-slate-400">#{sp.dex}</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Visual Quick-Browse Grid */}
        {showVisualPicker && (
          <div className="relative z-0 mt-5">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-300">
                Top {mode === 'ultra' ? 'Ultra League' : mode === 'master' ? 'Master League' : 'Great League'} Picks (Click to Add)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {META_PRESET_TEAMS.filter((p) => p.mode !== 'raid')
                  .slice(0, 3)
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onLoadPreset(p)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:border-blue-400 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Load {p.name.split('(')[0].trim()}
                    </button>
                  ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {visualBrowsePicks.map(({ species, rank, score }) => {
                const disabled = !replaceTargetId && slots.length >= maxSlots;
                return (
                  <button
                    key={species.speciesId}
                    disabled={disabled}
                    onClick={() => handleSelectPokemon(species.speciesId)}
                    className="group flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/60 p-3 text-center transition hover:border-blue-400 hover:bg-white hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-blue-500"
                  >
                    <div className="flex w-full justify-between font-mono text-[10px] text-slate-400">
                      <span className="font-bold text-blue-600 dark:text-blue-400">#{rank}</span>
                      <span>{score.toFixed(0)}</span>
                    </div>
                    <PokemonArtwork
                      speciesId={species.speciesId}
                      speciesName={species.speciesName}
                      dex={species.dex}
                      spriteMap={dataset.spriteMap}
                      size="md"
                      pedestal
                      className="my-1.5 group-hover:scale-105 transition-transform"
                    />
                    <span className="line-clamp-1 text-xs font-bold text-slate-800 dark:text-slate-200">
                      {species.speciesName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
