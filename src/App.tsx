import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  BattleMode,
  LeagueId,
  PokemonSpecies,
  SavedTeam,
  ShieldScenario,
  TeamImprovementSuggestion,
  TeamSlot,
} from './types/pokemon';
import { loadBundledDataset, PokeDataset, syncLiveFromPvPoke } from './data/dataStore';
import {
  createTeamSlotFromSpecies,
  DEFAULT_SETTINGS,
  loadActiveTeam,
  loadRecentlyViewed,
  loadSavedTeams,
  loadSettings,
  META_PRESET_TEAMS,
  persistActiveTeam,
  persistRecentlyViewed,
  persistSavedTeams,
  persistSettings,
  PresetTeamDef,
} from './data/presets';
import { analyzeTeam } from './engine/analyzer';
import { HomeView } from './views/HomeView';
import { TeamBuilderView } from './views/TeamBuilderView';
import { CheckTeamView } from './views/CheckTeamView';
import { CompareTeamsView } from './views/CompareTeamsView';
import { PvpMetaView } from './views/PvpMetaView';
import { PokemonExplorerView } from './views/PokemonExplorerView';
import { BattleMatchupsView } from './views/BattleMatchupsView';
import { CountersView } from './views/CountersView';
import { MovesetExplorerView } from './views/MovesetExplorerView';
import { FindMyTeamView } from './views/FindMyTeamView';
import { SavedTeamsView } from './views/SavedTeamsView';
import { SettingsView } from './views/SettingsView';
import { PokemonDetailModal } from './components/PokemonDetailModal';
import { DDLogo } from './components/DDLogo';
import { IntroSplash } from './components/IntroSplash';
import {
  ArrowLeftRight,
  Bookmark,
  BookOpen,
  Compass,
  Crosshair,
  Hammer,
  Home,
  Loader2,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  Swords,
  Trophy,
  Wand2,
  X,
} from 'lucide-react';

type NavTab =
  | 'home'
  | 'builder'
  | 'check'
  | 'compare'
  | 'meta'
  | 'explorer'
  | 'matchups'
  | 'counters'
  | 'moves'
  | 'find'
  | 'saved'
  | 'settings';

const NAV_GROUPS: {
  title: string;
  items: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    title: 'Core Strategy',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'builder', label: 'Build Your Team', icon: Hammer },
      { id: 'check', label: 'Check Your Team', icon: ShieldCheck },
      { id: 'compare', label: 'Compare Teams', icon: ArrowLeftRight },
      { id: 'find', label: 'Find My Team', icon: Wand2 },
    ],
  },
  {
    title: 'Meta & Battle Tools',
    items: [
      { id: 'meta', label: 'PvP Meta', icon: Trophy },
      { id: 'matchups', label: 'Battle Matchups', icon: Swords },
      { id: 'counters', label: 'Counters & Weaknesses', icon: Crosshair },
    ],
  },
  {
    title: 'Encyclopedia & Library',
    items: [
      { id: 'explorer', label: 'Pokémon Explorer', icon: Compass },
      { id: 'moves', label: 'Moveset Explorer', icon: BookOpen },
      { id: 'saved', label: 'Saved Teams', icon: Bookmark },
      { id: 'settings', label: 'Settings & Data', icon: Settings },
    ],
  },
];

export const App: React.FC = () => {
  const [showIntro, setShowIntro] = useState(true);
  const handleIntroComplete = useCallback(() => setShowIntro(false), []);

  const [dataset, setDataset] = useState<PokeDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [mode, setMode] = useState<BattleMode>('great');
  const [slots, setSlots] = useState<TeamSlot[]>([]);
  const [shields, setShields] = useState<ShieldScenario>(1);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings() || DEFAULT_SETTINGS);
  const [savedTeams, setSavedTeams] = useState<SavedTeam[]>(() => loadSavedTeams());
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => loadRecentlyViewed());

  // Compare Teams state
  const [compareLeague, setCompareLeague] = useState<LeagueId>('great');
  const [teamASlots, setTeamASlots] = useState<TeamSlot[]>([]);
  const [teamBSlots, setTeamBSlots] = useState<TeamSlot[]>([]);

  // Counter Finder deep-link target
  const [counterTargetId, setCounterTargetId] = useState<string | null>(null);

  // Detail modal & Toast
  const [inspectedPokemon, setInspectedPokemon] = useState<PokemonSpecies | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3000);
  };

  // Sync light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    persistSettings(settings);
  }, [settings]);

  // Lock background scroll & support Escape key for mobile drawer
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  // Initial dataset & default team hydration
  useEffect(() => {
    let mounted = true;
    loadBundledDataset()
      .then((ds: PokeDataset) => {
        if (!mounted) return;
        setDataset(ds);

        const stored = loadActiveTeam();
        let initialSlots: TeamSlot[] = [];
        let initialMode: BattleMode = 'great';

        if (stored && stored.slots.length > 0) {
          initialMode = stored.mode === 'raid' ? 'great' : stored.mode;
          initialSlots = stored.slots.slice(0, 3);
        } else {
          const glPreset = META_PRESET_TEAMS[0];
          initialSlots = glPreset.speciesIds
            .map((id) => createTeamSlotFromSpecies(id, ds, 'great'))
            .filter((s): s is TeamSlot => Boolean(s));
        }
        setMode(initialMode);
        setSlots(initialSlots);

        // Initialize Compare Teams with Active Team vs a second real preset
        setTeamASlots(initialSlots.map((s) => ({ ...s, ivs: { ...s.ivs } })));
        const presetB = META_PRESET_TEAMS[1];
        const bSlots = presetB.speciesIds
          .map((id) => createTeamSlotFromSpecies(id, ds, 'great'))
          .filter((s): s is TeamSlot => Boolean(s));
        setTeamBSlots(bSlots);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load Pokémon GO data.');
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist active team
  useEffect(() => {
    if (dataset) {
      persistActiveTeam(mode, slots);
    }
  }, [mode, slots, dataset]);

  const leagueKey: LeagueId = mode === 'ultra' ? 'ultra' : mode === 'master' ? 'master' : 'great';

  const analysis = useMemo(() => {
    if (!dataset || slots.length === 0) return null;
    return analyzeTeam(slots, dataset, mode, shields, settings);
  }, [dataset, slots, mode, shields, settings]);

  const handleInspectPokemon = (sp: PokemonSpecies) => {
    setInspectedPokemon(sp);
    setRecentlyViewedIds((prev) => {
      const next = [sp.speciesId, ...prev.filter((id) => id !== sp.speciesId)].slice(0, 10);
      persistRecentlyViewed(next);
      return next;
    });
  };

  const handleModeChange = (nextMode: BattleMode) => {
    setMode(nextMode);
    if (!dataset) return;
    const nextLeague: LeagueId =
      nextMode === 'ultra' ? 'ultra' : nextMode === 'master' ? 'master' : 'great';
    setSlots((prev) =>
      prev.slice(0, 3).map((slot) => {
        const rebuilt = createTeamSlotFromSpecies(slot.speciesId, dataset, nextLeague);
        return rebuilt
          ? {
              ...rebuilt,
              id: slot.id,
              shadowState: slot.shadowState,
              assignedRole: slot.assignedRole ?? 'Auto',
            }
          : slot;
      })
    );
  };

  const handleAddSpeciesToTeam = (speciesId: string, preferredLeague?: LeagueId) => {
    if (!dataset) return;
    if (slots.length >= 3) {
      showToast('Your team already has 3 Pokémon. Remove one in Build Your Team first.');
      return;
    }
    const targetLeague = preferredLeague ?? leagueKey;
    const slot = createTeamSlotFromSpecies(speciesId, dataset, targetLeague);
    if (slot) {
      setSlots((prev) => [...prev, slot]);
      const name = dataset.pokemonById.get(speciesId)?.speciesName ?? speciesId;
      showToast(`Added ${name} to your team`);
    }
  };

  const handleApplyReplacement = (suggestion: TeamImprovementSuggestion) => {
    if (!dataset) return;
    const rebuilt = createTeamSlotFromSpecies(suggestion.suggestedSpeciesId, dataset, leagueKey);
    if (!rebuilt) return;
    setSlots((prev) => prev.map((s) => (s.id === suggestion.replaceSlotId ? rebuilt : s)));
    showToast(
      `Swapped ${dataset.pokemonById.get(suggestion.replacedSpeciesId)?.speciesName ?? suggestion.replacedSpeciesId} → ${dataset.pokemonById.get(suggestion.suggestedSpeciesId)?.speciesName ?? suggestion.suggestedSpeciesId}`
    );
  };

  const handleApplyMoveset = (slotId: string, fast: string, ch1: string, ch2: string) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.id === slotId
          ? {
              ...s,
              fastMove: fast,
              chargedMove1: ch1,
              chargedMove2: ch2,
              hasSecondMove: Boolean(ch2),
            }
          : s
      )
    );
    showToast('Applied recommended moveset');
  };

  const handleCompareSuggestion = (suggestion: TeamImprovementSuggestion) => {
    if (!dataset) return;
    const rebuilt = createTeamSlotFromSpecies(suggestion.suggestedSpeciesId, dataset, leagueKey);
    if (!rebuilt) return;
    setCompareLeague(leagueKey);
    setTeamASlots(slots.map((s) => ({ ...s, ivs: { ...s.ivs } })));
    setTeamBSlots(
      slots.map((s) =>
        s.id === suggestion.replaceSlotId ? rebuilt : { ...s, ivs: { ...s.ivs } }
      )
    );
    setActiveTab('compare');
    showToast('Loaded Current vs Suggested Team in Compare Teams');
  };

  const handleSaveCurrentTeam = (name: string) => {
    const now = Date.now();
    const newTeam: SavedTeam = {
      id: `team-${now}`,
      name,
      mode,
      slots: slots.map((s) => ({ ...s, ivs: { ...s.ivs } })),
      createdAt: now,
      updatedAt: now,
    };
    const next = [newTeam, ...savedTeams];
    setSavedTeams(next);
    persistSavedTeams(next);
    showToast(`Saved "${name}"`);
  };

  const handleRenameTeam = (id: string, newName: string) => {
    const next = savedTeams.map((t) =>
      t.id === id ? { ...t, name: newName, updatedAt: Date.now() } : t
    );
    setSavedTeams(next);
    persistSavedTeams(next);
    showToast(`Renamed team to "${newName}"`);
  };

  const handleDuplicateTeam = (id: string) => {
    const target = savedTeams.find((t) => t.id === id);
    if (!target) return;
    const now = Date.now();
    const copy: SavedTeam = {
      ...target,
      id: `team-${now}`,
      name: `${target.name} (Copy)`,
      slots: target.slots.map((s) => ({
        ...s,
        id: `${s.speciesId}-${Math.random().toString(36).slice(2, 7)}`,
        ivs: { ...s.ivs },
      })),
      createdAt: now,
      updatedAt: now,
    };
    const next = [copy, ...savedTeams];
    setSavedTeams(next);
    persistSavedTeams(next);
    showToast(`Duplicated "${target.name}"`);
  };

  const handleLoadSavedTeam = (team: SavedTeam, goToCheck = true) => {
    setMode(team.mode === 'raid' ? 'great' : team.mode);
    setSlots(team.slots.slice(0, 3).map((s) => ({ ...s, ivs: { ...s.ivs } })));
    setActiveTab(goToCheck ? 'check' : 'builder');
    showToast(`Loaded "${team.name}"`);
  };

  const handleDeleteSavedTeam = (id: string) => {
    const next = savedTeams.filter((t) => t.id !== id);
    setSavedTeams(next);
    persistSavedTeams(next);
    showToast('Deleted saved team');
  };

  const handleImportTeams = (incoming: SavedTeam[]) => {
    const next = [...incoming, ...savedTeams];
    setSavedTeams(next);
    persistSavedTeams(next);
    showToast(`Imported ${incoming.length} team(s)`);
  };

  const handleLoadPresetObj = (preset: PresetTeamDef) => {
    if (!dataset) return;
    const presetMode: BattleMode = preset.mode === 'raid' ? 'master' : preset.mode;
    const l: LeagueId =
      presetMode === 'ultra' ? 'ultra' : presetMode === 'master' ? 'master' : 'great';
    const built = preset.speciesIds
      .slice(0, 3)
      .map((id) => createTeamSlotFromSpecies(id, dataset, l))
      .filter((s): s is TeamSlot => Boolean(s));
    setMode(presetMode);
    setSlots(built);
    setActiveTab('check');
    showToast(`Loaded preset: ${preset.name}`);
  };

  const handleLoadPresetById = (presetId: string) => {
    const preset = META_PRESET_TEAMS.find((p) => p.id === presetId);
    if (preset) handleLoadPresetObj(preset);
  };

  const handleSyncLiveData = async () => {
    if (!dataset) return;
    const fresh = await syncLiveFromPvPoke(dataset.spriteMap);
    setDataset(fresh);
    showToast('Synced live PvPoke Game Master & rankings');
  };

  const renderBody = () => {
    if (loadError) {
      return (
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="surface-card max-w-md rounded-3xl p-6 text-center">
            <h1 className="text-lg font-extrabold text-rose-600">Dataset Load Error</h1>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{loadError}</p>
          </div>
        </div>
      );
    }

    if (!dataset) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#080D1A] p-2 shadow-sm ring-1 ring-slate-900/10 dark:ring-white/15">
            <DDLogo color="#FFFFFF" knockoutColor="#080D1A" className="h-full w-full" />
          </div>
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>Loading PokéStrategist...</span>
          </div>
          <p className="text-xs text-slate-500">
            Preparing all 1,025 Pokémon species, authentic Pokémon GO moves & live PvP rankings
          </p>
        </div>
      );
    }

    const toggleTheme = () => {
      setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }));
    };

    const navigate = (tab: NavTab) => {
      setActiveTab(tab);
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const openCountersFor = (speciesId: string) => {
      setCounterTargetId(speciesId);
      navigate('counters');
    };

    return (
      <div className="min-h-screen overflow-x-clip bg-[#f8fafc] text-slate-900 transition-colors dark:bg-[#0b1120] dark:text-slate-100">

      {/* Clean Minimalist Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
        {/* Mobile Top-Left Developer Identity Strip (< 640px) for zero crowding on compact phones */}
        <div className="flex items-center justify-between border-b border-slate-100/90 bg-slate-50/70 px-3.5 py-1.5 dark:border-slate-800/70 dark:bg-slate-900/50 sm:hidden">
          <div className="flex items-center gap-1.5 select-none" aria-label="Debraj Develops">
            <div className="flex h-4.5 w-4.5 items-center justify-center rounded bg-[#080D1A] p-0.5 ring-1 ring-slate-900/10 dark:ring-white/15">
              <DDLogo
                color="#FFFFFF"
                knockoutColor="#080D1A"
                className="h-full w-full"
                ariaLabel="Debraj Develops DD Logo"
              />
            </div>
            <span className="text-[10px] font-medium tracking-[0.04em] text-slate-500 dark:text-slate-400">
              Debraj Develops
            </span>
          </div>
          {analysis && (
            <button
              onClick={() => navigate('check')}
              className="flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              <span>{analysis.verdict}</span>
              <span className="font-mono text-blue-600 dark:text-blue-400">
                {analysis.overallScore}
              </span>
            </button>
          )}
        </div>

        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-3.5 sm:h-16 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            {/* Debraj Develops (DD) Subtle Developer Identity — Top Left on Tablet/Desktop */}
            <div
              className="hidden shrink-0 items-center gap-2 select-none sm:flex"
              aria-label="Debraj Develops"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#080D1A] p-0.5 ring-1 ring-slate-900/10 dark:ring-white/15">
                <DDLogo
                  color="#FFFFFF"
                  knockoutColor="#080D1A"
                  className="h-full w-full"
                  ariaLabel="Debraj Develops DD Logo"
                />
              </div>
              <span className="whitespace-nowrap text-[11px] font-medium tracking-[0.04em] text-slate-500 dark:text-slate-400">
                Debraj Develops
              </span>
            </div>

            <div className="hidden h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-800 sm:block" aria-hidden="true" />

            <button onClick={() => navigate('home')} className="flex min-w-0 items-center gap-2 text-left sm:gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Poké<span className="text-blue-600 dark:text-blue-400">Strategist</span>
                </div>
                <div className="hidden text-[10px] font-semibold text-slate-400 sm:block">
                  Pokémon GO Strategy Platform
                </div>
              </div>
            </button>
          </div>

          {/* Quick Top Action Pills on Desktop */}
          <div className="hidden items-center gap-1.5 md:flex">
            {(
              [
                ['home', 'Home'],
                ['builder', 'Build Team'],
                ['check', 'Check Team'],
                ['meta', 'PvP Meta'],
                ['explorer', 'Pokédex'],
              ] as [NavTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => navigate(id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  activeTab === id
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Right Utilities: Active Team Verdict Pill + Theme Switcher */}
          <div className="flex items-center gap-2">
            {analysis && (
              <button
                onClick={() => navigate('check')}
                className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:flex"
              >
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                <span>Team: {analysis.verdict}</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">
                  {analysis.overallScore}
                </span>
              </button>
            )}

            <button
              onClick={toggleTheme}
              aria-label={settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-amber-400 sm:h-9 sm:w-9"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout: Clean Slim Sidebar + Generously Spaced Content */}
      <div className="mx-auto flex max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-slate-200/70 bg-white/60 px-3.5 py-6 dark:border-slate-800/70 dark:bg-slate-950/40 lg:block">
          <nav className="sticky top-22 space-y-6">
            {NAV_GROUPS.map((group) => (
              <div key={group.title}>
                <div className="mb-1.5 px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => navigate(item.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${
                          active
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {item.id === 'saved' && savedTeams.length > 0 && (
                          <span
                            className={`ml-auto rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {savedTeams.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-72 overflow-y-auto bg-white p-4 shadow-2xl dark:bg-slate-950">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-base font-extrabold text-slate-900 dark:text-white">
                  Poké<span className="text-blue-600">Strategist</span>
                </span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-5">
                {NAV_GROUPS.map((group) => (
                  <div key={group.title}>
                    <div className="mb-1 px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {group.title}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => navigate(item.id)}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Content Canvas */}
        <main className="min-w-0 flex-1 px-3.5 py-5 pb-14 sm:px-6 sm:py-6 lg:px-8">
          {activeTab === 'home' && (
            <HomeView
              dataset={dataset}
              activeSlots={slots}
              savedTeams={savedTeams}
              recentlyViewedIds={recentlyViewedIds}
              onNavigate={(tab) => navigate(tab as NavTab)}
              onInspectPokemon={handleInspectPokemon}
              onLoadSavedTeam={(t) => handleLoadSavedTeam(t, true)}
              onOpenCounters={openCountersFor}
            />
          )}

          {activeTab === 'builder' && (
            <TeamBuilderView
              dataset={dataset}
              mode={mode}
              slots={slots}
              settings={settings}
              onModeChange={handleModeChange}
              onUpdateSettings={(partial) => setSettings((s) => ({ ...s, ...partial }))}
              onAddPokemon={(speciesId, replaceSlotId) => {
                const slot = createTeamSlotFromSpecies(
                  speciesId,
                  dataset,
                  leagueKey,
                  settings.preferBudgetMovesets
                );
                if (!slot) return;
                if (replaceSlotId) {
                  setSlots((prev) => prev.map((s) => (s.id === replaceSlotId ? slot : s)));
                  showToast(`Replaced with ${dataset.pokemonById.get(speciesId)?.speciesName}`);
                } else if (slots.length < 3) {
                  setSlots((prev) => [...prev, slot]);
                  showToast(`Added ${dataset.pokemonById.get(speciesId)?.speciesName}`);
                }
              }}
              onRemoveSlot={(slotId) => setSlots((prev) => prev.filter((s) => s.id !== slotId))}
              onMoveSlot={(slotId, direction) => {
                setSlots((prev) => {
                  const idx = prev.findIndex((s) => s.id === slotId);
                  if (idx < 0) return prev;
                  const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
                  if (targetIdx < 0 || targetIdx >= prev.length) return prev;
                  const copy = [...prev];
                  const [moved] = copy.splice(idx, 1);
                  copy.splice(targetIdx, 0, moved);
                  return copy;
                });
              }}
              onUpdateSlot={(slotId, updates) =>
                setSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, ...updates } : s)))
              }
              onClearTeam={() => {
                setSlots([]);
                showToast('Cleared active team');
              }}
              onSaveTeam={(name) => handleSaveCurrentTeam(name)}
              onLoadPreset={handleLoadPresetObj}
              onAnalyze={() => navigate('check')}
              onInspectPokemon={handleInspectPokemon}
            />
          )}

          {activeTab === 'check' && (
            <CheckTeamView
              dataset={dataset}
              mode={mode}
              slots={slots}
              shields={shields}
              analysis={analysis}
              onShieldsChange={setShields}
              onNavigateBuilder={() => navigate('builder')}
              onApplyReplacement={handleApplyReplacement}
              onApplyMoveset={handleApplyMoveset}
              onCompareSuggestion={handleCompareSuggestion}
              onInspectPokemon={handleInspectPokemon}
            />
          )}

          {activeTab === 'compare' && (
            <CompareTeamsView
              dataset={dataset}
              activeSlots={slots}
              savedTeams={savedTeams}
              teamASlots={teamASlots}
              teamBSlots={teamBSlots}
              league={compareLeague}
              shields={shields}
              settings={settings}
              onSetTeamA={setTeamASlots}
              onSetTeamB={setTeamBSlots}
              onLeagueChange={setCompareLeague}
              onShieldsChange={setShields}
              onInspectPokemon={handleInspectPokemon}
            />
          )}

          {activeTab === 'meta' && (
            <PvpMetaView
              dataset={dataset}
              canAddToTeam={slots.length < 3}
              onInspectPokemon={handleInspectPokemon}
              onAddToTeam={handleAddSpeciesToTeam}
            />
          )}

          {activeTab === 'explorer' && (
            <PokemonExplorerView
              dataset={dataset}
              canAddToTeam={slots.length < 3}
              onInspectPokemon={handleInspectPokemon}
              onAddToTeam={(id) => handleAddSpeciesToTeam(id)}
            />
          )}

          {activeTab === 'matchups' && (
            <BattleMatchupsView
              dataset={dataset}
              mode={mode}
              slots={slots}
              shields={shields}
              settings={settings}
              analysis={analysis}
              onShieldsChange={setShields}
              onInspectPokemon={handleInspectPokemon}
              onNavigateBuilder={() => navigate('builder')}
            />
          )}

          {activeTab === 'counters' && (
            <CountersView
              dataset={dataset}
              initialTargetId={counterTargetId}
              canAddToTeam={slots.length < 3}
              onInspectPokemon={handleInspectPokemon}
              onAddToTeam={handleAddSpeciesToTeam}
            />
          )}

          {activeTab === 'moves' && (
            <MovesetExplorerView
              dataset={dataset}
              onInspectPokemon={handleInspectPokemon}
            />
          )}

          {activeTab === 'find' && (
            <FindMyTeamView
              dataset={dataset}
              shields={shields}
              onLoadTeam={(generatedSlots, l) => {
                setMode(l);
                setSlots(generatedSlots);
                navigate('check');
                showToast('Loaded recommended team for full analysis');
              }}
              onInspectPokemon={handleInspectPokemon}
            />
          )}

          {activeTab === 'saved' && (
            <SavedTeamsView
              dataset={dataset}
              savedTeams={savedTeams}
              activeSlots={slots}
              activeMode={mode}
              onSaveCurrent={handleSaveCurrentTeam}
              onRenameTeam={handleRenameTeam}
              onDuplicateTeam={handleDuplicateTeam}
              onLoadTeam={handleLoadSavedTeam}
              onDeleteTeam={handleDeleteSavedTeam}
              onSendToCompare={(teamSlots, side) => {
                if (side === 'A')
                  setTeamASlots(teamSlots.map((s) => ({ ...s, ivs: { ...s.ivs } })));
                else setTeamBSlots(teamSlots.map((s) => ({ ...s, ivs: { ...s.ivs } })));
                navigate('compare');
                showToast(`Loaded team as Team ${side} in Compare Teams`);
              }}
              onImportTeams={handleImportTeams}
              onLoadPreset={handleLoadPresetById}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              dataset={dataset}
              settings={settings}
              onUpdateSettings={setSettings}
              onSyncLiveData={handleSyncLiveData}
            />
          )}
        </main>
      </div>

      {/* Pokémon Detailed Profile Modal */}
      {inspectedPokemon && (
        <PokemonDetailModal
          species={inspectedPokemon}
          dataset={dataset}
          canAddToTeam={slots.length < 3}
          onClose={() => setInspectedPokemon(null)}
          onAddToTeam={(id) => {
            handleAddSpeciesToTeam(id);
            setInspectedPokemon(null);
          }}
          onSelectSpecies={(sp) => handleInspectPokemon(sp)}
          onOpenCounters={(speciesId) => {
            setInspectedPokemon(null);
            openCountersFor(speciesId);
          }}
        />
      )}

      {/* Clean Toast Feedback */}
      {toast && (
        <div className="fixed bottom-4 left-4 right-4 z-50 animate-fade-in rounded-2xl border border-blue-200 bg-slate-900 px-4 py-3 text-center text-xs font-bold text-white shadow-xl dark:border-blue-500/40 dark:bg-blue-600 sm:bottom-5 sm:left-auto sm:right-5 sm:py-2.5 sm:text-left">
          {toast}
        </div>
      )}
    </div>
    );
  };

  return (
    <>
      {showIntro && <IntroSplash onComplete={handleIntroComplete} />}
      {renderBody()}
    </>
  );
};

export default App;
