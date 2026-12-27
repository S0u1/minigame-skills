// 模板自己出的包没有在 B站 App 里逐项实测，接入新作品时按 platform-toy.md 的清单真机过一遍。
import type { MyRank, Period, Platform, RankRow, StoragePort, Viewport } from './types';
import { browserPlatform, emptySocial, localStore } from './web';

declare const __TOY_AUTHOR_MID__: string;

interface RankOptions { board: number; period: Period }
type Insets = Viewport['insets'];
interface ContainerState { safeArea?: Partial<Insets> }

interface ToySdk {
  isSupport?(ability: string): Promise<boolean>;
  getCloudStorage?(keys: string[]): Promise<Record<string, string>>;
  setCloudStorage?(items: Record<string, string>): Promise<void>;
  submitScore?(options: { board: number; score: number }): Promise<{ score: number }>;
  getRankList?(options: RankOptions): Promise<RankRow[]>;
  getMyRank?(options: RankOptions): Promise<{ ranked: boolean; rank: number; score: number }>;
  share?(options: { path: string }): Promise<void>;
  sharePicture?(options: { base64Data: string }): Promise<void>;
  navigate?(options: { type: 'space'; id: string }): Promise<void>;
  getAuthorRelation?(): Promise<{ status: string; data?: { isFollowing: boolean } }>;
  getContainerState?(): Promise<ContainerState>;
  onContainerChange?(listener: (state: ContainerState) => void): () => void;
}

declare global {
  interface Window { toy?: ToySdk }
}

const maxRetries = 3;
const initialRetryDelay = 500;

async function supports(sdk: ToySdk, name: keyof ToySdk): Promise<boolean> {
  try {
    return typeof sdk[name] === 'function'
      && typeof sdk.isSupport === 'function'
      && await sdk.isSupport(name) === true;
  } catch {
    return false;
  }
}

function cloudKey(key: string): string {
  const normalized = key.replace(/[^A-Za-z0-9_-]/gu, '_') || 'k';
  return (normalized.startsWith('__') ? 'k' + normalized : normalized).slice(0, 128);
}

async function retryRateLimit<T>(request: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      const failure = error as { type?: string; code?: number } | null;
      if (failure?.type !== 'http_error' || failure.code !== 307044 || attempt >= maxRetries) throw error;
      const delay = initialRetryDelay * 2 ** attempt;
      await new Promise<void>((resolve) => setTimeout(resolve, delay * (1 + Math.random())));
    }
  }
}

function cloudStore(sdk: ToySdk): StoragePort {
  const encoder = new TextEncoder();
  let pendingWrite: Promise<unknown> = Promise.resolve();
  return {
    async get(rawKey) {
      const key = cloudKey(rawKey);
      await pendingWrite;
      const result = await retryRateLimit(() => sdk.getCloudStorage!([key]));
      return Object.prototype.hasOwnProperty.call(result, key) ? result[key] || null : null;
    },
    async set(rawKey, value) {
      if (encoder.encode(value).length > 1024) return false;
      const key = cloudKey(rawKey);
      // 写失败返回 false，不抛异常（和 StoragePort 约定、小红书壳一致），也不卡住后面的读写。
      const write = pendingWrite.then(async () => {
        await retryRateLimit(() => sdk.setCloudStorage!({ [key]: value }));
        return true;
      }).catch(() => false);
      pendingWrite = write;
      return write;
    },
  };
}

const edges = ['top', 'right', 'bottom', 'left'] as const;

// B站 App 里 Toy 全屏展示，状态栏、胶囊和底部互动条压在页面上。官方要求直接用 SDK 的 safeArea，
// 不用 CSS env() 估，也不和它叠加。网页端没有容器，沿用 env()。
// 不等第一次读取：容器没有回应时游戏照常启动，拿到安全区后重新排版。
async function withSafeArea(platform: Platform, sdk: ToySdk): Promise<Platform> {
  const [canRead, canListen] = await Promise.all([
    supports(sdk, 'getContainerState'), supports(sdk, 'onContainerChange'),
  ]);
  if (!canRead && !canListen) return platform;

  let insets: Insets | undefined;
  let pushed = false;
  const relayout: (() => void)[] = [];
  const apply = (state?: ContainerState): boolean => {
    const next = state?.safeArea;
    if (!next || edges.some((edge) => !(Number.isFinite(next[edge]) && next[edge]! >= 0))) return false;
    const previous = insets;
    if (previous && edges.every((edge) => previous[edge] === next[edge])) return true;
    insets = { top: next.top!, right: next.right!, bottom: next.bottom!, left: next.left! };
    for (const cb of relayout) cb();
    return true;
  };
  // 主动读取比推送慢时，不让旧结果盖掉新推送。
  const read = async () => {
    try {
      const state = await sdk.getContainerState!();
      if (!pushed) apply(state);
    } catch { /* 读不到时保持现有边距。 */ }
  };

  let listening = false;
  if (canListen) {
    try {
      sdk.onContainerChange!((state) => { if (apply(state)) pushed = true; });
      listening = true;
    } catch { /* 改为窗口变化时重新读取。 */ }
  }
  if (canRead) {
    void read();
    if (!listening) window.addEventListener('resize', () => void read());
  }
  return {
    ...platform,
    viewport() {
      const view = platform.viewport();
      return insets ? { ...view, insets: { ...insets } } : view;
    },
    onResize(cb) {
      platform.onResize(cb);
      relayout.push(cb);
    },
  };
}

export async function createToyPlatform(authorMid = __TOY_AUTHOR_MID__): Promise<Platform> {
  const social = emptySocial();
  const sdk = window.toy;
  if (!sdk) return browserPlatform('toy', localStore(), social);

  const [readSave, writeSave, submit, readRank, readMyRank, share, shareImage, navigate, readRelation] = await Promise.all([
    supports(sdk, 'getCloudStorage'),
    supports(sdk, 'setCloudStorage'),
    supports(sdk, 'submitScore'),
    supports(sdk, 'getRankList'),
    supports(sdk, 'getMyRank'),
    supports(sdk, 'share'),
    supports(sdk, 'sharePicture'),
    supports(sdk, 'navigate'),
    supports(sdk, 'getAuthorRelation'),
  ]);
  const board = 1;
  if (submit && readRank && readMyRank) {
    social.can.rank = true;
    social.periods = ['day', 'week', 'month', 'all'];
    social.submitScore = async (score) => { await retryRateLimit(() => sdk.submitScore!({ board, score })); };
    social.getRankList = async (period) => {
      const rows = await retryRateLimit(() => sdk.getRankList!({ board, period }));
      return rows.map(({ rank, score, nickname }) => ({ rank, score, nickname }));
    };
    social.getMyRank = async (period): Promise<MyRank> => {
      const { ranked, rank, score } = await retryRateLimit(() => sdk.getMyRank!({ board, period }));
      return ranked ? { status: 'EXACT', rank, score } : { status: 'NO_SCORE' };
    };
  }

  if (share) {
    social.can.share = true;
    social.share = () => sdk.share!({ path: 'index.html' });
  }
  if (shareImage) {
    social.can.shareImage = true;
    social.shareImage = async (dataUrl) => {
      if (dataUrl.length > 2 * 1024 * 1024) throw new Error('分享图片超过大小限制');
      await sdk.sharePicture!({ base64Data: dataUrl });
    };
  }
  if (navigate && typeof authorMid === 'string' && /^[0-9]+$/.test(authorMid)) {
    social.can.follow = true;
    social.follow = async () => sdk.navigate!({ type: 'space', id: authorMid });
  }
  if (readRelation) {
    social.isFollowing = async () => {
      try {
        const { status, data } = await sdk.getAuthorRelation!();
        return status === 'ok' ? data?.isFollowing ?? null : null;
      } catch {
        return null;
      }
    };
  }
  return withSafeArea(browserPlatform('toy', readSave && writeSave ? cloudStore(sdk) : localStore(), social), sdk);
}
