import { botInDanger } from '../bot.ts';
import type { SkillDef } from '../content/types.ts';
import { distance } from '../math.ts';
import type { ReadonlyVec2, Vec2 } from '../math.ts';
import { isWalkable, lineWalkable } from '../nav/grid.ts';
import { playerMayStrike } from '../world/factions.ts';
import { blockedReason } from '../world/skills.ts';
import type { Command, MonsterState, PlayerState, World } from '../world/types.ts';
import { spotBeside } from './partner.ts';

export const PARTNER_BOT = {
  think: 0.12,
  guard: 12,
  reach: 13,
  crowdReach: 4,
  crowd: 2,
  far: 4.5,
  follow: 4.2,
  settle: 2,
  drink: 0.45,
  roll: 1.6,
  dodgeStep: 3.4,
  bearings: 12,
  dodgeSlot: 5,
} as const;

export interface PartnerMind {
  wait: number;
  rollIn: number;
  following: boolean;
}

export function createPartnerMind(): PartnerMind {
  return { wait: 0, rollIn: 0, following: false };
}

function usable(partner: PlayerState, slot: number): SkillDef | null {
  const skill: SkillDef | null = partner.skills[slot] ?? null;
  return skill !== null && blockedReason(partner, skill) === null ? skill : null;
}

function refuge(world: World, partner: PlayerState): Vec2 | null {
  let best: Vec2 | null = null;
  let bestGap: number = Infinity;
  for (let index: number = 0; index < PARTNER_BOT.bearings; index += 1) {
    const angle: number = (index / PARTNER_BOT.bearings) * Math.PI * 2;
    const spot: Vec2 = { x: partner.pos.x + Math.sin(angle) * PARTNER_BOT.dodgeStep, z: partner.pos.z + Math.cos(angle) * PARTNER_BOT.dodgeStep };
    if (!isWalkable(world.grid, spot.x, spot.z) || !lineWalkable(world.grid, partner.pos, spot) || botInDanger(world, spot, 0, partner)) continue;
    const gap: number = distance(spot, world.player.pos);
    if (gap < bestGap) {
      best = spot;
      bestGap = gap;
    }
  }
  return best;
}

export function partnerFoe(world: World, partner: PlayerState): MonsterState | null {
  let best: MonsterState | null = null;
  let bestScore: number = Infinity;
  for (const monster of world.monsters) {
    if (!monster.alive || !monster.aggro || !playerMayStrike(world, monster)) continue;
    const toLeader: number = distance(monster.pos, world.player.pos);
    const gap: number = distance(monster.pos, partner.pos);
    if (toLeader > PARTNER_BOT.guard || gap > PARTNER_BOT.reach) continue;
    const score: number = gap + toLeader * 0.4 + (monster.life / monster.maxLife) * 1.5;
    if (score < bestScore) {
      best = monster;
      bestScore = score;
    }
  }
  return best;
}

function crowdAt(world: World, pos: ReadonlyVec2): number {
  return world.monsters.filter((monster: MonsterState): boolean => monster.alive && monster.aggro && distance(monster.pos, pos) <= PARTNER_BOT.crowdReach).length;
}

function strike(world: World, partner: PlayerState, foe: MonsterState): Command {
  const gap: number = distance(foe.pos, partner.pos);
  const crowd: number = crowdAt(world, partner.pos);
  const aim: Vec2 = { x: foe.pos.x, z: foe.pos.z };
  const heavy: boolean = foe.def.boss !== null;
  for (const slot of [1, 3]) if ((crowd >= PARTNER_BOT.crowd || heavy) && gap <= PARTNER_BOT.crowdReach && usable(partner, slot) !== null) return { type: 'skill', slot, aim, targetId: null, by: partner.id };
  if ((crowdAt(world, foe.pos) >= PARTNER_BOT.crowd || heavy) && gap <= 9 && usable(partner, 4) !== null) return { type: 'skill', slot: 4, aim, targetId: null, by: partner.id };
  if (gap > PARTNER_BOT.far && usable(partner, 2) !== null && lineWalkable(world.grid, partner.pos, foe.pos)) return { type: 'skill', slot: 2, aim, targetId: null, by: partner.id };
  return { type: 'skill', slot: 0, aim, targetId: foe.id, by: partner.id };
}

function followLeader(world: World, partner: PlayerState, mind: PartnerMind): Command[] {
  const gap: number = distance(partner.pos, world.player.pos);
  if (!mind.following && gap < PARTNER_BOT.follow) return partner.intent.type === 'attack' ? [{ type: 'stop', by: partner.id }] : [];
  const spot: Vec2 = spotBeside(world);
  mind.following = distance(partner.pos, spot) > PARTNER_BOT.settle;
  return mind.following ? [{ type: 'move', held: true, dest: spot, by: partner.id }] : [{ type: 'stop', by: partner.id }];
}

export function partnerCommands(world: World, partner: PlayerState, mind: PartnerMind, dt: number): Command[] {
  mind.rollIn -= dt;
  mind.wait -= dt;
  if (!partner.alive || mind.wait > 0) return [];
  mind.wait = PARTNER_BOT.think;
  const commands: Command[] = [];
  if (partner.life < partner.maxLife * PARTNER_BOT.drink) commands.push({ type: 'flask', slot: 0, by: partner.id });
  if (botInDanger(world, partner.pos, 0, partner)) {
    const away: Vec2 | null = refuge(world, partner);
    if (away !== null) {
      if (mind.rollIn <= 0 && usable(partner, PARTNER_BOT.dodgeSlot) !== null) {
        mind.rollIn = PARTNER_BOT.roll;
        return [...commands, { type: 'skill', slot: PARTNER_BOT.dodgeSlot, aim: away, targetId: null, by: partner.id }];
      }
      if (partner.action === null) return [...commands, { type: 'move', held: false, dest: away, by: partner.id }];
    }
  }
  if (partner.action !== null) return commands;
  const foe: MonsterState | null = world.dialogue === null ? partnerFoe(world, partner) : null;
  if (foe !== null) {
    mind.following = false;
    return [...commands, strike(world, partner, foe)];
  }
  return [...commands, ...followLeader(world, partner, mind)];
}
