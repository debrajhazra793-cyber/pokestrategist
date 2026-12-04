import React from 'react';

/**
 * Custom architectural capital "D" vector path (64 × 76 local bounding box).
 * Crafted with balanced thick vertical stem, refined micro-flared terminals,
 * and an optically weighted outer curve for high legibility at every size.
 */
export const DD_LETTER_PATH =
  'M 0,0 L 30,0 C 51,0 64,14.5 64,38 C 64,61.5 51,76 30,76 L 0,76 L 0,68.5 L 7.5,67 L 7.5,9 L 0,7.5 Z ' +
  'M 19.5,11.5 L 19.5,64.5 L 28.5,64.5 C 43,64.5 51,54.5 51,38 C 51,21.5 43,11.5 28.5,11.5 Z';

export interface DDLogoProps {
  /** Pixel width & height (or use Tailwind className for responsive sizing) */
  size?: number;
  /** Primary fill color for both capital D letterforms */
  color?: string;
  /** Surface color used for subtle interlocking knockout separation where the second D overlaps the first */
  knockoutColor?: string;
  /** Enables the staged two-letter studio entrance animation */
  animated?: boolean;
  /** Respects prefers-reduced-motion when animated */
  reducedMotion?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Reusable vector monogram for Debraj Develops (DD).
 * Two overlapping custom-drawn capital letter Ds — second D shifted bottom-right.
 * Used identically across the Intro Splash, Header, Loading Screen, and Favicon.
 */
export const DDLogo: React.FC<DDLogoProps> = ({
  size,
  color = '#FFFFFF',
  knockoutColor = '#080D1A',
  animated = false,
  reducedMotion = false,
  className = '',
  ariaLabel = 'DD Monogram',
}) => {
  const firstClass = animated && !reducedMotion ? 'dd-first-d' : undefined;
  const secondClass = animated && !reducedMotion ? 'dd-second-d' : undefined;

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
      className={className}
    >
      {/* First D: upper-left primary anchor */}
      <g transform="translate(13, 10)">
        <g className={firstClass}>
          <path d={DD_LETTER_PATH} fill={color} fillRule="evenodd" clipRule="evenodd" />
        </g>
      </g>

      {/* Second D: shifted bottom-right, overlapping the first D with crisp interlocking separation */}
      <g transform="translate(43, 34)">
        <g className={secondClass}>
          <path
            d={DD_LETTER_PATH}
            fill={color}
            fillRule="evenodd"
            clipRule="evenodd"
            stroke={knockoutColor}
            strokeWidth={4}
            strokeLinejoin="round"
            paintOrder="stroke fill"
          />
        </g>
      </g>
    </svg>
  );
};
