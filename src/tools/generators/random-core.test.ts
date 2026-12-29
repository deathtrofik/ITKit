import { generatorCategories } from "./catalog"
import { generateValue, localeCodes, LocaleDataUnavailableError, parseRandomSettings, renderTemplate } from "./random-core"
import manifest from "../../../plugin.json"

test("Russian and English catalogs have the same keys", () => {
  expect(Object.keys(manifest.I18n.ru_RU).sort()).toEqual(Object.keys(manifest.I18n.en_US).sort())
})

test("every generator has translations and produces values in English", () => {
  expect(localeCodes).toEqual(expect.arrayContaining(["en", "ru"]))
  const missing: string[] = []
  const failures: string[] = []
  for (const group of generatorCategories) {
    for (const locale of ["en_US", "ru_RU"] as const) if (!(manifest.I18n[locale] as Record<string, string>)[`random_category_${group.id}`]) missing.push(`${locale}:${group.id}`)
    for (const method of group.methods) {
      const id = `${group.id}.${method.id}`
      for (const locale of ["en_US", "ru_RU"] as const) if (!(manifest.I18n[locale] as Record<string, string>)[`random_method_${group.id}_${method.id}`]) missing.push(`${locale}:${id}`)
      try { expect(generateValue("en", id)).not.toBe("") } catch { failures.push(`en:${id}`) }
    }
  }
  expect(missing).toEqual([])
  expect(failures).toEqual([])
})
test("templates support parameters, multiple tags and locale changes", () => {
  const text = renderTemplate("en", '{{person.firstName}} {{person.lastName}} <{{internet.email}}>')
  expect(text).toMatch(/.+ .+ <.+@.+>/)
  const number = Number(renderTemplate("ru", '{{number.int({"min":5,"max":10})}}'))
  expect(number).toBeGreaterThanOrEqual(5)
  expect(number).toBeLessThanOrEqual(10)
  expect(["red", "green"]).toContain(renderTemplate("en", '{{helpers.arrayElement(["red","green"])}}'))
  expect(renderTemplate("en", "id={{identifiers.cuid2}}")).toMatch(/^id=[a-z0-9]{24}$/)
})
test("each selectable locale can generate a value", () => {
  for (const locale of localeCodes) expect(generateValue(locale, "number.int")).not.toBe("")
  expect(generateValue("ru", "person.firstName")).toMatch(/[А-Яа-яЁё]/)
  expect(generateValue("en_US", "person.firstName")).not.toBe("")
})
test("missing Russian data is not silently replaced with English", () => {
  for (const id of ["food.vegetable", "food.meat", "food.dish"]) {
    expect(() => generateValue("ru", id)).toThrow(LocaleDataUnavailableError)
    expect(generateValue("en", id)).not.toBe("")
  }
  expect(() => renderTemplate("ru", "{{food.vegetable}}")).toThrow(LocaleDataUnavailableError)
})
test("templates reject unbounded, recursive, unknown and malformed expressions", () => {
  for (const value of ['{{helpers.fake("{{person.firstName}}")}}', '{{person.__proto__}}', '{{number.int({"min": 0, "max": 999999999})}}', '{{foo.bar}}', '{{person.firstName']) expect(() => renderTemplate("en", value)).toThrow()
})
test("corrupt saved settings fall back safely", () => {
  expect(parseRandomSettings("bad")).toEqual({ locale: "en", pinned: [], custom: [] })
  expect(parseRandomSettings('{"locale":"missing","pinned":[4,"x"],"custom":[null]}')).toEqual({ locale: "en", pinned: ["x"], custom: [] })
})
