import type { MyRank } from './types';

/** Installs the container API for the development entry's explicit mock mode. */
export function installXhsMock(): void {
  if (window.xhs) return;
  const storage = new Map<string, string>();
  let best: number | null = null;
  window.xhs = {
    launchOptions: { miniToolEnv: { buildVersion: 9560000 } },
    miniTool: {
      async getWindowInfo() {
        const { innerWidth: width, innerHeight: height } = window;
        return {
          windowWidth: width, windowHeight: height, screenHeight: height, screenTop: 0,
          safeArea: { top: 0, left: 0, right: width, bottom: height },
          menuButtons: { capsule: { left: width - 98, top: 8, right: width - 8, bottom: 36 } },
        };
      },
      async getStorage({ key }) {
        return { errMsg: 'getStorage:ok', data: storage.get(key) ?? '' };
      },
      async setStorage({ key, data }) {
        storage.set(key, data);
        return { errMsg: 'setStorage:ok' };
      },
      async submitScore({ score }) {
        best = best === null ? score : Math.max(best, score);
        return { errMsg: 'submitScore:ok', score: best };
      },
      async getRankList() {
        return { errMsg: 'getRankList:ok', data: best === null ? [] : [{ rank: 1, score: best, nickname: '本地玩家' }] };
      },
      async getMyRank(): Promise<MyRank> {
        return best === null ? { status: 'NO_SCORE' } : { status: 'EXACT', rank: 1, score: best };
      },
      async share() { return { errMsg: 'share:ok' }; },
      async postNote() { return { errMsg: 'postNote:ok' }; },
      async rewardAuthor() { return { errMsg: 'rewardAuthor:ok' }; },
      async vibrateShort() { return { errMsg: 'vibrateShort:ok' }; },
    },
  };
}
