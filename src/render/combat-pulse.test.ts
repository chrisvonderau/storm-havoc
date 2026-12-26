import assert from 'node:assert/strict';
import { test } from 'node:test';
import { place } from '../../test/arena-support.ts';
import { dummy, offset, shapeArena, shapeSkill } from '../../test/shape-support.ts';
import { joinParty } from '../../sim/world/party-join.ts';
import type { MonsterState, PlayerState, World, WorldEvent } from '../../sim/world/types.ts';
import type { CombatPulse } from './combat-pulse.ts';
import { combatPulses, emitCombatPulses, lastOfPack, onCombatPulse } from './combat-pulse.ts';
import { createCombatFeel } from './effects-feel.ts';

type Damage = Extract<WorldEvent, { type: 'damage' }>;

function blow(source: number, target: MonsterState, killed: boolean = false, crit: boolean = false): Damage {
  return { type: 'damage', targetId: target.id, sourceId: source, targetTeam: 'monster', amount: 10, crit, killed, pos: target.pos, direction: { x: 0, z: 1 }, skill: shapeSkill('test_fork'), burn: false, shoveGraced: false };
}

function kinds(felt: readonly CombatPulse[]): readonly (readonly [number, string])[] {
  return felt.map((pulse: CombatPulse): readonly [number, string] => [pulse.heroId, pulse.kind]);
}

function elite(world: World, packId: number): MonsterState {
  const base: MonsterState = dummy(world, offset(0, 4));
  const ranked: MonsterState = { ...base, id: base.id + 1000, packId, def: { ...base.def, mods: ['test_swift'] } };
  world.monsters.push(ranked);
  return ranked;
}

void test('each hero feels only the strongest thing that happened to them in a frame', (): void => {
  const world: World = shapeArena([]);
  const friend: PlayerState = joinParty(world, null, offset(-2, 0));
  const target: MonsterState = dummy(world, offset(0, 3));
  assert.deepEqual(kinds(combatPulses([blow(world.player.id, target), blow(world.player.id, target, false, true), blow(friend.id, target)], world)), [[world.player.id, 'crit'], [friend.id, 'hit']]);
});

void test('a boss phase, a Havoc Strike and a finisher reach both heroes', (): void => {
  const world: World = shapeArena([]);
  const friend: PlayerState = joinParty(world, null, offset(-2, 0));
  const boss: MonsterState = place(world, 'first_to_stop', offset(0, 5));
  const both = (kind: string): readonly (readonly [number, string])[] => [[world.player.id, kind], [friend.id, kind]];
  assert.deepEqual(kinds(combatPulses([{ type: 'boss_phase', monsterId: boss.id, phase: 1 }], world)), both('boss_phase'));
  assert.deepEqual(kinds(combatPulses([{ type: 'havoc_strike', targetId: boss.id, heroes: [world.player.id, friend.id], skill: shapeSkill('test_fork'), pos: boss.pos, amount: 5, killed: false }], world)), both('havoc'));
  assert.deepEqual(kinds(combatPulses([blow(friend.id, boss, true)], world)), both('finisher'));
});

void test('listeners hear pulses until they leave', (): void => {
  const world: World = shapeArena([]);
  const target: MonsterState = dummy(world, offset(0, 3));
  const heard: CombatPulse[] = [];
  const leave = onCombatPulse((pulse: CombatPulse): void => void heard.push(pulse));
  emitCombatPulses([blow(world.player.id, target)], world);
  leave();
  emitCombatPulses([blow(world.player.id, target)], world);
  assert.equal(heard.length, 1);
  assert.ok(heard.every((pulse: CombatPulse): boolean => pulse.strength > 0 && pulse.strength <= 1 && pulse.seconds > 0));
});

void test('only the last of a marked pack is a finisher, and reduced motion asks for no slow motion', (): void => {
  const world: World = shapeArena([]);
  const first: MonsterState = elite(world, 77);
  const second: MonsterState = elite(world, 77);
  first.alive = false;
  assert.equal(lastOfPack(world, first), false);
  second.alive = false;
  assert.equal(lastOfPack(world, second), true);
  const plain: MonsterState = dummy(world, offset(4, 4));
  assert.equal(lastOfPack(world, plain), false);
  const moving = createCombatFeel({ punch: (): void => undefined });
  moving.note(blow(world.player.id, second, true), world);
  assert.equal(moving.take(), 'finish');
  const still = createCombatFeel({ punch: (): void => undefined }, (): boolean => true);
  still.note(blow(world.player.id, second, true), world);
  assert.equal(still.take(), null);
});
