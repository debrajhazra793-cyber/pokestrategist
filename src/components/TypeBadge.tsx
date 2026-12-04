import React from 'react';
import { BattleMode, PokemonType, TMAvailability } from '../types/pokemon';
import { capitalizeType, TYPE_COLORS } from '../engine/typeChart';
import { Sparkles, ShieldAlert, Lock, Flame, Disc } from 'lucide-react';

const LIGHT_DARK_TYPE_CLASSES: Record<PokemonType, string> = {
  normal: 'bg-stone-100 text-stone-700 border-stone-300 dark:bg-stone-500/20 dark:text-stone-200 dark:border-stone-500/40',
  fire: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/20 dark:text-orange-200 dark:border-orange-500/40',
  water: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/40',
  electric: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-yellow-500/20 dark:text-yellow-200 dark:border-yellow-500/40',
  grass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/40',
  ice: 'bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-500/40',
  fighting: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-600/25 dark:text-red-200 dark:border-red-500/40',
  poison: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/20 dark:text-purple-200 dark:border-purple-500/40',
  ground: 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-600/25 dark:text-amber-200 dark:border-amber-500/40',
  flying: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-500/40',
  psychic: 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-500/20 dark:text-pink-200 dark:border-pink-500/40',
  bug: 'bg-lime-50 text-lime-800 border-lime-300 dark:bg-lime-500/20 dark:text-lime-200 dark:border-lime-500/40',
  rock: 'bg-yellow-50 text-yellow-900 border-yellow-300 dark:bg-yellow-700/25 dark:text-amber-100 dark:border-yellow-600/40',
  ghost: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-600/25 dark:text-violet-200 dark:border-violet-500/40',
  dragon: 'bg-indigo-50 text-indigo-800 border-indigo-300 dark:bg-indigo-600/25 dark:text-indigo-200 dark:border-indigo-500/40',
  dark: 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-700/60 dark:text-slate-200 dark:border-slate-500/40',
  steel: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-400/20 dark:text-slate-200 dark:border-slate-400/40',
  fairy: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/40',
};

export const TypeBadge: React.FC<{
  type: PokemonType;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}> = ({ type, size = 'sm', className = '' }) => {
  const hex = TYPE_COLORS[type]?.hex ?? '#94a3b8';
  const cls = LIGHT_DARK_TYPE_CLASSES[type] ?? LIGHT_DARK_TYPE_CLASSES.normal;
  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px]'
      : size === 'md'
      ? 'px-3 py-1 text-xs'
      : 'px-2 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold tracking-wide ${cls} ${sizeClass} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: hex }} />
      {capitalizeType(type)}
    </span>
  );
};

export const TMBadge: React.FC<{ tmType: TMAvailability; compact?: boolean }> = ({
  tmType,
  compact = false,
}) => {
  if (tmType === 'Elite Fast TM' || tmType === 'Elite Charged TM') {
    return (
      <span
        title={`${tmType} or Community Day / Special Event required`}
        className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200"
      >
        <Sparkles className="h-3 w-3 text-amber-600 dark:text-amber-400" />
        {compact ? 'Elite TM' : tmType}
      </span>
    );
  }
  if (tmType === 'True Legacy (Unobtainable via TM)') {
    return (
      <span
        title="Legacy move not currently obtainable via TM"
        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200"
      >
        <Lock className="h-3 w-3 text-rose-600 dark:text-rose-400" />
        {compact ? 'Legacy' : tmType}
      </span>
    );
  }
  if (tmType === 'Purified Exclusive (Return)') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-slate-500/50 dark:bg-slate-700/50 dark:text-slate-100">
        <Sparkles className="h-3 w-3 text-slate-500 dark:text-slate-200" />
        {compact ? 'Purified' : tmType}
      </span>
    );
  }
  if (tmType === 'Shadow Exclusive (Frustration)') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700 dark:border-purple-500/40 dark:bg-purple-500/20 dark:text-purple-200">
        <Flame className="h-3 w-3 text-purple-600 dark:text-purple-400" />
        {compact ? 'Shadow Only' : tmType}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
      <Disc className="h-3 w-3 text-blue-600 dark:text-blue-400" />
      {compact ? (tmType.includes('Fast') ? 'Fast TM' : 'Charged TM') : tmType}
    </span>
  );
};

export const LeagueBadge: React.FC<{ mode: BattleMode }> = ({ mode }) => {
  const styles: Record<BattleMode, { label: string; cls: string }> = {
    great: {
      label: 'Great League · 1500 CP',
      cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/35',
    },
    ultra: {
      label: 'Ultra League · 2500 CP',
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/35',
    },
    master: {
      label: 'Master League · Unlimited',
      cls: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-400/35',
    },
    custom: {
      label: 'Custom Team',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/35',
    },
    raid: {
      label: 'Raid PvE Mode',
      cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/35',
    },
  };
  const item = styles[mode];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${item.cls}`}>
      {mode === 'raid' && <ShieldAlert className="h-3.5 w-3.5" />}
      {item.label}
    </span>
  );
};
