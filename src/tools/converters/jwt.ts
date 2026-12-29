import { TextDecoder } from "node:util"
import { formatJson } from "./json"

// Decode only: no signature, expiry, issuer or audience validation is performed.
export function decodeJwt(input: string): string {
  const token = input.trim().replace(/^Bearer\s+/i, "")
  if (token.length > 100_000) throw new Error("Token is too large")
  const parts = token.split(".")
  if (parts.length !== 3 || !parts[0] || !parts[1]) throw new Error("Invalid JWT")
  const decode = (part: string): Buffer => {
    if (!/^[A-Za-z0-9_-]*$/.test(part)) throw new Error("Invalid base64url")
    const bytes = Buffer.from(part, "base64url")
    if (bytes.toString("base64url") !== part) throw new Error("Invalid base64url")
    return bytes
  }
  const parse = (part: string): string => {
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(decode(part))
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("JWT section must be an object")
    return formatJson(raw).replace(/\n/g, "\n  ")
  }
  const header = parse(parts[0]), payload = parse(parts[1])
  decode(parts[2])
  return `{\n  "header": ${header},\n  "payload": ${payload}\n}`
}
