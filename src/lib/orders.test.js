import { describe, expect, it } from 'vitest';
import { pickUniqueCode } from './orders';

describe('pickUniqueCode', () => {
  it('returns the first unused unique code', () => {
    expect(pickUniqueCode(39000, [39011, 39012])).toBe(13);
  });

  it('skips unique codes that collide with taken totals', () => {
    expect(pickUniqueCode(39000, [39011, 39013, 39014])).toBe(12);
  });

  it('returns null when every candidate total is taken', () => {
    const taken = [];
    for (let uniqueCode = 11; uniqueCode <= 99; uniqueCode += 1) {
      taken.push(39000 + uniqueCode);
    }

    expect(pickUniqueCode(39000, taken)).toBeNull();
  });
});