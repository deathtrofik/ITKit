import { transform, transforms } from "./transforms"

export type DetectedKind = "json" | "yaml" | "url" | "encoded_url" | "base64" | "text" | "html" | "css" | "javascript" | "typescript" | "markdown" | "jwt"
export type Recommendation = { id: string, kind: DetectedKind }
type Rule = { kind: DetectedKind, matches: (text: string) => boolean, tools: string[] }

const looksJson = (text: string): boolean => { try { JSON.parse(text); return true } catch { return false } }
const looksUrl = (text: string): boolean => { try { const url = new URL(text); return ["http:", "https:", "ftp:"].includes(url.protocol) && !!url.hostname } catch { return false } }
const rules: Rule[] = [
  { kind: "jwt", matches: text => /^(?:Bearer\s+)?[\w-]+\.[\w-]+\.[\w-]*$/i.test(text), tools: ["jwt-decode"] },
  { kind: "json", matches: looksJson, tools: ["json", "json-yaml"] },
  // YAML accepts almost any string as a scalar, so require recognizable structure.
  { kind: "yaml", matches: text => !looksJson(text) && (/^(?:---\s*$|\s*[-?]\s+\S|\s*(?:[\w.-]+|"[^"]+"|'[^']+'):\s+(?:\S|$))/mu.test(text) || /^\{[^{}\n]+:\s*[^{}]+\}$/.test(text)), tools: ["yaml", "yaml-json"] },
  { kind: "url", matches: looksUrl, tools: ["url-encode"] },
  { kind: "encoded_url", matches: text => /%[0-9a-f]{2}/i.test(text), tools: ["url-decode"] },
  { kind: "base64", matches: text => text.length >= 8 && /^[A-Za-z0-9+/]+={0,2}$/.test(text), tools: ["base64-decode"] },
  { kind: "html", matches: text => /<([a-z][\w:-]*)\b[^>]*>[\s\S]*<\/\1\s*>|<!doctype\s+html/i.test(text), tools: ["html"] },
  { kind: "css", matches: text => /(?:^|})\s*[^{}\n]+\s*\{\s*[\w-]+\s*:[^{}]+\}/m.test(text), tools: ["css"] },
  { kind: "typescript", matches: text => /\b(?:interface|type|enum)\s+\w+|\b(?:const|let|var)\s+\w+\s*:\s*\w+/.test(text), tools: ["typescript"] },
  { kind: "javascript", matches: text => /\b(?:const|let|var|function|class|export|import)\s+\w+/.test(text), tools: ["javascript"] },
  { kind: "markdown", matches: text => /^(?:#{1,6}\s+\S|\s*[-*+]\s+\S|```\w*)/m.test(text), tools: ["markdown"] },
  { kind: "text", matches: () => true, tools: ["base64-encode", "url-encode"] }
]

export async function recommend(input: string | null): Promise<Recommendation[]> {
  if (!input?.trim()) return []
  const sample = input.trim()
  const candidates: Recommendation[] = []
  const seen = new Set<string>()
  for (const rule of rules) {
    // Large clipboard values should not trigger expensive parsers on every query.
    if (sample.length > 100_000 && rule.kind !== "text" && rule.kind !== "url" && rule.kind !== "encoded_url") continue
    if (!rule.matches(sample)) continue
    for (const id of rule.tools) if (!seen.has(id)) { candidates.push({ id, kind: rule.kind }); seen.add(id) }
  }
  const checked = await Promise.all(candidates.map(async candidate => {
    const tool = transforms.find(item => item.id === candidate.id)
    if (!tool) return null
    try {
      const output = await transform(tool, input)
      // Random Base64-shaped strings often decode to binary or control characters.
      if (candidate.kind === "base64" && Array.from(output).some(char => { const code = char.codePointAt(0)!; return (code < 32 && ![9, 10, 13].includes(code)) || code === 127 })) return null
      return candidate
    } catch { return null }
  }))
  return checked.filter((candidate): candidate is Recommendation => candidate !== null)
}
