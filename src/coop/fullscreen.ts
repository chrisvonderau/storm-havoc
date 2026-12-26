export interface FullScreen {
  readonly available: boolean;
  readonly active: () => boolean;
  toggle(): void;
}

export function createFullScreen(doc: Document): FullScreen {
  const root: HTMLElement = doc.documentElement;
  const older: unknown = Reflect.get(root, 'webkitRequestFullscreen');
  const olderExit: unknown = Reflect.get(doc, 'webkitExitFullscreen');
  const active = (): boolean => doc.fullscreenElement !== null && doc.fullscreenElement !== undefined ? true : Boolean(Reflect.get(doc, 'webkitFullscreenElement'));
  return {
    available: typeof root.requestFullscreen === 'function' || typeof older === 'function',
    active,
    toggle(): void {
      if (active()) {
        if (typeof doc.exitFullscreen === 'function') void doc.exitFullscreen().catch((): void => undefined);
        else if (typeof olderExit === 'function') Reflect.apply(olderExit, doc, []);
        return;
      }
      if (typeof root.requestFullscreen === 'function') void root.requestFullscreen({ navigationUI: 'hide' }).catch((): void => undefined);
      else if (typeof older === 'function') Reflect.apply(older, root, []);
    },
  };
}
