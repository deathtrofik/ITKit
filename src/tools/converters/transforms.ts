import { formatJson } from "./json"
import { TextDecoder } from "node:util"
import * as prettier from "prettier/standalone"
import * as babel from "prettier/plugins/babel"
import * as estree from "prettier/plugins/estree"
import * as postcss from "prettier/plugins/postcss"
import * as html from "prettier/plugins/html"
import * as yamlPlugin from "prettier/plugins/yaml"
import * as markdown from "prettier/plugins/markdown"
import * as typescript from "prettier/plugins/typescript"
import { decodeJwt } from "./jwt"

// js-yaml does not ship TypeScript declarations.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const yaml = require("js-yaml") as { JSON_SCHEMA: unknown, load: (input: string, options: object) => unknown, dump: (value: unknown, options: object) => string }
export type Transform = { id: string, group: "formatters" | "converters" | "encoding", aliases: string[], title: string, input: string, parser?: string }
export const transforms: Transform[] = [
  { id: "json", group: "formatters", aliases: ["json"], title: "json_format", input: "JSON" },
  ...["yaml", "html", "css", "javascript", "typescript", "markdown"].map(id => ({ id, group: "formatters" as const, aliases: [id, ...({ yaml: ["yml"], javascript: ["js"], typescript: ["ts"], markdown: ["md"] } as Record<string, string[]>)[id] || []], title: `format_${id}`, input: id.toUpperCase(), parser: ({ javascript: "babel", typescript: "typescript" } as Record<string, string>)[id] || id })),
  { id: "json-yaml", group: "converters", aliases: ["json", "yaml", "yml", "to"], title: "convert_json_yaml", input: "JSON" },
  { id: "yaml-json", group: "converters", aliases: ["yaml", "yml", "json", "to"], title: "convert_yaml_json", input: "YAML" },
  { id: "jwt-decode", group: "encoding", aliases: ["jwt", "token", "токен", "decode", "декодировать"], title: "jwt_decode", input: "JWT" },
  { id: "base64-encode", group: "encoding", aliases: ["base64", "encode", "кодировать"], title: "base64_encode", input: "text" },
  { id: "base64-decode", group: "encoding", aliases: ["base64", "decode", "декодировать"], title: "base64_decode", input: "Base64" },
  { id: "url-encode", group: "encoding", aliases: ["url", "encode", "кодировать"], title: "url_encode", input: "text" },
  { id: "url-decode", group: "encoding", aliases: ["url", "decode", "декодировать"], title: "url_decode", input: "URL" }
]

function safeData(value: unknown, seen = new Set<object>()): void {
  if (typeof value === "number" && (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) throw new Error("Unsupported number")
  if (!value || typeof value !== "object") return
  if (seen.has(value)) throw new Error("Cyclic data")
  seen.add(value)
  for (const child of Object.values(value)) safeData(child, seen)
  seen.delete(value)
}
export async function transform(tool: Transform, input: string): Promise<string> {
  if (!input.trim()) throw new Error("Input is empty")
  switch (tool.id) {
    case "json": return formatJson(input)
    case "jwt-decode": return decodeJwt(input)
    case "json-yaml": {
      JSON.parse(input)
      const value = yaml.load(input, { schema: yaml.JSON_SCHEMA })
      safeData(value)
      return yaml.dump(value, { noRefs: true, lineWidth: -1 }).trimEnd()
    }
    case "yaml-json": {
      const value = yaml.load(input, { schema: yaml.JSON_SCHEMA })
      safeData(value)
      return JSON.stringify(value, null, 2)
    }
    case "base64-encode": return Buffer.from(input, "utf8").toString("base64")
    case "base64-decode": {
      const value = input.trim()
      if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) throw new Error("Invalid Base64")
      const bytes = Buffer.from(value, "base64")
      if (bytes.toString("base64") !== value) throw new Error("Invalid Base64")
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
    }
    case "url-encode": return encodeURIComponent(input)
    case "url-decode": return decodeURIComponent(input)
    default: return (await prettier.format(input, { parser: tool.parser!, plugins: [babel, estree, postcss, html, yamlPlugin, markdown, typescript] })).trimEnd()
  }
}
