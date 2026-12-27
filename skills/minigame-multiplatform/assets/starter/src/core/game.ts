import type { Platform } from '../platform/types';
import { copy } from './copy';
import { Round } from './round';

interface Button { x: number; y: number; w: number; h: number; action(): void }
const sea = '#102f36';
const foam = '#dbf8ee';
const mint = '#a1ecd4';

export async function boot(p: Platform, title: string, slug: string) {
  const ctx = p.canvas.getContext('2d');
  if (!ctx) throw new Error(copy.启动失败);
  const key = slug + '_best';
  const sparkle = await p.loadImage('./sprites/gleam.png');
  const round = new Round();
  let best = 0, saved = 0, muted = false, visible = true, canSave = false;
  let turn = 0, sharing = false;
  let notice = '';
  let following = false, checkFollowOnShow = false;
  let followCheck = 0;
  let writes = Promise.resolve();
  let last: number | undefined;
  let buttons: Button[] = [];
  let view = p.viewport();
  let top = 0, left = 0, width = 1, height = 1;
  const bubbleOffset = () => Math.min(54, height * 0.15);

  function resize() {
    view = p.viewport();
    p.canvas.width = Math.max(1, Math.round(view.width * view.dpr));
    p.canvas.height = Math.max(1, Math.round(view.height * view.dpr));
    const room = Math.max(1, view.width - view.insets.left - view.insets.right);
    width = Math.min(520, room);
    left = view.insets.left + (room - width) / 2;
    top = view.insets.top;
    height = Math.max(1, view.height - top - view.insets.bottom);
    for (const bubble of round.bubbles) {
      bubble.x = Math.min(width - bubble.radius, Math.max(bubble.radius, bubble.x));
    }
  }

  function saveBest() {
    if (!canSave || best <= saved) return;
    writes = writes.then(async () => {
      if (best <= saved) return;
      const value = best;
      if (await p.storage.set(key, String(value))) {
        saved = value;
        if (notice === copy.存档失败) notice = '';
      } else notice = copy.存档失败;
    }).catch(() => { notice = copy.存档失败; });
  }

  // 云存档可在首帧之后到达；合并期间已经取得的分数，再决定是否写入。
  void p.storage.get(key).then(raw => {
    if (raw !== null && raw !== '' && !/^\d+$/.test(raw)) throw new Error();
    saved = Number(raw || 0);
    if (!Number.isSafeInteger(saved)) throw new Error();
    best = Math.max(best, saved);
    canSave = true;
    saveBest();
  }).catch(() => { notice = copy.存档失败; });

  function finish() {
    best = Math.max(best, round.score);
    saveBest();
    if (p.social.can.rank && p.social.submitScore) {
      void p.social.submitScore(round.score).catch(() => {});
    }
  }

  async function share(extra: boolean) {
    if (sharing || !p.social.can.share || !p.social.share) return;
    if (extra && (!p.rules.shareReward || round.revived)) return;
    const id = turn;
    sharing = true;
    try {
      await p.social.share();
      if (extra && turn === id) { round.revive(); last = undefined; }
    } catch { if (turn === id) notice = copy.分享失败; }
    finally { if (turn === id) sharing = false; }
  }

  async function refreshFollowing() {
    if (!p.social.can.follow || !p.social.isFollowing) return;
    const check = ++followCheck;
    const result = await p.social.isFollowing();
    if (check === followCheck && result !== null) following = result;
  }

  async function follow() {
    if (!p.social.follow) return;
    checkFollowOnShow = true;
    await p.social.follow();
  }

  function start() {
    turn++;
    sharing = false;
    if (notice === copy.分享失败) notice = '';
    round.start();
    last = undefined;
  }

  // 以下坐标均为安全区内的逻辑像素；绘制和触点共用同一个原点。
  const c = ctx;
  function label(text: string, x: number, y: number, size: number, color = foam, heavy = false) {
    c.fillStyle = color;
    c.font = (heavy ? 'bold ' : '') + size + 'px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x, y, Math.max(1, width - 12));
  }

  function orb(x: number, y: number, r: number) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = '#377278';
    c.fill();
    c.strokeStyle = '#9de5d1';
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.84, Math.PI * 1.06, Math.PI * 1.46);
    c.strokeStyle = foam;
    c.stroke();
    c.drawImage(sparkle, x + r * 0.22, y - r * 0.66, r * 0.53, r * 0.53);
  }

  function button(text: string, y: number, action: () => void, primary = false) {
    const w = Math.min(260, width * 0.82), h = Math.min(42, height * 0.105);
    const x = (width - w) / 2;
    c.fillStyle = primary ? mint : '#24535a';
    c.fillRect(x, y - h / 2, w, h);
    label(text, width / 2, y, Math.min(17, h * 0.55), primary ? sea : foam, true);
    buttons.push({ x, y: y - h / 2, w, h, action });
  }

  function draw() {
    c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    c.fillStyle = sea;
    c.fillRect(0, 0, view.width, view.height);
    c.save();
    c.translate(left, top);
    c.beginPath();
    c.rect(0, 0, width, height);
    c.clip();
    const wash = c.createLinearGradient(0, 0, 0, height);
    wash.addColorStop(0, '#103039');
    wash.addColorStop(1, '#195251');
    c.fillStyle = wash;
    c.fillRect(0, 0, width, height);
    buttons = [];
    const mid = width / 2;
    if (round.phase === 'play') {
      c.save();
      c.translate(0, bubbleOffset());
      for (const b of round.bubbles) orb(b.x, b.y, b.radius);
      c.restore();
      label(copy.分数 + ' ' + round.score, width * 0.23, 24, 18, mint, true);
      label(copy.漏掉 + ' ' + round.missed + copy.漏球上限, width * 0.75, 24, 16);
    } else if (round.phase === 'start') {
      const r = Math.min(width * 0.14, height * 0.10);
      orb(mid, height * 0.24, r);
      orb(mid + r * 1.28, height * 0.24 - r * 0.8, r * 0.36);
      label(title, mid, height * 0.43, Math.min(46, width / 8, height / 10), foam, true);
      label(copy.说明, mid, height * 0.53, Math.min(16, width / 22), mint);
      button(copy.开始, height * 0.66, start, true);
      button(muted ? copy.开声 : copy.关声, height * 0.79, () => {
        muted = !muted;
        p.audio.setMuted(muted);
      });
    } else {
      label(copy.结算, mid, height * 0.16, 23, mint);
      label(copy.分数 + ' ' + round.score, mid, height * 0.29, Math.min(42, height * 0.12), foam, true);
      label(copy.最高 + ' ' + best, mid, height * 0.41, 18);
      let row = 0;
      const nextRow = () => height * (0.51 + row++ * 0.105);
      button(copy.再来, nextRow(), start, true);
      if (p.social.can.share) {
        button(copy.分享, nextRow(), () => { void share(false); });
        if (p.rules.shareReward && !round.revived) {
          button(copy.续玩, nextRow(), () => { void share(true); });
        }
      }
      if (p.social.can.follow) {
        if (following) label(copy.已关注, mid, nextRow(), Math.min(17, height * 0.06), mint);
        else button(copy.关注作者, nextRow(), () => { void follow().catch(() => {}); });
      }
    }
    if (notice) label(notice, mid, height * 0.93, Math.min(16, height * 0.06), '#ffe4a7');
    c.restore();
  }

  resize();
  draw();
  // 关注状态只在启动时和从作者主页回来时各查一次，不每局都查。
  void refreshFollowing().catch(() => {});
  p.onResize(() => { resize(); draw(); });
  let pressed: { id: number; x: number; y: number } | undefined;
  p.onLifecycle(event => {
    visible = event === 'show';
    pressed = undefined;
    last = undefined;
    p.audio.setMuted(!visible || muted);
    if (visible && checkFollowOnShow) {
      checkFollowOnShow = false;
      void refreshFollowing().catch(() => {});
    }
  });
  p.onPointer(e => {
    if (!visible) return;
    const x = e.x - left, y = e.y - top;
    if (e.type === 'down' && !pressed) { pressed = { id: e.id, x, y }; return; }
    if (!pressed || pressed.id !== e.id) return;
    if (e.type === 'cancel' || Math.hypot(x - pressed.x, y - pressed.y) > 14) { pressed = undefined; return; }
    if (e.type !== 'up') return;
    pressed = undefined;
    p.audio.unlock();
    const button = buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (button) button.action();
    else if (round.hit(x, y - bubbleOffset())) { p.audio.pop(); p.vibrate('light'); }
    draw();
  });
  const frame = (ms: number) => {
    if (visible) {
      if (round.phase === 'play') {
        const dt = last === undefined ? 0 : Math.max(0, Math.min((ms - last) / 1000, 0.1));
        if (round.step(dt, width, height - bubbleOffset())) finish();
      }
      last = ms;
      draw();
    }
    p.frame(frame);
  };
  p.frame(frame);

  return function readState() {
    const startButton = round.phase === 'start' ? buttons.find(button => button.action === start) : undefined;
    const offset = top + bubbleOffset();
    return {
      phase: round.phase,
      score: round.score,
      missed: round.missed,
      startButton: startButton ? {
        x: left + startButton.x + startButton.w / 2,
        y: top + startButton.y + startButton.h / 2,
      } : null,
      bubbles: round.bubbles.map(bubble => ({
        x: left + bubble.x,
        y: offset + bubble.y,
        secondsUntilMiss: (bubble.y + bubble.radius) / bubble.speed,
      })),
    };
  };
}
