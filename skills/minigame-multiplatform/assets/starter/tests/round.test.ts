import { describe, expect, it } from 'vitest';
import { Round } from '../src/core/round';

describe('泡泡回合', () => {
  it('点中一次只得一分，漏掉三个结算，奖励续玩每局限一次', () => {
    const r = new Round();
    r.start();
    r.step(0, 350, 650);
    const b = r.bubbles[0];
    expect(r.hit(b.x, b.y)).toBe(true);
    expect(r.hit(b.x, b.y)).toBe(false);
    const miss = () => { for (let i = 0; i < 180; i++) r.step(0.1, 350, 650); };
    miss();
    expect([r.phase, r.missed, r.score]).toEqual(['over', 3, 1]);
    r.revive();
    expect([r.phase, r.missed, r.score]).toEqual(['play', 0, 1]);
    miss();
    r.revive();
    expect(r.phase).toBe('over');
    r.start();
    expect([r.phase, r.score, r.revived]).toEqual(['play', 0, false]);
  });
});
