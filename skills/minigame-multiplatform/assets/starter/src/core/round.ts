export interface Bubble { x: number; y: number; radius: number; speed: number }
export class Round {
  phase: 'start' | 'play' | 'over' = 'start';
  score = 0;
  missed = 0;
  revived = false;
  bubbles: Bubble[] = [];
  private next = 0;

  constructor(private readonly rng: () => number = Math.random) {}

  start() {
    this.score = 0;
    this.revived = false;
    this.resume();
  }

  revive() {
    if (this.phase !== 'over' || this.revived) return;
    this.revived = true;
    this.resume();
  }

  private resume() {
    this.phase = 'play';
    this.missed = 0;
    this.next = 0;
    this.bubbles = [];
  }

  step(seconds: number, width: number, height: number) {
    if (this.phase !== 'play' || width < 1 || height < 1) return false;
    this.next -= seconds;
    if (this.next <= 0) {
      const radius = Math.min(23 + this.rng() * 11, width / 4, height / 5);
      this.bubbles.push({
        x: radius + this.rng() * (width - 2 * radius),
        y: height - radius, radius,
        speed: Math.max(80, height * 0.28) * (1 + Math.min(this.score, 24) / 60),
      });
      this.next = 0.85;
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= seconds * b.speed;
      if (b.y + b.radius > 0) continue;
      this.bubbles.splice(i, 1);
      if (++this.missed === 3) { this.phase = 'over'; return true; }
    }
    return false;
  }

  hit(x: number, y: number) {
    if (this.phase !== 'play') return false;
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if ((x - b.x) ** 2 + (y - b.y) ** 2 > b.radius ** 2) continue;
      this.bubbles.splice(i, 1);
      this.score++;
      return true;
    }
    return false;
  }
}
