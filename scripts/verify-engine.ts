import fs from 'node:fs';
import path from 'node:path';
import { buildDataset } from '../src/data/dataStore';
import { analyzeTeam, buildMetaFighter } from '../src/engine/analyzer';
import { simulatePvPBattle } from '../src/engine/battleSim';
import { getDefaultIVsForMode } from '../src/engine/stats';
import { getBestMovesetIds } from '../src/engine/moves';
import { AppSettings, BattleMode, TeamSlot } from '../src/types/pokemon';

const dataDir = path.resolve(process.cwd(), 'public/data');
const load = (f: string) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'));

const dataset = buildDataset(
  load('pokemon.json'),
  load('moves.json'),
  load('rankings-1500.json'),
  load('rankings-2500.json'),
  load('rankings-10000.json'),
  load('sprite-map.json'),
  load('metadata.json')
);

const defaultSettings: AppSettings = {
  defaultShields: 1,
  includeShadowSuggestions: true,
  preferBudgetMovesets: false,
  customCPCap: 1500,
};

function makeSlot(speciesId: string, mode: BattleMode, idx: number): TeamSlot {
  const sp = dataset.pokemonById.get(speciesId);
  if (!sp) throw new Error(`Missing species: ${speciesId}`);
  const iv = getDefaultIVsForMode(sp, mode);
  const rank =
    mode === 'great'
      ? dataset.rankingsById.great.get(speciesId)
      : mode === 'ultra'
      ? dataset.rankingsById.ultra.get(speciesId)
      : dataset.rankingsById.master.get(speciesId);
  const [f, c1, c2] = getBestMovesetIds(sp, dataset.movesById, rank);
  return {
    id: `slot-${idx}`,
    speciesId,
    shadowState: speciesId.endsWith('_shadow') ? 'shadow' : 'normal',
    ivs: { atk: iv.atk, def: iv.def, hp: iv.hp },
    fastMove: f,
    chargedMove1: c1,
    chargedMove2: c2,
    hasSecondMove: Boolean(c2),
  };
}

console.log('=== 1. VERIFYING KNOWN 1v1 GREAT LEAGUE MATCHUPS ===');
const pairs: [string, string, string][] = [
  ['swampert', 'azumarill', 'Close / Azumarill or Swampert depending on bait'],
  ['stunfisk_galarian', 'altaria', 'Galarian Stunfisk should strongly beat Altaria'],
  ['venusaur', 'swampert', 'Venusaur should crush Swampert (2.56x Grass)'],
  ['skarmory', 'venusaur', 'Skarmory should strongly beat Venusaur'],
  ['azumarill', 'altaria', 'Azumarill (Ice Beam / Play Rough) should beat Altaria'],
];

for (const [aId, bId, expected] of pairs) {
  const a = buildMetaFighter(aId, dataset, 'great')!;
  const b = buildMetaFighter(bId, dataset, 'great')!;
  const sim = simulatePvPBattle(a.fighter, b.fighter, 1, 1);
  console.log(`${a.fighter.species.speciesName} vs ${b.fighter.species.speciesName}: Rating=${sim.rating} (${sim.winner.toUpperCase()}) | ${expected}`);
}

console.log('\n=== 2. VERIFYING FULL TEAM ANALYSES ===');
const testTeams: { name: string; mode: BattleMode; ids: string[] }[] = [
  { name: 'Balanced GL Core (Azumarill / Clodsire / Skarmory)', mode: 'great', ids: ['azumarill', 'clodsire', 'skarmory'] },
  { name: 'Flawed GL Triple Electric-Weak (Azumarill / Skarmory / Pelipper)', mode: 'great', ids: ['azumarill', 'skarmory', 'pelipper'] },
  { name: 'Ultra League Core (Giratina Altered / Swampert / Talonflame)', mode: 'ultra', ids: ['giratina_altered', 'swampert', 'talonflame'] },
  { name: 'Master League Core (Dialga Origin / Ho-Oh / Landorus Therian)', mode: 'master', ids: ['dialga_origin', 'ho_oh', 'landorus_therian'] },
];

for (const t of testTeams) {
  const start = Date.now();
  const slots = t.ids.map((id, i) => makeSlot(id, t.mode, i));
  const res = analyzeTeam(slots, dataset, t.mode, 1, defaultSettings)!;
  const elapsed = Date.now() - start;
  console.log(`\n--- ${t.name} (${elapsed}ms) ---`);
  console.log(`Synergy: ${res.synergyScore} (${res.synergyGrade}) | Balance: ${res.balanceScore} (${res.balanceGrade}) | Threat: ${res.threatLevel}`);
  console.log(`Roles: ${res.strengths.roleAssignments.map((r) => `${r.role}=${r.speciesName}`).join(', ')}`);
  console.log(`Threatening Types: ${res.weaknesses.threateningTypes.slice(0, 4).map((w) => `${w.type}(${w.severity})`).join(', ') || 'None'}`);
  console.log(`Top Corebreakers: ${res.encounterPredictions.topCorebreakers.slice(0, 4).map((c) => `${c.opponentName}(beats ${c.lossesCount})`).join(', ')}`);
  console.log(`Top Improvement: ${res.improvements[0]?.headline ?? 'None'} (Synergy ${res.improvements[0]?.synergyBefore}->${res.improvements[0]?.synergyAfter}, CB ${res.improvements[0]?.corebreakersBefore}->${res.improvements[0]?.corebreakersAfter})`);
}
