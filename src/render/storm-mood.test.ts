import assert from 'node:assert/strict';
import { test } from 'node:test';
import { place } from '../../test/arena-support.ts';
import { dummy, offset, shapeArena, shapeSkill } from '../../test/shape-support.ts';
import type { MonsterState, World, WorldEvent } from '../../sim/world/types.ts';
import { bossStorm, createStormMood, STORM_MOOD } from './storm-mood.ts';
import type { StormMood, StormMoodKit } from './storm-mood.ts';

interface Seen {
  readonly mood: StormMood;
  readonly bolts: number[];
  readonly flashes: number[];
  readonly scars: number[];
}

function watched(options: { readonly reduced?: boolean; readonly mobile?: boolean } = {}): Seen {
  const bolts: number[] = [];
  const flashes: number[] = [];
  const scars: number[] = [];
  const kit: StormMoodKit = {
    kit: { skyStrike: (_x, _z, _color, _look, radius): void => void bolts.push(radius), crawl: (): void => undefined },
    char: (_x, _z, radius): void => void scars.push(radius),
    crack: (_x, _z, radius): void => void scars.push(radius),
    scatter: (): void => undefined,
    flash: (power): void => void flashes.push(power),
    trauma: (): void => undefined,
    density: (): number => 1,
    reduced: (): boolean => options.reduced === true,
    mobile: (): boolean => options.mobile === true,
  };
  return { mood: createStormMood(kit, (): number => 0.5), bolts, flashes, scars };
}

function blow(world: World, target: MonsterState, crit: boolean, killed: boolean): WorldEvent {
  return { type: 'damage', targetId: target.id, sourceId: world.player.id, targetTeam: 'monster', amount: 10, crit, killed, pos: target.pos, direction: { x: 0, z: 1 }, skill: shapeSkill('test_fork'), burn: false, shoveGraced: false };
}

void test('a crit calls lightning, and a flurry of them calls no more than its gap allows', (): void => {
  const world: World = shapeArena([]);
  const target: MonsterState = dummy(world, offset(0, 3));
  const { mood, bolts, flashes } = watched();
  mood.handle([blow(world, target, false, false)], world);
  assert.deepEqual(flashes, []);
  for (let hit: number = 0; hit < 30; hit += 1) {
    mood.handle([blow(world, target, true, false)], world);
    mood.update(0.1, world);
  }
  assert.ok(bolts.length >= 2 && bolts.length <= Math.ceil(3 / STORM_MOOD.critGap) + 1, `${bolts.length} bolts in three seconds`);
  assert.equal(flashes.length, bolts.length);
});

void test('the storm rises while a fight runs hot and settles once it is over', (): void => {
  const world: World = shapeArena([]);
  const target: MonsterState = dummy(world, offset(0, 3));
  const { mood } = watched();
  for (let step: number = 0; step < 60; step += 1) {
    mood.handle([blow(world, target, step % 3 === 0, false)], world);
    mood.update(0.1, world);
  }
  const hot: number = mood.level;
  assert.ok(hot > 0.4, `rose to ${hot}`);
  for (let step: number = 0; step < 400; step += 1) mood.update(0.1, world);
  assert.ok(mood.level < 0.02, `settled at ${mood.level}`);
});

void test('a boss builds the storm as its life falls, and each new phase breaks it over the arena', (): void => {
  const world: World = shapeArena([]);
  const boss: MonsterState = place(world, 'first_to_stop', offset(0, 5));
  boss.aggro = true;
  boss.spawnTime = 0;
  const calm: number = bossStorm(world);
  boss.life = boss.maxLife * 0.1;
  assert.ok(calm > 0 && bossStorm(world) > calm * 2);
  const { mood, bolts, flashes, scars } = watched();
  mood.handle([{ type: 'boss_phase', monsterId: boss.id, phase: 1 }], world);
  assert.equal(bolts.length, STORM_MOOD.phaseBolts);
  assert.equal(flashes.length, 1);
  assert.equal(scars.length, STORM_MOOD.phaseBolts + 1);
  const small = watched({ mobile: true });
  small.mood.handle([{ type: 'boss_phase', monsterId: boss.id, phase: 1 }], world);
  assert.equal(small.bolts.length, STORM_MOOD.phaseBoltsMobile);
  boss.alive = false;
  assert.equal(bossStorm(world), 0);
});

void test('reduced motion keeps the scorch, drops the bolts and softens the flash', (): void => {
  const world: World = shapeArena([]);
  const target: MonsterState = dummy(world, offset(0, 3));
  const { mood, bolts, flashes, scars } = watched({ reduced: true });
  mood.handle([blow(world, target, true, false)], world);
  assert.equal(bolts.length, 0);
  assert.equal(scars.length, 1);
  assert.deepEqual(flashes, [STORM_MOOD.critFlash * STORM_MOOD.softShare]);
});

void test('burns and blows on a hero leave the sky alone', (): void => {
  const world: World = shapeArena([]);
  const target: MonsterState = dummy(world, offset(0, 3));
  const { mood, bolts } = watched();
  const crit: WorldEvent = blow(world, target, true, false);
  assert.ok(crit.type === 'damage');
  mood.handle([{ ...crit, burn: true }, { ...crit, targetTeam: 'player', targetId: world.player.id }], world);
  assert.equal(bolts.length, 0);
});
