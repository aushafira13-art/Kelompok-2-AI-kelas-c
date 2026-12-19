import { describe, it, expect } from 'vitest';
import {
  probCorrect,
  updateTheta,
  pickNextQuestion,
  thetaToToeflScore,
} from './adaptive';

describe('adaptive', () => {
  it('probCorrect(0, 0) === 0.5', () => {
    expect(probCorrect(0, 0)).toBe(0.5);
  });

  it('updateTheta naik jika benar, turun jika salah', () => {
    const theta = 0;
    const b = 0;
    const up = updateTheta(theta, b, 1, 0);
    const down = updateTheta(theta, b, 0, 0);
    expect(up).toBeGreaterThan(theta);
    expect(down).toBeLessThan(theta);
  });

  it('pickNextQuestion memilih b terdekat, lewati id jawab, null jika semua terjawab', () => {
    const questions = [
      { id: 'a', b: -1 },
      { id: 'b', b: 0.5 },
      { id: 'c', b: 0 },
    ];
    expect(pickNextQuestion(0, questions, [] as string[])).toEqual({ id: 'c', b: 0 });
    expect(pickNextQuestion(0, questions, ['a', 'b'] as string[])).toEqual({ id: 'c', b: 0 });
    expect(pickNextQuestion(0, questions, ['a', 'b', 'c'] as string[])).toBeNull();
  });

  it('thetaToToeflScore: 310 <= min <= max <= 677', () => {
    const score = thetaToToeflScore(0, 0);
    expect(score.min).toBeGreaterThanOrEqual(310);
    expect(score.max).toBeLessThanOrEqual(677);
    expect(score.min).toBeLessThanOrEqual(score.max);
  });
});
