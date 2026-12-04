import React, { useEffect, useState } from 'react';
import { getArtworkUrl, getFallbackArtworkUrl } from '../data/dataStore';
import { ShadowState } from '../types/pokemon';
import { Flame, Sparkles } from 'lucide-react';

// In-memory cache of artwork URLs that needed fallback to avoid re-fetching dead alternate form URLs
const failedUrlCache = new Set<string>();

interface PokemonArtworkProps {
  speciesId: string;
  speciesName: string;
  dex: number;
  spriteMap: Record<string, number>;
  shadowState?: ShadowState;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  pedestal?: boolean;
  className?: string;
}

export const PokemonArtwork: React.FC<PokemonArtworkProps> = ({
  speciesId,
  speciesName,
  dex,
  spriteMap,
  shadowState,
  size = 'md',
  pedestal = false,
  className = '',
}) => {
  const primarySrc = getArtworkUrl(speciesId, dex, spriteMap);
  const fallbackSrc = getFallbackArtworkUrl(dex);

  const [useFallback, setUseFallback] = useState(() => failedUrlCache.has(primarySrc));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setUseFallback(failedUrlCache.has(primarySrc));
    setFailed(false);
  }, [primarySrc]);

  const isShadow = shadowState === 'shadow' || speciesId.endsWith('_shadow');
  const isPurified = shadowState === 'purified';

  const sizeCls =
    size === 'xs'
      ? 'h-10 w-10'
      : size === 'sm'
      ? 'h-14 w-14'
      : size === 'lg'
      ? 'h-24 w-24'
      : size === 'xl'
      ? 'h-32 w-32'
      : size === '2xl'
      ? 'h-40 w-40'
      : 'h-18 w-18';

  const src = useFallback ? fallbackSrc : primarySrc;

  return (
    <div
      className={`relative inline-flex shrink-0 aspect-square items-center justify-center rounded-2xl ${
        pedestal ? 'art-pedestal p-1.5' : ''
      } ${sizeCls} ${className}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={speciesName}
          loading="lazy"
          decoding="async"
          onError={() => {
            if (!useFallback && primarySrc !== fallbackSrc) {
              failedUrlCache.add(primarySrc);
              setUseFallback(true);
            } else {
              setFailed(true);
            }
          }}
          className={`h-full w-full object-contain select-none transition-transform duration-200 ${
            isShadow ? 'shadow-aura' : isPurified ? 'purified-aura' : ''
          }`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          #{dex}
        </div>
      )}

      {isShadow && (
        <span
          title="Shadow Pokémon (+20% Attack, -16.7% Defense)"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-purple-300 bg-purple-600 text-white shadow-sm dark:border-purple-400 dark:bg-purple-900"
        >
          <Flame className="h-3 w-3" />
        </span>
      )}

      {isPurified && !isShadow && (
        <span
          title="Purified Pokémon"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow-sm dark:border-slate-500 dark:bg-slate-700 dark:text-slate-100"
        >
          <Sparkles className="h-3 w-3" />
        </span>
      )}
    </div>
  );
};
