import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public/data');
const PVPOKE_BASE = 'https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data';

const FILES = [
  { name: 'pokemon.json', url: `${PVPOKE_BASE}/gamemaster/pokemon.json` },
  { name: 'moves.json', url: `${PVPOKE_BASE}/gamemaster/moves.json` },
  { name: 'rankings-1500.json', url: `${PVPOKE_BASE}/rankings/all/overall/rankings-1500.json` },
  { name: 'rankings-2500.json', url: `${PVPOKE_BASE}/rankings/all/overall/rankings-2500.json` },
  { name: 'rankings-10000.json', url: `${PVPOKE_BASE}/rankings/all/overall/rankings-10000.json` },
];

// Gigantamax forms confirmed released in Pokémon GO Max Battles (as of 2025/2026)
const RELEASED_GMAX_BASE = new Set([
  'venusaur',
  'charizard',
  'blastoise',
  'gengar',
  'lapras',
  'kingler',
  'snorlax',
  'machamp',
  'butterfree',
  'toxtricity',
  'rillaboom',
  'cinderace',
  'inteleon',
  'garbodor',
  'grimmsnarl',
  'hatterene',
  'alcremie',
  'duraludon',
  'urshifu',
]);

function normalizeForPokeApi(speciesId) {
  let id = speciesId.replace(/_shadow$/, '');

  // Specific edge cases where PvPoke ID differs from PokéAPI slug
  const exactOverrides = {
    deoxys: 'deoxys-normal',
    wormadam: 'wormadam-plant',
    giratina_altered: 'giratina-altered',
    giratina_origin: 'giratina-origin',
    shaymin_land: 'shaymin-land',
    shaymin_sky: 'shaymin-sky',
    basculin: 'basculin-red-striped',
    darmanitan_standard: 'darmanitan-standard',
    darmanitan_galarian_standard: 'darmanitan-galar-standard',
    darmanitan_galarian_zen: 'darmanitan-galar-zen',
    tornadus_incarnate: 'tornadus-incarnate',
    thundurus_incarnate: 'thundurus-incarnate',
    landorus_incarnate: 'landorus-incarnate',
    enamorus_incarnate: 'enamorus-incarnate',
    keldeo_ordinary: 'keldeo-ordinary',
    meloetta_aria: 'meloetta-aria',
    meowstic: 'meowstic-male',
    aegislash_shield: 'aegislash-shield',
    aegislash_blade: 'aegislash-blade',
    pumpkaboo_average: 'pumpkaboo-average',
    gourgeist_average: 'gourgeist-average',
    zygarde: 'zygarde-50',
    zygarde_10: 'zygarde-10-power-construct',
    zygarde_complete: 'zygarde-complete',
    oricorio_baile: 'oricorio-baile',
    oricorio_pom_pom: 'oricorio-pom-pom',
    oricorio_pau: 'oricorio-pau',
    oricorio_sensu: 'oricorio-sensu',
    lycanroc_midday: 'lycanroc-midday',
    lycanroc_midnight: 'lycanroc-midnight',
    lycanroc_dusk: 'lycanroc-dusk',
    wishiwashi_solo: 'wishiwashi-solo',
    minior_meteor: 'minior-red-meteor',
    mimikyu: 'mimikyu-disguised',
    necrozma_dusk_mane: 'necrozma-dusk',
    necrozma_dawn_wings: 'necrozma-dawn',
    toxtricity: 'toxtricity-amped',
    eiscue: 'eiscue-ice',
    indeedee: 'indeedee-male',
    morpeko_full_belly: 'morpeko-full-belly',
    morpeko_hangry: 'morpeko-hangry',
    zacian_hero: 'zacian',
    zacian_crowned_sword: 'zacian-crowned',
    zamazenta_hero: 'zamazenta',
    zamazenta_crowned_shield: 'zamazenta-crowned',
    urshifu_single_strike: 'urshifu-single-strike',
    urshifu_rapid_strike: 'urshifu-rapid-strike',
    calyrex_ice: 'calyrex-ice',
    calyrex_shadow: 'calyrex-shadow',
    basculegion: 'basculegion-male',
    oinkologne: 'oinkologne-male',
    maushold: 'maushold-family-of-four',
    squawkabilly: 'squawkabilly-green-plumage',
    palafin_zero: 'palafin-zero',
    palafin_hero: 'palafin-hero',
    tatsugiri: 'tatsugiri-curly',
    dudunsparce: 'dudunsparce-two-segment',
    gimmighoul: 'gimmighoul-chest',
    paldean_tauros_combat: 'tauros-paldea-combat-breed',
    paldean_tauros_blaze: 'tauros-paldea-blaze-breed',
    paldean_tauros_aqua: 'tauros-paldea-aqua-breed',
    tauros_paldean_combat: 'tauros-paldea-combat-breed',
    tauros_paldean_blaze: 'tauros-paldea-blaze-breed',
    tauros_paldean_aqua: 'tauros-paldea-aqua-breed',
    dialga_origin: 'dialga-origin',
    palkia_origin: 'palkia-origin',
    ursaluna_bloodmoon: 'ursaluna-bloodmoon',
    ogerpon: 'ogerpon-teal-mask',
  };

  if (exactOverrides[id]) return exactOverrides[id];

  const replacements = [
    [/_gmax$/, '-gmax'],
    [/_alolan$/, '-alola'],
    [/_galarian$/, '-galar'],
    [/_hisuian$/, '-hisui'],
    [/_paldean$/, '-paldea'],
    [/_mega_x$/, '-mega-x'],
    [/_mega_y$/, '-mega-y'],
    [/_mega$/, '-mega'],
    [/_primal$/, '-primal'],
    [/_origin$/, '-origin'],
    [/_altered$/, '-altered'],
    [/_therian$/, '-therian'],
    [/_incarnate$/, '-incarnate'],
    [/_sunny$/, '-sunny'],
    [/_rainy$/, '-rainy'],
    [/_snowy$/, '-snowy'],
    [/_attack$/, '-attack'],
    [/_defense$/, '-defense'],
    [/_speed$/, '-speed'],
    [/_normal$/, '-normal'],
    [/_plant$/, '-plant'],
    [/_sandy$/, '-sandy'],
    [/_trash$/, '-trash'],
    [/_heat$/, '-heat'],
    [/_wash$/, '-wash'],
    [/_frost$/, '-frost'],
    [/_fan$/, '-fan'],
    [/_mow$/, '-mow'],
    [/_sky$/, '-sky'],
    [/_land$/, '-land'],
    [/_aria$/, '-aria'],
    [/_pirouette$/, '-pirouette'],
    [/_ordinary$/, '-ordinary'],
    [/_resolute$/, '-resolute'],
    [/_black$/, '-black'],
    [/_white$/, '-white'],
    [/_unbound$/, '-unbound'],
    [/_female$/, '-female'],
    [/_male$/, '-male'],
    [/_crowned_sword$/, '-crowned'],
    [/_crowned_shield$/, '-crowned'],
  ];

  for (const [re, rep] of replacements) {
    if (re.test(id)) {
      id = id.replace(re, rep);
      break;
    }
  }
  return id.replace(/_/g, '-');
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const loaded = {};

  for (const file of FILES) {
    console.log(`Fetching ${file.name}...`);
    const res = await fetch(file.url);
    if (!res.ok) throw new Error(`Failed ${file.url}: ${res.status}`);
    const text = await res.text();
    loaded[file.name] = JSON.parse(text);
    if (file.name !== 'pokemon.json') {
      await fs.writeFile(path.join(OUT_DIR, file.name), text);
    }
  }

  console.log('Fetching PokéAPI forms & Gigantamax list...');
  const pokeApiRes = await fetch('https://pokeapi.co/api/v2/pokemon?limit=2000');
  const pokeApiJson = await pokeApiRes.json();
  const nameToId = new Map();
  const gmaxEntries = [];

  for (const entry of pokeApiJson.results) {
    const match = entry.url.match(/\/(\d+)\/?$/);
    if (!match) continue;
    const numericId = Number(match[1]);
    nameToId.set(entry.name, numericId);
    if (entry.name.endsWith('-gmax')) {
      gmaxEntries.push({ apiName: entry.name, numericId });
    }
  }

  // Enrich pokemon.json with official Gigantamax forms (marked clearly as Max Battles / Non-PvP)
  const pokemonList = [...loaded['pokemon.json']];
  const byId = new Map(pokemonList.map((p) => [p.speciesId, p]));
  const spriteMap = {};

  let addedGmax = 0;
  for (const gm of gmaxEntries) {
    const rawBase = gm.apiName.replace(/-gmax$/, '');
    const candidateBaseIds = [
      rawBase.replace(/-/g, '_'),
      rawBase.split('-')[0],
      rawBase === 'toxtricity-amped' ? 'toxtricity' : '',
      rawBase === 'toxtricity-low-key' ? 'toxtricity' : '',
      rawBase === 'urshifu-single-strike' ? 'urshifu_single_strike' : '',
      rawBase === 'urshifu-rapid-strike' ? 'urshifu_rapid_strike' : '',
    ].filter(Boolean);

    const baseSpecies = candidateBaseIds.map((id) => byId.get(id)).find(Boolean);
    if (!baseSpecies) continue;

    const gmaxSpeciesId = `${rawBase.replace(/-/g, '_')}_gmax`;
    if (byId.has(gmaxSpeciesId)) continue;

    const niceName = rawBase
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    const isReleased = RELEASED_GMAX_BASE.has(rawBase.split('-')[0]);
    const gmaxObj = {
      dex: baseSpecies.dex,
      speciesName: `${niceName} (Gigantamax)`,
      speciesId: gmaxSpeciesId,
      baseStats: baseSpecies.baseStats,
      types: baseSpecies.types,
      fastMoves: baseSpecies.fastMoves,
      chargedMoves: baseSpecies.chargedMoves,
      eliteMoves: baseSpecies.eliteMoves,
      tags: ['gigantamax', 'teambuilderexclude'],
      buddyDistance: baseSpecies.buddyDistance,
      thirdMoveCost: baseSpecies.thirdMoveCost,
      released: isReleased,
      family: baseSpecies.family,
    };

    pokemonList.push(gmaxObj);
    byId.set(gmaxSpeciesId, gmaxObj);
    spriteMap[gmaxSpeciesId] = gm.numericId;
    addedGmax++;
  }

  for (const p of pokemonList) {
    const baseId = p.speciesId.replace(/_shadow$/, '');
    if (spriteMap[baseId]) continue;
    const normalized = normalizeForPokeApi(baseId);
    const mappedId = nameToId.get(normalized);
    if (mappedId && mappedId !== p.dex) {
      spriteMap[baseId] = mappedId;
    }
  }

  await fs.writeFile(path.join(OUT_DIR, 'pokemon.json'), JSON.stringify(pokemonList));
  await fs.writeFile(path.join(OUT_DIR, 'sprite-map.json'), JSON.stringify(spriteMap));

  // Fetch recent authentic PvPoke balance/gamemaster commit notes from GitHub API (best-effort)
  let recentUpdates = [];
  try {
    const commitRes = await fetch(
      'https://api.github.com/repos/pvpoke/pvpoke/commits?path=src/data/gamemaster&per_page=5',
      { headers: { 'User-Agent': 'PokeStrategist-App' } }
    );
    if (commitRes.ok) {
      const commits = await commitRes.json();
      recentUpdates = commits.map((c) => ({
        sha: c.sha.slice(0, 7),
        date: c.commit?.author?.date ?? '',
        message: (c.commit?.message ?? '').split('\n')[0],
        url: c.html_url,
      }));
    }
  } catch {
    // Ignore if GitHub API rate-limited
  }

  const uniqueDex = new Set(pokemonList.map((p) => p.dex)).size;
  const releasedCount = pokemonList.filter((p) => p.released !== false).length;

  const metadata = {
    syncedAt: new Date().toISOString(),
    sources: {
      gamemaster: `${PVPOKE_BASE}/gamemaster/`,
      rankings: `${PVPOKE_BASE}/rankings/all/overall/`,
      artwork: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/',
    },
    counts: {
      pokemon: pokemonList.length,
      uniqueSpecies: uniqueDex,
      releasedInGo: releasedCount,
      gigantamaxForms: addedGmax,
      moves: loaded['moves.json'].length,
      rankings1500: loaded['rankings-1500.json'].length,
      rankings2500: loaded['rankings-2500.json'].length,
      rankings10000: loaded['rankings-10000.json'].length,
      alternateSprites: Object.keys(spriteMap).length,
    },
    recentUpdates,
  };

  await fs.writeFile(path.join(OUT_DIR, 'metadata.json'), JSON.stringify(metadata, null, 2));
  console.log('Done! Enriched Metadata:', metadata.counts);
  console.log('Recent authentic PvPoke updates:', recentUpdates.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
