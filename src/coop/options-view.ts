import { key, t } from '../../sim/text/translate.ts';
import type { DifficultyRule } from '../../sim/world/difficulty.ts';
import { DIFFICULTIES, DIFFICULTY_RULES } from '../../sim/world/difficulty.ts';
import { el, label, setText } from '../hud/dom.ts';
import type { AudioControls } from '../audio/settings.ts';
import type { FullScreen } from './fullscreen.ts';
import type { CoopStore, FirstPad, PartnerChoice } from './options.ts';
import { FIRST_PADS, PARTNERS } from './options.ts';

const PARTNER_NAMES: Readonly<Record<PartnerChoice, string>> = { computer: key('Computer'), player: key('Player 2'), alone: key('No one') };
const PARTNER_LINES: Readonly<Record<PartnerChoice, string>> = {
  computer: key('The Warden Guide fights beside you. A second controller takes over at any time.'),
  player: key('The Warden Guide waits for a second controller.'),
  alone: key('Walk the storm alone.'),
};
const FIRST_NAMES: Readonly<Record<FirstPad, string>> = { hero: key('The hero'), partner: key('The Warden Guide') };
const FIRST_LINES: Readonly<Record<FirstPad, string>> = { hero: key('The first controller is player 1.'), partner: key('Player 1 uses the keyboard, mouse or touch.') };

export function nextOf<T>(list: readonly T[], current: T): T {
  const next: T | undefined = list[(list.indexOf(current) + 1) % list.length];
  return next ?? current;
}

function row(parent: HTMLElement, name: string, act: () => void): (value: string) => void {
  const button: HTMLButtonElement = el('button', 'coop-row', parent);
  button.type = 'button';
  label('coop-name', t(name), button);
  const value: HTMLDivElement = label('coop-value', '', button);
  button.addEventListener('click', (event: MouseEvent): void => {
    event.stopPropagation();
    act();
  });
  return (text: string): void => {
    setText(value, text, false);
  };
}

export function mountCoopOptions(parent: HTMLElement, store: CoopStore, screen: FullScreen, audio: AudioControls, before: Element | null = null): void {
  const box: HTMLDivElement = el('div', 'coop-options', null);
  parent.insertBefore(box, before);
  const difficulty = row(box, key('Difficulty'), (): void => {
    store.set({ difficulty: nextOf(DIFFICULTIES, store.get().difficulty) });
    say(DIFFICULTY_RULES[store.get().difficulty].line);
  });
  const partner = row(box, key('Partner'), (): void => {
    store.set({ partner: nextOf(PARTNERS, store.get().partner) });
    say(PARTNER_LINES[store.get().partner]);
  });
  const first = row(box, key('Controller 1 plays'), (): void => {
    store.set({ firstPad: nextOf(FIRST_PADS, store.get().firstPad) });
    say(FIRST_LINES[store.get().firstPad]);
  });
  const rumble = row(box, key('Rumble'), (): void => store.set({ rumble: !store.get().rumble }));
  const voices = row(box, key('Voices'), (): void => {
    audio.setVolume('voice', audio.get().volumes.voice > 0 ? 0 : 1);
    say(key('Computer-spoken lines. Captions always show.'));
  });
  const full = row(box, key('Full screen'), (): void => {
    if (screen.available) screen.toggle();
    else say(key('On iPhone: tap Share, then Add to Home Screen, and open it from there.'));
  });
  const line: HTMLDivElement = label('coop-line', '', box);
  const say = (text: string): void => {
    setText(line, t(text), false);
  };
  const show = (): void => {
    const options = store.get();
    const rule: DifficultyRule = DIFFICULTY_RULES[options.difficulty];
    difficulty(t(rule.name));
    partner(t(PARTNER_NAMES[options.partner]));
    first(t(FIRST_NAMES[options.firstPad]));
    rumble(t(options.rumble ? key('On') : key('Off')));
    voices(t(audio.get().volumes.voice > 0 ? key('On') : key('Off')));
    full(t(screen.active() ? key('On') : key('Off')));
  };
  say(DIFFICULTY_RULES[store.get().difficulty].line);
  store.subscribe(show);
  audio.subscribe(show);
  document.addEventListener('fullscreenchange', show);
  document.addEventListener('webkitfullscreenchange', show);
  show();
}
