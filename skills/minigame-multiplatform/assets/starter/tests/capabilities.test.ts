import { afterEach, expect, it, vi } from 'vitest';
import { createTaptapPlatform } from '../src/platform/taptap';
import { createToyPlatform } from '../src/platform/toy';
import type { Host, Social } from '../src/platform/types';
import { createWebPlatform } from '../src/platform/web';
import { createWechatPlatform } from '../src/platform/wechat';
import { createXhsPlatform } from '../src/platform/xhs';
import { installXhsMock } from '../src/platform/xhs-mock';

afterEach(() => vi.unstubAllGlobals());

it('matches the template defaults for the five hosts with SDK capabilities available', async () => {
  const canvas = { width: 360, height: 760 };
  vi.stubGlobal('document', { querySelector: () => canvas });
  vi.stubGlobal('window', {
    innerWidth: canvas.width,
    innerHeight: canvas.height,
    toy: {
      isSupport: async () => true,
      getCloudStorage: vi.fn(), setCloudStorage: vi.fn(), submitScore: vi.fn(),
      getRankList: vi.fn(), getMyRank: vi.fn(), share: vi.fn(), sharePicture: vi.fn(),
      navigate: vi.fn(), getAuthorRelation: vi.fn(),
    },
  });
  vi.stubGlobal('wx', {
    createCanvas: () => canvas,
    showShareMenu: vi.fn(),
    onShareAppMessage: vi.fn(),
    shareAppMessage: vi.fn(),
  });
  installXhsMock();

  const off = { rank: false, share: false, shareImage: false, postNote: false, rewardAuthor: false, follow: false };
  const expected: Record<Host, Social['can'] & { shareReward: boolean }> = {
    web: { ...off, shareReward: false },
    xhs: { rank: true, share: true, shareImage: true, postNote: true, rewardAuthor: true, follow: false, shareReward: true },
    wechat: { ...off, shareReward: false },
    toy: { ...off, rank: true, share: true, shareImage: true, follow: true, shareReward: false },
    taptap: { ...off, shareReward: false },
  };
  const platforms = await Promise.all([
    createWebPlatform(),
    createXhsPlatform({ rewardAuthorEnabled: true }),
    createWechatPlatform('示例游戏'),
    createToyPlatform('123456'),
    createTaptapPlatform(),
  ]);
  const actual = Object.fromEntries(platforms.map(({ host, social, rules }) => [
    host, { ...social.can, shareReward: rules.shareReward },
  ]));
  expect(actual).toEqual(expected);
});
