import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dummy, offset, shapeArena, shapeSkill } from '../../test/shape-support.ts';
import type { SkillDef } from '../content/types.ts';
import { applyHit, offenceOf } from './combat.ts';
import { stepHavoc } from './havoc.ts';
import { HAVOC } from './havoc-mark.ts';
import { joinParty } from './party-join.ts';
import type { MonsterState, PlayerState, World, WorldEvent } from './types.ts';

type Strike = Extract<WorldEvent, { type: 'havoc_strike' }>;

const BLOW: SkillDef = shapeSkill('test_fork');
const AHEAD = { x: 0, z: 1 } as const;

function hit(world: World, hero: PlayerState, target: MonsterState): void {
  applyHit(world, offenceOf(hero), target, BLOW, AHEAD);
  stepHavoc(world);
}

function strikes(world: World): readonly Strike[] {
  return world.events.filter((event: WorldEvent): event is Strike => event.type === 'havoc_strike');
}

function pair(): { readonly world: World; readonly friend: PlayerState; readonly target: MonsterState } {
  const world: World = shapeArena([]);
  const friend: PlayerState = joinParty(world, null, offset(-2, 0));
  const target: MonsterState = dummy(world, offset(0, 3));
  return { world, friend, target };
}

void test('two heroes of a party who hit the same monster close together call down one Havoc Strike with bonus damage and a stagger', (): void => {
  const { world, friend, target } = pair();
  hit(world, world.player, target);
  assert.equal(strikes(world).length, 0);
  const before: number = target.life;
  world.time += HAVOC.window - 0.1;
  hit(world, friend, target);
  const [strike] = strikes(world);
  assert.ok(strike !== undefined);
  assert.equal(strikes(world).length, 1);
  assert.deepEqual(strike.heroes, [world.player.id, friend.id]);
  assert.equal(strike.targetId, target.id);
  assert.ok(strike.amount > 0);
  assert.equal(before - target.life, strike.amount + 10);
  assert.ok(target.stagger > 0);
});

void test('hits too far apart, on different monsters or by one hero call nothing', (): void => {
  const { world, friend, target } = pair();
  hit(world, world.player, target);
  hit(world, world.player, target);
  world.time += HAVOC.window + 0.05;
  hit(world, friend, target);
  hit(world, world.player, dummy(world, offset(3, 3)));
  assert.equal(strikes(world).length, 0);
  world.time += 0.2;
  hit(world, world.player, target);
  assert.equal(strikes(world).length, 1);
});

void test('a target rests before it can be struck again, and another target does not wait for it', (): void => {
  const { world, friend, target } = pair();
  const other: MonsterState = dummy(world, offset(3, 3));
  const both = (at: MonsterState): void => {
    hit(world, world.player, at);
    hit(world, friend, at);
  };
  both(target);
  both(target);
  assert.equal(strikes(world).length, 1);
  both(other);
  assert.equal(strikes(world).length, 2);
  world.time += HAVOC.cooldown + 0.01;
  both(target);
  assert.equal(strikes(world).length, 3);
});

void test('a hero alone never calls one, and rolls no extra dice for it', (): void => {
  const world: World = shapeArena([]);
  const target: MonsterState = dummy(world, offset(0, 3));
  for (let blow: number = 0; blow < 6; blow += 1) hit(world, world.player, target);
  assert.equal(strikes(world).length, 0);
  assert.equal(target.havoc, undefined);
});

void test('a partner who has fallen does not finish the pair, and a strike can finish the monster', (): void => {
  const { world, friend, target } = pair();
  hit(world, friend, target);
  friend.alive = false;
  hit(world, world.player, target);
  assert.equal(strikes(world).length, 0);
  friend.alive = true;
  target.life = 11;
  hit(world, friend, target);
  assert.equal(strikes(world)[0]?.killed, true);
  assert.equal(target.alive, false);
});
