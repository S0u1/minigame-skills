import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createToyPlatform } from '../src/platform/toy';
import { installXhsMock } from '../src/platform/xhs-mock';
import { createXhsPlatform } from '../src/platform/xhs';

const image = 'data:image/png;base64,dGVzdA==';

beforeEach(() => {
  const size = { width: 360, height: 760 };
  const storage = new Map<string, string>();
  vi.stubGlobal('window', { innerWidth: size.width, innerHeight: size.height });
  vi.stubGlobal('document', { querySelector: () => ({ getBoundingClientRect: () => size }) });
  vi.stubGlobal('getComputedStyle', () => ({}));
  vi.stubGlobal('localStorage', {
    getItem: vi.fn((key: string) => storage.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => storage.set(key, value)),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('小红书 SDK', () => {
  it('reads and writes through the dev mock with the production adapter', async () => {
    installXhsMock();
    const platform = await createXhsPlatform({ rewardAuthorEnabled: true });
    expect(platform.rules.shareReward).toBe(true);
    expect(platform.viewport().insets.top).toBe(36);
    expect(platform.social.can).toEqual({ rank: true, share: true, shareImage: true, postNote: true, rewardAuthor: true, follow: false });
    expect(platform.social.periods).toEqual(['day', 'week', 'month', 'all']);
    expect(await platform.storage.get('best')).toBeNull();
    expect(await platform.storage.set('best', '42')).toBe(true);
    expect(await platform.storage.get('best')).toBe('42');
    await platform.social.submitScore!(0);
    expect(await platform.social.getMyRank!('all')).toEqual({ status: 'EXACT', rank: 1, score: 0 });
    expect(localStorage.getItem).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('handles missing values, failed writes and a failed read without overwriting the save', async () => {
    const getStorage = vi.fn()
      .mockResolvedValueOnce({ errMsg: 'getStorage:ok', data: null })
      .mockResolvedValueOnce({ errMsg: 'getStorage:ok' })
      .mockResolvedValueOnce({ errMsg: 'getStorage:ok', data: JSON.stringify('') })
      .mockRejectedValueOnce(new Error('read failed'))
      .mockResolvedValueOnce({ errMsg: 'getStorage:ok', data: JSON.stringify('previous') });
    const setStorage = vi.fn()
      .mockResolvedValueOnce({ errMsg: 'setStorage:fail' })
      .mockRejectedValueOnce(new Error('write failed'))
      .mockResolvedValueOnce({ errMsg: 'setStorage:ok' });
    window.xhs = { launchOptions: { miniToolEnv: { buildVersion: 9462004 } }, miniTool: { getStorage, setStorage } };
    const { storage } = await createXhsPlatform();
    expect(await storage.get('missing')).toBeNull();
    expect(await storage.get('missing')).toBeNull();
    expect(await storage.get('empty')).toBeNull();
    const read = storage.get('best');
    const accidentalWrite = storage.set('best', 'default');
    await expect(read).rejects.toThrow('read failed');
    expect(await accidentalWrite).toBe(false);
    expect(setStorage).not.toHaveBeenCalled();
    expect(await storage.get('best')).toBe('previous');
    const results = await Promise.all(['newer', 'latest', 'final'].map((value) => storage.set('best', value)));
    expect(results).toEqual([false, false, true]);
    expect(setStorage.mock.calls.map(([request]) => request.data)).toEqual(['"newer"', '"latest"', '"final"']);
    expect(localStorage.getItem).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('leaves storage unavailable if the SDK or a confirmed version is missing', async () => {
    const setStorage = vi.fn();
    const getStorage = vi.fn();
    for (const host of [undefined, { miniTool: { setStorage, getStorage } }, {
      launchOptions: { miniToolEnv: { buildVersion: 9459000 } }, miniTool: { setStorage, getStorage },
    }, {
      launchOptions: { miniToolEnv: { buildVersion: 9460000 } }, miniTool: { setStorage },
    }]) {
      window.xhs = host;
      const { storage } = await createXhsPlatform();
      expect(await storage.get('best')).toBeNull();
      expect(await storage.set('best', '1')).toBe(false);
    }
    expect(setStorage).not.toHaveBeenCalled();
    expect(getStorage).not.toHaveBeenCalled();
    expect(localStorage.getItem).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('uses the documented native arguments and disables rejected rankings', async () => {
    const share = vi.fn().mockResolvedValue({ errMsg: 'share:ok' });
    const postNote = vi.fn().mockResolvedValue({ errMsg: 'postNote:ok' });
    const rewardAuthor = vi.fn();
    const point = { errCode: 1005, errMsg: '未授权' };
    const getRankList = vi.fn().mockRejectedValue(point);
    const getLaunchOptions = vi.fn().mockResolvedValue({ miniToolEnv: { buildVersion: '9533001' } });
    window.xhs = { miniTool: { share, postNote, rewardAuthor, getRankList, getLaunchOptions, submitScore: vi.fn(), getMyRank: vi.fn() } };
    const { social } = await createXhsPlatform();
    expect(getLaunchOptions).toHaveBeenCalledOnce();
    expect(social.can.rewardAuthor).toBe(false);
    await social.share!();
    await social.shareImage!(image);
    await social.postNote!(image, '成绩', '我的成绩');
    expect(share.mock.calls).toEqual([[{ type: 'card' }], [{ type: 'image', image_resource: image }]]);
    expect(postNote).toHaveBeenCalledWith({
      title: '成绩', content: '我的成绩', pageType: 'photo_publish', mediaInfo: { image_resources: [{ url: image }] },
    });
    await expect(social.getRankList!('week')).rejects.toEqual(point);
    expect(getRankList).toHaveBeenCalledWith({ board: 1, period: 'week' });
    expect(social.can.rank).toBe(false);
  });

  it('hides sharing in a half-screen container even if the SDK exposes share', async () => {
    const share = vi.fn();
    window.xhs = {
      launchOptions: { miniToolEnv: { buildVersion: 9530000 } },
      miniTool: {
        share,
        async getWindowInfo() { return { windowHeight: 400, windowWidth: 360, screenTop: 360, screenHeight: 760 }; },
      },
    };
    const { social } = await createXhsPlatform();
    expect(social.can.share).toBe(false);
    expect(social.can.shareImage).toBe(false);
    await expect(social.share!()).rejects.toThrow();
    expect(share).not.toHaveBeenCalled();
  });
});

const allSupported = async () => true;

describe('Toy SDK', () => {
  it.each([
    ['false', async (): Promise<boolean> => false],
    ['missing', undefined],
    ['throw', () => { throw new Error('probe failed'); }],
    ['rejection', async () => { throw new Error('probe failed'); }],
  ] as const)('disables SDK capabilities when isSupport is %s', async (_mode, isSupport) => {
    const unused = vi.fn();
    window.toy = {
      isSupport, getCloudStorage: unused, setCloudStorage: unused, submitScore: unused,
      getRankList: unused, getMyRank: unused, share: unused, sharePicture: unused,
      navigate: unused, getAuthorRelation: unused,
    };
    const { storage, social } = await createToyPlatform('123');
    expect(Object.values(social.can)).not.toContain(true);
    expect(social.isFollowing).toBeUndefined();
    expect(await storage.set('best.score', '6')).toBe(true);
    expect(await storage.get('best.score')).toBe('6');
    expect(localStorage.setItem).toHaveBeenCalledWith('best.score', '6');
    expect(unused).not.toHaveBeenCalled();
  });

  it('requires both storage capabilities and all three ranking capabilities', async () => {
    const unused = vi.fn();
    window.toy = {
      isSupport: async (name) => name !== 'setCloudStorage',
      getCloudStorage: unused, setCloudStorage: unused, submitScore: unused, getRankList: unused,
    };
    const { storage, social } = await createToyPlatform();
    expect(social.can.rank).toBe(false);
    expect(await storage.set('best', '6')).toBe(true);
    expect(await storage.get('best')).toBe('6');
    expect(unused).not.toHaveBeenCalled();
  });

  it.each([
    ['best.score', 'best_score'],
    ['__best', 'k__best'],
    ['!!best', 'k__best'],
    ['a'.repeat(129), 'a'.repeat(128)],
    ['', 'k'],
  ])('maps cloud key %s consistently for reads and writes', async (rawKey, key) => {
    const getCloudStorage = vi.fn().mockResolvedValue({ [key]: '7' });
    const setCloudStorage = vi.fn();
    window.toy = { isSupport: allSupported, getCloudStorage, setCloudStorage };

    const { storage } = await createToyPlatform();
    expect(await storage.set(rawKey, '7')).toBe(true);
    expect(await storage.get(rawKey)).toBe('7');
    expect(setCloudStorage).toHaveBeenCalledWith({ [key]: '7' });
    expect(getCloudStorage).toHaveBeenCalledWith([key]);
  });

  it('checks cloud values in UTF-8 bytes before writing', async () => {
    const setCloudStorage = vi.fn();
    window.toy = { isSupport: allSupported, getCloudStorage: vi.fn(), setCloudStorage };
    const { storage } = await createToyPlatform();
    const atLimit = '猫'.repeat(341) + 'a';
    expect(await storage.set('best', atLimit + 'a')).toBe(false);
    expect(setCloudStorage).not.toHaveBeenCalled();
    expect(await storage.set('best', atLimit)).toBe(true);
    expect(setCloudStorage).toHaveBeenCalledWith({ best: atLimit });
  });

  it('serializes cloud writes and lets reads proceed after a failed write', async () => {
    let finishFirstWrite!: () => void;
    const firstWrite = new Promise<void>(resolve => { finishFirstWrite = resolve; });
    const failure = new Error('write failed');
    const setCloudStorage = vi.fn().mockReturnValueOnce(firstWrite).mockRejectedValueOnce(failure);
    const getCloudStorage = vi.fn().mockResolvedValue({ best: '7' });
    window.toy = { isSupport: allSupported, getCloudStorage, setCloudStorage };
    const { storage } = await createToyPlatform();

    const first = storage.set('best', '7');
    const second = expect(storage.set('best', '8')).resolves.toBe(false);
    const read = storage.get('best');
    await Promise.resolve();
    expect(setCloudStorage).toHaveBeenCalledOnce();
    expect(getCloudStorage).not.toHaveBeenCalled();

    finishFirstWrite();
    await expect(first).resolves.toBe(true);
    await second;
    await expect(read).resolves.toBe('7');
    expect(setCloudStorage).toHaveBeenNthCalledWith(2, { best: '8' });
    expect(setCloudStorage.mock.invocationCallOrder[1]).toBeLessThan(getCloudStorage.mock.invocationCallOrder[0]);
  });

  it('shares a data URL as a picture and rejects strings over 2 MiB', async () => {
    const sharePicture = vi.fn();
    window.toy = { isSupport: allSupported, sharePicture };
    const { social } = await createToyPlatform();
    expect(social.can.shareImage).toBe(true);
    expect(social.can.share).toBe(false);
    await social.shareImage!(image);
    expect(sharePicture).toHaveBeenCalledWith({ base64Data: image });
    const limit = image.padEnd(2 * 1024 * 1024, 'a');
    await social.shareImage!(limit);
    await expect(social.shareImage!(limit + 'a')).rejects.toThrow();
    expect(sharePicture).toHaveBeenCalledTimes(2);
  });

  it('opens the author space synchronously only with a supported SDK and a numeric mid', async () => {
    const navigate = vi.fn();
    window.toy = { isSupport: allSupported, navigate };
    const { social } = await createToyPlatform('1234567890123456789');
    expect(social.can.follow).toBe(true);
    const navigation = social.follow!();
    expect(navigate).toHaveBeenCalledWith({ type: 'space', id: '1234567890123456789' });
    await navigation;
    expect((await createToyPlatform('')).social.can.follow).toBe(false);
    expect((await createToyPlatform('123a')).social.can.follow).toBe(false);
  });

  it('reads the follow state only from a successful author relation result', async () => {
    const getAuthorRelation = vi.fn()
      .mockResolvedValueOnce({ status: 'ok', data: { isFollowing: true } })
      .mockResolvedValueOnce({ status: 'ok', data: { isFollowing: false } })
      .mockResolvedValueOnce({ status: 'ok' })
      .mockResolvedValueOnce({ status: 'unsupported', data: { isFollowing: true } })
      .mockRejectedValueOnce(new Error('relation failed'));
    window.toy = { isSupport: allSupported, getAuthorRelation };
    const { social } = await createToyPlatform('');
    expect(social.can.follow).toBe(false);
    for (const state of [true, false, null, null, null]) {
      await expect(social.isFollowing!()).resolves.toBe(state);
    }
  });

  it('backs off rate-limited cloud saves and rankings at most three times', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const rateLimit = { type: 'http_error', code: 307044 };
    const setCloudStorage = vi.fn().mockRejectedValue(rateLimit);
    const getRankList = vi.fn().mockResolvedValue([{ rank: 1, score: 8, nickname: null }]);
    for (let attempt = 0; attempt < 3; attempt++) getRankList.mockRejectedValueOnce(rateLimit);
    window.toy = { isSupport: allSupported, getCloudStorage: vi.fn(), setCloudStorage, getRankList, getMyRank: vi.fn(), submitScore: vi.fn() };
    const { storage, social } = await createToyPlatform();
    const save = expect(storage.set('best', '8')).resolves.toBe(false);
    const rank = social.getRankList!('all');
    await vi.advanceTimersByTimeAsync(0);
    expect(setCloudStorage).toHaveBeenCalledTimes(1);
    expect(getRankList).toHaveBeenCalledTimes(1);

    for (const [attempt, delay] of [750, 1500, 3000].entries()) {
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(setCloudStorage).toHaveBeenCalledTimes(attempt + 1);
      expect(getRankList).toHaveBeenCalledTimes(attempt + 1);
      await vi.advanceTimersByTimeAsync(1);
    }
    await save;
    await expect(rank).resolves.toEqual([{ rank: 1, score: 8, nickname: null }]);
    expect(setCloudStorage).toHaveBeenCalledTimes(4);
    expect(getRankList).toHaveBeenCalledTimes(4);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('propagates errors immediately unless both the Toy HTTP type and rate limit code match', async () => {
    vi.useFakeTimers();
    const cloudError = { type: 'http_error', code: 401 };
    const rankError = { type: 'other_error', code: 307044 };
    const getCloudStorage = vi.fn().mockRejectedValue(cloudError);
    const getMyRank = vi.fn().mockRejectedValue(rankError);
    window.toy = { isSupport: allSupported, getCloudStorage, setCloudStorage: vi.fn(), getMyRank, getRankList: vi.fn(), submitScore: vi.fn() };
    const { storage, social } = await createToyPlatform();
    const result = Promise.allSettled([storage.get('best'), social.getMyRank!('all')]);
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(await result).toEqual([
      { status: 'rejected', reason: cloudError },
      { status: 'rejected', reason: rankError },
    ]);
    expect(getCloudStorage).toHaveBeenCalledTimes(1);
    expect(getMyRank).toHaveBeenCalledTimes(1);
  });

  describe('安全区', () => {
    const cssInsets = { paddingTop: '20px', paddingRight: '0px', paddingBottom: '10px', paddingLeft: '0px' };
    const area = (top: number, bottom: number) => ({ safeArea: { top, right: 0, bottom, left: 0 } });
    let resizeWindow: () => void;

    beforeEach(() => {
      const resize: (() => void)[] = [];
      resizeWindow = () => resize.forEach((cb) => cb());
      vi.stubGlobal('getComputedStyle', () => cssInsets);
      Object.assign(window, { addEventListener: (type: string, cb: () => void) => { if (type === 'resize') resize.push(cb); } });
    });

    it('uses the container safe area instead of CSS insets and lays out again on every change', async () => {
      let push!: (state: { safeArea?: object }) => void;
      window.toy = {
        isSupport: allSupported,
        getContainerState: vi.fn().mockResolvedValue(area(88, 60)),
        onContainerChange: vi.fn((listener) => { push = listener; return () => {}; }),
      };
      const platform = await createToyPlatform();
      const layout = vi.fn();
      platform.onResize(layout);
      await vi.waitFor(() => expect(platform.viewport().insets).toEqual(area(88, 60).safeArea));

      layout.mockClear();
      push(area(44, 0));
      expect(platform.viewport().insets).toEqual(area(44, 0).safeArea);
      expect(layout).toHaveBeenCalledTimes(1);
      push(area(44, 0));
      expect(layout).toHaveBeenCalledTimes(1);

      push({});
      push({ safeArea: { top: NaN, right: 0, bottom: 0, left: 0 } });
      push({ safeArea: { top: -1, right: 0, bottom: 0, left: 0 } });
      expect(platform.viewport().insets).toEqual(area(44, 0).safeArea);
      expect(layout).toHaveBeenCalledTimes(1);

      // 非沉浸态下容器已经让开，返回 0 时也不能退回 CSS 边距。
      push(area(0, 0));
      expect(platform.viewport().insets).toEqual(area(0, 0).safeArea);
    });

    it('does not let a slow first read overwrite a newer push', async () => {
      let push!: (state: object) => void;
      let finishRead!: (state: object) => void;
      window.toy = {
        isSupport: allSupported,
        getContainerState: () => new Promise((resolve) => { finishRead = resolve; }),
        onContainerChange: (listener) => { push = listener; return () => {}; },
      };
      const platform = await createToyPlatform();
      expect(platform.viewport().insets).toEqual({ top: 20, right: 0, bottom: 10, left: 0 });
      push(area(44, 30));
      finishRead(area(88, 60));
      await Promise.resolve();
      await Promise.resolve();
      expect(platform.viewport().insets).toEqual(area(44, 30).safeArea);
    });

    it('reads again on window resize when the container cannot push changes', async () => {
      const getContainerState = vi.fn().mockResolvedValueOnce(area(88, 60)).mockResolvedValueOnce(area(0, 21));
      window.toy = { isSupport: async (name) => name === 'getContainerState', getContainerState, onContainerChange: vi.fn() };
      const platform = await createToyPlatform();
      await vi.waitFor(() => expect(platform.viewport().insets).toEqual(area(88, 60).safeArea));
      resizeWindow();
      await vi.waitFor(() => expect(platform.viewport().insets).toEqual(area(0, 21).safeArea));
      expect(window.toy.onContainerChange).not.toHaveBeenCalled();
    });

    it('keeps CSS insets on the web and when the container read fails', async () => {
      const unused = vi.fn();
      window.toy = { isSupport: async () => false, getContainerState: unused, onContainerChange: unused };
      expect((await createToyPlatform()).viewport().insets.top).toBe(20);
      expect(unused).not.toHaveBeenCalled();

      window.toy = { isSupport: async (name) => name === 'getContainerState', getContainerState: vi.fn().mockRejectedValue(new Error('unsupported')) };
      const platform = await createToyPlatform();
      await Promise.resolve();
      expect(platform.viewport().insets.top).toBe(20);
    });
  });

  it('uses local saves with no ranking when there is no SDK', async () => {
    const { storage, social, rules } = await createToyPlatform();
    expect(social.can.rank).toBe(false);
    expect(rules.shareReward).toBe(false);
    expect(await storage.set('best', '6')).toBe(true);
    expect(await storage.get('best')).toBe('6');
  });

  it('uses the injected SDK contract for cloud saves and maps zero-score rank correctly', async () => {
    const getCloudStorage = vi.fn()
      .mockResolvedValueOnce({}).mockResolvedValueOnce({ best: '' }).mockResolvedValueOnce({ best: '0' });
    const setCloudStorage = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('save failed'));
    const submitScore = vi.fn().mockResolvedValue({ score: 0 });
    const getRankList = vi.fn().mockResolvedValue([{ rank: 1, score: 0, nickname: '玩家', avatar: '/photo.png' }]);
    const getMyRank = vi.fn().mockResolvedValue({ ranked: true, rank: 1, score: 0 });
    const share = vi.fn().mockResolvedValue(undefined);
    const isSupport = vi.fn().mockResolvedValue(true);
    window.toy = { getCloudStorage, setCloudStorage, submitScore, getRankList, getMyRank, share, isSupport };

    const { storage, social } = await createToyPlatform();
    expect(social.can).toEqual({ rank: true, share: true, shareImage: false, postNote: false, rewardAuthor: false, follow: false });
    expect(await storage.get('best')).toBeNull();
    expect(await storage.get('best')).toBeNull();
    expect(getCloudStorage).toHaveBeenCalledWith(['best']);
    expect(await storage.set('best', '0')).toBe(true);
    expect(setCloudStorage).toHaveBeenCalledWith({ best: '0' });
    expect(await storage.get('best')).toBe('0');
    expect(await storage.set('best', '1')).toBe(false);
    await social.submitScore!(0);
    expect(submitScore).toHaveBeenCalledWith({ board: 1, score: 0 });
    expect(await social.getRankList!('month')).toEqual([{ rank: 1, score: 0, nickname: '玩家' }]);
    expect(getRankList).toHaveBeenCalledWith({ board: 1, period: 'month' });
    expect(await social.getMyRank!('day')).toEqual({ status: 'EXACT', rank: 1, score: 0 });
    expect(getMyRank).toHaveBeenCalledWith({ board: 1, period: 'day' });
    await social.share!();
    expect(isSupport).toHaveBeenCalledWith('share');
    expect(share).toHaveBeenCalledWith({ path: 'index.html' });
    expect(localStorage.getItem).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });
});
