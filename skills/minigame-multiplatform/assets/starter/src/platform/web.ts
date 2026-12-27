import { createAudio } from './audio';
import type { Host, Platform, PointerInput, Social, StoragePort, Viewport } from './types';

export function emptySocial(): Social {
  return { can: { rank: false, share: false, shareImage: false, postNote: false, rewardAuthor: false, follow: false }, periods: [] };
}

export function localStore(): StoragePort {
  return {
    async get(key) {
      return localStorage.getItem(key) || null;
    },
    async set(key, value) {
      try { localStorage.setItem(key, value); return true; } catch { return false; }
    },
  };
}

export function browserPlatform(host: Host, storage: StoragePort, social: Social, shareReward = false): Platform {
  const canvas = document.querySelector<HTMLCanvasElement>('#screen')!;
  const probe = document.querySelector<HTMLElement>('#insets')!;
  const viewport = (): Viewport => {
    const { width, height } = canvas.getBoundingClientRect();
    const padding = getComputedStyle(probe);
    const px = (value: string) => parseFloat(value) || 0;
    return { width, height, dpr: window.devicePixelRatio || 1, insets: {
      top: px(padding.paddingTop), right: px(padding.paddingRight),
      bottom: px(padding.paddingBottom), left: px(padding.paddingLeft),
    } };
  };
  return {
    host, canvas, viewport, storage, social, rules: { shareReward },
    audio: createAudio(() => {
      const ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      return ctor ? new ctor() : null;
    }),
    onResize(cb) { window.addEventListener('resize', cb); },
    onPointer(cb) {
      for (const type of ['down', 'move', 'up', 'cancel'] as const) {
        canvas.addEventListener('pointer' + type, (raw) => {
          const event = raw as PointerEvent;
          if (event.pointerType === 'mouse' && type === 'down' && event.button !== 0) return;
          if (type === 'down') {
            try { canvas.setPointerCapture(event.pointerId); } catch { /* Capture may be unavailable. */ }
          }
          const rect = canvas.getBoundingClientRect();
          const input: PointerInput = { type, id: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
          cb(input);
        });
      }
      canvas.addEventListener('lostpointercapture', e => {
        const rect = canvas.getBoundingClientRect();
        cb({ type: 'cancel', id: e.pointerId, x: e.clientX - rect.left, y: e.clientY - rect.top });
      });
    },
    onLifecycle(cb) {
      document.addEventListener('visibilitychange', () => cb(document.hidden ? 'hide' : 'show'));
      window.addEventListener('pagehide', () => cb('hide'));
      window.addEventListener('pageshow', () => cb('show'));
    },
    loadImage(path) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('图片加载失败 ' + path));
        image.src = path;
      });
    },
    createCanvas(width, height) {
      const buffer = document.createElement('canvas');
      buffer.width = width;
      buffer.height = height;
      return buffer;
    },
    frame(cb) { requestAnimationFrame(cb); },
    vibrate(level) { navigator.vibrate?.(level === 'heavy' ? 35 : level === 'medium' ? 20 : 10); },
  };
}

export function createWebPlatform(): Platform {
  return browserPlatform('web', localStore(), emptySocial());
}
