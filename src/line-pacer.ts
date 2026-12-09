export interface PacerLimits {
  /** Lines written at once before pacing starts */
  burst: number;
  /** One more line may be written per interval */
  refillIntervalMs: number;
  /** Lines that may wait; more than that is a flood */
  maxQueued: number;
}

export class PacerOverflowError extends Error {
  constructor() {
    super('Too many lines waiting to be sent');
    this.name = 'PacerOverflowError';
  }
}

/** Writes lines in order: a burst at once, then one per interval, so a paste is delayed rather than lost. */
export class LinePacer {
  private readonly queue: string[] = [];
  private tokens: number;
  private refilledAt = Date.now();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly limits: PacerLimits,
    private readonly write: (line: string) => void
  ) {
    this.tokens = limits.burst;
  }

  /** Throws `PacerOverflowError` when `maxQueued` lines are already waiting. */
  push(line: string): void {
    if (this.queue.length >= this.limits.maxQueued) {
      throw new PacerOverflowError();
    }
    this.queue.push(line);
    this.flush();
  }

  stop(): void {
    this.queue.length = 0;
    this.clearTimer();
  }

  private flush(): void {
    this.refill();
    while (this.tokens > 0) {
      const line = this.queue.shift();
      if (line === undefined) {
        break;
      }
      this.tokens--;
      this.write(line);
    }
    if (this.queue.length > 0) {
      this.scheduleFlush();
    }
  }

  private refill(): void {
    const now = Date.now();
    const earned = Math.floor((now - this.refilledAt) / this.limits.refillIntervalMs);
    if (earned === 0) {
      return;
    }
    this.tokens = Math.min(this.limits.burst, this.tokens + earned);
    this.refilledAt = this.tokens === this.limits.burst ? now : this.refilledAt + earned * this.limits.refillIntervalMs;
  }

  private scheduleFlush(): void {
    if (this.timer) {
      return;
    }
    const delay = this.refilledAt + this.limits.refillIntervalMs - Date.now();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, Math.max(0, delay));
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
