export const PAD_LABELS: Readonly<Record<string, string>> = {
  primary: 'A',
  'skill:0': 'A',
  'skill:1': 'X',
  'skill:2': 'Y',
  'skill:3': 'RB',
  'skill:4': 'LB',
  'skill:5': 'B',
  flask1: 'LT',
  flask2: '▲',
  inventory: '◀',
  tree: '▶',
  map: '▼',
  character: 'RS',
  pause: '☰',
  moveUp: 'L',
};

const mode: { on: boolean } = { on: false };
const listeners: (() => void)[] = [];

export function padMode(): boolean {
  return mode.on;
}

export function setPadMode(on: boolean): void {
  if (mode.on === on) return;
  mode.on = on;
  for (const listener of listeners) listener();
}

export function onPadMode(listener: () => void): void {
  listeners.push(listener);
}

export function padLabel(action: string): string {
  return PAD_LABELS[action] ?? '';
}
