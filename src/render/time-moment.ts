import type { MonsterDef } from '../../sim/content/types.ts';

export type MomentWeight = 'kill' | 'finish' | 'boss';

interface Dip {
  readonly low: number;
  readonly dip: number;
  readonly hold: number;
  readonly back: number;
}

export const MOMENT = {
  low: 0.25,
  dip: 0.04,
  hold: 0.05,
  back: 0.16,
  cooldown: 2,
  bigCrit: 2,
} as const;

export const BOSS_MOMENT: Dip = {
  low: 0.2,
  dip: 0.08,
  hold: 0.34,
  back: 0.55,
};

export const FINISH_MOMENT: Dip = {
  low: 0.28,
  dip: 0.05,
  hold: 0.14,
  back: 0.36,
};

const WEIGHTS: Readonly<Record<MomentWeight, number>> = { kill: 0, finish: 1, boss: 2 };

const DIPS: Readonly<Record<MomentWeight, Dip>> = { kill: MOMENT, finish: FINISH_MOMENT, boss: BOSS_MOMENT };

export interface Moment {
  readonly at: number;
  readonly weight: MomentWeight;
  readonly from: number;
}

export interface Blow {
  readonly crit: boolean;
  readonly amount: number;
  readonly maxLife: number;
}

export const NO_MOMENT: Moment = { at: Number.NEGATIVE_INFINITY, weight: 'kill', from: 1 };

function smooth(share: number): number {
  const clamped: number = Math.min(1, Math.max(0, share));
  return clamped * clamped * (3 - 2 * clamped);
}

export function startMoment(moment: Moment, now: number, weight: MomentWeight = 'kill'): Moment {
  const outweighs: boolean = WEIGHTS[weight] > WEIGHTS[moment.weight];
  return now - moment.at < MOMENT.cooldown && !outweighs ? moment : { at: now, weight, from: momentScale(moment, now) };
}

export function momentScale(moment: Moment, now: number): number {
  const { low, dip, hold, back }: Dip = DIPS[moment.weight];
  const elapsed: number = now - moment.at;
  if (elapsed < 0) return moment.from;
  if (elapsed < dip) return moment.from - (moment.from - low) * smooth(elapsed / dip);
  if (elapsed < dip + hold) return low;
  const returned: number = (elapsed - dip - hold) / back;
  if (returned >= 1) return 1;
  return low + (1 - low) * smooth(returned);
}

export function momentousKill(def: Pick<MonsterDef, 'boss' | 'rank'>, blow: Blow): boolean {
  if (def.boss !== null || def.rank?.leader === true) return true;
  return def.rank !== null && blow.crit && blow.maxLife > 0 && blow.amount >= blow.maxLife * MOMENT.bigCrit;
}
