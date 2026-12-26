import type { MonsterState, World, WorldEvent } from '../../sim/world/types.ts';
import { hitKick, VOLLEY } from './volley-kick.ts';

export type CombatPulseKind = 'hit' | 'crit' | 'kill' | 'hurt' | 'havoc' | 'boss_surge' | 'boss_phase' | 'finisher';

export interface CombatPulse {
  readonly kind: CombatPulseKind;
  readonly strength: number;
  readonly seconds: number;
  readonly heroId: number;
}

interface PulseShape {
  readonly rank: number;
  readonly strength: number;
  readonly seconds: number;
}

export type CombatPulseListener = (pulse: CombatPulse) => void;

export const COMBAT_PULSES: Readonly<Record<CombatPulseKind, PulseShape>> = {
  hit: { rank: 0, strength: 0.18, seconds: 0.05 },
  crit: { rank: 1, strength: 0.42, seconds: 0.09 },
  kill: { rank: 2, strength: 0.5, seconds: 0.11 },
  boss_surge: { rank: 3, strength: 0.3, seconds: 0.25 },
  hurt: { rank: 4, strength: 0.55, seconds: 0.16 },
  havoc: { rank: 5, strength: 0.85, seconds: 0.26 },
  boss_phase: { rank: 6, strength: 1, seconds: 0.6 },
  finisher: { rank: 7, strength: 1, seconds: 0.45 },
};

const HURT_FULL: number = 0.3;

const listeners: Set<CombatPulseListener> = new Set<CombatPulseListener>();

export function onCombatPulse(listener: CombatPulseListener): () => void {
  listeners.add(listener);
  return (): void => {
    listeners.delete(listener);
  };
}

function pulse(kind: CombatPulseKind, heroId: number, share: number = 1): CombatPulse {
  const shape: PulseShape = COMBAT_PULSES[kind];
  return { kind, heroId, seconds: shape.seconds, strength: shape.strength * Math.min(1, Math.max(0, share)) };
}

function outranks(next: CombatPulse, held: CombatPulse | undefined): boolean {
  if (held === undefined) return true;
  const gap: number = COMBAT_PULSES[next.kind].rank - COMBAT_PULSES[held.kind].rank;
  return gap > 0 || (gap === 0 && next.strength > held.strength);
}

export function lastOfPack(world: World, fallen: MonsterState): boolean {
  if (fallen.def.boss !== null || (fallen.def.rank === null && fallen.def.mods.length === 0)) return false;
  return !world.monsters.some((other: MonsterState): boolean => other !== fallen && other.alive && other.packId === fallen.packId);
}

export function finishes(world: World, monsterId: number): boolean {
  const fallen: MonsterState | undefined = world.monsters.find((monster: MonsterState): boolean => monster.id === monsterId);
  return fallen !== undefined && (fallen.def.boss !== null || lastOfPack(world, fallen));
}

export function combatPulses(events: readonly WorldEvent[], world: World): readonly CombatPulse[] {
  const strongest: Map<number, CombatPulse> = new Map<number, CombatPulse>();
  const feel = (next: CombatPulse): void => {
    if (outranks(next, strongest.get(next.heroId))) strongest.set(next.heroId, next);
  };
  const everyone = (kind: CombatPulseKind): void => {
    for (const hero of world.heroes) feel(pulse(kind, hero.id));
  };
  for (const event of events) {
    if (event.type === 'boss_phase' || event.type === 'boss_surge') everyone(event.type);
    else if (event.type === 'havoc_strike') for (const heroId of event.heroes) feel(pulse('havoc', heroId));
    else if (event.type === 'damage' && !event.burn) {
      if (event.targetTeam === 'player') {
        const hurt = world.heroes.find((hero): boolean => hero.id === event.targetId);
        if (hurt !== undefined) feel(pulse('hurt', hurt.id, 0.35 + event.amount / Math.max(1, hurt.maxLife) / HURT_FULL));
      } else if (event.killed && finishes(world, event.targetId)) everyone('finisher');
      else feel(pulse(event.killed ? 'kill' : event.crit ? 'crit' : 'hit', event.sourceId, event.killed || event.crit ? 1 : 0.4 + hitKick(event.skill.shake, false) / VOLLEY.heavy));
    }
  }
  const heroes: ReadonlySet<number> = new Set<number>(world.heroes.map((hero): number => hero.id));
  return [...strongest.values()].filter((felt: CombatPulse): boolean => heroes.has(felt.heroId));
}

export function emitCombatPulses(events: readonly WorldEvent[], world: World): void {
  if (listeners.size === 0 || events.length === 0) return;
  for (const felt of combatPulses(events, world)) for (const listener of listeners) listener(felt);
}
