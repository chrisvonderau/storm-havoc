import { el } from '../hud/dom.ts';
import type { PadTurn } from './pads.ts';

export const PAD_CURSOR = {
  speed: 900,
  slow: 0.45,
  scroll: 900,
  pointer: 1,
  press: 'button, a[href], input, select, [role="button"], [tabindex]',
  back: 'Escape',
  code: 'Escape',
  dirs: { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } },
} as const;

type Way = keyof typeof PAD_CURSOR.dirs;

const WAYS: readonly Way[] = ['up', 'down', 'left', 'right'];

export interface PadCursor {
  drive(turn: PadTurn, dt: number): void;
  hide(): void;
  readonly shown: boolean;
}

export interface Spot {
  readonly x: number;
  readonly y: number;
}

export function nextSpot(from: Spot, spots: readonly Spot[], way: Spot): Spot | null {
  let best: Spot | null = null;
  let bestCost: number = Infinity;
  for (const spot of spots) {
    const dx: number = spot.x - from.x;
    const dy: number = spot.y - from.y;
    const along: number = dx * way.x + dy * way.y;
    if (along < 6) continue;
    const across: number = Math.abs(dx * way.y) + Math.abs(dy * way.x);
    const cost: number = along + across * 2.4;
    if (cost < bestCost) {
      best = spot;
      bestCost = cost;
    }
  }
  return best;
}

export function createPadCursor(root: HTMLElement): PadCursor {
  const mark: HTMLDivElement = el('div', 'pad-cursor', root);
  let x: number = window.innerWidth / 2;
  let y: number = window.innerHeight / 2;
  let shown: boolean = false;
  let pressed: Element | null = null;
  let over: Element | null = null;
  const under = (): Element | null => document.elementFromPoint(x, y);
  const send = (target: Element, type: string, buttons: number): void => {
    const about: PointerEventInit = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons, pointerId: PAD_CURSOR.pointer, pointerType: 'mouse', isPrimary: true, view: window };
    target.dispatchEvent(type.startsWith('pointer') ? new PointerEvent(type, about) : new MouseEvent(type, about));
  };
  const hover = (): void => {
    const now: Element | null = under();
    if (now !== over) {
      if (over !== null) for (const type of ['pointerout', 'mouseout']) send(over, type, 0);
      if (over !== null && !over.contains(now)) for (const type of ['pointerleave', 'mouseleave']) send(over, type, 0);
      over = now;
      if (now !== null) for (const type of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter']) send(now, type, 0);
    }
    if (now !== null) for (const type of ['pointermove', 'mousemove']) send(now, type, pressed === null ? 0 : 1);
    mark.classList.toggle('ready', now?.closest(PAD_CURSOR.press) !== null && now !== null);
  };
  const place = (): void => {
    x = Math.min(window.innerWidth - 2, Math.max(2, x));
    y = Math.min(window.innerHeight - 2, Math.max(2, y));
    mark.style.transform = `translate(${String(Math.round(x))}px, ${String(Math.round(y))}px)`;
  };
  const spots = (): Spot[] => {
    const found: Spot[] = [];
    for (const node of document.querySelectorAll(PAD_CURSOR.press)) {
      const box: DOMRect = node.getBoundingClientRect();
      if (box.width < 6 || box.height < 6 || box.right < 0 || box.bottom < 0 || box.left > window.innerWidth || box.top > window.innerHeight) continue;
      const spot: Spot = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      const top: Element | null = document.elementFromPoint(spot.x, spot.y);
      if (top !== null && (node.contains(top) || top.contains(node))) found.push(spot);
    }
    return found;
  };
  const scroll = (amount: number): void => {
    for (let node: Element | null = under(); node !== null; node = node.parentElement) {
      if (node.scrollHeight <= node.clientHeight + 2) continue;
      const before: number = node.scrollTop;
      node.scrollTop += amount;
      if (node.scrollTop !== before) return;
    }
  };
  return {
    get shown(): boolean {
      return shown;
    },
    hide(): void {
      if (!shown) return;
      shown = false;
      mark.classList.remove('shown');
      if (over !== null) for (const type of ['pointerout', 'pointerleave', 'mouseout', 'mouseleave']) send(over, type, 0);
      over = null;
      pressed = null;
    },
    drive(turn: PadTurn, dt: number): void {
      if (!shown) {
        shown = true;
        mark.classList.add('shown');
        const start: DOMRect | undefined = document.querySelector('#title:not(.gone) #title-enter:not([disabled])')?.getBoundingClientRect();
        const begin: Spot = start !== undefined && start.width > 0 ? { x: start.left + start.width / 2, y: start.top + start.height / 2 } : { x, y };
        const first: Spot | undefined = spots().toSorted((a: Spot, b: Spot): number => Math.hypot(a.x - begin.x, a.y - begin.y) - Math.hypot(b.x - begin.x, b.y - begin.y))[0];
        if (first !== undefined) ({ x, y } = first);
        place();
        hover();
      }
      const speed: number = PAD_CURSOR.speed * (mark.classList.contains('ready') ? PAD_CURSOR.slow : 1);
      if (turn.move.x !== 0 || turn.move.y !== 0) {
        x += turn.move.x * speed * dt;
        y += turn.move.y * speed * dt;
        place();
        hover();
      }
      for (const name of WAYS) {
        if (!turn.fresh(name)) continue;
        const next: Spot | null = nextSpot({ x, y }, spots(), PAD_CURSOR.dirs[name]);
        if (next === null) continue;
        ({ x, y } = next);
        place();
        hover();
      }
      if (turn.aim.y !== 0) scroll(turn.aim.y * PAD_CURSOR.scroll * dt);
      if (turn.fresh('a')) {
        pressed = under();
        if (pressed !== null) for (const type of ['pointerdown', 'mousedown']) send(pressed, type, 1);
        if (pressed instanceof HTMLElement) pressed.closest<HTMLElement>(PAD_CURSOR.press)?.focus({ preventScroll: true });
      }
      if (turn.lifted('a') && pressed !== null) {
        const target: Element = under() ?? pressed;
        for (const type of ['pointerup', 'mouseup']) send(target, type, 0);
        if (target === pressed || pressed.contains(target)) {
          send(target, 'click', 0);
        }
        pressed = null;
      }
      if (turn.fresh('x')) {
        const target: Element | null = under();
        if (target !== null) {
          const about: MouseEventInit = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 };
          target.dispatchEvent(new PointerEvent('pointerdown', { ...about, buttons: 2, pointerId: PAD_CURSOR.pointer, pointerType: 'mouse', isPrimary: true }));
          target.dispatchEvent(new PointerEvent('pointerup', { ...about, pointerId: PAD_CURSOR.pointer, pointerType: 'mouse', isPrimary: true }));
          target.dispatchEvent(new MouseEvent('contextmenu', about));
        }
      }
    },
  };
}

export function pressEnter(): void {
  const target: Element = document.body;
  for (const type of ['keydown', 'keyup']) target.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
}

export function pressEscape(): void {
  for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: PAD_CURSOR.back, code: PAD_CURSOR.code, bubbles: true, cancelable: true }));
}
