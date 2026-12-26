import { Vector2 } from 'three';
import { createPartnerMind, partnerCommands } from '../../sim/coop/partner-bot.ts';
import type { PartnerMind } from '../../sim/coop/partner-bot.ts';
import { dismissPartner, joinPartner, PARTNER, partnerMayJoin, partnerOf, tendPartner } from '../../sim/coop/partner.ts';
import { distance } from '../../sim/math.ts';
import type { Vec2 } from '../../sim/math.ts';
import { t } from '../../sim/text/translate.ts';
import { choicesOpen } from '../../sim/world/death.ts';
import type { Command, PlayerState, World, WorldEvent } from '../../sim/world/types.ts';
import { createPadCursor, pressEnter, pressEscape } from '../gamepad/pad-cursor.ts';
import type { PadCursor } from '../gamepad/pad-cursor.ts';
import { createPadHero, nearestUse } from '../gamepad/pad-hero.ts';
import type { PadHero, PadUse } from '../gamepad/pad-hero.ts';
import { padMode, setPadMode } from '../gamepad/pad-mode.ts';
import type { PadReader, PadTurn } from '../gamepad/pads.ts';
import type { HudPanel } from '../hud/hud-api.ts';
import { el, label, retrigger, setText } from '../hud/dom.ts';
import { onCombatPulse } from '../render/combat-pulse.ts';
import type { CombatPulse } from '../render/combat-pulse.ts';
import type { IsoCamera } from '../render/iso-camera.ts';
import { CAMERA } from '../render/iso-camera.ts';
import type { CoopStore } from './options.ts';

export const COOP_PLAY = {
  lead: 0.5,
  wide: 0.5,
  widest: 26,
  ease: 3.5,
  tagHeight: 2.6,
  toast: 6,
  low: 0.35,
} as const;

export interface CoopDeps {
  readonly world: World;
  readonly pads: PadReader;
  readonly options: CoopStore;
  readonly camera: Pick<IsoCamera, 'holdDistance' | 'project'>;
  readonly root: HTMLElement;
  readonly hudRoot: HTMLElement;
  readonly lift: (x: number, z: number) => number;
  readonly playing: () => boolean;
  readonly menuOpen: () => boolean;
  readonly blocking: () => boolean;
  readonly toggle: (panel: HudPanel) => void;
  readonly pause: () => void;
  readonly travel: () => void;
  readonly wear: (hero: PlayerState) => Promise<void>;
}

export interface CoopPlay {
  collect(dt: number): Command[];
  menus(dt: number): void;
  commands(dt: number): Command[];
  stepped(events: readonly WorldEvent[]): void;
  heard(events: readonly WorldEvent[]): void;
  aim(dt: number): Vec2 | null;
  show(dt: number, visible: boolean): void;
  leave(): void;
}

export function createCoopPlay(deps: CoopDeps): CoopPlay {
  const { world, pads, options, camera } = deps;
  const yaw: number = (CAMERA.yawDegrees * Math.PI) / 180;
  const cursor: PadCursor = createPadCursor(deps.root);
  const first: PadHero = createPadHero(world, yaw);
  const second: PadHero = createPadHero(world, yaw);
  const hud: HTMLDivElement = el('div', 'coop-hud', deps.hudRoot);
  const tag: HTMLDivElement = el('div', 'coop-tag', hud);
  const tagName: HTMLDivElement = label('coop-tag-name', '', tag);
  const tagLife: HTMLElement = el('i', '', tag);
  const leadTag: HTMLDivElement = el('div', 'coop-tag coop-tag-lead', hud);
  label('coop-tag-name', t('Player 1'), leadTag);
  const prompt: HTMLDivElement = el('div', 'coop-prompt', hud);
  const promptKey: HTMLElement = el('b', '', prompt);
  promptKey.textContent = 'A';
  const promptText: HTMLSpanElement = el('span', '', prompt);
  const toast: HTMLDivElement = el('div', 'coop-toast', hud);
  const toastLine: HTMLDivElement = label('coop-toast-line', '', toast);
  const toastMore: HTMLDivElement = label('coop-toast-more', '', toast);
  const strike: HTMLDivElement = label('coop-strike', t('Havoc Strike'), hud);
  const screen: Vector2 = new Vector2();
  const mind: PartnerMind = createPartnerMind();
  let turns: readonly (PadTurn | null)[] = [];
  let toastFor: number = 0;
  let wide: number = CAMERA.distance;
  let framed: boolean = false;
  let worn: string = '';
  let human: boolean = false;

  const say = (text: string, more: string = ''): void => {
    setText(toastLine, text, false);
    setText(toastMore, more, false);
    toastFor = COOP_PLAY.toast;
  };
  const seatOf = (who: 'hero' | 'partner'): number => {
    const swapped: boolean = options.get().firstPad === 'partner';
    return who === 'hero' ? (swapped ? -1 : 0) : swapped ? 0 : 1;
  };
  const turnOf = (who: 'hero' | 'partner'): PadTurn | null => turns[seatOf(who)] ?? null;
  const wearing = (hero: PlayerState): string => Object.values(hero.equipped).map((item): string => item?.base ?? '').join('|');
  const dress = (partner: PlayerState): void => {
    const now: string = `${String(partner.id)}:${wearing(partner)}`;
    if (now === worn) return;
    worn = now;
    void deps.wear(partner);
  };
  const keepPartner = (): void => {
    const partner: PlayerState | null = partnerOf(world);
    const wanted: boolean = options.get().partner === 'computer' || (options.get().partner === 'player' && turnOf('partner') !== null);
    world.difficulty = options.get().difficulty;
    if (partner !== null && !wanted) {
      dismissPartner(world);
      human = false;
      worn = '';
      return;
    }
    if (partner === null && wanted && partnerMayJoin(world)) {
      dress(joinPartner(world));
      say(t('The Warden Guide walks with you'));
      return;
    }
    if (partner !== null) dress(partner);
  };
  const paced = (hero: PlayerState, commands: Command[]): Command[] => {
    const partner: PlayerState | null = partnerOf(world);
    if (partner === null || hero !== partner) return commands;
    return commands.filter((command: Command): boolean => {
      if (command.type !== 'walk') return true;
      return distance(command.dest, world.player.pos) < PARTNER.tether || distance(command.dest, world.player.pos) < distance(hero.pos, world.player.pos);
    });
  };
  const panels = (turn: PadTurn): void => {
    if (turn.fresh('menu')) deps.pause();
    else if (turn.fresh('view') || turn.fresh('down')) deps.toggle('map');
    else if (turn.fresh('left')) deps.toggle('inventory');
    else if (turn.fresh('right')) deps.toggle('tree');
    else if (turn.fresh('rs')) deps.toggle('character');
  };
  const rumble = (who: 'hero' | 'partner', strong: number, weak: number, ms: number): void => {
    if (options.get().rumble) pads.rumble(seatOf(who), strong, weak, ms);
  };
  const callOut = (): void => {
    retrigger(strike, 'shown');
  };
  onCombatPulse((pulse: CombatPulse): void => {
    if (!deps.playing()) return;
    const ms: number = Math.round(pulse.seconds * 1000);
    const heavy: boolean = pulse.kind === 'hurt' || pulse.kind === 'boss_phase' || pulse.kind === 'boss_surge' || pulse.kind === 'finisher';
    const strong: number = heavy ? pulse.strength : pulse.strength * 0.6;
    const weak: number = heavy ? pulse.strength * 0.6 : pulse.strength;
    const partner: PlayerState | null = partnerOf(world);
    if (partner !== null && pulse.heroId === partner.id) rumble('partner', strong, weak, ms);
    else rumble('hero', strong, weak, ms);
  });
  for (const type of ['keydown', 'pointerdown', 'touchstart']) window.addEventListener(type, (event: Event): void => {
    if (event.isTrusted) setPadMode(false);
  }, { capture: true, passive: true });
  return {
    menus(dt: number): void {
      turns = pads.read();
      const steering: PadTurn | null = turnOf('hero') ?? turns.find((turn: PadTurn | null): turn is PadTurn => turn !== null) ?? null;
      const inMenu: boolean = !deps.blocking() && (!deps.playing() || deps.menuOpen() || choicesOpen(world));
      if (steering === null || !inMenu) {
        cursor.hide();
        return;
      }
      if (steering.fresh('menu') && !deps.playing()) {
        pressEnter();
        return;
      }
      if (steering.fresh('b') || (steering.fresh('menu') && deps.playing())) {
        pressEscape();
        return;
      }
      cursor.drive(steering, dt);
    },
    collect(dt: number): Command[] {
      if (!deps.playing() || deps.blocking()) return [];
      const commands: Command[] = [];
      const lead: PadTurn | null = turnOf('hero');
      const partner: PlayerState | null = partnerOf(world);
      const beside: PadTurn | null = turnOf('partner');
      if (beside !== null && !human && partner !== null) {
        human = true;
        say(t('Player 2 is the Warden Guide'), t('A attack · X thunderclap · Y storm bolt · RB storm · B dodge · LT heal'));
        commands.push({ type: 'stop', by: partner.id });
      } else if (beside === null && human) {
        human = false;
        if (partner !== null) commands.push(...second.release(partner, true));
      }
      if (deps.menuOpen()) return [...commands, ...first.release(world.player, false)];
      if (lead !== null) {
        if (lead.move.x !== 0 || lead.move.y !== 0 || lead.fresh('a')) setPadMode(true);
        if (world.dialogue !== null) {
          if (lead.fresh('a')) commands.push({ type: 'advance' });
          else if (lead.fresh('b')) commands.push({ type: 'stop' });
        } else {
          if (lead.fresh('a')) {
            const use: PadUse | null = nearestUse(world, world.player);
            if (use?.kind === 'waypoint') deps.travel();
          }
          commands.push(...first.collect(lead, world.player, dt, false));
        }
        panels(lead);
      }
      if (beside !== null && partner !== null) {
        if (world.dialogue !== null && beside.fresh('a')) commands.push({ type: 'advance' });
        else commands.push(...paced(partner, second.collect(beside, partner, dt, true)));
        if (beside.fresh('menu')) deps.pause();
      }
      return commands;
    },
    commands(dt: number): Command[] {
      const partner: PlayerState | null = partnerOf(world);
      return partner === null || human ? [] : partnerCommands(world, partner, mind, dt);
    },
    stepped(events: readonly WorldEvent[]): void {
      keepPartner();
      tendPartner(world);
      if (events.some((event: WorldEvent): boolean => event.type === 'zone_changed')) wide = CAMERA.distance;
    },
    heard(events: readonly WorldEvent[]): void {
      for (const event of events) {
        if (event.type === 'havoc_strike') callOut();
        else if (event.type === 'level_up') rumble('hero', 0.3, 0.8, 260);
      }
    },
    aim(dt: number): Vec2 | null {
      const partner: PlayerState | null = partnerOf(world);
      const sharing: boolean = human && partner !== null && partner.alive && world.zone.duel === null;
      if (!sharing || partner === null) {
        if (framed) {
          framed = false;
          wide = CAMERA.distance;
          camera.holdDistance(CAMERA.distance);
        }
        return null;
      }
      framed = true;
      const gap: number = distance(world.player.pos, partner.pos);
      const wanted: number = Math.min(COOP_PLAY.widest, CAMERA.distance + gap * COOP_PLAY.wide);
      wide += (wanted - wide) * Math.min(1, dt * COOP_PLAY.ease);
      camera.holdDistance(wide);
      return { x: world.player.pos.x + (partner.pos.x - world.player.pos.x) * COOP_PLAY.lead, z: world.player.pos.z + (partner.pos.z - world.player.pos.z) * COOP_PLAY.lead };
    },
    show(dt: number, visible: boolean): void {
      toastFor = Math.max(0, toastFor - dt);
      toast.classList.toggle('shown', visible && toastFor > 0);
      const partner: PlayerState | null = partnerOf(world);
      const seen: boolean = visible && partner !== null && camera.project(partner.pos.x, deps.lift(partner.pos.x, partner.pos.z) + COOP_PLAY.tagHeight, partner.pos.z, screen);
      tag.classList.toggle('shown', seen);
      if (seen && partner !== null) {
        const share: number = Math.max(0, partner.life / Math.max(1, partner.maxLife));
        setText(tagName, partner.alive ? t(human ? 'Player 2' : PARTNER.name) : t('Rising soon'), false);
        tagLife.style.transform = `scaleX(${share.toFixed(3)})`;
        tag.classList.toggle('low', share < COOP_PLAY.low);
        tag.style.transform = `translate(${String(Math.round(screen.x))}px, ${String(Math.round(screen.y))}px) translate(-50%, -100%)`;
      }
      const { player } = world;
      const leading: boolean = visible && human && partner !== null && player.alive && camera.project(player.pos.x, deps.lift(player.pos.x, player.pos.z) + COOP_PLAY.tagHeight, player.pos.z, screen);
      leadTag.classList.toggle('shown', leading);
      if (leading) leadTag.style.transform = `translate(${String(Math.round(screen.x))}px, ${String(Math.round(screen.y))}px) translate(-50%, -100%)`;
      const use: PadUse | null = visible && padMode() && turnOf('hero') !== null && !deps.menuOpen() ? nearestUse(world, world.player) : null;
      prompt.classList.toggle('shown', use !== null);
      if (use !== null) setText(promptText, t(use.label), false);
    },
    leave(): void {
      cursor.hide();
    },
  };
}
