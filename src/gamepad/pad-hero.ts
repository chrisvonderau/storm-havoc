import type { ZoneExit } from '../../sim/content/types.ts';
import { distance } from '../../sim/math.ts';
import type { Vec2 } from '../../sim/math.ts';
import type { Cache } from '../../sim/world/caches.ts';
import { cacheNear } from '../../sim/world/caches.ts';
import { talkable } from '../../sim/world/dialogue.ts';
import { exitShown } from '../../sim/world/exits.ts';
import { chestNear, chestSpot } from '../../sim/world/moment-chest.ts';
import { portalNear } from '../../sim/world/portal.ts';
import { playerMayStrike } from '../../sim/world/factions.ts';
import { readyToRepeat } from '../../sim/world/skills.ts';
import type { Station } from '../../sim/world/trade.ts';
import { stationNear } from '../../sim/world/trade.ts';
import type { Command, GroundItem, MomentState, MonsterState, NpcState, PlayerState, World } from '../../sim/world/types.ts';
import { waypointAt } from '../../sim/world/waypoints.ts';
import { aimedSkill, autoAimTarget, facingVector, stickDirection, stickMove } from '../mobile/touch-map.ts';
import type { PadButton, PadTurn } from './pads.ts';

export const PAD_HERO = {
  use: 3.2,
  item: 3,
  calm: 7,
  repeat: 0.09,
  slots: [
    { slot: 0, buttons: ['a', 'rt'] },
    { slot: 1, buttons: ['x'] },
    { slot: 2, buttons: ['y'] },
    { slot: 3, buttons: ['rb'] },
    { slot: 4, buttons: ['lb'] },
    { slot: 5, buttons: ['b'] },
  ],
  flasks: [{ slot: 0, button: 'lt' }, { slot: 1, button: 'up' }],
} as const satisfies { readonly slots: readonly { readonly slot: number; readonly buttons: readonly PadButton[] }[]; readonly flasks: readonly { readonly slot: number; readonly button: PadButton }[]; readonly [name: string]: unknown };

export type PadUse =
  | { readonly kind: 'command'; readonly command: Command; readonly label: string; readonly at: Vec2 }
  | { readonly kind: 'waypoint'; readonly label: string; readonly at: Vec2 };

export interface PadHero {
  collect(turn: PadTurn, hero: PlayerState, dt: number, routed: boolean): Command[];
  release(hero: PlayerState, routed: boolean): Command[];
}

export function threatened(world: World, at: Vec2): boolean {
  return world.monsters.some((monster: MonsterState): boolean => monster.alive && monster.aggro && playerMayStrike(world, monster) && distance(monster.pos, at) < PAD_HERO.calm);
}

export function nearestUse(world: World, hero: PlayerState): PadUse | null {
  if (world.dialogue !== null || threatened(world, hero.pos)) return null;
  const options: PadUse[] = [];
  for (const item of world.ground) if (item.content.kind === 'item' && distance(item.pos, hero.pos) < PAD_HERO.item) options.push({ kind: 'command', command: { type: 'pickup', groundId: item.id }, label: 'Pick up', at: item.pos });
  for (const npc of world.npcs) if (distance(npc.pos, hero.pos) < PAD_HERO.use && talkable(world, npc.id) !== null) options.push(talkTo(npc));
  const chest: MomentState | null = chestNear(world, hero.pos);
  const spot: Vec2 | null = chest === null ? null : chestSpot(chest);
  if (chest !== null && spot !== null) options.push({ kind: 'command', command: { type: 'open', momentId: chest.id }, label: 'Open', at: spot });
  const station: Station | Cache | null = stationNear(world, hero.pos) ?? cacheNear(world, hero.pos);
  if (station !== null) options.push({ kind: 'command', command: { type: 'use', prop: station.index }, label: 'Use', at: station.placed });
  const portal = portalNear(world, hero.pos);
  if (portal !== null) options.push({ kind: 'command', command: { type: 'enter_portal' }, label: 'Enter', at: portal.pos });
  for (const exit of world.zone.exits) if (exitShown(world, exit) && distance(exit, hero.pos) < PAD_HERO.use) options.push(leaveBy(exit));
  const waypoint = world.zone.waypoint;
  if (waypoint !== null && waypointAt(world, hero.pos)) options.push({ kind: 'waypoint', label: 'Travel', at: waypoint });
  return options.toSorted((a: PadUse, b: PadUse): number => distance(a.at, hero.pos) - distance(b.at, hero.pos))[0] ?? null;
}

function talkTo(npc: NpcState): PadUse {
  return { kind: 'command', command: { type: 'talk', npcId: npc.id }, label: 'Talk', at: npc.pos };
}

function leaveBy(exit: ZoneExit): PadUse {
  return { kind: 'command', command: { type: 'travel', exit: exit.id }, label: 'Go through', at: { x: exit.x, z: exit.z } };
}

export function lootNear(world: World, hero: PlayerState): GroundItem | null {
  return world.ground.find((item: GroundItem): boolean => item.content.kind === 'item' && distance(item.pos, hero.pos) < PAD_HERO.item) ?? null;
}

export function createPadHero(world: World, yaw: number): PadHero {
  let moving: boolean = false;
  let tick: number = 0;
  let swallow: boolean = false;
  const route = (hero: PlayerState, commands: readonly Command[], routed: boolean): Command[] => (routed ? commands.map((command: Command): Command => ({ ...command, by: hero.id })) : [...commands]);
  return {
    release(hero: PlayerState, routed: boolean): Command[] {
      const commands: Command[] = moving ? [{ type: 'stop' }] : [];
      moving = false;
      for (const slot of hero.held) commands.push({ type: 'hold', slot, down: false });
      return route(hero, commands, routed);
    },
    collect(turn: PadTurn, hero: PlayerState, dt: number, routed: boolean): Command[] {
      const commands: Command[] = [];
      if (!hero.alive) {
        moving = false;
        return commands;
      }
      const magnitude: number = Math.hypot(turn.move.x, turn.move.y);
      const way: Vec2 | null = stickDirection({ x: turn.move.x, y: turn.move.y, magnitude }, yaw);
      const step = stickMove(hero.pos, way, moving);
      moving = step?.type === 'walk';
      if (step !== null) commands.push(step);
      const aimSize: number = Math.hypot(turn.aim.x, turn.aim.y);
      const aimWay: Vec2 | null = stickDirection({ x: turn.aim.x, y: turn.aim.y, magnitude: aimSize }, yaw);
      const ahead: Vec2 = aimWay ?? way ?? facingVector(hero.facing);
      const target = autoAimTarget(world.monsters.filter((monster: MonsterState): boolean => playerMayStrike(world, monster)), hero.pos, ahead);
      if (turn.fresh('a') && !routed) {
        const use: PadUse | null = nearestUse(world, hero);
        if (use?.kind === 'command') {
          swallow = true;
          return [use.command];
        }
        if (use !== null) swallow = true;
      }
      if (!turn.held('a')) swallow = false;
      tick -= dt;
      const due: boolean = tick <= 0;
      if (due) tick = PAD_HERO.repeat;
      let cast: boolean = false;
      for (const { slot, buttons } of PAD_HERO.slots) {
        const skill = hero.skills[slot] ?? null;
        const down = (button: PadButton): boolean => turn.held(button) && !(button === 'a' && swallow);
        const pressed: boolean = buttons.some((button: PadButton): boolean => turn.fresh(button) && down(button));
        const held: boolean = buttons.some(down);
        if (pressed) commands.push({ type: 'hold', slot, down: true });
        if (!held && buttons.some((button: PadButton): boolean => turn.lifted(button))) commands.push({ type: 'hold', slot, down: false });
        if (skill === null || cast) continue;
        const dodge: boolean = slot === 5;
        const aimed = dodge ? aimedSkill(slot, hero.pos, way ?? facingVector(hero.facing), null) : aimedSkill(slot, hero.pos, ahead, aimWay === null ? target : target);
        if (pressed || (held && due && (slot === 0 ? skill.press === null : readyToRepeat(hero, skill)))) {
          commands.push(slot === 0 ? aimed : { ...aimed, targetId: null });
          cast = true;
        } else if (held && skill.press !== null && hero.action?.slot === slot) commands.push({ type: 'steer', aim: aimed.aim });
      }
      for (const { slot, button } of PAD_HERO.flasks) if (turn.fresh(button)) commands.push({ type: 'flask', slot });
      return route(hero, commands, routed);
    },
  };
}
