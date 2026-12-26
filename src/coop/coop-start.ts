import type { PlayerState, World } from '../../sim/world/types.ts';
import { element } from '../dom-element.ts';
import { createPadReader } from '../gamepad/pads.ts';
import { el } from '../hud/dom.ts';
import type { AudioControls } from '../audio/settings.ts';
import type { Hud, HudPanel } from '../hud/hud-api.ts';
import type { OverlayManager } from '../hud/overlays.ts';
import type { PauseMenu } from '../hud/pause-menu.ts';
import type { PlaySession } from '../play-session.ts';
import type { Actors } from '../render/actors.ts';
import type { IsoCamera } from '../render/iso-camera.ts';
import { standLift } from '../render/terrain-lift.ts';
import { createBrowserStore } from '../storage.ts';
import type { ZoneTransition } from '../transition.ts';
import type { ZoneStage } from '../zone-stage.ts';
import coopCss from './coop.css?inline';
import { createCoopPlay } from './coop-play.ts';
import type { CoopPlay } from './coop-play.ts';
import { createFullScreen } from './fullscreen.ts';
import type { FullScreen } from './fullscreen.ts';
import { createCoopStore } from './options.ts';
import type { CoopStore } from './options.ts';
import { mountCoopOptions } from './options-view.ts';

export type { CoopPlay } from './coop-play.ts';

export interface CoopParts {
  readonly world: World;
  readonly camera: IsoCamera;
  readonly session: PlaySession;
  readonly pauseMenu: PauseMenu;
  readonly overlayManager: OverlayManager;
  readonly transition: Pick<ZoneTransition, 'blocking'>;
  readonly hud: Hud;
  readonly zones: ZoneStage;
  readonly actors: Pick<Actors, 'refreshWear'>;
  readonly loadWorn: (hero: PlayerState) => Promise<void>;
  readonly audio: AudioControls;
  readonly warn: (message: string) => void;
}

export function startCoop(parts: CoopParts): CoopPlay {
  const { world, camera, session, pauseMenu, overlayManager, transition, hud, zones, actors } = parts;
  const options: CoopStore = createCoopStore(createBrowserStore());
  const screen: FullScreen = createFullScreen(document);
  el('style', '', document.head).textContent = coopCss;
  mountCoopOptions(element('title-coop', HTMLDivElement), options, screen, parts.audio);
  const pauseMain: HTMLElement | null = document.querySelector<HTMLElement>('.pause-main');
  if (pauseMain !== null) mountCoopOptions(pauseMain, options, screen, parts.audio, pauseMain.querySelectorAll('.pause-btn')[2] ?? null);
  return createCoopPlay({
    world,
    pads: createPadReader((): readonly (Gamepad | null)[] => navigator.getGamepads?.() ?? []),
    options,
    camera,
    root: document.body,
    hudRoot: element('overlays', HTMLDivElement),
    lift: (x: number, z: number): number => world.zone.floorHeight + standLift(world.zone, world.content.props, x, z),
    playing: (): boolean => session.inWorld,
    menuOpen: (): boolean => pauseMenu.isOpen || overlayManager.hasTop(),
    blocking: (): boolean => transition.blocking,
    toggle: (panel: HudPanel): void => hud.togglePanel(panel),
    pause: (): void => (session.playing && !transition.blocking ? pauseMenu.open(null) : undefined),
    travel: (): void => {
      hud.requestMap(true);
      zones.markers.use({ type: 'waypoint' });
    },
    wear: (hero: PlayerState): Promise<void> => parts.loadWorn(hero).then((): void => actors.refreshWear(world)).catch((error: unknown): void => parts.warn(`Dressing the partner failed: ${String(error)}`)),
  });
}
