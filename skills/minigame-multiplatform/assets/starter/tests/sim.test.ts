import { expect, it } from 'vitest';
import { seededRandom } from '../src/core/random';
import { Round } from '../src/core/round';

const SEED = 20261208;
const STEP_SECONDS = 1 / 60;
const WIDTH = 390;
const HEIGHT = 790;

// 以下是戳泡泡的基线，替换玩法时随回合节奏、得分目标和结束条件调整。
const SIMULATION_TICKS = 600; // 最长模拟 10 秒。
const SKILLED_MIN_SCORE = 10; // 熟练玩家在时限内应至少点破 10 个泡泡。
const WEAK_REACTION_TICKS = 105; // 弱操作玩家每 1.75 秒才点击一次。
const MIN_SCORE_GAP = 5; // 弱操作若也活到时限，至少少得 5 分。
const IDLE_LIMIT_TICKS = 420; // 挂机应在 7 秒内漏掉三个泡泡。

type Player = 'skilled' | 'weak' | 'idle';

function simulate(player: Player) {
  let drawIndex = 0;
  const round = new Round(() => seededRandom(SEED, drawIndex++));
  round.start();
  let ticks = 0;
  const trace = [];

  while (round.phase === 'play' && ticks < SIMULATION_TICKS) {
    ticks++;
    round.step(STEP_SECONDS, WIDTH, HEIGHT);
    // 每帧保留输入前的泡泡状态，避免只对比分数而漏掉随机轨迹的差异。
    trace.push({ score: round.score, missed: round.missed, bubbles: round.bubbles.map(bubble => ({ ...bubble })) });
    if (player === 'skilled' || (player === 'weak' && ticks % WEAK_REACTION_TICKS === 0)) {
      const target = round.bubbles.filter(bubble => bubble.y >= 0).sort((a, b) =>
        (a.y + a.radius) / a.speed - (b.y + b.radius) / b.speed,
      )[0];
      if (target) round.hit(target.x, target.y);
    }
  }

  return { phase: round.phase, score: round.score, missed: round.missed, ticks, trace };
}

it('同一种子的三档玩家可重放，并符合戳泡泡的难度基线', () => {
  const skilled = simulate('skilled');
  const weak = simulate('weak');
  const idle = simulate('idle');
  expect(skilled).toEqual(simulate('skilled'));
  expect(weak).toEqual(simulate('weak'));
  expect(idle).toEqual(simulate('idle'));

  expect(skilled.phase).toBe('play');
  expect(skilled.ticks).toBe(SIMULATION_TICKS);
  expect(skilled.score).toBeGreaterThanOrEqual(SKILLED_MIN_SCORE);
  expect(weak.ticks < skilled.ticks || skilled.score - weak.score >= MIN_SCORE_GAP).toBe(true);
  expect(idle.phase).toBe('over');
  expect(idle.ticks).toBeLessThanOrEqual(IDLE_LIMIT_TICKS);
});
