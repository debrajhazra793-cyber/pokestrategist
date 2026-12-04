import React, { useState } from 'react';
import { AppSettings } from '../types/pokemon';
import { PokeDataset } from '../data/dataStore';
import {
  CheckCircle2,
  Database,
  Info,
  Moon,
  RefreshCw,
  Settings,
  Shield,
  Sun,
} from 'lucide-react';

interface SettingsViewProps {
  dataset: PokeDataset;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onSyncLiveData: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  dataset,
  settings,
  onUpdateSettings,
  onSyncLiveData,
}) => {
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    try {
      await onSyncLiveData();
      setSyncMessage('Successfully synchronized live PvPoke Game Master & battle rankings.');
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Live fetch failed — retaining current bundled snapshot.'
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="surface-card rounded-3xl p-6">
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Settings & Data
          </h1>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Customize appearance, battle preferences, and synchronize live PvPoke Pokémon GO Game
          Master & meta ranking data.
        </p>
      </div>

      {/* Appearance & Battle Preferences */}
      <div className="surface-card rounded-3xl p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
          <Shield className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          Appearance & Analysis Preferences
        </h2>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Light / Dark Theme */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Theme Mode
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Clean Light theme is the primary design, with optional Dark mode for night play.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                  settings.theme === 'light'
                    ? 'border-blue-500 bg-white text-blue-700 shadow-2xs'
                    : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Sun className="h-3.5 w-3.5" /> Light Mode
              </button>
              <button
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                  settings.theme === 'dark'
                    ? 'border-blue-500 bg-slate-900 text-blue-400 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Moon className="h-3.5 w-3.5" /> Dark Mode
              </button>
            </div>
          </div>

          {/* Custom CP Cap */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <label className="text-sm font-bold text-slate-900 dark:text-white">
              Custom League CP Cap
            </label>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Applies when testing Limited / Little / Special Cup formats in Build Your Team.
            </p>
            <div className="mt-3 flex items-center gap-2">
              {[500, 1500, 2500].map((cap) => (
                <button
                  key={cap}
                  onClick={() => onUpdateSettings({ ...settings, customCPCap: cap })}
                  className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-bold ${
                    settings.customCPCap === cap
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cap}
                </button>
              ))}
              <input
                type="number"
                min={100}
                max={10000}
                value={settings.customCPCap}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    customCPCap: Math.max(100, Math.min(10000, Number(e.target.value) || 1500)),
                  })
                }
                className="w-24 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Budget / Non-Elite Moveset Preference */}
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Prefer Budget Movesets (Avoid Elite TMs)
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                When enabled, recommendations prioritize Regular TM movesets first. Elite TM moves
                are always clearly labeled.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.preferBudgetMovesets}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  preferBudgetMovesets: e.target.checked,
                })
              }
              className="h-4 w-4 accent-blue-600"
            />
          </label>

          {/* Shadow toggle */}
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Include Shadow Pokémon in Suggestions
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Authentic Shadow modifiers (+20% Attack / -20% Defense) calculated live.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.includeShadowSuggestions}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  includeShadowSuggestions: e.target.checked,
                })
              }
              className="h-4 w-4 accent-blue-600"
            />
          </label>
        </div>
      </div>

      {/* Dataset Status & Live Sync */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Database className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Pokémon Universe & PvPoke Dataset
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Source: PvPoke Official Game Master & Rankings · Last synced:{' '}
              <span className="font-mono">
                {new Date(dataset.metadata.syncedAt).toLocaleString()}
              </span>
            </p>
          </div>

          <button
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing Live Data...' : 'Sync Latest PvPoke Data'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Total Forms', val: dataset.pokemon.length },
            { label: 'Unique Species', val: dataset.metadata.counts.uniqueSpecies ?? 1025 },
            { label: 'GO-Available', val: dataset.goReleasedPokemon.length },
            { label: 'Authentic Moves', val: dataset.moves.length },
            { label: 'Ranked GL Entries', val: dataset.rankings.great.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-center dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="font-mono text-lg font-extrabold text-slate-900 dark:text-white">
                {stat.val}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">{stat.label}</div>
            </div>
          ))}
        </div>

        {syncMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {syncMessage}
          </div>
        )}
        {syncError && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            {syncError}
          </div>
        )}
      </div>

      {/* Methodology & Authenticity Notice */}
      <div className="surface-card rounded-3xl p-6 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
          <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          Authentic Pokémon GO Mechanics & Separation Notice
        </h3>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Exact Pokémon GO Type Chart:</strong> 1.6× Super Effective, 2.56× Double Super
            Effective, 0.625× Resistance, 0.390625× Double Resistance (Immunity equivalent), and
            0.244140625× Triple Resistance.
          </li>
          <li>
            <strong>PvP vs PvE Strictly Separated:</strong> All team rankings, verdicts, and move
            scores in Great, Ultra, and Master League use PvP turn-based combat mechanics. Raid/PvE
            ratings in Moveset Explorer are labeled separately and never blended into PvP verdicts.
          </li>
          <li>
            <strong>No Matchmaking Guarantees:</strong> Matchups evaluate real performance against
            ranked league meta pools and user-selected opponents — never claiming to predict
            Niantic’s matchmaking algorithm.
          </li>
        </ul>
      </div>
    </div>
  );
};
