export const PAD_BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right'] as const;
export type PadButton = (typeof PAD_BUTTONS)[number];

export const PADS = {
  most: 2,
  trigger: 0.35,
  dead: 0.22,
} as const;

export interface PadLike {
  readonly index: number;
  readonly connected: boolean;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
  readonly vibrationActuator?: { playEffect(type: 'dual-rumble', params: { duration: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown> } | null;
}

export interface Stick {
  readonly x: number;
  readonly y: number;
}

export interface PadTurn {
  readonly move: Stick;
  readonly aim: Stick;
  held(button: PadButton): boolean;
  fresh(button: PadButton): boolean;
  lifted(button: PadButton): boolean;
}

export interface PadReader {
  read(): readonly (PadTurn | null)[];
  rumble(seat: number, strong: number, weak: number, ms: number): void;
  readonly count: number;
}

export function deadened(x: number, y: number): Stick {
  const size: number = Math.hypot(x, y);
  if (size < PADS.dead) return { x: 0, y: 0 };
  const scaled: number = Math.min(1, (size - PADS.dead) / (1 - PADS.dead)) / size;
  return { x: x * scaled, y: y * scaled };
}

function heldButtons(pad: PadLike): Set<PadButton> {
  const held: Set<PadButton> = new Set<PadButton>();
  PAD_BUTTONS.forEach((name: PadButton, index: number): void => {
    const button = pad.buttons[index];
    if (button === undefined) return;
    const down: boolean = name === 'lt' || name === 'rt' ? button.pressed || button.value > PADS.trigger : button.pressed;
    if (down) held.add(name);
  });
  return held;
}

export function createPadReader(source: () => readonly (PadLike | null)[]): PadReader {
  const seats: number[] = [];
  const before: Map<number, ReadonlySet<PadButton>> = new Map<number, ReadonlySet<PadButton>>();
  let live: Map<number, PadLike> = new Map<number, PadLike>();
  return {
    get count(): number {
      return seats.length;
    },
    read(): readonly (PadTurn | null)[] {
      live = new Map<number, PadLike>();
      for (const pad of source()) if (pad !== null && pad.connected && pad.buttons.length >= 10) live.set(pad.index, pad);
      for (let seat: number = seats.length - 1; seat >= 0; seat -= 1) if (!live.has(seats[seat] ?? -1)) seats.splice(seat, 1);
      for (const index of live.keys()) if (!seats.includes(index) && seats.length < PADS.most) seats.push(index);
      return seats.map((index: number): PadTurn | null => {
        const pad: PadLike | undefined = live.get(index);
        if (pad === undefined) return null;
        const now: Set<PadButton> = heldButtons(pad);
        const last: ReadonlySet<PadButton> = before.get(index) ?? now;
        before.set(index, now);
        return {
          move: deadened(pad.axes[0] ?? 0, pad.axes[1] ?? 0),
          aim: deadened(pad.axes[2] ?? 0, pad.axes[3] ?? 0),
          held: (button: PadButton): boolean => now.has(button),
          fresh: (button: PadButton): boolean => now.has(button) && !last.has(button),
          lifted: (button: PadButton): boolean => !now.has(button) && last.has(button),
        };
      });
    },
    rumble(seat: number, strong: number, weak: number, ms: number): void {
      const pad: PadLike | undefined = live.get(seats[seat] ?? -1);
      void pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch((): void => undefined);
    },
  };
}
