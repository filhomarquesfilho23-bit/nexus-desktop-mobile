import {AppDefinition, WindowInstance, WindowPayload, WindowSnapSide} from '../types/os';

export interface ViewportSize {
  width: number;
  height: number;
}

const TASKBAR_HEIGHT = 56;
const MIN_VISIBLE_HEADER = 44;
const MIN_WIN_WIDTH = 320;
const MIN_WIN_HEIGHT = 280;

export function getNextZIndex(windows: WindowInstance[]): number {
  return windows.reduce((max, w) => Math.max(max, w.zIndex), 10) + 1;
}

export function openAppWindow(
  windows: WindowInstance[],
  appDef: AppDefinition,
  viewport: ViewportSize,
  payload?: WindowPayload
): WindowInstance[] {
  const existing = windows.find((w) => w.appId === appDef.id);
  const nextZ = getNextZIndex(windows);

  if (existing) {
    return windows.map((w) =>
      w.id === existing.id
        ? {
            ...w,
            minimized: false,
            zIndex: nextZ,
            payload: payload ? {...w.payload, ...payload} : w.payload,
          }
        : w
    );
  }

  const isCompact = viewport.width < 768;
  const usableHeight = Math.max(320, viewport.height - TASKBAR_HEIGHT);
  const width = isCompact
    ? viewport.width
    : Math.min(appDef.defaultWidth, viewport.width - 32);
  const height = isCompact
    ? usableHeight
    : Math.min(appDef.defaultHeight, usableHeight - 24);

  const cascadeOffset = (windows.length % 6) * 28;
  const x = isCompact
    ? 0
    : Math.max(
        16,
        Math.min(
          viewport.width - width - 16,
          Math.round((viewport.width - width) / 2) + cascadeOffset - 40
        )
      );
  const y = isCompact
    ? 0
    : Math.max(
        12,
        Math.min(
          usableHeight - height - 12,
          Math.round((usableHeight - height) / 2) + cascadeOffset - 36
        )
      );

  const created: WindowInstance = {
    id: `win-${appDef.id}-${Date.now()}`,
    appId: appDef.id,
    title: appDef.title,
    x,
    y,
    width,
    height,
    zIndex: nextZ,
    minimized: false,
    maximized: isCompact,
    snap: 'none',
    payload,
  };

  return [...windows, created];
}

export function focusWindow(windows: WindowInstance[], windowId: string): WindowInstance[] {
  const target = windows.find((w) => w.id === windowId);
  if (!target) return windows;
  const nextZ = getNextZIndex(windows);
  return windows.map((w) =>
    w.id === windowId ? {...w, minimized: false, zIndex: nextZ} : w
  );
}

export function minimizeWindow(windows: WindowInstance[], windowId: string): WindowInstance[] {
  return windows.map((w) => (w.id === windowId ? {...w, minimized: true} : w));
}

export function toggleMaximizeWindow(
  windows: WindowInstance[],
  windowId: string
): WindowInstance[] {
  const nextZ = getNextZIndex(windows);
  return windows.map((w) =>
    w.id === windowId
      ? {...w, maximized: !w.maximized, snap: 'none', minimized: false, zIndex: nextZ}
      : w
  );
}

export function snapWindow(
  windows: WindowInstance[],
  windowId: string,
  side: Exclude<WindowSnapSide, 'none'>,
  viewport: ViewportSize
): WindowInstance[] {
  const nextZ = getNextZIndex(windows);
  const usableHeight = Math.max(300, viewport.height - TASKBAR_HEIGHT);
  const halfWidth = Math.max(MIN_WIN_WIDTH, Math.floor(viewport.width / 2));

  return windows.map((w) => {
    if (w.id !== windowId) return w;
    return {
      ...w,
      maximized: false,
      minimized: false,
      snap: side,
      x: side === 'left' ? 0 : viewport.width - halfWidth,
      y: 0,
      width: halfWidth,
      height: usableHeight,
      zIndex: nextZ,
    };
  });
}

export function resizeWindow(
  windows: WindowInstance[],
  windowId: string,
  rawWidth: number,
  rawHeight: number,
  viewport: ViewportSize
): WindowInstance[] {
  const usableHeight = Math.max(MIN_WIN_HEIGHT, viewport.height - TASKBAR_HEIGHT);
  return windows.map((w) => {
    if (w.id !== windowId || w.maximized) return w;
    const maxW = Math.max(MIN_WIN_WIDTH, viewport.width - Math.max(0, w.x));
    const maxH = Math.max(MIN_WIN_HEIGHT, usableHeight - Math.max(0, w.y));
    const width = Math.max(MIN_WIN_WIDTH, Math.min(maxW, Math.round(rawWidth)));
    const height = Math.max(MIN_WIN_HEIGHT, Math.min(maxH, Math.round(rawHeight)));
    return {...w, width, height, snap: 'none'};
  });
}

export function closeWindow(windows: WindowInstance[], windowId: string): WindowInstance[] {
  return windows.filter((w) => w.id !== windowId);
}

export function moveWindow(
  windows: WindowInstance[],
  windowId: string,
  rawX: number,
  rawY: number,
  viewport: ViewportSize
): WindowInstance[] {
  const usableHeight = Math.max(200, viewport.height - TASKBAR_HEIGHT);
  return windows.map((w) => {
    if (w.id !== windowId || w.maximized) return w;
    const minX = -w.width + 120;
    const maxX = viewport.width - 120;
    const clampedX = Math.max(minX, Math.min(maxX, Math.round(rawX)));
    const clampedY = Math.max(0, Math.min(usableHeight - MIN_VISIBLE_HEADER, Math.round(rawY)));
    return {...w, x: clampedX, y: clampedY, snap: 'none'};
  });
}

export function getTopFocusedWindowId(windows: WindowInstance[]): string | null {
  const visible = windows.filter((w) => !w.minimized);
  if (visible.length === 0) return null;
  return visible.reduce((top, cur) => (cur.zIndex > top.zIndex ? cur : top)).id;
}
