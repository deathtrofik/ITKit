import { formatJson } from "./json"

test("formats JSON without changing large numbers, duplicate keys or escapes", () => {
  expect(formatJson(String.raw`{"id":90071992547409931234,"id":1,"text":"a\"b","x":[{},[]]}`)).toBe(`{\n  "id": 90071992547409931234,\n  "id": 1,\n  "text": "a\\"b",\n  "x": [\n    {},\n    []\n  ]\n}`)
})
test("rejects malformed JSON", () => { expect(() => formatJson('{"a":}')).toThrow() })
