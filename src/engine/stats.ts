import { BattleMode, ComputedStats, PokemonSpecies, ShadowState } from '../types/pokemon';

/**
 * Official Pokémon GO CP Multipliers (Level 1.0 to Level 51.0 in 0.5-level steps)
 * Index i corresponds to Level = 1 + i * 0.5
 */
export const CPM_TABLE: number[] = [
  0.094, 0.1351374318, 0.16639787, 0.192650919, 0.21573247, 0.2365726613,
  0.25572005, 0.2735303812, 0.29024988, 0.3060573775, 0.3210876, 0.3354450362,
  0.34921268, 0.3624577511, 0.3752356, 0.387592416, 0.39956728, 0.4111935514,
  0.4225, 0.4329264091, 0.44310755, 0.4530599591, 0.4627984, 0.472336093,
  0.48168495, 0.4908558003, 0.49985844, 0.508701765, 0.51739395, 0.5259425113,
  0.5343543, 0.5426357375, 0.5507927, 0.5588305862, 0.5667545, 0.5745691333,
  0.5822789, 0.5898879072, 0.5974, 0.6048236651, 0.6121573, 0.6194041216,
  0.6265671, 0.6336491432, 0.64065295, 0.6475809666, 0.65443563, 0.6612192524,
  0.667934, 0.6745818959, 0.6811649, 0.6876849038, 0.69414365, 0.70054287,
  0.7068842, 0.7131691091, 0.7193991, 0.7255756136, 0.7317, 0.7347410093,
  0.7377695, 0.7407855938, 0.74378943, 0.7467812109, 0.74976104, 0.7527290867,
  0.7556855, 0.7586303683, 0.76156384, 0.7644860647, 0.76739717, 0.7702972656,
  0.7731865, 0.7760649616, 0.77893275, 0.7817900548, 0.784637, 0.7874736075,
  0.7903, 0.792803968, 0.79530001, 0.797800015, 0.8003, 0.802799995,
  0.8053, 0.8078, 0.81029999, 0.812799985, 0.81529999, 0.81779999,
  0.82029999, 0.82279999, 0.82529999, 0.82779999, 0.83029999, 0.83279999,
  0.83529999, 0.83779999, 0.84029999, 0.84279999, 0.84529999,
];

export function getCPM(level: number): number {
  const clamped = Math.max(1, Math.min(51, Math.round(level * 2) / 2));
  const idx = Math.round((clamped - 1) * 2);
  return CPM_TABLE[idx] ?? CPM_TABLE[CPM_TABLE.length - 1];
}

export function calculateCP(
  baseAtk: number,
  baseDef: number,
  baseHp: number,
  atkIV: number,
  defIV: number,
  hpIV: number,
  level: number
): number {
  const cpm = getCPM(level);
  const atk = baseAtk + atkIV;
  const def = baseDef + defIV;
  const hp = baseHp + hpIV;
  const cp = Math.floor((atk * Math.sqrt(def) * Math.sqrt(hp) * cpm * cpm) / 10);
  return Math.max(10, cp);
}

export function getMaxCP(species: PokemonSpecies, level = 50): number {
  return calculateCP(
    species.baseStats.atk,
    species.baseStats.def,
    species.baseStats.hp,
    15,
    15,
    15,
    level
  );
}

export function getLeagueCPCap(mode: BattleMode, customCap?: number): number {
  if (mode === 'great') return 1500;
  if (mode === 'ultra') return 2500;
  if (mode === 'custom' && customCap && customCap > 0) return customCap;
  return 10000; // Master / Raid / Uncapped
}

export function getDefaultIVsForMode(
  species: PokemonSpecies,
  mode: BattleMode
): { level: number; atk: number; def: number; hp: number } {
  if (mode === 'great' && species.defaultIVs?.cp1500) {
    const [level, atk, def, hp] = species.defaultIVs.cp1500;
    return { level, atk, def, hp };
  }
  if (mode === 'ultra' && species.defaultIVs?.cp2500) {
    const [level, atk, def, hp] = species.defaultIVs.cp2500;
    return { level, atk, def, hp };
  }
  return { level: 50, atk: 15, def: 15, hp: 15 };
}

/**
 * Finds the highest level (1 to 50) at or below targetCP, or closest to user's customCP.
 */
export function solveLevelForCP(
  species: PokemonSpecies,
  ivs: { atk: number; def: number; hp: number },
  targetCP: number,
  matchExactCustom = false
): number {
  if (targetCP >= 10000) return 50;

  let bestLevel = 1;
  let bestDiff = Infinity;

  for (let lvl = 1; lvl <= 50; lvl += 0.5) {
    const cp = calculateCP(
      species.baseStats.atk,
      species.baseStats.def,
      species.baseStats.hp,
      ivs.atk,
      ivs.def,
      ivs.hp,
      lvl
    );
    if (matchExactCustom) {
      const diff = Math.abs(cp - targetCP);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestLevel = lvl;
      }
    } else {
      if (cp <= targetCP) {
        bestLevel = lvl;
      } else {
        break;
      }
    }
  }
  return bestLevel;
}

export function computePokemonStats(
  species: PokemonSpecies,
  mode: BattleMode,
  ivs: { atk: number; def: number; hp: number },
  shadowState: ShadowState = 'normal',
  customCP?: number | null,
  customCap?: number
): ComputedStats {
  const cap = getLeagueCPCap(mode, customCap);
  const useCustom = typeof customCP === 'number' && customCP >= 10;
  const level = useCustom
    ? solveLevelForCP(species, ivs, customCP, true)
    : solveLevelForCP(species, ivs, cap, false);

  const cpm = getCPM(level);
  const atk = (species.baseStats.atk + ivs.atk) * cpm;
  const def = (species.baseStats.def + ivs.def) * cpm;
  const hp = Math.max(10, Math.floor((species.baseStats.hp + ivs.hp) * cpm));

  // Shadow Pokémon in Pokémon GO deal +20% damage and take +20% damage (equivalent to Def / 1.2)
  const isShadow = shadowState === 'shadow' || species.speciesId.endsWith('_shadow');
  const effectiveAtk = isShadow ? atk * 1.2 : atk;
  const effectiveDef = isShadow ? def / 1.2 : def;

  const cp = useCustom
    ? customCP
    : calculateCP(
        species.baseStats.atk,
        species.baseStats.def,
        species.baseStats.hp,
        ivs.atk,
        ivs.def,
        ivs.hp,
        level
      );

  const statProduct = Math.round((atk * def * hp) / 1000);

  return {
    level,
    cp,
    atk: Number(atk.toFixed(1)),
    def: Number(def.toFixed(1)),
    hp,
    effectiveAtk: Number(effectiveAtk.toFixed(1)),
    effectiveDef: Number(effectiveDef.toFixed(1)),
    statProduct,
    maxCP40: getMaxCP(species, 40),
    maxCP50: getMaxCP(species, 50),
  };
}
