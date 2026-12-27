export type Host = 'web' | 'xhs' | 'wechat' | 'toy' | 'taptap';
export type Level = 'light' | 'medium' | 'heavy';

export interface Surface {
  width: number;
  height: number;
  getContext(id: '2d'): CanvasRenderingContext2D | null;
}

export interface Viewport {
  width: number;
  height: number;
  dpr: number;
  insets: { top: number; right: number; bottom: number; left: number };
}

export interface PointerInput {
  type: 'down' | 'move' | 'up' | 'cancel';
  id: number;
  x: number;
  y: number;
}

export interface StoragePort {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<boolean>;
}

export interface AudioPort {
  setMuted(muted: boolean): void;
  unlock(): void;
  pop(): void;
  play(buffer: AudioBuffer): void;
  decode(bytes: ArrayBuffer): Promise<AudioBuffer>;
}

export type Period = 'day' | 'week' | 'month' | 'all';
export interface RankRow { rank: number; score: number; nickname: string | null }
export type MyRank = { status: 'EXACT'; rank: number; score: number }
  | { status: 'OVER_LIMIT' | 'NO_SCORE' | 'NOT_PARTICIPATING' };

export interface Social {
  can: { rank: boolean; share: boolean; shareImage: boolean; postNote: boolean; rewardAuthor: boolean; follow: boolean };
  periods: readonly Period[];
  submitScore?(score: number): Promise<void>;
  getRankList?(period: Period): Promise<RankRow[]>;
  getMyRank?(period: Period): Promise<MyRank>;
  share?(): Promise<void>;
  shareImage?(dataUrl: string): Promise<void>;
  postNote?(dataUrl: string, title: string, content: string): Promise<void>;
  rewardAuthor?(): Promise<void>;
  follow?(): Promise<void>;
  isFollowing?(): Promise<boolean | null>;
}

export interface Platform {
  host: Host;
  canvas: Surface;
  viewport(): Viewport;
  onResize(cb: () => void): void;
  onPointer(cb: (event: PointerInput) => void): void;
  onLifecycle(cb: (event: 'show' | 'hide') => void): void;
  loadImage(path: string): Promise<CanvasImageSource>;
  createCanvas(width: number, height: number): Surface;
  frame(cb: (ms: number) => void): void;
  audio: AudioPort;
  storage: StoragePort;
  vibrate(level: Level): void;
  social: Social;
  rules: { shareReward: boolean };
}
