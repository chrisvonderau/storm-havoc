import type { SkillDef } from '../content/types.ts';
import type { Vec2 } from '../math.ts';
import { directionOf, normalize } from '../math.ts';
import { applyHit, offenceOf } from './combat.ts';
import { HAVOC } from './havoc-mark.ts';
import { findHero } from './heroes.ts';
import type { MonsterState, Offence, PlayerState, World } from './types.ts';

function might(offence: Offence): number {
  return (offence.damageMin + offence.damageMax) * (1 + offence.damagePercent);
}

function strongest(first: PlayerState, second: PlayerState): Offence {
  const ours: Offence = offenceOf(first);
  const theirs: Offence = offenceOf(second);
  return { ...(might(theirs) > might(ours) ? theirs : ours), sourceId: first.id };
}

function strikeTogether(world: World, target: MonsterState, pair: readonly [number, number], skill: SkillDef): void {
  const opener: PlayerState | null = findHero(world, pair[0]);
  const closer: PlayerState | null = findHero(world, pair[1]);
  if (opener === null || closer === null) return;
  const direction: Vec2 = normalize({ x: target.pos.x - closer.pos.x, z: target.pos.z - closer.pos.z }, directionOf(closer.facing));
  const before: number = target.life;
  if (!applyHit(world, strongest(closer, opener), target, skill, direction)) return;
  world.events.push({ type: 'havoc_strike', targetId: target.id, heroes: pair, skill, pos: { x: target.pos.x, z: target.pos.z }, amount: Math.max(0, Math.round(before - Math.max(0, target.life))), killed: !target.alive });
}

export function stepHavoc(world: World): void {
  if (world.party === null) return;
  const skill: SkillDef | undefined = world.content.skills.get(HAVOC.skill);
  for (const monster of world.monsters) {
    const mark = monster.havoc;
    if (mark === undefined || mark.due === null) continue;
    const pair: readonly [number, number] = mark.due;
    mark.due = null;
    if (monster.alive && skill !== undefined) strikeTogether(world, monster, pair, skill);
  }
}
