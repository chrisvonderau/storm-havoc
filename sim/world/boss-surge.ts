import type { BossPhase, SkillDef } from '../content/types.ts';
import type { Vec2 } from '../math.ts';
import { directionOf, distance, normalize } from '../math.ts';
import { offenceOf } from './combat.ts';
import { isInvulnerable } from './dash.ts';
import { mayStrike } from './factions.ts';
import { canReach } from './floors.ts';
import { attacksHeld } from './glitch-hold.ts';
import { markSpots, placeMarks } from './hazards.ts';
import { steadied } from './momentum.ts';
import { stunned } from './stun.ts';
import type { HazardState, MonsterState, PlayerState, World } from './types.ts';

export const BOSS_SURGE = {
  roarReach: 5,
  roarPush: 11,
} as const;

function phaseOf(monster: MonsterState): BossPhase | null {
  return monster.def.boss?.phases[monster.phase] ?? null;
}

function openerPending(monster: MonsterState, phase: BossPhase): boolean {
  if (phase.opener === null) return false;
  if (monster.nextSkill?.id === phase.opener) return true;
  return monster.action?.skill.id === phase.opener && monster.action.phase === 'windup';
}

export function roar(world: World, monster: MonsterState): void {
  delete monster.surgeAt;
  for (const hero of world.heroes) {
    if (!hero.alive || hero.action !== null || isInvulnerable(hero) || steadied(hero) || distance(hero.pos, monster.pos) > BOSS_SURGE.roarReach + monster.radius) continue;
    const away: Vec2 = normalize({ x: hero.pos.x - monster.pos.x, z: hero.pos.z - monster.pos.z }, directionOf(monster.facing));
    hero.knock.x += away.x * BOSS_SURGE.roarPush;
    hero.knock.z += away.z * BOSS_SURGE.roarPush;
  }
}

function marksPending(world: World, monster: MonsterState): boolean {
  if (monster.action?.phase === 'windup' && monster.action.skill.delivery.type === 'mark') return true;
  return world.hazards.some((hazard: HazardState): boolean => hazard.ownerId === monster.id && hazard.skill.delivery.type === 'mark');
}

function surgeFrom(world: World, monster: MonsterState, skill: SkillDef): boolean {
  if (skill.delivery.type !== 'mark') return false;
  const { range } = skill.delivery;
  const side = { sourceId: monster.id, faction: monster.def.faction };
  const struck: readonly PlayerState[] = world.heroes.filter((hero: PlayerState): boolean => hero.alive && distance(hero.pos, monster.pos) <= range && mayStrike(world, side, hero, monster) && canReach(world, monster.pos, hero.pos));
  if (struck.length === 0) return false;
  const spots: Vec2[] = [];
  for (const hero of struck) {
    const toward: Vec2 = normalize({ x: hero.pos.x - monster.pos.x, z: hero.pos.z - monster.pos.z }, directionOf(monster.facing));
    const at: Vec2 = { x: hero.pos.x, z: hero.pos.z };
    placeMarks(world, offenceOf(monster), skill, at, toward);
    spots.push(...markSpots(skill.delivery, at, toward));
  }
  world.events.push({ type: 'boss_surge', monsterId: monster.id, phase: monster.phase, pos: { x: monster.pos.x, z: monster.pos.z }, spots });
  return true;
}

export function stepBossSurge(world: World): void {
  for (const monster of world.monsters) {
    if (monster.def.boss === null || !monster.alive || !monster.aggro || monster.spawnTime > 0) continue;
    const phase: BossPhase | null = phaseOf(monster);
    if (phase?.surge === undefined) continue;
    const { surge } = phase;
    if (monster.surgeAt === undefined || openerPending(monster, phase)) {
      monster.surgeAt = world.time + surge.first;
      continue;
    }
    if (world.time < monster.surgeAt || stunned(monster) || attacksHeld(world) || marksPending(world, monster)) continue;
    const skill: SkillDef | undefined = world.content.skills.get(surge.skill);
    if (skill !== undefined && surgeFrom(world, monster, skill)) monster.surgeAt = world.time + surge.every;
  }
}
