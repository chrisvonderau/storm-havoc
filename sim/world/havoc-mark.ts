import { findHero } from './heroes.ts';
import { partyMembers } from './party.ts';
import type { HavocMark, MonsterState, Offence, PlayerState, World } from './types.ts';

export const HAVOC = {
  skill: 'havoc_strike',
  window: 1.2,
  cooldown: 6,
} as const;

function partnerOf(world: World, mark: HavocMark | undefined, hero: PlayerState): PlayerState | null {
  if (mark === undefined || mark.heroId === hero.id || world.time - mark.at > HAVOC.window) return null;
  const other: PlayerState | null = findHero(world, mark.heroId);
  return other !== null && other.alive && partyMembers(world).includes(other) ? other : null;
}

export function markHavoc(world: World, offence: Offence, target: MonsterState): void {
  if (world.party === null || offence.team !== 'player' || offence.companion !== undefined || !target.alive) return;
  const hero: PlayerState | null = findHero(world, offence.sourceId);
  if (hero === null || !partyMembers(world).includes(hero)) return;
  const mark: HavocMark | undefined = target.havoc;
  if (mark !== undefined && world.time < mark.readyAt) return;
  const other: PlayerState | null = partnerOf(world, mark, hero);
  target.havoc = other === null
    ? { heroId: hero.id, at: world.time, readyAt: 0, due: null }
    : { heroId: hero.id, at: world.time, readyAt: world.time + HAVOC.cooldown, due: [other.id, hero.id] };
}
