import { PokeDataset } from '../data/dataStore';
import { MoveData, PokemonSpecies, PokemonType, TeamSlot } from '../types/pokemon';
import { computePokemonStats } from './stats';
import { cleanTypes, getTypeEffectiveness } from './typeChart';
import { getMoveTMAvailability } from './moves';

export interface RaidBossPreset {
  speciesId: string;
  tier: '5-Star' | 'Mega' | 'Shadow 5-Star';
  bossHP: number;
  bossDef: number;
  bossAtk: number;
}

export const RAID_BOSS_PRESETS: RaidBossPreset[] = [
  { speciesId: 'mewtwo', tier: '5-Star', bossHP: 15000, bossDef: 182, bossAtk: 300 },
  { speciesId: 'rayquaza', tier: '5-Star', bossHP: 15000, bossDef: 170, bossAtk: 284 },
  { speciesId: 'kyogre', tier: '5-Star', bossHP: 15000, bossDef: 228, bossAtk: 270 },
  { speciesId: 'groudon', tier: '5-Star', bossHP: 15000, bossDef: 228, bossAtk: 270 },
  { speciesId: 'dialga', tier: '5-Star', bossHP: 15000, bossDef: 211, bossAtk: 275 },
  { speciesId: 'giratina_origin', tier: '5-Star', bossHP: 15000, bossDef: 187, bossAtk: 225 },
  { speciesId: 'reshiram', tier: '5-Star', bossHP: 15000, bossDef: 211, bossAtk: 275 },
  { speciesId: 'zekrom', tier: '5-Star', bossHP: 15000, bossDef: 211, bossAtk: 275 },
  { speciesId: 'tyranitar_mega', tier: 'Mega', bossHP: 9000, bossDef: 256, bossAtk: 309 },
  { speciesId: 'gengar_mega', tier: 'Mega', bossHP: 9000, bossDef: 216, bossAtk: 349 },
];

export interface RaidMemberResult {
  slotId: string;
  speciesId: string;
  speciesName: string;
  dex: number;
  types: PokemonType[];
  cp: number;
  effectiveAtk: number;
  dps: number;
  tdo: number;
  typeMultiplier: number;
  defensiveMultiplier: number;
  bestRaidFast: { move: MoveData; tmType: string };
  bestRaidCharged: { move: MoveData; tmType: string };
  grade: string;
  notes: string;
}

export interface RaidAnalysisResult {
  boss: PokemonSpecies;
  bossPreset: RaidBossPreset;
  bossTypes: PokemonType[];
  members: RaidMemberResult[];
  teamAvgDPS: number;
  estimatedSoloClearPct: number;
  recommendedTrainers: number;
  summary: string;
}

function estimatePvEMoveDPS(
  fast: MoveData,
  charged: MoveData,
  attacker: PokemonSpecies,
  effAtk: number,
  bossDef: number,
  bossTypes: PokemonType[]
): { dps: number; maxMult: number } {
  const atkTypes = cleanTypes(attacker.types);
  const fStab = atkTypes.includes(fast.type) ? 1.2 : 1.0;
  const cStab = atkTypes.includes(charged.type) ? 1.2 : 1.0;

  const fEff = getTypeEffectiveness(fast.type, bossTypes);
  const cEff = getTypeEffectiveness(charged.type, bossTypes);

  // PvE damage uses 0.5 * power * (Atk/Def) * STAB * Eff + 1 (no 1.3 PvP mult, different cooldown scaling)
  const fDmg = Math.floor(0.5 * fast.power * (effAtk / bossDef) * fStab * fEff) + 1;
  const cDmg = Math.floor(0.5 * charged.power * (effAtk / bossDef) * cStab * cEff) + 1;

  const fDur = Math.max(0.5, (fast.cooldown || 1000) / 1000);
  const cDur = Math.max(1.5, ((charged.cooldown || 2000) / 1000) + 1.5);
  const fEnergy = Math.max(4, fast.energyGain || 6);
  const cEnergy = Math.max(33, charged.energy || 50);

  const fastsPerCharge = Math.ceil(cEnergy / fEnergy);
  const cycleTime = fastsPerCharge * fDur + cDur;
  const cycleDamage = fastsPerCharge * fDmg + cDmg;
  const dps = Number((cycleDamage / cycleTime).toFixed(1));

  return { dps, maxMult: Math.max(fEff, cEff) };
}

export function analyzeRaidTeam(
  slots: TeamSlot[],
  bossId: string,
  dataset: PokeDataset
): RaidAnalysisResult | null {
  const bossPreset =
    RAID_BOSS_PRESETS.find((b) => b.speciesId === bossId) ?? RAID_BOSS_PRESETS[0];
  const boss = dataset.pokemonById.get(bossPreset.speciesId);
  if (!boss) return null;
  const bossTypes = cleanTypes(boss.types);

  const members: RaidMemberResult[] = [];

  for (const slot of slots) {
    const sp = dataset.pokemonById.get(slot.speciesId);
    if (!sp) continue;

    const stats = computePokemonStats(sp, 'raid', slot.ivs, slot.shadowState, slot.customCP);

    // Find best PvE Fast + Charged pair specifically against this Raid Boss (strictly PvE!)
    const fastPool = sp.fastMoves
      .map((id) => dataset.movesById.get(id))
      .filter((m): m is MoveData => Boolean(m));
    const chargedPool = sp.chargedMoves
      .map((id) => dataset.movesById.get(id))
      .filter((m): m is MoveData => Boolean(m && m.moveId !== 'FRUSTRATION'));

    let bestFast = fastPool[0];
    let bestCharged = chargedPool[0];
    let bestDps = -1;

    for (const f of fastPool) {
      for (const c of chargedPool) {
        const res = estimatePvEMoveDPS(f, c, sp, stats.effectiveAtk, bossPreset.bossDef, bossTypes);
        if (res.dps > bestDps) {
          bestDps = res.dps;
          bestFast = f;
          bestCharged = c;
        }
      }
    }

    // Evaluate user's equipped moveset
    const userFast = dataset.movesById.get(slot.fastMove) ?? bestFast;
    const userCh1 = dataset.movesById.get(slot.chargedMove1) ?? bestCharged;
    const userCh2 = slot.hasSecondMove ? dataset.movesById.get(slot.chargedMove2) : undefined;

    const r1 = estimatePvEMoveDPS(userFast, userCh1, sp, stats.effectiveAtk, bossPreset.bossDef, bossTypes);
    const r2 = userCh2
      ? estimatePvEMoveDPS(userFast, userCh2, sp, stats.effectiveAtk, bossPreset.bossDef, bossTypes)
      : { dps: 0, maxMult: 1 };

    const active = r1.dps >= r2.dps ? r1 : r2;
    const defMult = Math.max(...bossTypes.map((bt) => getTypeEffectiveness(bt, cleanTypes(sp.types))));
    const survivalSec = Math.max(8, Math.round((stats.hp * stats.effectiveDef) / (bossPreset.bossAtk * 11 * defMult)));
    const tdo = Math.round(active.dps * survivalSec);

    const grade =
      active.dps >= 26 ? 'S' : active.dps >= 21 ? 'A' : active.dps >= 16 ? 'B' : active.dps >= 12 ? 'C' : 'D';

    const notes =
      active.maxMult >= 2.5
        ? `Double super-effective (${active.maxMult.toFixed(2)}×) counter! Elite Raid DPS pick.`
        : active.maxMult > 1.05
        ? `Super-effective (${active.maxMult.toFixed(2)}×) damage against ${boss.speciesName}.`
        : `Lacks super-effective Raid moves against ${boss.speciesName}; consider a dedicated type counter.`;

    members.push({
      slotId: slot.id,
      speciesId: sp.speciesId,
      speciesName: sp.speciesName,
      dex: sp.dex,
      types: cleanTypes(sp.types),
      cp: stats.cp,
      effectiveAtk: stats.effectiveAtk,
      dps: active.dps,
      tdo,
      typeMultiplier: active.maxMult,
      defensiveMultiplier: defMult,
      bestRaidFast: {
        move: bestFast,
        tmType: getMoveTMAvailability(sp, bestFast.moveId, 'fast').tmType,
      },
      bestRaidCharged: {
        move: bestCharged,
        tmType: getMoveTMAvailability(sp, bestCharged.moveId, 'charged').tmType,
      },
      grade,
      notes,
    });
  }

  const teamAvgDPS =
    members.length > 0
      ? Number((members.reduce((a, m) => a + m.dps, 0) / members.length).toFixed(1))
      : 0;

  // 300s Raid timer
  const soloDmg = teamAvgDPS * 270; // accounting for relobby/dodging
  const estimatedSoloClearPct = Math.min(100, Math.round((soloDmg / bossPreset.bossHP) * 100));
  const recommendedTrainers = Math.max(
    1,
    Math.ceil(bossPreset.bossHP / Math.max(1, teamAvgDPS * 255))
  );

  const summary =
    members.length === 0
      ? 'Add Pokémon to evaluate Raid PvE performance.'
      : `Average Raid DPS of ${teamAvgDPS} against ${boss.speciesName} (${bossPreset.tier}). Estimated ${recommendedTrainers} trainer${
          recommendedTrainers === 1 ? '' : 's'
        } of similar strength needed to clear within the 300s timer.`;

  return {
    boss,
    bossPreset,
    bossTypes,
    members,
    teamAvgDPS,
    estimatedSoloClearPct,
    recommendedTrainers,
    summary,
  };
}
