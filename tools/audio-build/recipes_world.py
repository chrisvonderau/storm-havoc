import numpy as np

from build_types import Recipe, Studio
from dsp import RATE, Sound, band, clock, curve, drive, fades, high, hit, length, looped, low, mix, noise, norm, pitch, room, shaped, swept, tone, wander
from synths import arc, bell, boom, bubbles, chime, crackle, flames, gears, later, pad_chord, rumble, shimmer, swell, thunder_crack, voices, whoosh, zap

AM: list[float] = [440.0, 523.25, 659.25, 880.0]
MAJOR: list[float] = [523.25, 659.25, 783.99, 1046.5]


def world(s: Studio) -> list[Recipe]:
    get = s.get
    part = s.part
    a = Recipe

    def deep(x: Sound, down: float, edge: float = 1.6) -> Sound:
        return drive(norm(pitch(x, -down)), edge)

    def beast(v: int, down: float) -> Sound:
        return mix(deep(get("ad:mnstr", v), down), deep(get("rpg:creature_roar,creature_monster_03,creature_monster_04", v), down * 0.6) * 0.6)

    def fall(v: int, r) -> Sound:
        return mix(boom(0.45, 70, 0.1), get("c1:slam_0", v) * 0.5, later(get("ken:cloth,dropLeather", v) * 0.5, 0.03), later(get("wep:boots-leather-jump", v) * 0.5, 0.09))

    def undead(v: int, r, down: float) -> Sound:
        return mix(deep(get("ad:shade", v), down), whoosh(r, 0.7, 300, 1200, 0.4, 1) * 0.25)

    def insect(v: int, up: float) -> Sound:
        return pitch(part("bug:", v, 0.2, 0.2), up)

    def squeal(v: int, r, down: float) -> Sound:
        return mix(pitch(part("scr:", 0, 0.3, 0.3), down + v * 0.8), pitch(get("cr2:alien", v), down) * 0.5)

    def ooze(v: int, down: float) -> Sound:
        return mix(pitch(get("ad:slime", v), -down), pitch(get("mud:*", v + 3), -down) * 0.6)

    def rubble(v: int, r) -> Sound:
        return mix(get("brk:rock_falling", v), later(get("rpg:stones_0", v) * 0.7, 0.08), low(get("rock:*", 0), 1500) * 0.4)

    def step(name: str, v: int, body: float) -> Sound:
        return mix(get(name, v), boom(0.12, 75, 0.025) * body)

    def gem(v: int, r, notes: list[float], seconds: float) -> Sound:
        return mix(*[later(chime(note, 1.1, 0.28) * 0.6, k * 0.07) for k, note in enumerate(notes)], shimmer(r, seconds, [note * 2 for note in notes], 18) * 0.35)

    def warp(r, seconds: float, up: bool) -> Sound:
        line: Sound = curve(seconds, [(0, 70), (1, 260)] if up else [(0, 260), (1, 55)])
        return mix(whoosh(r, seconds, 180, 2200, 0.8 if up else 0.15, 1.5), tone(line, seconds, "saw") * 0.2, fades(voices(r, [110, 164.8, 220], seconds, 1900), 0.2, seconds * 0.4) * 0.45, shimmer(r, seconds * 0.7, AM, 14) * 0.25)

    def mask(v: int, r) -> Sound:
        words: Sound = pitch(get("cr1:troll_0,misc_0,grunt_0", v * 3), -4)
        base: Sound = np.concatenate([words, pitch(get("cr1:troll_0,misc_0,grunt_0", v * 3 + 5), -6)])
        ring: Sound = base * (0.55 + 0.45 * np.sin(2 * np.pi * 62 * np.arange(len(base)) / RATE))
        return mix(band(ring, 180, 2600), bell(196, 1.0, 0.2) * 0.12)

    def glass(v: int, r) -> Sound:
        return mix(get("brk:glass_hit", v), chime(2400 + v * 260, 0.6, 0.12) * 0.5)

    def creak(v: int, down: float) -> Sound:
        return pitch(get("ken:creak", v), -down)

    creatures: list[Recipe] = [
        a("bat_death", 3, lambda v, r: pitch(part("bat:bat", v, 0.2, 0.3), -2 - v)),
        a("bat_squeak", 5, lambda v, r: pitch(part("bat:bat", v, 0.12, 0.12)[: length(0.35)], 1)),
        a("bat_flutter", 4, lambda v, r: mix(*[later(whoosh(r, 0.09, 500, 2200, 0.4) * r.uniform(0.4, 1), k * 0.075) for k in range(8)], later(part("bat:bat", v, 0.12, 0.12)[: length(0.3)] * 0.25, 0.2))),
        a("bones_collapse", 4, lambda v, r: mix(*[later(get("rpg:item_wood_0,wood_0", v + k) * r.uniform(0.4, 1), k * r.uniform(0.04, 0.09)) for k in range(8)], get("mw:wood_falling_0", v))),
        a("bones_rattle", 4, lambda v, r: mix(*[later(pitch(get("rpg:item_wood_0,wood_0", v + k), 3) * r.uniform(0.3, 1), k * r.uniform(0.05, 0.08)) for k in range(7)])),
        a("body_fall", 5, fall),
        a("brood_death", 3, lambda v, r: mix(squeal(v, r, -8), ooze(v, 4) * 0.7)),
        a("brood_screech", 3, lambda v, r: mix(squeal(v, r, -5), beast(v, 3) * 0.5), wet=0.15),
        a("bubble_calm", 4, lambda v, r: mix(pitch(get("wt:bubble_0", v), -4), bubbles(r, 0.4, 10, 200, 600) * 0.6)),
        a("bubble_hostile", 4, lambda v, r: mix(ooze(v, 6), bubbles(r, 0.6, 20, 100, 420) * 0.6)),
        a("cinder_hound_snarl", 4, lambda v, r: mix(deep(part("dog:snarl,growl", v, 0.2, 0.3), 3), flames(r, 0.5) * 0.25)),
        a("cinder_imp_cackle", 4, lambda v, r: mix(*[later(pitch(get("cr1:alien_0,cute_0", v * 2), 1 - k * 0.8) * (1 - k * 0.15), k * 0.13) for k in range(4)], crackle(r, 0.5, 50) * 0.3)),
        a("cinder_imp_death", 3, lambda v, r: mix(get("cr1:scream_0", v), get("rpg:spell_fire_0", v) * 0.5)),
        a("death_large", 4, lambda v, r: mix(deep(part("troll:roars", v, 0.3, 0.5)[: length(1.6)], 3), later(fall(v, r), 0.5), beast(v, 5) * 0.4), wet=0.12),
        a("death_small", 4, lambda v, r: mix(get("cr2:die_0", v), fall(v, r) * 0.5)),
        a("drake_screech", 4, lambda v, r: mix(squeal(v, r, -3), pitch(get("cr1:scream_02", 0), -3 + v), arc(r, 0.7, 110, 7000, 0.2) * 0.25), wet=0.22, tail=1),
        a("growl_airy", 3, lambda v, r: mix(part("gho:*", v, 0.3, 1)[: length(1.2)] * 0.6, beast(v, 2) * 0.6)),
        a("growl_brute", 4, lambda v, r: mix(deep(part("troll:idle", v, 0.3, 0.6)[: length(1.4)], 3), beast(v, 5) * 0.6)),
        a("growl_hound", 4, lambda v, r: part("dog:growl,snarl,grumble", v, 0.2, 0.3)),
        a("hart_bellow", 3, lambda v, r: mix(pitch(get("cr2:monster_20,roar_05,roar_06", v), 2), tone(wander(r, 1.2, 6, 190, 260), 1.2, "saw") * curve(1.2, [(0, 0), (0.25, 0.35), (1, 0)])), wet=0.25, tail=1.4),
        a("hart_death", 3, lambda v, r: mix(pitch(get("cr2:roar_04,roar_05,roar_06", v), 0), later(fall(v, r), 0.35)), wet=0.2),
        a("heavy_breath", 3, lambda v, r: mix(pitch(get("cr1:breath,snore", v), -6), band(noise(r, 1.2, 0.5), 250, 1600) * curve(1.2, [(0, 0), (0.3, 0.7), (0.5, 0.1), (0.75, 0.5), (1, 0)]))),
        a("hound_yelp", 4, lambda v, r: mix(pitch(get("cr1:barking,hurt_01,hurt_02", v), -2), later(part("dog:grumble", 0, 0.2, 0.3) * 0.4, 0.15))),
        a("masked_voice", 5, mask, wet=0.2),
        a("mite_pop", 4, lambda v, r: mix(pitch(get("c1:plop", v), 3), pitch(get("mud:mud_10,mud_24,mud_06", v), 4) * 0.7, get("ad:bite-small", v) * 0.4)),
        a("mite_skitter", 5, lambda v, r: mix(*[later(pitch(get("cr2:bug_0,bug_1", v + k), 3) * r.uniform(0.2, 0.7), k * 0.055) for k in range(7)])),
        a("ooze_death", 4, lambda v, r: mix(ooze(v, 5), later(ooze(v + 2, 8) * 0.7, 0.12), bubbles(r, 0.6, 14, 120, 500) * 0.4)),
        a("rat_squeal", 5, lambda v, r: mix(pitch(part("rat:*", v, 0.1, 0.1), -1 - v % 3), get("cr1:cute_04,cute_05", v) * 0.15)),
        a("serpent_hiss", 5, lambda v, r: band(noise(r, 1.0, 0.2), 2200, 11000) * curve(1.0, [(0, 0), (0.08, 0.6), (0.35, 1), (1, 0)]) * wander(r, 1.0, 34, 0.6, 1)),
        a("shade_death", 4, lambda v, r: mix(undead(v, r, 2), whoosh(r, 0.9, 1600, 300, 0.2) * 0.5), wet=0.25, tail=1),
        a("slagback_bellow", 4, lambda v, r: mix(deep(part("troll:roars", v + 1, 0.3, 0.5)[: length(1.5)], 6), rumble(r, 1.3, 170, 3, 0.05) * 0.5)),
        a("spider_death", 4, lambda v, r: mix(squeal(v, r, 2)[: length(0.6)], get("ad:bite-small", v) * 0.6, ooze(v, 0) * 0.4)),
        a("spider_hiss", 5, lambda v, r: mix(insect(v, 0), high(noise(r, 0.6), 3500) * curve(0.6, [(0, 0), (0.2, 0.5), (1, 0)]) * wander(r, 0.6, 50, 0.2, 1))),
        a("spitter_hiss", 4, lambda v, r: mix(high(noise(r, 0.8), 2500) * curve(0.8, [(0, 0), (0.15, 0.7), (1, 0)]), pitch(get("cr1:spit_0", v), -4) * 0.6, bubbles(r, 0.5, 18, 150, 500) * 0.3)),
        a("spit_launch", 4, lambda v, r: mix(get("cr1:spit_0", v), whoosh(r, 0.25, 500, 2400, 0.25) * 0.6)),
        a("spit_land", 4, lambda v, r: mix(get("mud:*", v * 2), get("wt:slime_0,slime_1", v) * 0.7, high(noise(r, 0.5), 3500) * hit(0.5, 0.01, 0.12) * 0.3)),
        a("sporecap_death", 3, lambda v, r: mix(get("mud:*", v + 5), whoosh(r, 0.8, 600, 2500, 0.1, 2) * 0.7, get("c1:plop", v) * 0.5)),
        a("stoneling_grind", 4, lambda v, r: mix(pitch(get("boulder:move", 0), v), get("rpg:stones_0", v) * 0.6)),
        a("stoneling_shatter", 4, lambda v, r: mix(get("brk:rock_breaking", v), rubble(v, r) * 0.7, boom(0.4, 70, 0.09) * 0.7)),
        a("quartz_shatter", 3, lambda v, r: mix(get("brk:glass_breaking", v), get("brk:rock_breaking", v) * 0.7, shimmer(r, 0.5, [1760, 2637, 3520], 26) * 0.35, boom(0.4, 60, 0.1) * 0.6), wet=0.12),
        a("thunderhorn_snort", 4, lambda v, r: mix(deep(get("ad:mnstr,ogre", v), 4), band(noise(r, 0.6, 0.3), 300, 2200) * curve(0.6, [(0, 0), (0.12, 1), (1, 0)]) * 0.8)),
        a("undead_rasp", 5, lambda v, r: undead(v, r, 3)),
        a("unfinished_breath", 3, lambda v, r: mix(part("breath:", 0, 0.4, 0.5)[: length(1.6)], undead(v, r, 5) * 0.4)),
        a("unfinished_death", 5, lambda v, r: mix(deep(get("gho:*", v)[: length(1.4)], 2), undead(v + 4, r, 4) * 0.7), wet=0.2),
        a("unfinished_growl", 4, lambda v, r: mix(beast(v + 5, 5), deep(part("troll:scrapped", v, 0.3, 0.6)[: length(1.3)], 5) * 0.7), wet=0.12),
        a("unfinished_snarl", 5, lambda v, r: mix(beast(v, 2), get("mon:*", v) * 0.7)),
        a("unfinished_tell", 5, lambda v, r: mix(get("mon:*", v + 6), undead(v, r, 1) * 0.5)),
        a("vent_hiss", 4, lambda v, r: high(noise(r, 1.1, 0.2), 1400) * curve(1.1, [(0, 0), (0.06, 1), (0.4, 0.5), (1, 0)])),
        a("venom_sizzle", 4, lambda v, r: mix(high(noise(r, 0.7), 4000) * hit(0.7, 0.01, 0.2), bubbles(r, 0.6, 30, 500, 1800) * 0.5)),
        a("wasp_buzz", 4, lambda v, r: mix(tone(wander(r, 0.8, 16, 195, 265), 0.8, "saw"), tone(wander(r, 0.8, 16, 200, 270), 0.8, "saw")) * curve(0.8, [(0, 0), (0.3, 1), (1, 0)])),
        a("wasp_chitter", 4, lambda v, r: mix(insect(v + 2, 3), tone(wander(r, 0.6, 14, 210, 250), 0.6, "saw") * curve(0.6, [(0, 0), (0.3, 0.35), (1, 0)]))),
        a("wasp_death", 3, lambda v, r: mix(tone(curve(0.7, [(0, 300), (1, 70)]), 0.7, "saw") * hit(0.7, 0.01, 0.2) * 0.6, squeal(v, r, 4)[: length(0.5)] * 0.6, get("ad:bite-small", v) * 0.6)),
        a("wasp_sting", 4, lambda v, r: mix(whoosh(r, 0.2, 1500, 6000, 0.3), tone(curve(0.2, [(0, 260), (1, 420)]), 0.2, "saw") * 0.4, later(get("ad:bite-small", v) * 0.7, 0.09))),
        a("wolf_death", 3, lambda v, r: mix(pitch(get("cr1:howl", 0), 0 - v), part("dog:grumble", 0, 0.2, 0.3) * 0.7, later(fall(v, r) * 0.6, 0.35))),
        a("wolf_snarl", 5, lambda v, r: mix(part("dog:snarl,growl,grumble", v, 0.2, 0.3), pitch(part("wolf:", 0, 0.3, 0.3)[: length(0.9)], v) * 0.35)),
        a("wraith_dissipate", 4, lambda v, r: mix(whoosh(r, 1.1, 1900, 260, 0.15, 1), fades(voices(r, [220, 233], 1.0, 1700), 0.05, 0.7) * 0.5, undead(v, r, -1) * 0.3), wet=0.3, tail=1.2),
        a("monolith_hum", 3, lambda v, r: mix(tone(wander(r, 1.8, 4, 54, 58), 1.8, "saw") * 0.5, bell(110, 1.8, 0.7) * 0.5, fades(voices(r, [82, 110], 1.8, 700), 0.3, 0.7) * 0.5) * curve(1.8, [(0, 0), (0.2, 1), (1, 0)])),
        a("monsters_rising", 3, lambda v, r: mix(rubble(v, r) * 0.6, whoosh(r, 0.9, 140, 900, 0.5) * 0.7, undead(v, r, 4) * 0.7, rumble(r, 1.2, 150, 3, 0.05) * 0.5)),
        a("hero_hurt", 5, lambda v, r: mix(part("man:", (2, 3, 9, 10, 14)[v], 0.15, 0.3)[: length(0.55)], boom(0.2, 80, 0.05) * 0.35)),
        a("hero_death", 3, lambda v, r: mix(part("man:", (1, 4, 8)[v], 0.15, 0.3), later(fall(v, r) * 0.7, 0.7)), wet=0.25, tail=1.5),
        a("custodian_raise", 3, lambda v, r: mix(gears(r, 0.9, 14, [get("tock:*", 0), get("mw:tools", v)]) * 0.6, fades(voices(r, [131, 165], 1.2, 1500), 0.3, 0.5) * 0.6, bell(262, 1.2, 0.35) * 0.35)),
        a("tally_scratch", 5, lambda v, r: mix(*[later(get("ui:scratch", v + k) * r.uniform(0.6, 1), k * 0.11) for k in range(3)], pitch(get("rpg:book_0", v), 2) * 0.2)),
        a("rank_step", 5, lambda v, r: mix(get("step:metal", v), pitch(get("mw:metal_slam_01,metal_sheet_05", v), -3) * 0.7, boom(0.35, 60, 0.08))),
        a("mender_thread", 4, lambda v, r: mix(whoosh(r, 0.5, 900, 3500, 0.5, 0.5), tone(curve(0.5, [(0, 330), (1, 620)]), 0.5, "saw") * curve(0.5, [(0, 0), (0.6, 0.25), (1, 0)]), get("ken:cloth", v) * 0.5)),
        a("stitch_hum", 4, lambda v, r: mix(tone(wander(r, 1.0, 8, 214, 226), 1.0, "saw") * 0.25, tone(wander(r, 1.0, 8, 328, 334), 1.0) * 0.5, whoosh(r, 0.9, 700, 2400, 0.4, 0.5) * 0.4) * curve(1.0, [(0, 0), (0.25, 1), (1, 0)])),
        a("loom_creak", 4, lambda v, r: mix(creak(v, 5), pitch(get("mw:wood_squeak", v), -4) * 0.6)),
        a("still_creak", 4, lambda v, r: mix(creak(v, 9), pitch(get("mw:wood_cracking", v), -6) * 0.6), wet=0.15),
        a("still_exhale", 4, lambda v, r: mix(band(noise(r, 1.4, 0.5), 260, 1700) * curve(1.4, [(0, 0), (0.25, 1), (1, 0)]), part("breath:", 0, 0.4, 0.5)[: length(1.4)] * 0.4), wet=0.2),
        a("still_chime_far", 5, lambda v, r: mix(chime((1318, 1567, 1760, 1174, 2093)[v], 2.2, 0.7), chime((659, 783, 880, 587, 1046)[v], 2.2, 0.6) * 0.4), wet=0.55, tail=3, wide=True),
        a("breath_whisper", 4, lambda v, r: mix(band(noise(r, 1.0, 0.2), 1200, 6500) * wander(r, 1.0, 13, 0, 1) * curve(1.0, [(0, 0), (0.3, 1), (1, 0)]), part("breath:", 0, 0.4, 0.5)[length(0.3 * v) : length(0.3 * v + 1)] * 0.5), wet=0.2),
        a("crow_call", 4, lambda v, r: mix(pitch(get("crow:", 0), -1.5 + v * 0.7), later(pitch(get("crow:", 0), -2 + v * 0.7) * 0.7, 0.62) if v % 2 else get("crow:", 0) * 0), wet=0.3, tail=1.4),
        a("far_horn", 3, lambda v, r: low(pitch(mix(fades(voices(r, [110, 165], 3.2, 900, (300, 620)), 0.5, 1.4), tone(110, 3.2, "saw") * curve(3.2, [(0, 0), (0.25, 0.25), (1, 0)])), (0, -2, 3)[v]), 900), wide=True, wet=0.7, tail=4),
        a("cave_moan", 4, lambda v, r: low(pitch(part("gho:*", v, 0.3, 1), -8), 900), wide=True, wet=0.6, tail=3.5),
        a("cave_drip", 6, lambda v, r: mix(bubbles(r, 0.03, 40, 900 + v * 180, 1900) * 1.0, chime(1100 + v * 190, 0.2, 0.03) * 0.3), wide=True, wet=0.5, tail=2.2),
        a("rock_settle", 4, lambda v, r: low(rubble(v, r), 3500), wide=True, wet=0.3, tail=1.6),
    ]

    things: list[Recipe] = [
        a("book_open", 3, lambda v, r: get("ken:bookOpen,bookFlip", v)),
        a("page_turn", 5, lambda v, r: get("ken:bookFlip1,bookFlip2,bookFlip3,book_0", v) if v < 3 else get("rpg:book_0", v)),
        a("chain_rattle", 4, lambda v, r: mix(get("rpg:chain_0", v), later(get("ad:chainmail", v) * 0.7, 0.15))),
        a("chest_open", 3, lambda v, r: mix(get("rpg:lock_0", v), later(creak(v, 3), 0.12), later(get("mw:wood_close,wood_misc_0", v) * 0.6, 0.5))),
        a("chest_close", 3, lambda v, r: mix(get("mw:wood_slam,wood_close", v), later(get("rpg:lock_0", v) * 0.6, 0.1), boom(0.25, 90, 0.05) * 0.6)),
        a("clock_tick", 4, lambda v, r: get("tick:,tock:tick2", 0) if v == 0 else pitch(get("tock:*", v), v - 1)),
        a("clock_tick_great", 4, lambda v, r: mix(pitch(get("tock:*", v), -9), pitch(get("mw:metal_hit_0", v), -10) * 0.4, boom(0.3, 70, 0.06) * 0.6), wide=True, wet=0.5, tail=2.5),
        a("clockwork_whir", 4, lambda v, r: mix(pitch(get("wind_up:multi", v), -1), gears(r, 0.8, 22, [get("tick:", 0), get("tock:*", 0)]) * 0.5)),
        a("clockwork_wind_down", 3, lambda v, r: mix(*[later(pitch(get("tock:*", k), -k * 0.6) * (1 - k * 0.07), 0.05 * k * (1 + k * 0.22)) for k in range(10)], pitch(get("wind_up:multi", v), -5) * 0.5)),
        a("cloth_rustle", 5, lambda v, r: get("ken:cloth", v)),
        a("coin_drop", 4, lambda v, r: get("rpg:item_coins,=item_coins*", v)),
        a("coin_pickup", 5, lambda v, r: mix(get("ken:handleCoins", v), get("ad:coin", v) * 0.7, chime(2093 + v * 120, 0.3, 0.05) * 0.12)),
        a("door_metal", 4, lambda v, r: mix(pitch(get("mw:metal_slam,metal_close,metal_open", v), -4), pitch(get("mw:metal_sheet", v), -5) * 0.6, boom(0.6, 55, 0.13) * 0.8), wet=0.18, tail=1.2),
        a("door_stone", 3, lambda v, r: mix(pitch(part("stone:", 0, 0.4, 0.3), -v), rumble(r, 1.5, 200, 3, 0.05) * 0.5), wet=0.15),
        a("door_wood", 3, lambda v, r: mix(creak(v, 2), later(get("ken:doorOpen,doorClose", v), 0.15))),
        a("equip_cloth", 4, lambda v, r: mix(get("ken:cloth,clothBelt", v + 2), get("wep:belt-buckle", v) * 0.4)),
        a("leather_move", 4, lambda v, r: mix(get("wep:sheath-squeeze,quiver-leather", v), get("ken:handleSmallLeather,dropLeather", v) * 0.7)),
        a("flask_drink", 4, lambda v, r: mix(pitch(get("c1:plop", v), 2) * 0.6, *[later(pitch(get("wt:bubble_0", v + k), -2 - k) * 0.8, 0.1 + 0.16 * k) for k in range(3)], later(shimmer(r, 0.4, MAJOR, 16) * 0.3, 0.25))),
        a("potion_drink", 3, lambda v, r: mix(*[later(pitch(get("wt:bubble_0", v + k), -2 - k), 0.16 * k) for k in range(4)])),
        a("potion_uncork", 3, lambda v, r: mix(pitch(get("c1:plop", v), 4), get("ad:bottle", 0) * 0.4)),
        a("glass_clink", 5, glass),
        a("item_metal", 4, lambda v, r: mix(get("ad:metal-small,metal-ringing", v), get("wep:sword-thermos,seax-sheathe", v) * 0.5)),
        a("metal_jingle", 4, lambda v, r: mix(get("mw:keys", v), get("ad:chainmail", v) * 0.4)),
        a("item_drop_common", 4, lambda v, r: mix(get("ken:dropLeather,metalPot", v), get("ad:armor-light,metal-small", v) * 0.6)),
        a("item_drop_magic", 4, lambda v, r: mix(get("ad:metal-small", v) * 0.6, gem(v, r, [659, 988], 0.5) * 0.8), wet=0.12),
        a("item_drop_rare", 3, lambda v, r: mix(get("ad:metal-ringing", 0) * 0.5, gem(v, r, [587, 740, 880], 0.8), boom(0.4, 70, 0.1) * 0.4), wet=0.2, tail=1.2),
        a("item_drop_stormtouched", 3, lambda v, r: mix(thunder_crack(r, 0.9) * hit(0.9, 0.001, 0.2) * 0.45, gem(v, r, [440, 659, 880, 1319], 1.4), boom(0.9, 50, 0.22) * 0.7, fades(voices(r, [220, 330, 440], 2.0, 2400), 0.2, 1.2) * 0.4), wet=0.3, tail=1.8),
        a("item_identified", 3, lambda v, r: mix(gem(v, r, [784, 1175, 1568], 0.7), get("ken:bookFlip", v) * 0.4), wet=0.2),
        a("level_up", 1, lambda v, r: mix(boom(0.9, 55, 0.22) * 0.6, *[later(mix(chime(note, 1.6, 0.4), bell(note / 2, 1.6, 0.5) * 0.4) * 0.6, k * 0.13) for k, note in enumerate([392, 523, 659, 784, 1047])], later(fades(voices(r, [262, 330, 392, 523], 2.4, 2600), 0.3, 1.4) * 0.6, 0.45), shimmer(r, 1.6, [1047, 1319, 1568], 22) * 0.25), wet=0.3, tail=2),
        a("quest_update", 3, lambda v, r: mix(later(bell(392, 1.4, 0.4) * 0.6, 0), later(bell(587, 1.6, 0.45) * 0.7, 0.16), get("ken:bookFlip", v) * 0.35), wet=0.25, tail=1.4),
        a("waypoint_attune", 2, lambda v, r: mix(swell(whoosh(r, 1.0, 250, 2000, 0.8), 0.8) * 0.6, later(mix(bell(262, 2.2, 0.7), gem(v, r, [523, 784, 1047], 1.0) * 0.7, boom(0.8, 55, 0.2) * 0.6), 0.55)), wet=0.3, tail=1.8),
        a("shimmer_faint", 4, lambda v, r: shimmer(r, 0.9, [note * (1, 1.125, 1.5, 1.335)[v] for note in MAJOR], 20), target=-19, wet=0.3, tail=1.2),
        a("portal_charge", 2, lambda v, r: mix(warp(r, 1.9, True), rumble(r, 1.8, 160, 4, 0.3) * 0.5)),
        a("portal_open", 2, lambda v, r: mix(boom(1.0, 48, 0.26), warp(r, 1.6, True) * 0.8, shimmer(r, 1.2, AM, 20) * 0.4), wet=0.25, tail=1.6),
        a("portal_shut", 2, lambda v, r: mix(warp(r, 1.1, False), later(boom(0.6, 58, 0.14), 0.75)), wet=0.2),
        a("portal_tear", 3, lambda v, r: mix(thunder_crack(r, 0.9) * 0.6, whoosh(r, 0.9, 400, 5000, 0.4) * 0.7, arc(r, 0.9, 70, 9000, 0.3) * 0.6, boom(0.8, 45, 0.2)), wet=0.15),
        a("portal_travel", 2, lambda v, r: mix(warp(r, 0.8, True), later(boom(0.9, 45, 0.24), 0.62), later(warp(r, 1.3, False), 0.6)), wet=0.3, tail=1.6),
        a("opening_alien", 2, lambda v, r: shaped(mix(pitch(s.raw("eerie:atmoseerie03", 0, 1, 2 + v * 5, 4), -3) * 3, fades(voices(r, [98, 104, 147], 4, 1100), 1, 1.8) * 0.5), [(0, 0), (0.3, 1), (1, 0)]), wide=True, wet=0.4, tail=2.5),
        a("opening_glitch", 3, lambda v, r: mix(get("ui:glitch", v), zap(r, 0.35, 2200, 80, 0.1) * 0.6, noise(r, 0.35) * (wander(r, 0.35, 70, -1, 1) > 0.3) * 0.25)),
        a("ui_click", 3, lambda v, r: get("ui:click_0", v), target=-20),
        a("ui_tap", 4, lambda v, r: mix(get("ui:=audio__select_00?", v), boom(0.06, 160, 0.015) * 0.3), target=-20),
        a("ui_panel", 3, lambda v, r: mix(get("ken:bookFlip,cloth", v), get("ui:open_00", v) * 0.35, boom(0.12, 110, 0.03) * 0.3), target=-20),
        a("ui_error", 2, lambda v, r: mix(low(tone(131, 0.22, "square"), 700) * hit(0.22, 0.004, 0.06), later(low(tone(110, 0.25, "square"), 600) * hit(0.25, 0.004, 0.07), 0.09)), target=-20),
        a("ui_skill_point", 2, lambda v, r: mix(gem(v, r, [523, 784, 1047], 0.6), boom(0.4, 75, 0.1) * 0.5, crackle(r, 0.3, 60, 3000, 14000) * 0.2), target=-18, wet=0.2),
    ]

    steps: list[Recipe] = [
        a("footstep_stone", 6, lambda v, r: step("fan:stone", v, 0.35), target=-20),
        a("footstep_dirt", 6, lambda v, r: low(step("fan:sand", v, 0.5), 5000), target=-20),
        a("footstep_grass", 6, lambda v, r: mix(step("fan:sand", v, 0.25), get("ken:cloth", v) * 0.3), target=-20),
        a("footstep_gravel", 6, lambda v, r: mix(step("fan:sand", v, 0.3), get("rpg:stones_04,item_stone_0", v) * 0.35), target=-20),
        a("footstep_mud", 6, lambda v, r: mix(pitch(get("mud:*", v * 3), -2), boom(0.12, 75, 0.03) * 0.4), target=-20),
        a("footstep_wade", 6, lambda v, r: mix(get("c2:footstep_wet", v) * 0.7, pitch(get("wt:splash_0,splash_1", v), -3) * 0.7), target=-20),
        a("footstep_water", 6, lambda v, r: mix(get("c2:footstep_wet", v), get("wt:splash_0", v) * 0.4), target=-20),
        a("footstep_wood", 5, lambda v, r: step("c2:footstep_wood", v, 0.4), target=-20),
        a("step_ash", 6, lambda v, r: mix(step("fan:sand", v + 2, 0.4), crackle(r, 0.2, 60, 2000, 9000) * hit(0.2, 0.004, 0.05) * 0.3), target=-20),
    ]
    return creatures + things + steps


def beds(s: Studio) -> list[Recipe]:
    a = Recipe

    def stereo(make) -> Sound:
        left: Sound = make()
        right: Sound = make()
        size: int = min(len(left), len(right))
        return np.stack([left[:size], right[:size]], axis=1)

    def wind(r, seconds: float, lo: float, hi: float, moan: float, tilt: float = 0.8) -> Sound:
        def side() -> Sound:
            body: Sound = swept(noise(r, seconds, tilt), wander(r, seconds, 0.35, lo, hi), 1.7) * wander(r, seconds, 0.45, 0.3, 1)
            whistle: Sound = swept(noise(r, seconds, 0.3), wander(r, seconds, 0.3, hi * 1.1, hi * 1.9), 0.16) * wander(r, seconds, 0.4, 0, 1) ** 2
            return norm(norm(body) + norm(whistle) * moan)

        return stereo(side)

    def record(name: str, at: int, start: float, seconds: float, hz: float = 60) -> Sound:
        x: Sound = s.raw(name, at, 2, start, seconds)
        return norm(high(x, hz))

    def hum(r, notes: list[float], seconds: float, dark: float) -> Sound:
        return norm(pad_chord(r, notes, seconds, dark) * wander(r, seconds, 0.2, 0.55, 1)[:, None])

    def fire(r, seconds: float, body: float, spit: float) -> Sound:
        return stereo(lambda: flames(r, seconds, body, spit))

    def rain(r, seconds: float) -> Sound:
        return stereo(lambda: norm(band(noise(r, seconds, 0.35), 700, 9000) * wander(r, seconds, 0.6, 0.7, 1)) + crackle(r, seconds, 160, 2000, 8000) * 0.25)

    def drips(r, seconds: float, per_second: float) -> Sound:
        x: Sound = np.zeros((length(seconds), 2))
        for _ in range(int(per_second * seconds)):
            drop: Sound = bubbles(r, 0.03, 40, r.uniform(700, 1300), 2000) * r.uniform(0.1, 1)
            at: int = int(r.uniform(0, seconds - 0.5) * RATE)
            pan: float = r.uniform(0.15, 0.85)
            x[at : at + len(drop)] += drop[:, None] * np.array([1 - pan, pan])
        return norm(room(r, x, 2.2, 0.6, 4500))

    def ticking(r, seconds: float, rate: float, drop: float) -> Sound:
        x: Sound = np.zeros((length(seconds + 0.5), 2))
        for k in range(int(seconds * rate)):
            piece: Sound = pitch(s.get("tock:*", k), drop - (k % 2) * 2)
            at: int = int(k / rate * RATE)
            x[at : at + len(piece)] += piece[: len(x) - at, None] * np.array([0.6, 0.4] if k % 2 else [0.4, 0.6])
        return norm(x)

    def rumbling(r, seconds: float, dark: float) -> Sound:
        return stereo(lambda: norm(low(noise(r, seconds, 1.9), dark, 3) * wander(r, seconds, 0.8, 0.25, 1)))

    def lava(r, seconds: float) -> Sound:
        return mix(rumbling(r, seconds, 170), stereo(lambda: bubbles(r, seconds, 5, 55, 190)) * 0.6, stereo(lambda: flames(r, seconds, 260, 8)) * 0.3)

    def storm(r, seconds: float, rolls: int) -> Sound:
        x: Sound = np.zeros((length(seconds), 2))
        for _ in range(rolls):
            roll: Sound = low(rumble(r, r.uniform(4, 7), 130, 8, 0.4), 700)
            at: int = int(r.uniform(0, seconds - 7.5) * RATE)
            pan: float = r.uniform(0.25, 0.75)
            x[at : at + len(roll)] += roll[: len(x) - at, None] * np.array([1 - pan, pan]) * r.uniform(0.4, 1)
        return norm(room(r, x, 2.8, 0.5, 2000))

    def surf(r, seconds: float) -> Sound:
        x: Sound = np.zeros((length(seconds + 6), 2))
        at: float = 0
        k: int = 0
        while at < seconds:
            wave: Sound = pitch(s.raw("beach:*", k, 1), -3)
            wave = fades(norm(high(wave, 80)), 0.8, 1.2)
            start: int = int(at * RATE)
            pan: float = r.uniform(0.3, 0.7)
            x[start : start + len(wave)] += wave[: len(x) - start, None] * np.array([1 - pan, pan]) * r.uniform(0.6, 1)
            at += r.uniform(2.2, 3.6)
            k += 1
        return norm(mix(norm(x), wind(r, seconds, 200, 500, 0) * 0.25))

    def bed(name: str, seconds: int, make, target: float = -21) -> Recipe:
        return a(name, 1, lambda v, r: looped(make(r, seconds + 3.0), seconds, 2.5), target=target, wide=True, loop=seconds)

    return [
        bed("ambience_cave_air", 24, lambda r, t: mix(wind(r, t, 140, 420, 0.1), rumbling(r, t, 110) * 0.4)),
        bed("ambience_cave_drip_bed", 24, lambda r, t: drips(r, t, 1.3), -24),
        bed("ambience_cave_drips", 20, lambda r, t: drips(r, t, 2.6), -24),
        bed("ambience_cave_room", 24, lambda r, t: mix(record("dungeon:", 0, 8, t), wind(r, t, 120, 300, 0) * 0.25)),
        bed("ambience_cave_rumble", 20, lambda r, t: rumbling(r, t, 95)),
        bed("ambience_drone_dark", 28, lambda r, t: mix(hum(r, [55, 58.27, 82.4, 110], t, 700), record("eerie:atmoseerie01", 0, 0, 19.9) * 0.0)),
        bed("ambience_drone_low", 24, lambda r, t: hum(r, [41.2, 55, 82.4], t, 420)),
        bed("ambience_fire", 20, lambda r, t: fire(r, t, 380, 18)),
        bed("ambience_hall_1", 24, lambda r, t: mix(record("dungeon:", 0, 50, t), hum(r, [73.4, 110, 146.8], t, 600) * 0.4)),
        bed("ambience_hall_air", 24, lambda r, t: wind(r, t, 180, 520, 0.05)),
        bed("ambience_hall_storm", 32, lambda r, t: mix(rain(r, t) * 0.35, wind(r, t, 180, 700, 0.12) * 0.7, storm(r, t, 5) * 0.8)),
        bed("ambience_hall_wind", 24, lambda r, t: wind(r, t, 240, 760, 0.3)),
        bed("ambience_hideout_fire", 28, lambda r, t: mix(fire(r, t, 330, 13), looped(record("hearth:", 0, 0.5, 28), t, 1.5) * 0.7)),
        bed("ambience_hideout_storm", 28, lambda r, t: mix(low(rain(r, t), 1800) * 0.5, storm(r, t, 4))),
        bed("ambience_lava_bed", 24, lava),
        bed("ambience_lava_flow", 20, lambda r, t: mix(rumbling(r, t, 240), stereo(lambda: bubbles(r, t, 9, 70, 260)) * 0.5)),
        bed("ambience_lava_heat", 20, lambda r, t: mix(wind(r, t, 350, 1300, 0), fire(r, t, 300, 9) * 0.6)),
        bed("ambience_lobby_drone", 32, lambda r, t: hum(r, [55, 82.4, 110, 123.5], t, 900)),
        bed("ambience_lobby_wind", 30, lambda r, t: mix(wind(r, t, 200, 800, 0.35), storm(r, t, 3) * 0.4)),
        bed("ambience_mended_loom", 24, lambda r, t: mix(ticking(r, t, 2, -7) * 0.4, stereo(lambda: gears(r, t, 1.3, [pitch(s.get("mw:wood_squeak,wood_misc_0", k), -5) for k in range(6)])[: length(t)]) * 0.35, rumbling(r, t, 130) * 0.7)),
        bed("ambience_mist_air", 24, lambda r, t: wind(r, t, 500, 1700, 0.05, 0.4)),
        bed("ambience_mist_drone", 28, lambda r, t: hum(r, [73.4, 110, 164.8], t, 800)),
        a("ambience_mist_gust", 4, lambda v, r: fades(wind(r, 4.0, 260, 1000, 0.35), 1.4, 1.8), target=-18, wide=True, wet=0.2, tail=1.5),
        bed("ambience_mist_wind", 32, lambda r, t: wind(r, t, 220, 820, 0.25)),
        bed("ambience_reeds", 20, lambda r, t: mix(wind(r, t, 900, 3200, 0.02, 0.3), stereo(lambda: crackle(r, t, 9, 2500, 9000)) * 0.2)),
        bed("ambience_shore", 32, surf),
        bed("ambience_still_mist", 28, lambda r, t: mix(wind(r, t, 300, 900, 0.12, 0.6), room(r, stereo(lambda: shimmer(r, t - 1, [1318, 1760, 2637], 0.5, 0.9)[: length(t)]), 3, 0.7) * 0.18)),
        bed("ambience_storm_ridge", 32, lambda r, t: mix(looped(record("wind:wind1,wind4", 0, 2, 40), t, 2) * 0.6, storm(r, t, 6) * 0.9, wind(r, t, 200, 900, 0.3) * 0.5)),
        bed("ambience_torch_fire", 16, lambda r, t: fire(r, t, 520, 22)),
        bed("ambience_wind_cave", 24, lambda r, t: room(r, wind(r, t, 160, 480, 0.35), 2.5, 0.4, 1800)),
        bed("ambience_wind_fort", 24, lambda r, t: wind(r, t, 260, 950, 0.4)),
        bed("ambience_wind_hollow", 24, lambda r, t: room(r, wind(r, t, 180, 560, 0.6), 2, 0.3, 2500)),
        bed("ambience_wind_low", 28, lambda r, t: wind(r, t, 90, 320, 0.05, 1.2)),
        bed("ambience_wind_storm", 30, lambda r, t: mix(looped(record("wind:wind2,wind5", 1, 5, 40), t, 2) * 0.6, wind(r, t, 300, 1500, 0.45))),
        bed("clock_tick_loop", 12, lambda r, t: ticking(r, t, 1, -2), -24),
        bed("vent_hiss_loop", 16, lambda r, t: stereo(lambda: high(noise(r, t, 0.3), 1500) * wander(r, t, 1.6, 0.25, 1)), -24),
        *[a(f"music_pad_{name}", 1, lambda v, r, notes=notes: fades(room(r, pad_chord(r, notes, 12, 1300), 3.5, 0.6, 3000), 3.5, 6), target=-20, wide=True) for name, notes in CHORDS.items()],
    ]


CHORDS: dict[str, list[float]] = {
    "am": [110, 164.81, 220, 261.63, 329.63],
    "c": [130.81, 196, 261.63, 329.63, 392],
    "em": [82.41, 164.81, 196, 246.94, 329.63],
    "f": [87.31, 174.61, 220, 261.63, 349.23],
    "fmaj7": [87.31, 174.61, 220, 261.63, 329.63],
    "g": [98, 196, 246.94, 293.66, 392],
    "high": [440, 659.26, 880],
}
