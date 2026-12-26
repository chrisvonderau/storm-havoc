import { key } from '../text/translate.ts';

export const DIFFICULTIES = ['story', 'normal', 'havoc', 'nightmare'] as const;
export type DifficultyId = (typeof DIFFICULTIES)[number];
export const DEFAULT_DIFFICULTY: DifficultyId = 'story';

export interface DifficultyRule {
  readonly name: string;
  readonly line: string;
  readonly heroTaken: number;
  readonly monsterLife: number;
  readonly losesXp: boolean;
}

export const DIFFICULTY_RULES: Readonly<Record<DifficultyId, DifficultyRule>> = {
  story: { name: key('Story'), line: key('Easy. See the whole tale at your own pace.'), heroTaken: 0.25, monsterLife: 0.5, losesXp: false },
  normal: { name: key('Stormborn'), line: key('The storm as it was meant to be fought.'), heroTaken: 1, monsterLife: 1, losesXp: true },
  havoc: { name: key('Havoc'), line: key('Tougher foes that hit harder.'), heroTaken: 1.35, monsterLife: 1.4, losesXp: true },
  nightmare: { name: key('Nightmare'), line: key('One mistake can end you.'), heroTaken: 1.8, monsterLife: 1.9, losesXp: true },
};

export function readDifficulty(value: unknown): DifficultyId | null {
  return DIFFICULTIES.find((id: DifficultyId): boolean => id === value) ?? null;
}
