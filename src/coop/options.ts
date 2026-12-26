import { DEFAULT_DIFFICULTY, readDifficulty } from '../../sim/world/difficulty.ts';
import type { DifficultyId } from '../../sim/world/difficulty.ts';
import type { KeyValueStore } from '../backend/backend.ts';

export const PARTNERS = ['computer', 'player', 'alone'] as const;
export type PartnerChoice = (typeof PARTNERS)[number];
export const FIRST_PADS = ['hero', 'partner'] as const;
export type FirstPad = (typeof FIRST_PADS)[number];

export interface CoopOptions {
  readonly difficulty: DifficultyId;
  readonly partner: PartnerChoice;
  readonly firstPad: FirstPad;
  readonly rumble: boolean;
}

export const COOP_KEY: string = 'storm-havoc.coop.v1';

export const COOP_DEFAULTS: CoopOptions = { difficulty: DEFAULT_DIFFICULTY, partner: 'computer', firstPad: 'hero', rumble: true };

export function readCoop(text: string | null): CoopOptions {
  if (text === null) return COOP_DEFAULTS;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return COOP_DEFAULTS;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return COOP_DEFAULTS;
  const field = (name: keyof CoopOptions): unknown => Reflect.get(parsed, name);
  return {
    difficulty: readDifficulty(field('difficulty')) ?? COOP_DEFAULTS.difficulty,
    partner: PARTNERS.find((id: PartnerChoice): boolean => id === field('partner')) ?? COOP_DEFAULTS.partner,
    firstPad: FIRST_PADS.find((id: FirstPad): boolean => id === field('firstPad')) ?? COOP_DEFAULTS.firstPad,
    rumble: field('rumble') !== false,
  };
}

export interface CoopStore {
  get(): CoopOptions;
  set(change: Partial<CoopOptions>): void;
  subscribe(listener: () => void): void;
}

export function createCoopStore(store: KeyValueStore): CoopStore {
  let options: CoopOptions = readCoop(store.read(COOP_KEY));
  const listeners: (() => void)[] = [];
  return {
    get: (): CoopOptions => options,
    set(change: Partial<CoopOptions>): void {
      options = { ...options, ...change };
      store.write(COOP_KEY, JSON.stringify(options));
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void): void {
      listeners.push(listener);
    },
  };
}
