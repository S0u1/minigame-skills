import { createAudio } from './audio';
import type { Level, Platform, PointerInput, Surface, Viewport } from './types';

interface WindowInfo {
  windowWidth?: number;
  windowHeight?: number;
  pixelRatio?: number;
  screenTop?: number;
  statusBarHeight?: number;
  safeArea?: { top: number; right: number; bottom: number; left: number };
}

interface Touch { identifier: number; clientX: number; clientY: number }
type TouchHandler = (event: { changedTouches?: Touch[] }) => void;
interface WxImage { src: string; onload: () => void; onerror: () => void }

interface WechatHost {
  createCanvas?(): Surface;
  getWindowInfo?(): WindowInfo;
  getSystemInfoSync?(): WindowInfo;
  getMenuButtonBoundingClientRect?(): { bottom: number };
  onWindowResize?(callback: () => void): void;
  onTouchStart?(callback: TouchHandler): void;
  onTouchMove?(callback: TouchHandler): void;
  onTouchEnd?(callback: TouchHandler): void;
  onTouchCancel?(callback: TouchHandler): void;
  onShow?(callback: () => void): void;
  onHide?(callback: () => void): void;
  createImage?(): WxImage;
  createWebAudioContext?(): AudioContext;
  getStorageSync?(key: string): unknown;
  setStorageSync?(key: string, value: string): void;
  vibrateShort?(options: { type: Level }): void;
  showShareMenu?(options: { menus: string[] }): void;
  onShareAppMessage?(callback: () => { title: string }): void;
}

declare const wx: WechatHost;

function optional<T>(call: () => T): T | undefined {
  try { return call(); } catch { return undefined; }
}

function readViewport(host: WechatHost): Viewport {
  const info = optional(() => host.getWindowInfo?.()) ?? optional(() => host.getSystemInfoSync?.());
  const width = info?.windowWidth || 375;
  const height = info?.windowHeight || 667;
  const screenTop = info?.screenTop ?? 0;
  const status = info?.statusBarHeight ?? 0;
  const safe = info?.safeArea;
  const capsule = optional(() => host.getMenuButtonBoundingClientRect?.()?.bottom) ?? 0;
  const top = Math.max(safe?.top ?? 0, capsule > 0 ? Math.max(status, capsule + 8) : status + 44);
  return {
    width, height, dpr: info?.pixelRatio || 1,
    insets: {
      top: Math.min(height, Math.max(0, top - screenTop)),
      right: Math.max(0, width - (safe?.right ?? width)),
      bottom: Math.max(0, screenTop + height - (safe?.bottom ?? screenTop + height)),
      left: Math.max(0, safe?.left ?? 0),
    },
  };
}

export function createWechatPlatform(title: string): Platform {
  const host: WechatHost = typeof wx === 'undefined' ? {} : wx;
  // The first native canvas is the one displayed by the host.
  const canvas = optional(() => host.createCanvas?.());
  if (!canvas) throw new Error('WeChat screen canvas unavailable');

  let viewport = readViewport(host);
  const resizeListeners = new Set<() => void>();
  const pointerListeners = new Set<(event: PointerInput) => void>();
  const lifecycleListeners = new Set<(event: 'show' | 'hide') => void>();
  const activePointers = new Map<number, PointerInput>();

  function refreshViewport() {
    const previous = viewport;
    viewport = readViewport(host);
    if (viewport.width !== previous.width || viewport.height !== previous.height || viewport.dpr !== previous.dpr
        || viewport.insets.top !== previous.insets.top || viewport.insets.right !== previous.insets.right
        || viewport.insets.bottom !== previous.insets.bottom || viewport.insets.left !== previous.insets.left) {
      resizeListeners.forEach(callback => callback());
    }
  }

  function emitPointer(event: PointerInput) {
    pointerListeners.forEach(callback => callback(event));
  }

  function cancelPointers() {
    const pointers = [...activePointers.values()];
    activePointers.clear();
    for (const pointer of pointers) emitPointer({ ...pointer, type: 'cancel' });
  }

  function touchHandler(type: PointerInput['type']): TouchHandler {
    return ({ changedTouches = [] }) => {
      if (type === 'cancel' && !changedTouches.length) cancelPointers();
      for (const { identifier: id, clientX: x, clientY: y } of changedTouches) {
        if (type === 'down' ? activePointers.has(id) : !activePointers.has(id)) continue;
        const event = { type, id, x, y };
        if (type === 'up' || type === 'cancel') activePointers.delete(id);
        else activePointers.set(id, event);
        emitPointer(event);
      }
    };
  }

  let nativeAudio: AudioContext | null = null;
  const audio = createAudio(() => nativeAudio = optional(() => host.createWebAudioContext?.()) ?? null);

  optional(() => host.onWindowResize?.(refreshViewport));
  optional(() => host.onTouchStart?.(touchHandler('down')));
  optional(() => host.onTouchMove?.(touchHandler('move')));
  optional(() => host.onTouchEnd?.(touchHandler('up')));
  optional(() => host.onTouchCancel?.(touchHandler('cancel')));
  optional(() => host.onHide?.(() => {
    cancelPointers();
    void Promise.resolve(optional(() => nativeAudio?.suspend())).catch(() => {});
    lifecycleListeners.forEach(callback => callback('hide'));
  }));
  optional(() => host.onShow?.(() => {
    refreshViewport();
    if (nativeAudio) audio.unlock();
    lifecycleListeners.forEach(callback => callback('show'));
  }));
  optional(() => host.showShareMenu?.({ menus: ['shareAppMessage'] }));
  optional(() => host.onShareAppMessage?.(() => ({ title })));

  return {
    host: 'wechat', canvas, audio,
    viewport: () => viewport,
    onResize(callback) { resizeListeners.add(callback); },
    onPointer(callback) { pointerListeners.add(callback); },
    onLifecycle(callback) { lifecycleListeners.add(callback); },
    loadImage(path) {
      return new Promise((resolve, reject) => {
        const image = optional(() => host.createImage?.());
        if (!image) throw new Error('WeChat image API unavailable');
        image.onload = () => resolve(image as unknown as CanvasImageSource);
        image.onerror = () => reject(new Error(`Image load failed: ${path}`));
        image.src = path.replace(/^\.?\//, '');
      });
    },
    createCanvas(width, height) {
      const offscreen = optional(() => host.createCanvas?.());
      if (!offscreen) throw new Error('WeChat offscreen canvas unavailable');
      offscreen.width = width;
      offscreen.height = height;
      return offscreen;
    },
    frame(callback) {
      if (typeof requestAnimationFrame !== 'function' || optional(() => {
        requestAnimationFrame(callback);
        return true;
      }) !== true) setTimeout(() => callback(Date.now()), 16);
    },
    storage: {
      async get(key) {
        const result = optional(() => ({ value: host.getStorageSync!(key) }));
        if (!result) throw new Error('WeChat storage read failed');
        const value = result.value;
        if (value == null || value === '') return null;
        if (typeof value !== 'string') throw new Error('Unexpected WeChat save format');
        return value;
      },
      async set(key, value) {
        return optional(() => {
          if (!host.setStorageSync) return false;
          host.setStorageSync(key, value);
          return true;
        }) ?? false;
      },
    },
    vibrate(level) { optional(() => host.vibrateShort?.({ type: level })); },
    social: {
      can: { rank: false, share: false, shareImage: false, postNote: false, rewardAuthor: false, follow: false },
      periods: [],
    },
    rules: { shareReward: false },
  };
}
