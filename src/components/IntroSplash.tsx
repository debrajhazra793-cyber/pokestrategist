import React, { useEffect, useState } from 'react';
import { DDLogo } from './DDLogo';

interface IntroSplashProps {
  /** Called once the splash fade-out completes and overlay unmounts */
  onComplete: () => void;
}

/**
 * Minimal, studio-grade initial splash screen for Debraj Develops (DD).
 * Displays ONLY the overlapping white DD monogram on an elegant deep dark-blue canvas.
 * Total duration: ~2.55s (or ~1.2s with prefers-reduced-motion), with guaranteed non-blocking unmount.
 */
export const IntroSplash: React.FC<IntroSplashProps> = ({ onComplete }) => {
  const [fadingOut, setFadingOut] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const isReduced = Boolean(mq?.matches);
    setReducedMotion(isReduced);

    // Stage timings (ms):
    // Normal: 0-1950ms animated reveal + hold, 1950-2550ms smooth fade out (~2.55s total)
    // Reduced motion: 0-850ms static hold, 850-1150ms gentle fade out (~1.15s total)
    const fadeStartMs = isReduced ? 850 : 1950;
    const unmountMs = isReduced ? 1200 : 2580;
    const failsafeMs = 3400;

    let completed = false;
    const finish = () => {
      if (completed) return;
      completed = true;
      onComplete();
    };

    const fadeTimer = window.setTimeout(() => setFadingOut(true), fadeStartMs);
    const doneTimer = window.setTimeout(finish, unmountMs);
    const failsafeTimer = window.setTimeout(finish, failsafeMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(failsafeTimer);
    };
  }, [onComplete]);

  return (
    <div
      aria-hidden={fadingOut}
      className={`fixed inset-0 z-[100] flex items-center justify-center transition-opacity ease-out ${
        reducedMotion ? 'duration-300' : 'duration-600'
      } ${fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      style={{
        background:
          'radial-gradient(circle at 50% 48%, #0E172A 0%, #070B14 68%, #04070D 100%)',
      }}
    >
      <div className="dd-logo-stage">
        <DDLogo
          animated
          reducedMotion={reducedMotion}
          color="#FFFFFF"
          knockoutColor="#090F1D"
          className="h-28 w-28 sm:h-36 sm:w-36 md:h-40 md:w-40 drop-shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
        />
      </div>
    </div>
  );
};
