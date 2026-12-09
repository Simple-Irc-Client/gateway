import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LinePacer, PacerOverflowError, type PacerLimits } from './line-pacer.js';

const LIMITS: PacerLimits = { burst: 3, refillIntervalMs: 100, maxQueued: 5 };

describe('LinePacer', () => {
  let written: string[];
  let pacer: LinePacer;

  const pushAll = (count: number): void => {
    for (let i = 0; i < count; i++) {
      pacer.push(`line ${i}`);
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
    written = [];
    pacer = new LinePacer(LIMITS, (line) => written.push(line));
  });

  afterEach(() => {
    pacer.stop();
    vi.useRealTimers();
  });

  it('writes a burst at once', () => {
    pushAll(3);
    expect(written).toEqual(['line 0', 'line 1', 'line 2']);
  });

  it('holds lines past the burst until a token is earned', () => {
    pushAll(5);
    expect(written).toHaveLength(3);

    vi.advanceTimersByTime(100);
    expect(written).toEqual(['line 0', 'line 1', 'line 2', 'line 3']);
  });

  it('delivers every held line in order', () => {
    pushAll(8);
    vi.advanceTimersByTime(1000);
    expect(written).toEqual(Array.from({ length: 8 }, (_, i) => `line ${i}`));
  });

  it('refills no more than the burst while idle', () => {
    pushAll(3);
    vi.advanceTimersByTime(10_000);
    written = [];
    pushAll(5);
    expect(written).toHaveLength(3);
  });

  it('refuses a line once the queue is full', () => {
    pushAll(3 + 5);
    expect(() => pacer.push('one too many')).toThrow(PacerOverflowError);
  });

  it('writes nothing more after stop', () => {
    pushAll(5);
    pacer.stop();
    vi.advanceTimersByTime(1000);
    expect(written).toHaveLength(3);
  });
});
