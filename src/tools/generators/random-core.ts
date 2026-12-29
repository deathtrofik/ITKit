import { allFakers, allLocales, Faker } from "@faker-js/faker"
import { createId } from "@paralleldrive/cuid2"
import { generatorCategories } from "./catalog"

export const localeCodes = Object.keys(allFakers).filter(code => code !== "base").sort()
export type CustomGenerator = { id: string; name: string; template: string }
export interface RandomSettings { locale: string; pinned: string[]; custom: CustomGenerator[] }
export const defaultRandomSettings = (): RandomSettings => ({ locale: "en", pinned: [], custom: [] })

export function parseRandomSettings(raw: string): RandomSettings {
  try {
    const data = JSON.parse(raw)
    const locale = typeof data.locale === "string" && localeCodes.includes(data.locale) ? data.locale : "en"
    const pinned = Array.isArray(data.pinned) ? data.pinned.filter((s: unknown): s is string => typeof s === "string") : []
    const custom = Array.isArray(data.custom) ? data.custom.filter((item: CustomGenerator) => item && typeof item.id === "string" && typeof item.name === "string" && typeof item.template === "string") : []
    return { locale, pinned, custom }
  } catch { return defaultRandomSettings() }
}

const clients = new Map<string, Faker>()
export class LocaleDataUnavailableError extends Error {}

function client(locale: string): Faker {
  const code = localeCodes.includes(locale) ? locale : "en"
  const existing = clients.get(code)
  if (existing) return existing
  const definitions: (typeof allLocales)[keyof typeof allLocales][] = []
  const parts = code.split("_")
  while (parts.length) {
    const definition = allLocales[parts.join("_") as keyof typeof allLocales]
    if (definition && !definitions.includes(definition)) definitions.push(definition)
    parts.pop()
  }
  definitions.push(allLocales.base)
  const instance = new Faker({ locale: definitions })
  clients.set(code, instance)
  return instance
}
function localeError(error: unknown): never {
  if (error instanceof Error && /locale data/i.test(error.message)) throw new LocaleDataUnavailableError(error.message)
  throw error
}
function output(value: unknown): string {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "string") return value
  if (typeof value === "bigint") return value.toString()
  return JSON.stringify(value) ?? ""
}
export function generateValue(locale: string, id: string): string {
  const [category, method, extra] = id.split(".")
  if (extra || !generatorCategories.some(group => group.id === category && group.methods.some(item => item.id === method))) throw new Error("Unknown generator")
  if (id === "identifiers.cuid2") return createId()
  const faker = client(locale) as unknown as Record<string, Record<string, () => unknown>>
  try { return output(faker[category][method]()) } catch (error) { return localeError(error) }
}

function isBounded(value: unknown, depth = 0): boolean {
  if (depth > 8) return false
  if (typeof value === "number") return Number.isFinite(value) && Math.abs(value) <= 10000
  if (typeof value === "string") return value.length <= 2048
  if (Array.isArray(value)) return value.length <= 100 && value.every(item => isBounded(item, depth + 1))
  if (value && typeof value === "object") return Object.entries(value).length <= 50 && Object.entries(value).every(([key, item]) => !["__proto__", "constructor", "prototype"].includes(key) && isBounded(item, depth + 1))
  return value === null || typeof value === "boolean"
}
export function renderTemplate(locale: string, template: string): string {
  if (!template.trim() || template.length > 4000) throw new Error("Invalid template")
  const faker = client(locale)
  const all = faker as unknown as Record<string, Record<string, unknown>>
  let count = 0
  template = template.replace(/\{\{\s*identifiers\.cuid2\s*\}\}/g, () => { count++; return createId() })
  if (count > 20) throw new Error("Too many template tags")
  const specialCount = count
  const leftovers = template.replace(/\{\{([\s\S]*?)\}\}/g, (_match, expression: string) => {
    if (++count > 20) throw new Error("Too many template tags")
    const match = /^\s*([a-zA-Z]+)\.([a-zA-Z][a-zA-Z0-9]*)(?:\(([\s\S]*)\))?\s*$/.exec(expression)
    if (!match) throw new Error("Invalid template tag")
    const [, module, method, args] = match
    const validModule = generatorCategories.some(group => group.id === module)
    const safeHelper = module === "helpers" && ["arrayElement", "arrayElements", "objectKey", "objectValue", "rangeToNumber"].includes(method)
    if (!(validModule || safeHelper) || !Object.prototype.hasOwnProperty.call(all[module], method) || typeof all[module][method] !== "function") throw new Error("Unknown template method")
    if (args && (!isBounded(JSON.parse(args)) || args.length > 2048)) throw new Error("Invalid template argument")
    return ""
  })
  if (!count || leftovers.includes("{{") || leftovers.includes("}}")) throw new Error("Invalid template")
  let rendered: string
  try { rendered = count === specialCount ? template : faker.helpers.fake(template) } catch (error) { return localeError(error) }
  if (rendered.length > 100000) throw new Error("Generated value is too large")
  return rendered
}
