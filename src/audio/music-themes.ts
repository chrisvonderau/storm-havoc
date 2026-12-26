export interface MusicSting {
  readonly sound: string;
  readonly volume: number;
  readonly quietSeconds: number;
}

export interface MusicThemes {
  readonly title: string;
  readonly calmFallback: string;
  readonly calm: Readonly<Record<string, readonly string[]>>;
  readonly combat: readonly string[];
  readonly combatStorm: readonly string[];
  readonly combatStormZones: readonly string[];
  readonly boss: readonly string[];
  readonly bossFinale: string;
  readonly finaleMonsters: readonly string[];
  readonly victory: MusicSting;
  readonly defeat: MusicSting;
}

export const MUSIC_THEMES: MusicThemes = {
  title: 'music_title',
  calmFallback: 'music_hall',
  calm: {
    music_hideout: ['hideout', 'torn_hearth'],
    music_hall: ['between', 'hall_of_time', 'proving_ground', 'ledger_hall', 'ledger_hall_2', 'ledger_hall_3', 'ledger_court', 'keepers_gate', 'first_margin', 'reeves_archive', 'the_first_book'],
    music_caves: ['under_hall', 'under_hall_2', 'under_hall_3', 'holding_vault'],
    music_lava: ['lava_depths', 'lava_depths_2', 'lava_depths_3'],
    music_mended_ways: ['mended_ways', 'mended_ways_2', 'mended_ways_3', 'mender_loom', 'threads_seam'],
    music_storm_rim: ['storm_rim', 'storm_rim_2', 'storm_eye', 'the_search', 'dam_of_hours', 'the_threshold', 'crossing_works'],
    music_still_reach: ['still_reach', 'still_reach_2', 'still_reach_3', 'still_heart', 'lampbreak_road', 'bleeding_street', 'next_moment'],
    music_shore: ['the_landing', 'open_crossing', 'sluice_yard', 'wicks_harbour'],
  },
  combat: ['music_combat_a', 'music_combat_b'],
  combatStorm: ['music_combat_storm'],
  combatStormZones: ['storm_rim', 'storm_rim_2', 'storm_eye', 'the_search', 'dam_of_hours', 'the_threshold', 'crossing_works', 'first_margin', 'the_first_book'],
  boss: ['music_boss_a', 'music_boss_b'],
  bossFinale: 'music_boss_finale',
  finaleMonsters: ['first_author', 'the_seeker', 'ledger_keeper'],
  victory: { sound: 'music_victory', volume: 0.95, quietSeconds: 9 },
  defeat: { sound: 'music_defeat', volume: 0.85, quietSeconds: 8 },
};

export function calmTrack(themes: MusicThemes, zone: string): string {
  return Object.entries(themes.calm).find(([, zones]: [string, readonly string[]]): boolean => zones.includes(zone))?.[0] ?? themes.calmFallback;
}

function rotated(tracks: readonly string[], turn: number): string | null {
  return tracks.length === 0 ? null : (tracks[turn % tracks.length] ?? null);
}

export function combatTrack(themes: MusicThemes, zone: string, turn: number): string | null {
  return rotated(themes.combatStormZones.includes(zone) ? themes.combatStorm : themes.combat, turn);
}

export function bossTrack(themes: MusicThemes, monster: string): string | null {
  if (themes.finaleMonsters.includes(monster)) return themes.bossFinale;
  let sum: number = 0;
  for (const letter of monster) sum += letter.codePointAt(0) ?? 0;
  return rotated(themes.boss, sum);
}

export function musicSounds(themes: MusicThemes): string[] {
  return [...new Set<string>([themes.title, themes.calmFallback, ...Object.keys(themes.calm), ...themes.combat, ...themes.combatStorm, ...themes.boss, themes.bossFinale, themes.victory.sound, themes.defeat.sound])];
}
