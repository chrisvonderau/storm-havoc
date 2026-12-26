# Audio credits

Every sound file in `public/audio` is listed here. All recordings taken from other people are CC0 (public domain dedication); the licence was read from each OpenGameArt page at the moment of download. Credit is not required by CC0 and is given with thanks. Nothing here is under a non-commercial, no-redistribution or unclear licence.

Files are processed: cut, filtered, pitched, layered, given a room, levelled and encoded as MP3 with the scripts in `tools/audio-build`.

## Voices

All 308 spoken lines are synthetic speech made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad (Apache-2.0), run locally from the [ONNX export](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) (Apache-2.0) with [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). Only the stock voices of the model are used, alone or blended with each other; no real person is imitated. The casting is `tools/audio-build/cast.json` and the effects on each voice are `tools/audio-build/treat_voices.py`.

## Synthesized for this game

105 sounds use no recording at all and were synthesized with numpy and scipy (`tools/audio-build/synths.py`): `ambience_cave_air`, `ambience_cave_drip_bed`, `ambience_cave_drips`, `ambience_cave_rumble`, `ambience_drone_low`, `ambience_fire`, `ambience_hall_air`, `ambience_hall_storm`, `ambience_hall_wind`, `ambience_hideout_storm`, `ambience_lava_bed`, `ambience_lava_flow`, `ambience_lava_heat`, `ambience_lobby_drone`, `ambience_lobby_wind`, `ambience_mist_air`, `ambience_mist_drone`, `ambience_mist_gust`, `ambience_mist_wind`, `ambience_reeds`, `ambience_still_mist`, `ambience_torch_fire`, `ambience_wind_cave`, `ambience_wind_fort`, `ambience_wind_hollow`, `ambience_wind_low`, `banked_fire_rise`, `bell_chime`, `bellows_gust`, `bellows_inhale`, `bolt_flight`, `bolt_impact`, `bolt_whoosh`, `bolt_zap`, `brand_mark`, `burn_sizzle`, `cave_drip`, `electric_crackle`, `ember_bed`, `ember_swift_takeoff`, `far_horn`, `fire_burst_gather`, `fire_crack`, `fire_extinguish`, `fire_slam_swing`, `firebird_flock`, `firewall_draw`, `firewall_rise`, `firewheel_turn`, `flare_crackle`, `glitch_sub_drop`, `heavy_whoosh`, `hex_charge`, `item_drop_stormtouched`, `level_up`, `millwheel_gale`, `millwheel_whoosh`, `monolith_hum`, `music_pad_am`, `music_pad_c`, `music_pad_em`, `music_pad_f`, `music_pad_fmaj7`, `music_pad_g`, `music_pad_high`, `portal_charge`, `portal_open`, `portal_shut`, `portal_tear`, `portal_travel`, `serpent_hiss`, `shimmer_faint`, `spark_snap`, `spark_tick`, `spell_flick`, `squall_bolt_crackle`, `squall_gust`, `squall_rise`, `still_chime_far`, `stitch_hum`, `storm_bolt_cast`, `storm_bolt_hit`, `storm_crackle`, `storm_fade`, `storm_hum`, `storm_rumble`, `storm_snap`, `swell_slow`, `swing_blunt`, `tailwind_gust`, `tailwind_whisk`, `thunder_close`, `thunder_close_sharp`, `thunder_crack`, `thunder_distant`, `thunder_far`, `thunder_rumble`, `ui_error`, `ui_skill_point`, `venom_sizzle`, `vent_hiss`, `vent_hiss_loop`, `wasp_buzz`, `waypoint_attune`, `wisp_whoosh`.

Many other effects layer synthesized sound (thunder, electricity, whooshes, flames, bells, choirs, low booms) under the recordings below.

## Sources

| Source | Author | Licence | Used in |
| --- | --- | --- | --- |
| [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | rubberduck | CC0 1.0 | ambience_mended_loom, bone_hit, bones_collapse, chest_close, chest_open, clock_strike, clock_tick_great, cracked_bell, crossbow_heavy, crossbow_shot, custodian_raise, door_metal, hit_bone_crit, hit_shell, hit_shell_crit, hit_shield, hit_wood, loom_creak, metal_jingle, rank_step, still_creak |
| [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 1.0 | body_fall, crit_hit, death_large, death_small, ember_swift_landing, fire_slam_crash, fire_slam_split, fire_strike, firewall_slam_impact, flask_drink, ground_slam, hart_death, hero_death, hit_flesh, hit_hide_crit, mite_pop, potion_uncork, rock_slam, slam_heavy, sporecap_death, wolf_death |
| [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck | CC0 1.0 | footstep_wade, footstep_water, footstep_wood |
| [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | StarNinjas | CC0 1.0 | hit_shell_crit, hit_shield, sword_slash, tally_due |
| [25 CC0 mud sfx](https://opengameart.org/content/25-cc0-mud-sfx) | rubberduck | CC0 1.0 | brood_death, bubble_hostile, crit_hit, footstep_mud, hit_chitin_crit, hit_flesh, hit_hide_crit, lava_glop, mite_pop, ooze_death, spider_death, spit_land, sporecap_death |
| [4 Atmospheric ghostly loops](https://opengameart.org/content/4-atmospheric-ghostly-loops) | qubodup | CC0 1.0 | ambience_drone_dark, opening_alien |
| [40 CC0 water / splash / slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | rubberduck | CC0 1.0 | bubble_calm, flask_drink, footstep_wade, footstep_water, lava_boil, lava_bubble, potion_drink, spit_land, water_cast, water_crash, water_crash_heavy, water_douse, water_lap, water_splash, water_sweep, wave_arrival |
| [50 CC0 Sci-Fi SFX](https://opengameart.org/content/50-cc0-sci-fi-sfx) | rubberduck | CC0 1.0 | glitch_tear |
| [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | CC0 1.0 | body_fall, book_open, chest_open, cloth_rustle, coin_pickup, death_large, death_small, dodge_land, dodge_whoosh, door_wood, equip_cloth, firebird_wings, footstep_grass, hart_death, hero_death, item_drop_common, item_identified, leather_move, loom_creak, mender_thread, page_turn, quest_update, razor_shear, still_creak, ui_panel, wolf_death |
| [75 CC0 breaking / falling / hit sfx](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) | rubberduck | CC0 1.0 | bone_hit, brand_burst, ember_swift_landing, fire_slam_crash, fire_slam_split, firewall_slam_impact, frost_fissure, glass_clink, ground_boom, ground_slam, hex_impact, hit_bone_crit, hit_chitin, hit_chitin_crit, hit_shell, hit_shell_crit, hit_stone_crit, hit_wood, monsters_rising, quartz_shatter, rock_settle, rock_slam, slam_heavy, stoneling_shatter |
| [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx) | rubberduck | CC0 1.0 | cinder_imp_cackle, cinder_imp_death, drake_screech, firebird_cast, firebird_cry, heavy_breath, hound_yelp, masked_voice, rat_squeal, spit_launch, spitter_hiss, wolf_death |
| [80 CC0 creture SFX #2](https://opengameart.org/content/80-cc0-creture-sfx-2) | rubberduck | CC0 1.0 | brood_death, brood_screech, death_small, drake_screech, hart_bellow, hart_death, mite_skitter, spider_death, wasp_death |
| [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) | rubberduck | CC0 1.0 | bone_hit, bones_collapse, bones_rattle, brood_screech, chain_rattle, chest_close, chest_open, cinder_imp_death, coin_drop, crossbow_shot, death_large, ember_swift_launch, fire_burst_ignite, fire_hit, fire_ignite, fire_strike, flashover_flare, footstep_gravel, growl_airy, growl_brute, hex_orb_launch, hit_bone_crit, hit_wood, monsters_rising, page_turn, razor_shear, rock_settle, rock_slam, stoneling_grind, stoneling_shatter, sword_slash, sword_swing_heavy, sword_swing_light, tally_scratch, unfinished_growl, unfinished_snarl |
| [Adventure Intro Title [Cinematic, Epic]](https://opengameart.org/content/adventure-intro-title-cinematic-epic) | nene | CC0 1.0 | music_victory |
| [Ambience of a Fallen Age](https://opengameart.org/content/ambience-of-a-fallen-age) | Umplix | CC0 1.0 | music_lava, music_mended_ways |
| [Bat Screeches](https://opengameart.org/content/bat-screeches) | AntumDeluge | CC0 1.0 | bat_death, bat_flutter, bat_squeak, firebird_cry |
| [Battle Theme](https://opengameart.org/content/battle-theme-0) | Wolfgang_ | CC0 1.0 | music_combat_b |
| [Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves) | qubodup | CC0 1.0 | ambience_shore, breaker_whirl, ghost_wave_horn, water_crash_heavy, water_lap, water_settle, water_surge, water_swell, wave_arrival |
| [Big scary troll sounds](https://opengameart.org/content/big-scary-troll-sounds) | Darsycho | CC0 1.0 | death_large, growl_brute, slagback_bellow, unfinished_growl |
| [Boss Battle #2 [Symphonic Metal]](https://opengameart.org/content/boss-battle-2-symphonic-metal) | nene | CC0 1.0 | music_boss_b |
| [Boss Battle Music](https://opengameart.org/content/boss-battle-music) | SubspaceAudio | CC0 1.0 | music_boss_a |
| [Breaking Rock](https://opengameart.org/content/breaking-rock) | themightyglider | CC0 1.0 | ground_boom, monsters_rising, rock_settle, stoneling_shatter |
| [Clock Tick](https://opengameart.org/content/clock-tick-0) | IgnasD | CC0 1.0 | clock_tick, clockwork_whir, time_slow |
| [Clock Wind Sounds](https://opengameart.org/content/clock-wind-sounds) | BMacZero | CC0 1.0 | clockwork_whir, clockwork_wind_down |
| [Corrupted Minds](https://opengameart.org/content/corrupted-minds) | vitalezzz | CC0 1.0 | music_boss_finale |
| [Crow caw](https://opengameart.org/content/crow-caw) | zeroisnotnull | CC0 1.0 | crow_call |
| [Dark Cavern Ambient](https://opengameart.org/content/dark-cavern-ambient) | Paul Wortmann | CC0 1.0 | music_caves |
| [Dark Forest Theme](https://opengameart.org/content/dark-forest-theme) | cynicmusic | CC0 1.0 | music_hideout |
| [Determined Pursuit (epic orchestra loop)](https://opengameart.org/content/determined-pursuit-epic-orchestra-loop) | Emma_MA | CC0 1.0 | music_combat_a |
| [Dog Snarl Grunt Grumble](https://opengameart.org/content/dog-snarl-grunt-grumble) | qubodup | CC0 1.0 | cinder_hound_snarl, gale_pounce, growl_hound, hound_yelp, wolf_death, wolf_snarl |
| [Dungeon Ambience](https://opengameart.org/content/dungeon-ambience) | yd | CC0 1.0 | music_hall |
| [Fantasy Choir-3 orchestral pieces](https://opengameart.org/content/fantasy-choir-3-orchestral-pieces) | cesisco | CC0 1.0 | music_defeat, music_storm_rim |
| [Fantasy Weapons and Apparel SFX Library](https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library) | Vehicle | CC0 1.0 | body_fall, death_large, death_small, equip_cloth, hart_death, hero_death, item_metal, leather_move, wolf_death |
| [Fantozzi's Footsteps (Grass/Sand & Stone)](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | qubodup | CC0 1.0 | footstep_dirt, footstep_grass, footstep_gravel, footstep_stone, step_ash |
| [Fire Staff Sound Effects](https://opengameart.org/content/fire-staff-sound-effects) | LEGIT Audio | CC0 1.0 | banked_fire_surge, bellows_blast, bellows_boom, bellows_flare, ember_swift_burst, ember_swift_landing, fire_blast, fire_burst_blast, fire_burst_bloom, fire_slam_crash, fire_slam_split, firewall_flare, firewall_slam_impact, flashover_burst, lava_erupt |
| [Fireplace Sound loop](https://opengameart.org/content/fireplace-sound-loop) | PagDev | CC0 1.0 | ambience_hideout_fire |
| [Footsteps Leather, Cloth, Armor](https://opengameart.org/content/footsteps-leather-cloth-armor) | HaelDB | CC0 1.0 | dodge_land, rank_step |
| [Ghost breath](https://opengameart.org/content/ghost-breath) | qubodup | CC0 1.0 | breath_whisper, still_exhale, unfinished_breath |
| [Ghost Monster Voice Moaning & Growling](https://opengameart.org/content/ghost-monster-voice-moaning-growling) | qubodup | CC0 1.0 | cave_moan, growl_airy, shade_breath, shade_hush, shadow_cast, unfinished_death |
| [grunts of male death and pain](https://opengameart.org/content/grunts-male-death-and-pain) | thebardofblasphemy | CC0 1.0 | hero_death, hero_hurt |
| [Ice spells](https://opengameart.org/content/ice-spells) | bart | CC0 1.0 | frost_fissure |
| [Insect or alien scream](https://opengameart.org/content/insect-or-alien-scream) | qubodup | CC0 1.0 | brood_death, brood_screech, drake_screech, spider_death, wasp_death |
| [Insect Sounds](https://opengameart.org/content/insect-sounds) | fvcalderan | CC0 1.0 | spider_hiss, wasp_chitter |
| [Interface Sounds](https://opengameart.org/content/interface-sounds) | Kenney | CC0 1.0 | glitch_return, opening_glitch, tally_scratch, ui_click, ui_panel, ui_tap |
| [Laments of the War](https://opengameart.org/content/laments-of-the-war) | Cethiel | CC0 1.0 | music_title |
| [Loopable Dungeon Ambience](https://opengameart.org/content/loopable-dungeon-ambience) | JaggedStone | CC0 1.0 | ambience_cave_room, ambience_hall_1 |
| [Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx) | JaggedStone | CC0 1.0 | hex_impact |
| [Monster Sound Pack, Volume 1](https://opengameart.org/content/monster-sound-pack-volume-1) | Ogrebane | CC0 1.0 | unfinished_snarl, unfinished_tell |
| [Moving Boulder](https://opengameart.org/content/moving-boulder) | themightyglider | CC0 1.0 | stoneling_grind |
| [QaziJamJam (orchestral battle theme)](https://opengameart.org/content/qazijamjam-orchestral-battle-theme) | Emma_MA | CC0 1.0 | music_combat_storm |
| [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) | artisticdude | CC0 1.0 | brood_death, brood_screech, bubble_hostile, chain_rattle, coin_pickup, death_large, growl_airy, growl_brute, hit_chitin, hit_chitin_crit, item_drop_common, item_drop_magic, item_drop_rare, item_metal, metal_jingle, mite_pop, monsters_rising, ooze_death, potion_uncork, shade_death, spider_death, thunderhorn_snort, undead_rasp, unfinished_breath, unfinished_death, unfinished_growl, unfinished_snarl, unfinished_tell, wasp_death, wasp_sting, wraith_dissipate |
| [Squeaky Rat](https://opengameart.org/content/squeaky-rat) | qubodup | CC0 1.0 | rat_squeal |
| [Stone Door](https://opengameart.org/content/stone-door) | bonebrah | CC0 1.0 | door_stone |
| [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 1.0 | sword_slash, sword_swing_heavy, sword_swing_light |
| [The World Fell Silent](https://opengameart.org/content/the-world-fell-silent) | Tsorthan Grove | CC0 1.0 | music_still_reach |
| [Their Coming (generic horn sound)](https://opengameart.org/content/their-coming-generic-horn-sound) | StumpyStrust | CC0 1.0 | ghost_horn |
| [Tick and Tock](https://opengameart.org/content/tick-and-tock) | cemkalyoncu | CC0 1.0 | ambience_mended_loom, clock_tick, clock_tick_great, clock_tick_loop, clockwork_whir, clockwork_wind_down, custodian_raise |
| [Vampire's Piano](https://opengameart.org/content/vampires-piano) | TAD | CC0 1.0 | music_shore |
| [wind1](https://opengameart.org/content/wind1) | Luke.RUSTLTD | CC0 1.0 | ambience_storm_ridge, ambience_wind_storm |
| [Wolf Monster Sound](https://opengameart.org/content/wolf-monster-sound) | CaveboyTup | CC0 1.0 | wolf_snarl |
