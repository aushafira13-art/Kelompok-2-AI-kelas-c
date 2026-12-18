function crc16(s: string): string {
  let c = 0xffff
  for (let i = 0; i < s.length; i++) {
    c ^= s.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff
  }
  return c.toString(16).toUpperCase().padStart(4, '0')
}
function parseTlv(s: string) {
  const out: { id: string; val: string }[] = []
  let i = 0
  while (i < s.length) {
    const id = s.slice(i, i + 2)
    const len = parseInt(s.slice(i + 2, i + 4), 10)
    out.push({ id, val: s.slice(i + 4, i + 4 + len) })
    i += 4 + len
  }
  return out
}
export function toDynamicQris(staticPayload: string, amount: number): string {
  const tags = parseTlv(staticPayload.trim()).filter((t) => t.id !== '63' && t.id !== '54')
  for (const t of tags) if (t.id === '01') t.val = '12'
  tags.push({ id: '54', val: String(Math.round(amount)) })
  tags.sort((a, b) => Number(a.id) - Number(b.id))
  const body = tags.map((t) => t.id + String(t.val.length).padStart(2, '0') + t.val).join('') + '6304'
  return body + crc16(body)
}