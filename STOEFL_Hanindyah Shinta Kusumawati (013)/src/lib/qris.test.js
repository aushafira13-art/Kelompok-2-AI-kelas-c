import { describe, expect, it } from 'vitest';
import { crc16, parseTlv, toDynamicQris } from './qris';

function tlv(tag, value) {
  return tag + String(value.length).padStart(2, '0') + value;
}

function makeFakeBase() {
  return (
    '000201' +
    tlv('01', '9999') +
    tlv('52', 'ID') +
    tlv('53', '963') +
    tlv('54', '000000') +
    tlv('58', '8860000000') +
    tlv('59', 'TEST') +
    tlv('62', '060102') +
    '63040000'
  );
}

describe('toDynamicQris', () => {
  it('produces a valid CRC after conversion', () => {
    const result = toDynamicQris(makeFakeBase(), 25000);
    const payload = result.slice(0, -4);
    const expected = crc16(payload).toString(16).toUpperCase().padStart(4, '0');

    expect(result.slice(-4)).toBe(expected);
  });

  it('replaces tag 01 and inserts exactly one tag 54 after tag 53', () => {
    const result = toDynamicQris(makeFakeBase(), 25000);
    const tags = parseTlv(result);
    const tag01 = tags.find((item) => item.tag === '01');
    const amountTags = tags.filter((item) => item.tag === '54');

    expect(tag01.value).toBe('12');
    expect(amountTags).toHaveLength(1);
    expect(amountTags[0].value).toBe('25000');

    const index53 = tags.findIndex((item) => item.tag === '53');
    expect(tags[index53 + 1].tag).toBe('54');
  });

  it('keeps tags in ascending order', () => {
    const tags = parseTlv(toDynamicQris(makeFakeBase(), 25000));

    expect(tags.map((item) => item.tag)).toEqual(
      [...tags.map((item) => item.tag)].sort(),
    );
  });

  it('is idempotent when converted twice', () => {
    const once = toDynamicQris(makeFakeBase(), 25000);
    const twice = toDynamicQris(once, 25000);

    expect(twice).toBe(once);
  });

  it('rejects invalid amounts and bases', () => {
    expect(() => toDynamicQris(makeFakeBase(), 0)).toThrow();
    expect(() => toDynamicQris(makeFakeBase(), -1)).toThrow();
    expect(() => toDynamicQris(makeFakeBase(), 1.5)).toThrow();
    expect(() => toDynamicQris(makeFakeBase(), 10000001)).toThrow();
    expect(() => toDynamicQris('not-a-qris', 10000)).toThrow();
    expect(() => toDynamicQris(12345, 10000)).toThrow();
  });
});