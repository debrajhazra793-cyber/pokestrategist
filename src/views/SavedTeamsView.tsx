import React, { useRef, useState } from 'react';
import { BattleMode, SavedTeam, TeamSlot } from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import { META_PRESET_TEAMS } from '../data/presets';
import { PokemonArtwork } from '../components/PokemonArtwork';
import { LeagueBadge } from '../components/TypeBadge';
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  Copy,
  Download,
  Edit3,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';

interface SavedTeamsViewProps {
  dataset: PokeDataset;
  savedTeams: SavedTeam[];
  activeSlots: TeamSlot[];
  activeMode: BattleMode;
  onSaveCurrent: (name: string) => void;
  onRenameTeam: (id: string, newName: string) => void;
  onDuplicateTeam: (id: string) => void;
  onLoadTeam: (team: SavedTeam, goToCheck?: boolean) => void;
  onDeleteTeam: (id: string) => void;
  onSendToCompare: (slots: TeamSlot[], side: 'A' | 'B') => void;
  onImportTeams: (teams: SavedTeam[]) => void;
  onLoadPreset: (presetId: string) => void;
}

export const SavedTeamsView: React.FC<SavedTeamsViewProps> = ({
  dataset,
  savedTeams,
  activeSlots,
  activeMode,
  onSaveCurrent,
  onRenameTeam,
  onDuplicateTeam,
  onLoadTeam,
  onDeleteTeam,
  onSendToCompare,
  onImportTeams,
  onLoadPreset,
}) => {
  const [teamName, setTeamName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    if (activeSlots.length === 0) return;
    const trimmed =
      teamName.trim() || `${activeMode.toUpperCase()} Team (${new Date().toLocaleDateString()})`;
    onSaveCurrent(trimmed);
    setTeamName('');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(savedTeams, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pokestrategist-teams-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error('Expected a JSON array of saved teams.');
        const valid = parsed.filter((t) => t && t.name && Array.isArray(t.slots));
        if (valid.length === 0) throw new Error('No valid teams found in JSON file.');
        onImportTeams(valid);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Failed to parse JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Save Active Team */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Bookmark className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Saved Teams
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Save, rename, duplicate, compare, and re-analyze your favorite squads anytime after
              balance updates. Stored locally in your browser.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              disabled={savedTeams.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-400 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Upload className="h-3.5 w-3.5" /> Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            placeholder="Name your active team (e.g., Great League Climb Core)..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-base text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:text-sm"
          />
          <button
            onClick={handleSave}
            disabled={activeSlots.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-blue-700 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Save Active Team ({activeSlots.length})
          </button>
        </div>

        {importError && <p className="mt-2 text-xs font-semibold text-rose-600">{importError}</p>}
      </div>

      {/* Saved Teams Grid */}
      <div>
        <h2 className="mb-3 text-base font-extrabold text-slate-900 dark:text-white">
          Your Saved Squads ({savedTeams.length})
        </h2>
        {savedTeams.length === 0 ? (
          <div className="surface-card rounded-3xl p-10 text-center">
            <Bookmark className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-300">
              No saved teams yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Save your active team above or load one of the curated meta presets below.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {savedTeams.map((team) => {
              const isEditing = editingId === team.id;
              return (
                <div key={team.id} className="surface-card rounded-3xl p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && editValue.trim()) {
                                onRenameTeam(team.id, editValue.trim());
                                setEditingId(null);
                              }
                            }}
                            autoFocus
                            className="w-full rounded-lg border border-blue-400 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-white"
                          />
                          <button
                            onClick={() => {
                              if (editValue.trim()) onRenameTeam(team.id, editValue.trim());
                              setEditingId(null);
                            }}
                            className="rounded-lg bg-blue-600 p-1.5 text-white"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <h3 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                            {team.name}
                          </h3>
                          <button
                            onClick={() => {
                              setEditingId(team.id);
                              setEditValue(team.name);
                            }}
                            title="Rename team"
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                      <div className="mt-1.5 flex items-center gap-2">
                        <LeagueBadge mode={team.mode} />
                        <span className="text-[11px] text-slate-400">
                          Updated {new Date(team.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onDuplicateTeam(team.id)}
                        title="Duplicate team"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onDeleteTeam(team.id)}
                        title="Delete team"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Artwork Roster */}
                  <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-2.5">
                    {team.slots.map((slot) => {
                      const sp = dataset.pokemonById.get(slot.speciesId);
                      if (!sp) return null;
                      return (
                        <div
                          key={slot.id}
                          className="flex flex-col items-center rounded-2xl border border-slate-100 bg-slate-50/70 p-2 text-center dark:border-slate-800 dark:bg-slate-900/60 sm:p-2.5"
                        >
                          <PokemonArtwork
                            speciesId={sp.speciesId}
                            speciesName={sp.speciesName}
                            dex={sp.dex}
                            spriteMap={dataset.spriteMap}
                            shadowState={slot.shadowState}
                            size="sm"
                            pedestal
                          />
                          <div className="mt-1 line-clamp-1 w-full text-[11px] font-bold text-slate-800 dark:text-slate-100 sm:text-xs">
                            {sp.speciesName}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() => onLoadTeam(team, true)}
                      className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 sm:w-auto sm:flex-1"
                    >
                      <FolderOpen className="h-3.5 w-3.5" /> Re-Analyze Team
                    </button>
                    <button
                      onClick={() => onSendToCompare(team.slots, 'A')}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:flex-none"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" /> Compare A
                    </button>
                    <button
                      onClick={() => onSendToCompare(team.slots, 'B')}
                      className="flex min-h-[40px] flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:flex-none"
                    >
                      Compare B
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Curated Starter Teams */}
      <div>
        <h2 className="mb-3 text-base font-extrabold text-slate-900 dark:text-white">
          Starter Meta Presets
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {META_PRESET_TEAMS.filter((p) => p.mode !== 'raid').map((preset) => (
            <div key={preset.id} className="surface-card rounded-3xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {preset.name}
                </h3>
                <LeagueBadge mode={preset.mode} />
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {preset.description}
              </p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {preset.speciesIds.map((id) => {
                    const sp = dataset.pokemonById.get(id);
                    if (!sp) return null;
                    return (
                      <PokemonArtwork
                        key={id}
                        speciesId={sp.speciesId}
                        speciesName={sp.speciesName}
                        dex={sp.dex}
                        spriteMap={dataset.spriteMap}
                        size="sm"
                        pedestal
                      />
                    );
                  })}
                </div>
                <button
                  onClick={() => onLoadPreset(preset.id)}
                  className="rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-700 hover:bg-blue-600 hover:text-white dark:bg-blue-500/15 dark:text-blue-300"
                >
                  Load & Check
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
