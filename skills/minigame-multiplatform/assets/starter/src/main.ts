import { boot } from './core/game';
import { copy } from './core/copy';
import { createWebPlatform } from './platform/web';
import { createXhsPlatform } from './platform/xhs';
import { createToyPlatform } from './platform/toy';
import { createTaptapPlatform } from './platform/taptap';

declare global {
  interface Window {
    __GAME_TEST__?: { snapshot: Awaited<ReturnType<typeof boot>> };
  }
}

async function platform() {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('xhs')) {
    const { installXhsMock } = await import('./platform/xhs-mock');
    installXhsMock();
    return createXhsPlatform({ rewardAuthorEnabled: true });
  }
  if (__HOST__ === 'xhs') return createXhsPlatform();
  if (__HOST__ === 'toy') return createToyPlatform();
  if (__HOST__ === 'taptap') return createTaptapPlatform();
  return createWebPlatform();
}

platform().then(async p => {
  const readState = await boot(p, __TITLE__, __SLUG__);
  if (__HOST__ === 'web' && p.host === 'web') {
    window.__GAME_TEST__ = { snapshot: readState };
  }
  document.getElementById('startup')?.remove();
}).catch(error => {
  document.getElementById('startup')!.textContent = copy.启动失败;
  console.error(error);
});
