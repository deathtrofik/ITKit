import { transform, transforms } from "./transforms"
import manifest from "../../../plugin.json"

const run = (id: string, input: string) => transform(transforms.find(item => item.id === id)!, input)
test("each tool has a localized description", () => {
  for (const locale of ["ru_RU", "en_US"] as const) for (const tool of transforms) {
    expect((manifest.I18n[locale] as Record<string, string>)[`tool_desc_${tool.id.replace(/-/g, "_")}`]).toBeTruthy()
  }
})

test.each([
  ["yaml", "name: test\nitems: [1, 2]", "name: test"],
  ["html", "<main><p>Hello</p></main>", "<p>Hello</p>"],
  ["css", "a{color:red}", "color: red;"],
  ["javascript", "const x={a:1}", "const x = { a: 1 };"],
  ["typescript", "const x:number=1", "const x: number = 1;"],
  ["markdown", "# Hello\n\n- a\n- b", "# Hello"]
])("formats %s", async (id, input, expected) => { expect(await run(id, input)).toContain(expected) })

test("converts JSON and YAML and rejects duplicate or unsafe numbers", async () => {
  const json = '{"name":"Иван","items":[1,true]}'
  const result = await run("json-yaml", json)
  expect(JSON.parse(await run("yaml-json", result))).toEqual(JSON.parse(json))
  await expect(run("json-yaml", '{"x":1,"x":2}')).rejects.toThrow()
  await expect(run("yaml-json", 'x: 9007199254740993')).rejects.toThrow()
  await expect(run("yaml-json", 'x: [oops')).rejects.toThrow()
})
test("converts UTF-8 Base64 and URL components and rejects invalid input", async () => {
  const text = "Привет, мир! 🌍"
  expect(await run("base64-decode", await run("base64-encode", text))).toBe(text)
  expect(await run("url-decode", await run("url-encode", text))).toBe(text)
  await expect(run("base64-decode", "a===")).rejects.toThrow()
  await expect(run("base64-decode", "/w==")).rejects.toThrow()
  await expect(run("url-decode", "%ZZ")).rejects.toThrow()
})
