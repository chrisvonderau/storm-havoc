export const LOOP_WINDOW = {
  leadSeconds: 0.12,
} as const;

export interface LoopWindow {
  readonly start: number;
  readonly end: number;
}

export function loopWindow(periodSeconds: number | undefined, duration: number): LoopWindow | null {
  if (periodSeconds === undefined || periodSeconds <= 0) return null;
  const end: number = LOOP_WINDOW.leadSeconds + periodSeconds;
  return end <= duration ? { start: LOOP_WINDOW.leadSeconds, end } : null;
}
