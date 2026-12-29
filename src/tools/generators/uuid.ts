import { randomBytes, randomUUID } from "node:crypto"

export function uuid(version: 4 | 7): string {
  if (version === 4) return randomUUID()
  const b = randomBytes(16)
  let timestamp = BigInt(Date.now())
  for (let i = 5; i >= 0; i--) { b[i] = Number(timestamp & 255n); timestamp >>= 8n }
  b[6] = (b[6] & 15) | 0x70
  b[8] = (b[8] & 63) | 0x80
  const hex = b.toString("hex")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
