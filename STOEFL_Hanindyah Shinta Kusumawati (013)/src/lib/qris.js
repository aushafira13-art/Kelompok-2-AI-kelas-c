const MIN_AMOUNT = 1;
const MAX_AMOUNT = 10000000;

export function crc16(data) {
  let crc = 0xffff;

  for (let index = 0; index < data.length; index += 1) {
    crc ^= data.charCodeAt(index) << 8;

    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000
        ? ((crc << 1) ^ 0x1021) & 0xffff
        : (crc << 1) & 0xffff;
    }
  }

  return crc;
}

export function parseTlv(value) {
  if (typeof value !== 'string') {
    throw new Error('QRIS harus berupa string');
  }

  const tags = [];
  let index = 0;

  while (index < value.length) {
    if (index + 4 > value.length) {
      throw new Error('TLV tidak valid');
    }

    const tag = value.slice(index, index + 2);
    const length = Number(value.slice(index + 2, index + 4));

    if (!Number.isInteger(length) || length < 0) {
      throw new Error('TLV tidak valid');
    }

    const start = index + 4;
    const end = start + length;
    const item = value.slice(start, end);

    if (item.length !== length) {
      throw new Error('TLV tidak valid');
    }

    tags.push({ tag, length, value: item });
    index = end;
  }

  return tags;
}

function encode(tag, length, value) {
  return tag + String(length).padStart(2, '0') + value;
}

export function toDynamicQris(base, amount) {
  if (!Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    throw new Error('Nominal tidak valid');
  }

  if (typeof base !== 'string' || !base.startsWith('000201')) {
    throw new Error('QRIS base tidak valid');
  }

  const tags = parseTlv(base);
  const withoutOldCrc = tags.filter((item) => item.tag !== '63');

  if (!withoutOldCrc.some((item) => item.tag === '53')) {
    throw new Error('Tag 53 tidak ditemukan');
  }

  const amountValue = String(amount);
  const amountTag = encode('54', amountValue.length, amountValue);
  const parts = [];

  for (const item of withoutOldCrc) {
    if (item.tag === '01') {
      parts.push(encode('01', 2, '12'));
    } else if (item.tag === '54') {
      continue;
    } else {
      parts.push(encode(item.tag, item.length, item.value));
    }

    if (item.tag === '53') {
      parts.push(amountTag);
    }
  }

  const payload = parts.join('') + '6304';
  const crc = crc16(payload).toString(16).toUpperCase().padStart(4, '0');

  return payload + crc;
}