import type { Level, MyRank, Period, Platform, RankRow, Social, StoragePort, Viewport } from './types';
import { browserPlatform, emptySocial } from './web';

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface WindowInfo {
  windowWidth: number;
  windowHeight: number;
  screenHeight?: number;
  screenTop?: number;
  statusBarHeight?: number;
  safeArea?: Rect;
  gestureArea?: Rect;
  menuButtons?: Partial<Record<'capsule' | 'back' | 'me' | 'share', Rect | null>>;
}

interface LaunchOptions {
  miniToolEnv?: { buildVersion?: unknown; windowInfo?: WindowInfo };
}

interface RankOptions { board: number; period: Period }
interface RankResult { status: MyRank['status']; rank?: number | null; score?: number | null }
type ShareOptions = { type: 'card' } | { type: 'image'; image_resource: string };

interface MiniTool {
  getLaunchOptions?(): Promise<LaunchOptions>;
  getWindowInfo?(): Promise<WindowInfo>;
  getStorage?(options: { key: string }): Promise<{ errMsg: string; data?: string | null }>;
  setStorage?(options: { key: string; data: string }): Promise<{ errMsg: string }>;
  submitScore?(options: { board: number; score: number }): Promise<unknown>;
  getRankList?(options: RankOptions): Promise<{ data: RankRow[] }>;
  getMyRank?(options: RankOptions): Promise<RankResult>;
  share?(options: ShareOptions): Promise<unknown>;
  postNote?(options: {
    title: string;
    content: string;
    pageType: 'photo_publish';
    mediaInfo: { image_resources: { url: string }[] };
  }): Promise<unknown>;
  rewardAuthor?(): Promise<unknown>;
  vibrateShort?(options: { type: Level }): Promise<unknown>;
}

declare global {
  interface Window {
    xhs?: { launchOptions?: LaunchOptions; miniTool?: MiniTool };
  }
}

function clientVersion(launch?: LaunchOptions): number {
  const build = launch?.miniToolEnv?.buildVersion;
  if (typeof build !== 'string' && typeof build !== 'number') return 0;
  if (!/^[1-9]\d{6,}$/.test(String(build)) || !Number.isSafeInteger(Number(build))) return 0;
  return Math.floor(Number(build) / 1000);
}

function createStorage(sdk: MiniTool, version: number): StoragePort {
  const failedReads = new Set<string>();
  let pending: Promise<unknown> = Promise.resolve();
  return {
    get(key) {
      const read = pending.then(async () => {
        if (version < 9460 || typeof sdk.getStorage !== 'function') return null;
        try {
          const result = await sdk.getStorage({ key });
          if (result?.errMsg !== 'getStorage:ok') throw new Error('小红书存档读取未确认');
          if (result.data == null || result.data === '') {
            failedReads.delete(key);
            return null;
          }
          const value: unknown = JSON.parse(result.data);
          if (typeof value !== 'string') throw new Error('小红书存档格式错误');
          failedReads.delete(key);
          return value === '' ? null : value;
        } catch (error) {
          failedReads.add(key);
          throw error;
        }
      });
      pending = read.catch(() => {});
      return read;
    },
    set(key, value) {
      const write = pending.then(async () => {
        if (version < 9460 || typeof sdk.getStorage !== 'function'
          || typeof sdk.setStorage !== 'function' || failedReads.has(key)) return false;
        try {
          const result = await sdk.setStorage({ key, data: JSON.stringify(value) });
          return result?.errMsg === 'setStorage:ok';
        } catch {
          return false;
        }
      });
      pending = write;
      return write;
    },
  };
}

function isVisible(rect?: Rect | null): rect is Rect {
  return !!rect && rect.right > rect.left && rect.bottom > rect.top;
}

function addInsets(viewport: Viewport, info?: WindowInfo): Viewport {
  if (!info) return viewport;
  const { capsule, back, me, share } = info.menuButtons ?? {};
  const buttons = isVisible(capsule) ? [capsule] : [back, me, share].filter(isVisible);
  const { insets } = viewport;
  const safe = info.safeArea;
  return {
    ...viewport,
    insets: {
      top: Math.max(insets.top, safe?.top ?? 0, ...buttons.map((rect) => rect.bottom)),
      right: Math.max(insets.right, info.windowWidth - (safe?.right ?? info.windowWidth)),
      bottom: Math.max(insets.bottom, info.windowHeight - (safe?.bottom ?? info.windowHeight)),
      left: Math.max(insets.left, safe?.left ?? 0, isVisible(info.gestureArea) ? info.gestureArea.right : 0),
    },
  };
}

function canShareInWindow(info?: WindowInfo): boolean {
  const { screenHeight, screenTop, windowHeight, statusBarHeight = 0 } = info ?? {};
  if (!screenHeight || !windowHeight || screenTop === undefined) return true;
  // The SDK provides geometry; a window may exclude system status and navigation bars.
  const topLimit = Math.max(0, statusBarHeight) + 2;
  const bottomGap = screenHeight - screenTop - windowHeight;
  return screenTop >= -2 && screenTop <= topLimit && bottomGap >= -2 && bottomGap <= Math.max(50, topLimit);
}

function errorCode(error: unknown): number | undefined {
  return (error as { errCode?: number } | null)?.errCode;
}

function createSocial(sdk: MiniTool, version: number, rewardAuthorEnabled: boolean): Social {
  const social = emptySocial();
  const can = social.can;
  social.periods = ['day', 'week', 'month', 'all'];
  const board = 1;

  async function rankedCall<T>(invoke: () => Promise<T>, retry: boolean): Promise<T> {
    const delays = [500, 1_000, 2_000];
    for (let attempt = 0; ; attempt++) {
      if (!can.rank) throw new Error('小红书排行榜不可用');
      try {
        return await invoke();
      } catch (error) {
        const code = errorCode(error);
        if (code === 1005 || code === 10003) can.rank = false;
        const delay = delays[attempt];
        if (!retry || code !== 2002 || delay === undefined) throw error;
        await new Promise<void>((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  if (version >= 9510 && typeof sdk.submitScore === 'function'
    && typeof sdk.getRankList === 'function' && typeof sdk.getMyRank === 'function') {
    can.rank = true;
    social.submitScore = async (score) => { await rankedCall(() => sdk.submitScore!({ board, score }), false); };
    social.getRankList = async (period) => {
      const result = await rankedCall(() => sdk.getRankList!({ board, period }), true);
      if (!Array.isArray(result?.data)) throw new Error('小红书排行榜数据格式错误');
      return result.data;
    };
    social.getMyRank = async (period) => {
      const { status, rank, score } = await rankedCall(() => sdk.getMyRank!({ board, period }), true);
      if (status !== 'EXACT') return { status };
      if (typeof rank !== 'number' || typeof score !== 'number') throw new Error('小红书本人排名数据格式错误');
      return { status, rank, score };
    };
  }

  if (version >= 9530 && typeof sdk.share === 'function') {
    async function share(options: ShareOptions): Promise<void> {
      const available = options.type === 'card' ? can.share : can.shareImage;
      if (!available) throw new Error('当前小红书窗口不支持分享');
      await sdk.share!(options);
    }
    social.share = () => share({ type: 'card' });
    social.shareImage = (image_resource) => share({ type: 'image', image_resource });
  }

  if (version >= 9430 && typeof sdk.postNote === 'function') {
    can.postNote = true;
    social.postNote = async (url, title, content) => {
      await sdk.postNote!({ title, content, pageType: 'photo_publish', mediaInfo: { image_resources: [{ url }] } });
    };
  }

  if (rewardAuthorEnabled && version >= 9533 && typeof sdk.rewardAuthor === 'function') {
    can.rewardAuthor = true;
    social.rewardAuthor = async () => { await sdk.rewardAuthor!(); };
  }
  return social;
}

export async function createXhsPlatform({ rewardAuthorEnabled = false } = {}): Promise<Platform> {
  const host = window.xhs;
  const sdk = host?.miniTool ?? {};
  let launch = host?.launchOptions;
  if (!clientVersion(launch) && typeof sdk.getLaunchOptions === 'function') {
    try { launch = await sdk.getLaunchOptions(); } catch { /* Keep the launch snapshot. */ }
  }
  const version = clientVersion(launch);
  const social = createSocial(sdk, version, rewardAuthorEnabled);
  const base = browserPlatform('xhs', createStorage(sdk, version), social, true);
  let info = launch?.miniToolEnv?.windowInfo;
  let windowRequest = 0;

  function updateShareAvailability(): void {
    social.can.share = !!social.share && canShareInWindow(info);
    social.can.shareImage = social.can.share;
  }

  async function refreshWindow(): Promise<boolean> {
    if (version < 9490 || typeof sdk.getWindowInfo !== 'function') return false;
    const request = ++windowRequest;
    try {
      const next = await sdk.getWindowInfo();
      if (!next || request !== windowRequest) return false;
      info = next;
      updateShareAvailability();
      return true;
    } catch {
      return false;
    }
  }

  updateShareAvailability();
  await refreshWindow();
  let lastVibration = -Infinity;
  return {
    ...base,
    viewport: () => addInsets(base.viewport(), info),
    onResize(callback) {
      base.onResize(() => {
        callback();
        void refreshWindow().then((refreshed) => { if (refreshed) callback(); });
      });
    },
    vibrate(type) {
      if (version < 9500 || typeof sdk.vibrateShort !== 'function') return;
      const now = performance.now();
      if (now - lastVibration < 80) return;
      lastVibration = now;
      try { void sdk.vibrateShort({ type }).catch(() => {}); } catch { /* Haptics are optional. */ }
    },
  };
}
