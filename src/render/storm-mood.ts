import { Color } from 'three';
import type { VfxImpact, VfxLightning } from '../../sim/content/types.ts';
import type { MonsterState, World, WorldEvent } from '../../sim/world/types.ts';
import type { EffectKit } from './effect-kit.ts';
import type { Mote } from './hit-matter.ts';

export const STORM_MOOD = {
  hit: 0.012,
  crit: 0.04,
  kill: 0.07,
  elite: 0.22,
  havoc: 0.3,
  phase: 0.7,
  cool: 0.1,
  rise: 1.6,
  fall: 0.35,
  bossFloor: 0.25,
  bossClimb: 0.7,
  critGap: 1.7,
  killGap: 2.6,
  critFlash: 0.32,
  killFlash: 0.5,
  havocFlash: 0.62,
  phaseFlash: 0.95,
  farFlash: 0.3,
  softShare: 0.4,
  critReach: 1.1,
  killReach: 1.6,
  havocReach: 2.6,
  phaseBolts: 5,
  phaseBoltsMobile: 3,
  phaseReach: 3.8,
  phaseGap: 0.13,
  phaseScar: 3.4,
  farFrom: 0.45,
  farLeast: 2.4,
  farMost: 6.5,
  farNear: 11,
  farSpan: 5,
  mobileGap: 2,
  surgeBolts: 3,
} as const;

export const STORM_DEBRIS = {
  chips: 16,
  dust: 6,
  speedMin: 2.4,
  speedMax: 8.5,
  liftMin: 3.5,
  liftMax: 9.5,
  lifeMin: 0.5,
  lifeMax: 1.05,
  sizeMin: 0.03,
  sizeMax: 0.085,
  gravity: 19,
  drag: 0.9,
  colors: [0x5b5850, 0x3d3b38, 0x77715f, 0x2c2b2c],
} as const;

const SKY: Color = new Color(0xb9d2ff);
const HAVOC: Color = new Color(0xd3ecff);
const BOLT: VfxLightning = { forks: 2, glow: 0.7, afterglow: 0.3, jitter: 1.2, width: 1.4, core: 0.85 };
const GREAT_BOLT: VfxLightning = { forks: 4, glow: 1, afterglow: 0.45, jitter: 1.35, width: 2.1, core: 1 };
const ROOTS: VfxLightning = { forks: 2, glow: 0.65, afterglow: 0.35, jitter: 1, width: 1.1, core: 0.8 };
const SMALL: VfxImpact = { sparks: 10, flash: 0.6 };
const LARGE: VfxImpact = { sparks: 26, flash: 1.15 };

export interface StormMoodKit {
  readonly kit: Pick<EffectKit, 'skyStrike' | 'crawl'>;
  readonly char: (x: number, z: number, radius: number) => void;
  readonly crack: (x: number, z: number, radius: number) => void;
  readonly scatter: (x: number, z: number, motes: readonly Mote[]) => void;
  readonly flash: (power: number) => void;
  readonly trauma: (amount: number) => void;
  readonly density: () => number;
  readonly reduced: () => boolean;
  readonly mobile: () => boolean;
}

export interface StormMood {
  readonly level: number;
  handle(events: readonly WorldEvent[], world: World): void;
  update(dt: number, world: World): void;
  clear(): void;
}

export function heatOf(event: WorldEvent): number {
  if (event.type === 'havoc_strike') return STORM_MOOD.havoc;
  if (event.type === 'boss_phase') return STORM_MOOD.phase;
  if (event.type !== 'damage' || event.targetTeam !== 'monster' || event.burn) return 0;
  if (event.killed) return STORM_MOOD.kill;
  return event.crit ? STORM_MOOD.crit : STORM_MOOD.hit;
}

function monsterOf(world: World, id: number): MonsterState | undefined {
  for (const monster of world.monsters) if (monster.id === id) return monster;
  return undefined;
}

export function bossStorm(world: World): number {
  let most: number = 0;
  for (const monster of world.monsters) {
    if (monster.def.boss === null || !monster.alive || !monster.aggro || monster.spawnTime > 0) continue;
    most = Math.max(most, STORM_MOOD.bossFloor + STORM_MOOD.bossClimb * (1 - Math.max(0, monster.life) / monster.maxLife));
  }
  return most;
}

export function stormDebris(x: number, z: number, density: number, random: () => number): Mote[] {
  const between = (low: number, high: number): number => low + (high - low) * random();
  const chips: number = Math.round(STORM_DEBRIS.chips * density);
  const total: number = chips + Math.round(STORM_DEBRIS.dust * density);
  return Array.from({ length: total }, (_: unknown, index: number): Mote => {
    const angle: number = random() * Math.PI * 2;
    const chip: boolean = index < chips;
    const speed: number = between(STORM_DEBRIS.speedMin, STORM_DEBRIS.speedMax) * (chip ? 1 : 0.4);
    return {
      kind: chip ? 'streak' : 'puff',
      x: x + Math.sin(angle) * 0.25,
      y: 0.15,
      z: z + Math.cos(angle) * 0.25,
      vx: Math.sin(angle) * speed,
      vy: between(STORM_DEBRIS.liftMin, STORM_DEBRIS.liftMax) * (chip ? 1 : 0.18),
      vz: Math.cos(angle) * speed,
      life: between(STORM_DEBRIS.lifeMin, STORM_DEBRIS.lifeMax),
      size: chip ? between(STORM_DEBRIS.sizeMin, STORM_DEBRIS.sizeMax) : between(0.3, 0.6),
      stretch: chip ? 0.012 : 0,
      gravity: chip ? STORM_DEBRIS.gravity : -0.3,
      drag: chip ? STORM_DEBRIS.drag : 2.6,
      color: STORM_DEBRIS.colors[Math.min(STORM_DEBRIS.colors.length - 1, Math.floor(random() * STORM_DEBRIS.colors.length))] ?? STORM_DEBRIS.colors[0],
      glow: chip ? 0.75 : 0.5,
      cover: chip ? 0.95 : 0.35,
    };
  });
}

export function createStormMood(deps: StormMoodKit, random: () => number = Math.random): StormMood {
  let level: number = 0;
  let heat: number = 0;
  let clock: number = 0;
  let critAt: number = 0;
  let killAt: number = 0;
  let farAt: number = 0;

  const flash = (power: number): void => deps.flash(deps.reduced() ? power * STORM_MOOD.softShare : power);

  const bolt = (x: number, z: number, reach: number, delay: number, great: boolean): void => {
    deps.char(x, z, reach);
    if (deps.reduced()) return;
    deps.kit.skyStrike(x, z, great ? HAVOC : SKY, great ? GREAT_BOLT : BOLT, reach, great ? LARGE : SMALL, great ? 1 : 0.6, delay);
  };

  const debris = (x: number, z: number): void => deps.scatter(x, z, stormDebris(x, z, deps.density(), random));

  const breakPhase = (monster: MonsterState): void => {
    const { x, z } = monster.pos;
    const bolts: number = deps.mobile() ? STORM_MOOD.phaseBoltsMobile : STORM_MOOD.phaseBolts;
    const turn: number = random() * Math.PI * 2;
    deps.crack(x, z, STORM_MOOD.phaseScar);
    for (let index: number = 0; index < bolts; index += 1) {
      const angle: number = turn + (index / bolts) * Math.PI * 2;
      bolt(x + Math.sin(angle) * STORM_MOOD.phaseReach, z + Math.cos(angle) * STORM_MOOD.phaseReach, STORM_MOOD.killReach, index * STORM_MOOD.phaseGap, index === 0);
    }
    if (!deps.reduced()) deps.kit.crawl(x, z, SKY, ROOTS, STORM_MOOD.phaseReach, bolts, 0);
    debris(x, z);
    flash(STORM_MOOD.phaseFlash);
    deps.trauma(1);
  };

  const onDamage = (event: Extract<WorldEvent, { type: 'damage' }>, world: World): void => {
    if (event.targetTeam !== 'monster' || event.burn || event.sourceId === event.targetId) return;
    if (!world.heroes.some((hero): boolean => hero.id === event.sourceId)) return;
    const { x, z } = event.pos;
    const wait: number = deps.mobile() ? STORM_MOOD.mobileGap : 1;
    if (event.killed) {
      const fallen: MonsterState | undefined = monsterOf(world, event.targetId);
      const elite: boolean = fallen !== undefined && (fallen.def.boss !== null || fallen.def.rank !== null || fallen.def.mods.length > 0);
      if (elite) heat += STORM_MOOD.elite;
      if (!elite && clock < killAt) return;
      killAt = clock + STORM_MOOD.killGap * wait;
      bolt(x, z, STORM_MOOD.killReach, 0, elite);
      if (elite) debris(x, z);
      flash(elite ? STORM_MOOD.havocFlash : STORM_MOOD.killFlash);
      return;
    }
    if (!event.crit || clock < critAt) return;
    critAt = clock + STORM_MOOD.critGap * wait;
    bolt(x, z, STORM_MOOD.critReach, 0, false);
    flash(STORM_MOOD.critFlash);
  };

  const farStrike = (dt: number, world: World): void => {
    if (level < STORM_MOOD.farFrom || bossStorm(world) <= 0) {
      farAt = STORM_MOOD.farLeast;
      return;
    }
    farAt -= dt;
    if (farAt > 0) return;
    const share: number = (level - STORM_MOOD.farFrom) / (1 - STORM_MOOD.farFrom);
    farAt = (STORM_MOOD.farMost + (STORM_MOOD.farLeast - STORM_MOOD.farMost) * share) * (0.75 + random() * 0.5) * (deps.mobile() ? STORM_MOOD.mobileGap : 1);
    const angle: number = random() * Math.PI * 2;
    const reach: number = STORM_MOOD.farNear + random() * STORM_MOOD.farSpan;
    bolt(world.player.pos.x + Math.sin(angle) * reach, world.player.pos.z + Math.cos(angle) * reach, STORM_MOOD.killReach, 0, false);
    flash(STORM_MOOD.farFlash);
  };

  return {
    get level(): number {
      return level;
    },
    handle(events: readonly WorldEvent[], world: World): void {
      let falling: number = 0;
      for (const event of events) {
        heat += heatOf(event);
        if (event.type === 'damage') onDamage(event, world);
        else if (event.type === 'havoc_strike') {
          bolt(event.pos.x, event.pos.z, STORM_MOOD.havocReach, 0, true);
          if (!deps.reduced()) deps.kit.crawl(event.pos.x, event.pos.z, HAVOC, ROOTS, STORM_MOOD.havocReach, 6, 0);
          debris(event.pos.x, event.pos.z);
          flash(STORM_MOOD.havocFlash);
          deps.trauma(event.skill.shake);
        } else if (event.type === 'boss_phase') {
          const boss: MonsterState | undefined = monsterOf(world, event.monsterId);
          if (boss !== undefined) breakPhase(boss);
        } else if (event.type === 'hazard' && event.burst && event.hazard.team === 'monster' && event.hazard.skill.vfx.lightning !== null && falling < STORM_MOOD.surgeBolts && !deps.reduced()) {
          falling += 1;
          deps.kit.skyStrike(event.hazard.pos.x, event.hazard.pos.z, SKY, event.hazard.skill.vfx.lightning, event.hazard.radius, null, event.hazard.skill.vfx.light, 0);
        }
      }
      heat = Math.min(1, heat);
    },
    update(dt: number, world: World): void {
      clock += dt;
      heat = Math.max(0, heat - STORM_MOOD.cool * dt);
      const goal: number = Math.min(1, Math.max(heat, bossStorm(world)));
      const rate: number = goal > level ? STORM_MOOD.rise : STORM_MOOD.fall;
      level += (goal - level) * Math.min(1, rate * dt);
      farStrike(dt, world);
    },
    clear(): void {
      level = 0;
      heat = 0;
      critAt = 0;
      killAt = 0;
      clock = 0;
      farAt = STORM_MOOD.farLeast;
    },
  };
}
