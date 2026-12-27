import { afterEach, expect, it, vi } from 'vitest';
import { createWechatPlatform } from '../src/platform/wechat';

afterEach(() => vi.unstubAllGlobals());

type TouchHandler = (event: { changedTouches: { identifier: number; clientX: number; clientY: number }[] }) => void;

function fixture() {
  const geometry = {
    windowWidth: 390, windowHeight: 844, pixelRatio: 3, statusBarHeight: 47,
    safeArea: { top: 47, right: 380, bottom: 810, left: 10 },
  };
  const data = new Map<string, unknown>();
  const host = {
    createCanvas: vi.fn(() => ({ width: 0, height: 0, getContext: () => null })),
    getWindowInfo: vi.fn(() => geometry),
    getSystemInfoSync: vi.fn(() => geometry),
    getMenuButtonBoundingClientRect: vi.fn(() => ({ bottom: 82 })),
    onTouchStart: vi.fn<(callback: TouchHandler) => void>(),
    onTouchMove: vi.fn<(callback: TouchHandler) => void>(),
    onTouchEnd: vi.fn<(callback: TouchHandler) => void>(),
    onTouchCancel: vi.fn<(callback: TouchHandler) => void>(),
    onWindowResize: vi.fn<(callback: () => void) => void>(),
    onShow: vi.fn<(callback: () => void) => void>(),
    onHide: vi.fn<(callback: () => void) => void>(),
    showShareMenu: vi.fn(),
    onShareAppMessage: vi.fn<(callback: () => { title: string }) => void>(),
    getStorageSync: vi.fn((key: string) => data.get(key)),
    setStorageSync: vi.fn((key: string, value: string) => { data.set(key, value); }),
  };
  vi.stubGlobal('wx', host);
  return { host, geometry, data };
}

it('reserves the capsule in logical pixels and uses the first canvas as the screen', () => {
  const { host, geometry } = fixture();
  const platform = createWechatPlatform('Catch the Light');
  expect(platform.canvas).toBe(host.createCanvas.mock.results[0].value);
  expect(platform.createCanvas(64, 32)).toMatchObject({ width: 64, height: 32 });
  expect(platform.viewport()).toEqual({
    width: 390, height: 844, dpr: 3, insets: { top: 90, right: 10, bottom: 34, left: 10 },
  });
  const resize = vi.fn();
  platform.onResize(resize);
  host.onWindowResize.mock.calls[0][0]();
  expect(resize).not.toHaveBeenCalled();
  geometry.safeArea.top = 100;
  host.onWindowResize.mock.calls[0][0]();
  expect(resize).toHaveBeenCalledOnce();
  expect(platform.viewport().insets.top).toBe(100);
});

it('clears touch state on hide and an empty cancel event', () => {
  const { host } = fixture();
  const { onPointer, onLifecycle } = createWechatPlatform('Catch the Light');
  const pointer = vi.fn(), lifecycle = vi.fn();
  onPointer(pointer);
  onLifecycle(lifecycle);
  const finger = (identifier: number, clientY: number) => ({ identifier, clientX: 80, clientY });
  host.onTouchStart.mock.calls[0][0]({ changedTouches: [finger(1, 220), finger(2, 240)] });
  host.onTouchMove.mock.calls[0][0]({ changedTouches: [finger(2, 250)] });
  host.onTouchEnd.mock.calls[0][0]({ changedTouches: [finger(1, 230)] });
  host.onHide.mock.calls[0][0]();
  host.onShow.mock.calls[0][0]();
  host.onTouchEnd.mock.calls[0][0]({ changedTouches: [finger(2, 260)] });
  host.onTouchStart.mock.calls[0][0]({ changedTouches: [finger(2, 270)] });
  host.onTouchCancel.mock.calls[0][0]({ changedTouches: [] });
  expect(pointer.mock.calls.map(([event]) => [event.type, event.id, event.x, event.y])).toEqual([
    ['down', 1, 80, 220], ['down', 2, 80, 240], ['move', 2, 80, 250], ['up', 1, 80, 230],
    ['cancel', 2, 80, 250], ['down', 2, 80, 270], ['cancel', 2, 80, 270],
  ]);
  expect(lifecycle.mock.calls).toEqual([['hide'], ['show']]);
});

it('uses legacy geometry when optional APIs throw and still registers menu sharing', () => {
  const { host } = fixture();
  const unavailable = () => { throw new Error('unavailable'); };
  host.getWindowInfo.mockImplementation(unavailable);
  host.getMenuButtonBoundingClientRect.mockImplementation(unavailable);
  host.onTouchStart.mockImplementation(unavailable);
  const platform = createWechatPlatform('Catch the Light');
  expect(platform.viewport().insets.top).toBe(91);
  expect(host.showShareMenu).toHaveBeenCalledWith({ menus: ['shareAppMessage'] });
  expect(host.onShareAppMessage.mock.calls[0][0]()).toEqual({ title: 'Catch the Light' });
  expect(platform.social.can.share).toBe(false);
  expect(platform.rules.shareReward).toBe(false);
});

it('reports empty and failed storage reads as null and a failed write as false', async () => {
  const { host, data } = fixture();
  const { storage } = createWechatPlatform('Catch the Light');
  data.set('empty', '');
  data.set('null', null);
  await expect(storage.get('missing')).resolves.toBeNull();
  await expect(storage.get('empty')).resolves.toBeNull();
  await expect(storage.get('null')).resolves.toBeNull();
  await expect(storage.set('best', '12')).resolves.toBe(true);
  await expect(storage.get('best')).resolves.toBe('12');
  const unavailable = () => { throw new Error('storage unavailable'); };
  host.getStorageSync.mockImplementation(unavailable);
  host.setStorageSync.mockImplementation(unavailable);
  await expect(storage.get('best')).rejects.toThrow('storage read failed');
  await expect(storage.set('best', '20')).resolves.toBe(false);
  expect(data.get('best')).toBe('12');
});
