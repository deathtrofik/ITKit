import { recommend } from "./recommendations"

const ids = async (input: string | null) => (await recommend(input)).map(item => item.id)
test("recommends applicable JSON and YAML actions", async () => {
  expect(await ids('{"name":"Иван"}')).toEqual(expect.arrayContaining(["json", "json-yaml"]))
  expect(await ids("name: Иван\nitems: [1, 2]")).toEqual(expect.arrayContaining(["yaml", "yaml-json"]))
  expect(await ids('{"x":9007199254740993}')).toContain("json")
  expect(await ids('{"x":9007199254740993}')).not.toContain("json-yaml")
  expect(await ids("{ broken")).not.toContain("json")
})
test("detects URLs, encoded text and UTF-8 Base64 without treating ordinary text as YAML", async () => {
  expect(await ids("https://example.com/a%20b")).toEqual(expect.arrayContaining(["url-encode", "url-decode"]))
  expect(await ids("0J/RgNC40LLQtdGC")).toContain("base64-decode")
  expect(await ids("This is ordinary text")).toEqual(expect.arrayContaining(["base64-encode", "url-encode"]))
  expect(await ids("This is ordinary text")).not.toContain("yaml-json")
  expect(await ids("YWJjAA==")).not.toContain("base64-decode")
  expect(await ids("%ZZ")).not.toContain("url-decode")
  expect(await ids(null)).toEqual([])
})
test("recognizes markup and code without recommending parsers on arbitrary prose", async () => {
  expect(await ids("<main><p>Hello</p></main>")).toContain("html")
  expect(await ids("a { color: red; }")).toContain("css")
  expect(await ids("const x = 1;")).toContain("javascript")
  expect(await ids("const x: number = 1;")).toContain("typescript")
  expect(await ids("# Heading\n\nSome text")).toContain("markdown")
  expect(await ids("plain text")).not.toContain("javascript")
})
test("recommends JWT decoding only for a valid compact token", async () => {
  const token = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from('{"sub":"test"}').toString("base64url")}.`
  expect(await ids(token)).toContain("jwt-decode")
  expect(await ids("abc.def.ghi")).not.toContain("jwt-decode")
})
