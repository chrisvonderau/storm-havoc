from build_types import Recipe, Studio
from dsp import Sound, band, curve, drive, fades, high, hit, low, mix, noise, norm, pitch, room, shaped, swept, tone, trim
from synths import arc, bell, boom, bubbles, chime, crackle, flames, later, rumble, shimmer, swell, thunder_crack, voices, wander, whoosh, zap


def combat(s: Studio) -> list[Recipe]:
    get = s.get
    part = s.part

    def meat(v: int, r) -> Sound:
        return mix(get("c1:slam_0", v) * 0.55, low(get("c1:hit_0", v), 5000), get("mud:mud_08,mud_10,mud_13,mud_15,mud_24", v) * 0.6, boom(0.22, 82, 0.05) * 0.8)

    def bonk(v: int, r) -> Sound:
        return mix(get("mw:wood_hit_0", v) * 0.8, pitch(get("rpg:item_wood_0,wood_0", v), 3) * 0.7, high(get("brk:wood_breaking", v), 900) * 0.55, boom(0.16, 120, 0.035) * 0.5)

    def plate(v: int, r) -> Sound:
        return mix(get("brk:metal_hit", v), get("mw:metal_hit_0", v + 1) * 0.6, get("brk:rock_hit,rock_falling_02,rock_falling_08", v) * 0.7, boom(0.2, 95, 0.05) * 0.8)

    def shell(v: int, r) -> Sound:
        return mix(pitch(get("brk:wood_breaking", v), -3), get("ad:bite-small", v) * 0.6, get("brk:hit_0", v) * 0.5, boom(0.14, 140, 0.03) * 0.5)

    def finish(base: Sound, r, ring: float, weight: float = 1) -> Sound:
        return mix(drive(norm(base), 1.6), later(chime(ring, 0.5, 0.1) * 0.22, 0.005), boom(0.4, 58, 0.11, 2.6) * weight, high(noise(r, 0.12), 3000) * hit(0.12, 0.001, 0.02) * 0.4)

    def slam(v: int, r, hz: float, seconds: float) -> Sound:
        return mix(boom(seconds, hz, seconds * 0.24, 2.6), get("c1:slam_0", v) * 0.6, pitch(get("brk:rock_falling", v), -5) * 0.5, rumble(r, seconds, 160, 4, 0.01) * 0.45)

    def fire_hit(v: int, r) -> Sound:
        return mix(get("rpg:spell_fire_0", v) * 0.8, boom(0.3, 75, 0.07) * 0.9, crackle(r, 0.45, 120) * hit(0.45, 0.001, 0.13) * 0.6)

    def fire_burst(v: int, r, seconds: float, weight: float) -> Sound:
        return mix(flames(r, seconds) * hit(seconds, 0.01, seconds * 0.22), boom(seconds, 50, 0.2, 3) * weight, get("fs:=*staff ?-audio,=*staff 1?-audio", v + 1)[:66150] * 0.6, crackle(r, seconds, 90) * hit(seconds, 0.01, 0.25) * 0.45)

    def swing(v: int, r, lo: float, hi: float, seconds: float) -> Sound:
        return mix(whoosh(r, seconds, lo, hi, 0.4), pitch(get("sh:*", v), 0) * 0.55, later(get("rpg:blade_0", v) * 0.16, seconds * 0.12))

    def water(v: int, r, weight: float) -> Sound:
        return mix(get("wt:splash_0,splash_1", v), pitch(get("wt:splash_0,splash_1", v + 4), -7) * weight, low(noise(r, 0.9, 1), 1400) * hit(0.9, 0.02, 0.22) * 0.5 * weight, boom(0.5, 60, 0.12) * weight * 0.7)

    def surge(v: int, r, seconds: float) -> Sound:
        base: Sound = s.raw("beach:*", v, 1)[: round(44100 * seconds)]
        return mix(norm(base) * curve(len(base) / 44100, [(0, 0), (0.35, 1), (1, 0)]), whoosh(r, seconds, 180, 1500, 0.4, 2) * 0.7, bubbles(r, seconds * 0.8, 24, 250, 900) * 0.2)

    def gust(r, seconds: float, lo: float, hi: float) -> Sound:
        return mix(whoosh(r, seconds, lo, hi, 0.35, 0.9), whoosh(r, seconds * 0.8, lo * 2, hi * 2.2, 0.5, 0.5) * 0.35)

    def bolt(v: int, r) -> Sound:
        return mix(zap(r, 0.32, 5200, 140, 0.07) * 0.6, arc(r, 0.45, 110, 9000, 0.11), whoosh(r, 0.4, 500, 4200, 0.2) * 0.6, boom(0.25, 70, 0.06) * 0.6)

    def quake(v: int, r) -> Sound:
        return mix(boom(1.5, 44, 0.32, 2.8, 3), rumble(r, 1.5, 140, 5, 0.01) * 0.6, later(get("brk:rock_falling", v) * 0.35, 0.05), get("rock:*", 0) * 0.5)

    def ghost(v: int, r, seconds: float, low_note: float) -> Sound:
        base: Sound = part("gho:*", v, 0.3, 1.0)[: round(44100 * seconds)]
        return mix(fades(base, 0.03, seconds * 0.4) * 0.7, whoosh(r, seconds, 300, 1100, 0.3, 1) * 0.4, fades(voices(r, [low_note, low_note * 1.19], seconds, 1200), 0.08, seconds * 0.5) * 0.35)

    a = Recipe
    return [
        a("hit_flesh", 5, meat),
        a("hit_wood", 4, bonk),
        a("hit_shell", 5, plate),
        a("hit_chitin", 4, shell),
        a("bone_hit", 5, lambda v, r: mix(get("brk:wood_breaking", v), get("mw:wood_hit_0", v) * 0.7, get("rpg:item_wood_0", v) * 0.6, boom(0.15, 110, 0.03) * 0.5)),
        a("crit_hit", 4, lambda v, r: finish(meat(v, r), r, 1900)),
        a("hit_hide_crit", 3, lambda v, r: finish(meat(v + 2, r), r, 1500)),
        a("hit_bone_crit", 3, lambda v, r: finish(mix(bonk(v, r), get("brk:breaking", v) * 0.7), r, 2300)),
        a("hit_chitin_crit", 3, lambda v, r: finish(mix(shell(v, r), get("mud:*", v) * 0.5), r, 2100)),
        a("hit_shell_crit", 3, lambda v, r: finish(mix(plate(v, r), get("sw:clash", v) * 0.5), r, 2700)),
        a("hit_stone_crit", 3, lambda v, r: finish(get("brk:rock_breaking", v), r, 1300, 1.2)),
        a("hit_shield", 4, lambda v, r: mix(get("sw:clash", v), get("mw:metal_sheet_0", v) * 0.8, bell(520 + v * 40, 0.7, 0.14) * 0.35, boom(0.25, 90, 0.06)), wet=0.12),
        a("sword_swing_light", 5, lambda v, r: swing(v, r, 500, 3400 + v * 200, 0.26)),
        a("sword_swing_heavy", 5, lambda v, r: mix(swing(v, r, 260, 2200, 0.4), whoosh(r, 0.42, 120, 700, 0.45) * 0.7)),
        a("sword_slash", 4, lambda v, r: mix(swing(v, r, 600, 4200, 0.28), later(get("sw:=sword.?,=*sword.?", v) * 0.4, 0.03))),
        a("swing_blunt", 4, lambda v, r: whoosh(r, 0.36, 160, 900, 0.45)),
        a("heavy_whoosh", 5, lambda v, r: mix(whoosh(r, 0.6, 110, 850, 0.45), whoosh(r, 0.5, 300, 1800, 0.5) * 0.45, tone(curve(0.6, [(0, 45), (0.5, 80), (1, 40)]), 0.6) * curve(0.6, [(0, 0), (0.45, 0.5), (1, 0)]))),
        a("crossbow_shot", 4, lambda v, r: mix(get("mw:metal_spring_0,wood_hit_0", v) * 0.7, get("rpg:wood_0", v) * 0.7, whoosh(r, 0.24, 700, 3800, 0.15) * 0.7, tone(curve(0.18, [(0, 190), (1, 120)]), 0.18, "saw") * hit(0.18, 0.001, 0.03) * 0.5)),
        a("crossbow_heavy", 3, lambda v, r: mix(pitch(get("mw:wood_slam_0", v), -3), get("mw:metal_spring_0", v) * 0.5, whoosh(r, 0.4, 350, 2400, 0.15) * 0.8, boom(0.3, 85, 0.07))),
        a("bolt_flight", 4, lambda v, r: whoosh(r, 0.3, 900, 3600, 0.3, 0.7)),
        a("bolt_whoosh", 4, lambda v, r: mix(whoosh(r, 0.42, 500, 3000, 0.25), arc(r, 0.4, 120, 9000, 0.12) * 0.35)),
        a("bolt_impact", 4, lambda v, r: mix(thunder_crack(r, 0.6) * hit(0.6, 0.001, 0.13), arc(r, 0.4, 80, 8000, 0.1) * 0.5, boom(0.4, 62, 0.1))),
        a("bolt_zap", 4, bolt),
        a("storm_bolt_cast", 5, lambda v, r: mix(bolt(v, r), whoosh(r, 0.35, 900, 5000, 0.12) * 0.5)),
        a("storm_bolt_hit", 5, lambda v, r: mix(thunder_crack(r, 0.7) * hit(0.7, 0.001, 0.16), zap(r, 0.3, 2600, 90, 0.08) * 0.55, boom(0.45, 58, 0.11))),
        a("electric_crackle", 4, lambda v, r: mix(arc(r, 0.7, 90, 9000, 0.2), crackle(r, 0.7, 160, 2000, 13000) * hit(0.7, 0.002, 0.2) * 0.7)),
        a("storm_crackle", 4, lambda v, r: mix(arc(r, 0.95, 70, 7500, 0.28), rumble(r, 0.9, 200, 3, 0.02) * 0.45)),
        a("storm_snap", 4, lambda v, r: mix(crackle(r, 0.18, 300, 1500, 14000) * hit(0.18, 0.001, 0.04), zap(r, 0.16, 4200, 300, 0.03) * 0.7, boom(0.15, 120, 0.03) * 0.5)),
        a("spark_snap", 4, lambda v, r: mix(crackle(r, 0.14, 260, 2500, 15000) * hit(0.14, 0.001, 0.03), zap(r, 0.1, 6000, 800, 0.02) * 0.6)),
        a("spark_tick", 5, lambda v, r: crackle(r, 0.09, 160, 3500, 15000) * hit(0.09, 0.001, 0.02), target=-19),
        a("squall_bolt_crackle", 4, lambda v, r: mix(arc(r, 0.35, 150, 11000, 0.1), whoosh(r, 0.35, 700, 3500, 0.2) * 0.6)),
        a("storm_hum", 3, lambda v, r: mix(tone(wander(r, 1.3, 9, 92, 104), 1.3, "saw") * 0.35, tone(wander(r, 1.3, 9, 184, 208), 1.3) * 0.5, arc(r, 1.3, 95, 5000, 0.8) * 0.25) * curve(1.3, [(0, 0), (0.25, 1), (0.7, 0.7), (1, 0)])),
        a("storm_rumble", 4, lambda v, r: rumble(r, 2.0, 190, 6, 0.06)),
        a("storm_fade", 3, lambda v, r: mix(rumble(r, 1.4, 260, 3, 0.02) * 0.6, whoosh(r, 1.3, 250, 1800, 0.12) * 0.7, arc(r, 0.6, 130, 7000, 0.12) * 0.3)),
        a("thunder_crack", 5, lambda v, r: mix(thunder_crack(r, 1.6), rumble(r, 1.9, 210, 6, 0.01) * 0.6), wide=True, wet=0.12, tail=1.2),
        a("thunder_close", 4, lambda v, r: mix(thunder_crack(r, 2.0), rumble(r, 4.2, 190, 10, 0.02) * 0.9), wide=True, wet=0.2, tail=2),
        a("thunder_close_sharp", 4, lambda v, r: mix(thunder_crack(r, 1.4, 1.7), later(rumble(r, 3.0, 230, 8, 0.02) * 0.6, 0.05)), wide=True, wet=0.2, tail=1.8),
        a("thunder_distant", 4, lambda v, r: rumble(r, 5.0, 130, 9, 0.35), wide=True, wet=0.35, tail=2.5),
        a("thunder_far", 4, lambda v, r: low(rumble(r, 6.0, 100, 10, 0.5), 420), wide=True, wet=0.4, tail=3),
        a("thunder_rumble", 3, lambda v, r: rumble(r, 5.5, 150, 12, 0.25), wide=True, wet=0.3, tail=2.5),
        a("ground_boom", 5, quake, wet=0.1, tail=0.9),
        a("ground_slam", 5, lambda v, r: slam(v, r, 56, 0.9)),
        a("slam_heavy", 4, lambda v, r: slam(v + 2, r, 66, 0.6)),
        a("rock_slam", 4, lambda v, r: mix(slam(v, r, 60, 0.7), get("brk:rock_breaking", v), get("rpg:stones_0", v) * 0.5)),
        a("fire_ignite", 4, lambda v, r: mix(get("rpg:spell_fire_0", v + 1) * 0.8, whoosh(r, 0.6, 180, 1600, 0.18) * 0.7, crackle(r, 0.6, 60) * 0.3)),
        a("fire_crack", 4, lambda v, r: mix(crackle(r, 0.3, 140, 900, 9000, 0.003) * hit(0.3, 0.001, 0.07), boom(0.2, 100, 0.04) * 0.6)),
        a("fire_hit", 4, fire_hit),
        a("fire_strike", 5, lambda v, r: mix(fire_hit(v + 2, r), get("c1:hit_0", v) * 0.4)),
        a("fire_blast", 3, lambda v, r: fire_burst(v, r, 1.4, 1.1), wet=0.08),
        a("fire_burst_blast", 3, lambda v, r: fire_burst(v + 3, r, 1.3, 1.2), wet=0.08),
        a("fire_burst_bloom", 3, lambda v, r: mix(fire_burst(v + 6, r, 1.5, 1), whoosh(r, 1.0, 140, 900, 0.2) * 0.6), wet=0.08),
        a("fire_burst_gather", 3, lambda v, r: swell(mix(flames(r, 0.8), whoosh(r, 0.8, 200, 1800, 0.85) * 0.8), 0.7)),
        a("fire_burst_ignite", 3, lambda v, r: mix(whoosh(r, 0.5, 220, 2400, 0.3), get("rpg:spell_fire_0", v) * 0.7)),
        a("fire_extinguish", 4, lambda v, r: band(noise(r, 0.9, 0.3), 1400, 9000) * curve(0.9, [(0, 0), (0.05, 1), (0.3, 0.4), (1, 0)]) * wander(r, 0.9, 18, 0.5, 1)),
        a("fire_slam_crash", 3, lambda v, r: mix(slam(v, r, 52, 1.0), fire_burst(v, r, 1.2, 0.6))),
        a("fire_slam_split", 3, lambda v, r: mix(slam(v, r, 48, 1.2), get("brk:rock_breaking", v) * 0.7, fire_burst(v + 2, r, 1.4, 0.7), thunder_crack(r, 0.8) * 0.35), wet=0.1),
        a("fire_slam_swing", 3, lambda v, r: mix(whoosh(r, 0.6, 120, 1300, 0.5), flames(r, 0.6) * curve(0.6, [(0, 0), (0.5, 0.6), (1, 0)]))),
        a("banked_fire_rise", 3, lambda v, r: mix(flames(r, 1.4) * curve(1.4, [(0, 0), (0.45, 1), (1, 0)]), whoosh(r, 1.3, 120, 900, 0.5) * 0.7)),
        a("banked_fire_surge", 3, lambda v, r: fire_burst(v + 8, r, 1.3, 1.2)),
        a("burn_sizzle", 4, lambda v, r: mix(high(noise(r, 0.7), 3000) * hit(0.7, 0.01, 0.16), crackle(r, 0.7, 90) * hit(0.7, 0.01, 0.2) * 0.7), target=-19),
        a("ember_bed", 4, lambda v, r: fades(flames(r, 1.6, 380, 34), 0.25, 0.7), target=-19),
        a("flare_crackle", 5, lambda v, r: mix(flames(r, 0.5) * hit(0.5, 0.01, 0.13), crackle(r, 0.5, 110) * hit(0.5, 0.002, 0.14))),
        a("ember_swift_burst", 3, lambda v, r: fire_burst(v, r, 0.9, 0.9)),
        a("ember_swift_landing", 3, lambda v, r: mix(fire_burst(v + 4, r, 1.0, 1), slam(v, r, 64, 0.5) * 0.6)),
        a("ember_swift_launch", 3, lambda v, r: mix(whoosh(r, 0.6, 250, 3200, 0.3), get("rpg:spell_fire_0", v + 3) * 0.6)),
        a("ember_swift_takeoff", 3, lambda v, r: mix(whoosh(r, 0.8, 180, 2800, 0.35), flames(r, 0.8) * hit(0.8, 0.02, 0.2) * 0.8, boom(0.35, 70, 0.08) * 0.6)),
        a("firebird_cast", 3, lambda v, r: mix(whoosh(r, 0.8, 300, 2600, 0.3), pitch(get("cr1:scream_0", v), 5)[:30000] * 0.25, flames(r, 0.8) * 0.4)),
        a("firebird_cry", 4, lambda v, r: mix(pitch(part("bat:bat", v, 0.2, 0.3), -5) * 0.7, pitch(get("cr1:scream_01", 0), 3 + v) * 0.5, flames(r, 0.6) * 0.25), wet=0.2, tail=0.9),
        a("firebird_flock", 3, lambda v, r: mix(*[later(pitch(whoosh(r, 0.2, 300, 1300, 0.4), r.uniform(-3, 4)) * r.uniform(0.3, 1), r.uniform(0, 0.8)) for _ in range(12)])),
        a("firebird_wings", 5, lambda v, r: mix(*[later(mix(whoosh(r, 0.2, 200, 1100, 0.35), get("ken:cloth", v + k) * 0.3), k * r.uniform(0.11, 0.15)) for k in range(3)], flames(r, 0.5) * 0.25)),
        a("firewall_draw", 3, lambda v, r: mix(whoosh(r, 0.9, 200, 1700, 0.6), flames(r, 0.9) * 0.4)),
        a("firewall_flare", 3, lambda v, r: fire_burst(v + 1, r, 0.9, 0.8)),
        a("firewall_rise", 4, lambda v, r: mix(flames(r, 1.0) * curve(1.0, [(0, 0), (0.25, 1), (1, 0)]), whoosh(r, 0.8, 160, 1500, 0.3) * 0.6)),
        a("firewall_slam_impact", 3, lambda v, r: mix(slam(v, r, 60, 0.6), fire_burst(v, r, 0.8, 0.4))),
        a("firewheel_turn", 4, lambda v, r: mix(whoosh(r, 0.55, 200, 1900, 0.5), whoosh(r, 0.45, 500, 3000, 0.6) * 0.5, flames(r, 0.6) * curve(0.6, [(0, 0.1), (0.5, 0.7), (1, 0)]))),
        a("flashover_burst", 4, lambda v, r: fire_burst(v + 5, r, 0.9, 1)),
        a("flashover_flare", 3, lambda v, r: mix(get("rpg:spell_fire_0", v), flames(r, 0.7) * hit(0.7, 0.01, 0.18))),
        a("bellows_inhale", 3, lambda v, r: whoosh(r, 0.9, 200, 1500, 0.85, 0.9)),
        a("bellows_gust", 3, lambda v, r: mix(gust(r, 0.9, 170, 1300), flames(r, 0.9) * hit(0.9, 0.03, 0.25) * 0.6)),
        a("bellows_blast", 3, lambda v, r: mix(fire_burst(v, r, 1.1, 1), gust(r, 0.9, 200, 1500) * 0.6)),
        a("bellows_boom", 3, lambda v, r: mix(boom(1.0, 48, 0.24, 2.8), fire_burst(v + 2, r, 1.0, 0.8))),
        a("bellows_flare", 3, lambda v, r: fire_burst(v + 7, r, 1.0, 0.8)),
        a("lava_erupt", 3, lambda v, r: mix(fire_burst(v, r, 1.8, 1.2), bubbles(r, 1.3, 26, 70, 260) * 0.6, rumble(r, 1.6, 150, 4, 0.02) * 0.6)),
        a("lava_boil", 3, lambda v, r: mix(bubbles(r, 1.5, 22, 60, 240), low(noise(r, 1.6, 1.4), 300) * curve(1.6, [(0, 0), (0.3, 0.5), (1, 0)]), pitch(get("wt:slime_0", v), -10) * 0.5)),
        a("lava_bubble", 5, lambda v, r: mix(bubbles(r, 0.4, 9, 70, 220), pitch(get("wt:bubble_0", v), -12) * 0.7)),
        a("lava_glop", 5, lambda v, r: mix(pitch(get("mud:*", v * 3), -8), bubbles(r, 0.2, 9, 90, 260) * 0.5)),
        a("water_cast", 4, lambda v, r: mix(whoosh(r, 0.7, 250, 1700, 0.35, 1.6) * 0.8, get("wt:splash_0", v) * 0.6, bubbles(r, 0.5, 20, 400, 1400) * 0.25)),
        a("water_splash", 5, lambda v, r: water(v, r, 0.4)),
        a("water_crash", 4, lambda v, r: water(v + 3, r, 0.8)),
        a("water_crash_heavy", 4, lambda v, r: mix(water(v + 5, r, 1.3), surge(v, r, 1.9) * 0.6), wet=0.1),
        a("water_douse", 4, lambda v, r: mix(water(v + 7, r, 0.3), high(noise(r, 0.8), 2500) * curve(0.8, [(0, 0), (0.1, 0.35), (1, 0)]))),
        a("water_surge", 4, lambda v, r: surge(v, r, 1.8)),
        a("water_sweep", 4, lambda v, r: mix(whoosh(r, 0.8, 260, 1600, 0.45, 2), get("wt:splash_1", v) * 0.35)),
        a("water_swell", 3, lambda v, r: swell(surge(v, r, 1.8), 0.9)),
        a("water_settle", 3, lambda v, r: mix(surge(v + 1, r, 1.6) * 0.6, bubbles(r, 1.3, 14, 400, 1300) * 0.3), target=-19),
        a("water_lap", 5, lambda v, r: mix(pitch(get("wt:splash_0", v + 8), -4) * 0.4, low(norm(s.raw("beach:*", v, 1)[20000:60000]), 1800) * curve(40000 / 44100, [(0, 0), (0.4, 1), (1, 0)])), target=-20),
        a("wave_arrival", 3, lambda v, r: mix(surge(v, r, 1.9), rumble(r, 2.4, 160, 4, 0.2) * 0.7, water(v, r, 1) * 0.4), wet=0.15, tail=1.2),
        a("squall_gust", 4, lambda v, r: gust(r, 1.1, 250, 1700)),
        a("squall_rise", 4, lambda v, r: mix(gust(r, 1.6, 180, 1900), rumble(r, 1.5, 200, 3, 0.2) * 0.5)),
        a("tailwind_gust", 4, lambda v, r: gust(r, 0.8, 350, 2100)),
        a("tailwind_whisk", 5, lambda v, r: whoosh(r, 0.35, 700, 3200, 0.4, 0.8)),
        a("millwheel_gale", 3, lambda v, r: gust(r, 1.2, 200, 1400)),
        a("millwheel_whoosh", 4, lambda v, r: mix(whoosh(r, 0.5, 200, 1600, 0.45), whoosh(r, 0.42, 420, 2600, 0.6) * 0.5)),
        a("breaker_whirl", 3, lambda v, r: mix(surge(v, r, 1.4), gust(r, 1.1, 200, 1500) * 0.7)),
        a("gale_pounce", 4, lambda v, r: mix(gust(r, 0.6, 300, 2300), part("dog:snarl,growl", v, 0.2, 0.2) * 0.4)),
        a("dodge_whoosh", 5, lambda v, r: mix(whoosh(r, 0.36, 280, 1900, 0.35), get("ken:cloth", v) * 0.35)),
        a("dodge_land", 4, lambda v, r: mix(get("step:*", v), boom(0.18, 80, 0.04) * 0.7, get("ken:cloth", v) * 0.3)),
        a("wisp_whoosh", 4, lambda v, r: mix(whoosh(r, 0.6, 500, 2600, 0.4, 0.6), fades(voices(r, [440, 660], 0.6, 2600), 0.1, 0.3) * 0.2)),
        a("hex_charge", 4, lambda v, r: mix(swell(tone(curve(0.9, [(0, 90), (1, 230)]), 0.9, "saw"), 0.8) * 0.35, whoosh(r, 0.9, 200, 1500, 0.8) * 0.6, fades(voices(r, [147, 156], 0.9), 0.3, 0.1) * 0.5)),
        a("hex_impact", 4, lambda v, r: mix(boom(0.45, 70, 0.11), get("mag:*", v) * 0.35, whoosh(r, 0.35, 300, 2200, 0.1) * 0.5, get("brk:glass_hit,glass_falling", v) * 0.3)),
        a("hex_orb_launch", 4, lambda v, r: mix(whoosh(r, 0.5, 250, 1600, 0.25), tone(curve(0.4, [(0, 420), (1, 130)]), 0.4) * hit(0.4, 0.005, 0.12) * 0.7, get("rpg:spell_0", v) * 0.3)),
        a("shadow_cast", 4, lambda v, r: mix(ghost(v, r, 1.0, 110), boom(0.6, 55, 0.15) * 0.6, whoosh(r, 0.8, 900, 200, 0.3) * 0.5)),
        a("shade_breath", 5, lambda v, r: mix(band(noise(r, 0.8, 0.4), 500, 3200) * curve(0.8, [(0, 0), (0.35, 0.8), (1, 0)]) * wander(r, 0.8, 10, 0.4, 1), ghost(v, r, 0.8, 130) * 0.5)),
        a("shade_hush", 4, lambda v, r: mix(whoosh(r, 0.9, 1800, 380, 0.3, 0.9), ghost(v + 2, r, 0.9, 98) * 0.35)),
        a("ghost_horn", 3, lambda v, r: shaped(mix(pitch(s.raw("horn:theircoming_0", 0, 1, 9.3, 2.6), -5), fades(voices(r, [73, 110, 147], 2.4, 1300), 0.3, 0.9) * 0.5), [(0, 0), (0.12, 1), (0.5, 0.8), (1, 0)]), wet=0.35, tail=2),
        a("ghost_wave_horn", 3, lambda v, r: mix(fades(voices(r, [98, 147, 196], 1.8, 1700), 0.12, 0.9), surge(v, r, 1.7) * 0.7), wet=0.3, tail=1.6),
        a("frost_fissure", 4, lambda v, r: mix(get("ice:*", v) * 0.7, get("brk:glass_breaking", v) * 0.5, pitch(get("brk:rock_breaking", v), -3) * 0.6, boom(0.4, 70, 0.1) * 0.6)),
        a("razor_shear", 4, lambda v, r: mix(get("rpg:blade_0", v), get("ken:knifeSlice,drawKnife", v) * 0.8, whoosh(r, 0.3, 900, 6000, 0.35) * 0.7)),
        a("spell_flick", 5, lambda v, r: mix(whoosh(r, 0.25, 900, 4200, 0.25), chime(880 + v * 110, 0.35, 0.07) * 0.35, crackle(r, 0.15, 90, 3000, 14000) * 0.35)),
        a("brand_mark", 3, lambda v, r: mix(high(noise(r, 0.5), 3500) * hit(0.5, 0.004, 0.12) * 0.7, arc(r, 0.5, 130, 9000, 0.14), bell(330, 0.6, 0.12) * 0.3)),
        a("brand_burst", 4, lambda v, r: mix(thunder_crack(r, 0.7) * hit(0.7, 0.001, 0.15) * 0.8, get("brk:glass_breaking", v) * 0.45, boom(0.6, 56, 0.14)), wet=0.08),
        a("glitch_tear", 3, lambda v, r: mix(get("sci:weird_0", v) * 0.5, zap(r, 0.4, 2600, 60, 0.15), noise(r, 0.4) * (wander(r, 0.4, 60, -1, 1) > 0.2) * 0.35)),
        a("glitch_return", 3, lambda v, r: norm(mix(zap(r, 0.4, 2600, 60, 0.15), get("ui:glitch", v) * 0.6)[::-1])),
        a("glitch_sub_drop", 2, lambda v, r: drive(tone(curve(1.6, [(0, 120), (0.15, 55), (1, 24)]), 1.6), 2) * curve(1.6, [(0, 1), (0.5, 0.7), (1, 0)])),
        a("time_slow", 3, lambda v, r: mix(tone(curve(1.6, [(0, 420), (1, 60)]), 1.6) * 0.4 * curve(1.6, [(0, 1), (1, 0)]), whoosh(r, 1.6, 1600, 140, 0.1, 1.2), bell(220, 1.6, 0.5) * 0.35, *[later(get("tick:*", 0) * (0.5 - k * 0.08), 0.12 * k * (1 + k * 0.35)) for k in range(5)]), wet=0.25, tail=1.4),
        a("swell_slow", 3, lambda v, r: fades(mix(voices(r, [110, 165, 220, 277 if v else 262], 2.4, 2200), swell(shimmer(r, 1.6, [880, 1320, 1760], 14) * 0.3, 1.2)), 0.9, 0.9), wet=0.3, tail=1.8),
        a("tally_due", 3, lambda v, r: mix(bell(165, 1.8, 0.5), get("sw:clash", v) * 0.5, boom(0.8, 50, 0.2)), wet=0.2, tail=1.4),
        a("clock_strike", 4, lambda v, r: mix(bell(130.8 * (1 + v * 0.004), 3.2, 0.95), bell(261.6, 1.6, 0.3) * 0.25, get("mw:metal_hit_0", v) * 0.25, boom(0.4, 65, 0.08) * 0.4), wet=0.22, tail=2),
        a("bell_chime", 3, lambda v, r: mix(bell(392, 2.4, 0.7), chime(1568, 1.0, 0.2) * 0.12), wet=0.2, tail=1.5),
        a("cracked_bell", 3, lambda v, r: mix(drive(bell(207, 2.2, 0.5), 2), bell(221, 1.4, 0.3) * 0.5, get("mw:metal_sheet_0", v) * 0.35), wet=0.2, tail=1.4),
    ]
