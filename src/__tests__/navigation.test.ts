import type { Context, PluginInitParams, Query, ExecuteResultAction } from "@wox-launcher/wox-plugin"
import { plugin } from "../index"
import { readClipboard } from "../platform/clipboard"
import { openTransformWindow } from "../tools/converters/transform-window"
import { openCronWindow } from "../tools/cron/cron-window"

jest.mock("../platform/clipboard", () => ({ readClipboard: jest.fn() }))
jest.mock("../tools/converters/json-window", () => ({ openJsonWindow: jest.fn() }))
jest.mock("../tools/converters/transform-window", () => ({ openTransformWindow: jest.fn() }))
jest.mock("../tools/generators/custom-window", () => ({ openCustomWindow: jest.fn() }))
jest.mock("../tools/cron/cron-window", () => ({ openCronWindow: jest.fn() }))
const clipboard = jest.mocked(readClipboard)
const ctx = {} as Context
const api = { RegisterPluginTool: jest.fn(), GetSetting: jest.fn(async () => ""), OnSettingChanged: jest.fn(), Copy: jest.fn(), Notify: jest.fn(), GetTranslation: jest.fn(async (_ctx, key) => key), ChangeQuery: jest.fn() }
const query = async (search: string) => {
  const result = await plugin.query(ctx, { Search: search, TriggerKeyword: "kit", Type: "input" } as Query)
  if (Array.isArray(result)) throw new Error("Expected QueryResponse")
  return result.Results
}
type PreviewNode = { type: string, props?: { code?: string, language?: string, text?: string }, children?: PreviewNode[] }
const previewNodes = (preview: { PreviewType: string, PreviewData: string } | undefined): PreviewNode[] => {
  expect(preview?.PreviewType).toBe("woxview")
  const root = JSON.parse(preview!.PreviewData).root as PreviewNode
  const flatten = (node: PreviewNode): PreviewNode[] => [node, ...(node.children || []).flatMap(flatten)]
  return flatten(root)
}
beforeEach(async () => { jest.clearAllMocks(); api.GetSetting.mockImplementation(async () => ""); api.GetTranslation.mockImplementation(async (_ctx, key) => key); clipboard.mockResolvedValue(null); await plugin.init(ctx, { API: api } as unknown as PluginInitParams) })
test("groups and direct searches lead to the same tools", async () => {
  expect((await query("")).map(r => r.Title)).toEqual(["i18n:converters", "i18n:cron", "i18n:encoding", "i18n:formatters", "i18n:generators"])
  expect((await query("json")).map(r => r.Title)).toEqual(expect.arrayContaining(["i18n:json_format", "i18n:convert_json_yaml", "i18n:convert_yaml_json"]))
  expect((await query("converters json")).map(r => r.Title)).toEqual(expect.arrayContaining(["i18n:convert_json_yaml", "i18n:convert_yaml_json"]))
  expect((await query("formatters json"))[0].Title).toBe("i18n:json_format")
  const encoding = (await query("encoding")).map(r => r.Title)
  expect(encoding).toEqual(expect.arrayContaining(["i18n:jwt_decode", "i18n:base64_encode", "i18n:base64_decode", "i18n:url_encode", "i18n:url_decode"]))
  expect(encoding).toHaveLength(5)
  expect(encoding).not.toContain("i18n:convert_json_yaml")
  expect((await query("кодирование jwt"))[0].Title).toBe("i18n:jwt_decode")
  expect((await query("jwt"))[0].Title).toBe("i18n:jwt_decode")
  expect((await query("converters")).map(r => r.Title)).not.toContain("i18n:jwt_decode")
  expect((await query("generators")).map(r => r.Title)).toEqual(expect.arrayContaining(["i18n:uuid", "i18n:random_data"]))
  expect((await query("generators uuid")).map(r => r.Title)).toEqual(["i18n:uuid_v4", "i18n:uuid_v7"])
})
test.each([
  ["cr", "cron", "i18n:cron"], ["кро", "cron", "i18n:cron"],
  ["gen", "generators", "i18n:generators"], ["кодир", "encoding", "i18n:encoding"],
  ["form", "formatters", "i18n:formatters"], ["conv", "converters", "i18n:converters"]
])("partial group %s opens %s", async (prefix, target, title) => {
  const result = (await query(prefix)).find(item => item.Title === title)!
  expect(result).toBeDefined()
  await (result.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(api.ChangeQuery).toHaveBeenCalledWith(ctx, { QueryType: "input", QueryText: `kit ${target} ` })
})
test("shared group prefixes display all matching groups", async () => {
  expect((await query("co")).map(item => item.Title)).toEqual(expect.arrayContaining(["i18n:converters", "i18n:encoding"]))
})
test("partial subcommands and tool keywords remain actionable", async () => {
  expect((await query("cr bu"))[0].Title).toBe("i18n:cron_builder")
  expect((await query("cron an"))[0].Title).toBe("i18n:cron_analyze")
  expect((await query("cr 0 9 * * 1-5"))[0].Title).toBe("i18n:cron_analyze")
  expect((await query("rando")).length).toBeGreaterThan(0)
  expect((await query("generators uu")).map(item => item.Title)).toEqual(["i18n:uuid_v4", "i18n:uuid_v7"])
})
test("JSON clipboard recommendation re-reads and formats on action", async () => {
  clipboard.mockResolvedValue('{"x":1}')
  const results = await query("")
  const formatted = results.find(result => result.Title === "i18n:json_format")!
  expect(formatted).toBeDefined()
  await (formatted.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(api.Copy).toHaveBeenCalledWith(ctx, { type: "text", text: '{\n  "x": 1\n}' })
})
test("JSON clipboard offers a working YAML conversion below the feature groups", async () => {
  clipboard.mockResolvedValue('{"x":1}')
  const results = await query("")
  const conversion = results.find(item => item.Title === "i18n:convert_json_yaml")!
  expect(conversion.Group).toBe("recommended_group")
  await (conversion.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(api.Copy).toHaveBeenCalledWith(ctx, { type: "text", text: "x: 1" })
})
test("feature groups follow the interface locale", async () => {
  api.GetTranslation.mockImplementation(async (_ctx, key) => key === "ui_sort_locale" ? "ru" : key)
  clipboard.mockResolvedValue("name: Иван")
  const results = await query("")
  expect(results.slice(0, 5).map(item => item.Title)).toEqual(["i18n:generators", "i18n:encoding", "i18n:converters", "i18n:formatters", "i18n:cron"])
  expect(results.map(item => item.Title)).toEqual(expect.arrayContaining(["i18n:format_yaml", "i18n:convert_yaml_json"]))
})
test("recognizes cron in clipboard and supports direct entry and builder", async () => {
  clipboard.mockResolvedValue("0 9 * * 1-5")
  const results = await query("")
  const recommended = results.find(item => item.Title === "i18n:cron_analyze")!
  expect(recommended.Group).toBe("recommended_group")
  expect(recommended.SubTitle).toBe("On weekdays at 09:00")
  expect(previewNodes(recommended.Preview).some(node => node.type === "table")).toBe(true)
  await (recommended.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(openCronWindow).toHaveBeenCalledWith(expect.anything(), ctx, "en", "0 9 * * 1-5", false, "", expect.any(Function))
  expect((await query("cron")).map(item => item.Title)).toEqual(expect.arrayContaining(["i18n:cron_builder", "i18n:cron_analyze"]))
  expect((await query("cron 0 9 * * 1-5"))[0].Title).toBe("i18n:cron_analyze")
  expect((await query("крон конструктор"))[0].Title).toBe("i18n:cron_builder")
  clipboard.mockResolvedValue("some unrelated text")
  expect((await query("")).some(item => item.Title === "i18n:cron_analyze")).toBe(false)
})
test("cron recommendations use the saved timezone", async () => {
  api.GetSetting.mockImplementation(async (_ctx?: unknown, key?: string) => key === "cron_timezone" ? "America/New_York" : "")
  await plugin.init(ctx, { API: api } as unknown as PluginInitParams)
  clipboard.mockResolvedValue("0 9 * * 1-5")
  const result = (await query("")).find(item => item.Title === "i18n:cron_analyze")!
  expect(result.Preview?.PreviewData).toContain("America/New_York")
  await (result.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(openCronWindow).toHaveBeenCalledWith(expect.anything(), ctx, "en", "0 9 * * 1-5", false, "America/New_York", expect.any(Function))
})
test("manual JSON input is available even when clipboard contains JSON", async () => {
  clipboard.mockResolvedValue('{"x":1}')
  const result = (await query("json input"))[0]
  expect(result.SubTitle).toBe("i18n:tool_desc_json")
  expect(result.Actions![0].Name).toBe("i18n:enter_json")
})
test("shows live clipboard previews and input guidance for conversions", async () => {
  clipboard.mockResolvedValue('{"x":1}')
  let results = await query("converters")
  const yaml = previewNodes(results.find(item => item.Title === "i18n:convert_json_yaml")?.Preview)
  expect(yaml).toContainEqual(expect.objectContaining({ type: "code", props: expect.objectContaining({ code: "x: 1", language: "yaml" }) }))
  expect((await query("encoding")).find(item => item.Title === "i18n:base64_decode")?.Preview?.PreviewData).toContain("Base64")
  clipboard.mockResolvedValue(null)
  results = await query("formatters")
  expect(results.find(item => item.Title === "i18n:json_format")?.Preview?.PreviewData).toContain("JSON")
})
test("JWT recommendations show decoded JSON in a code preview", async () => {
  const token = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from('{"sub":"user"}').toString("base64url")}.`
  clipboard.mockResolvedValue(token)
  const result = (await query("")).find(item => item.Title === "i18n:jwt_decode")!
  expect(result.Group).toBe("recommended_group")
  const code = previewNodes(result.Preview).find(node => node.type === "code")!
  expect(code.props?.language).toBe("json")
  expect(code.props?.code).toContain('"sub": "user"')
  expect(code.props?.code).not.toContain("verification")
  await (result.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  const copied = api.Copy.mock.calls[api.Copy.mock.calls.length - 1][1] as { text: string }
  expect(JSON.parse(copied.text)).toMatchObject({ payload: { sub: "user" } })
})
test("previews explain when a JWT is unchanged by URL decoding or treated as a YAML string", async () => {
  const token = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from('{"sub":"user"}').toString("base64url")}.`
  clipboard.mockResolvedValue(token)
  const results = await query("converters")
  const urlNodes = previewNodes((await query("encoding")).find(item => item.Title === "i18n:url_decode")?.Preview)
  expect(urlNodes.some(node => node.props?.text?.includes("unchanged"))).toBe(true)
  expect(urlNodes.some(node => node.props?.text === token)).toBe(true)
  const yamlNodes = previewNodes(results.find(item => item.Title === "i18n:convert_yaml_json")?.Preview)
  expect(yamlNodes.some(node => node.props?.text?.includes("interpreted as a string"))).toBe(true)
  expect(JSON.parse(yamlNodes.find(node => node.type === "code")!.props!.code!)).toBe(token)
})
test("converter copies a valid clipboard value and opens the editor for invalid input", async () => {
  clipboard.mockResolvedValue("0J/RgNC40LLQtdGC")
  const result = (await query("encoding base64 decode"))[0]
  await (result.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(api.Copy).toHaveBeenCalledWith(ctx, { type: "text", text: "Привет" })
  clipboard.mockResolvedValue("%%invalid")
  await (result.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(openTransformWindow).toHaveBeenCalledWith(expect.anything(), ctx, expect.objectContaining({ id: "base64-decode" }), "%%invalid")
})
test.each(["v4", "v7"])("UUID %s offers all twelve formats and copies the selected value", async version => {
  const results = await query(`generators uuid ${version}`)
  const rows = results.filter(result => !result.Title.startsWith("i18n:"))
  const value = rows.find(result => /^[a-f0-9-]{36}$/.test(result.Title))!.Title
  const compact = value.replace(/-/g, "")
  const formats = [value, value.toUpperCase(), compact, compact.toUpperCase()].flatMap(text => [text, `'${text}'`, `"${text}"`])
  expect(rows.map(result => result.Title).sort()).toEqual(formats.sort())
  for (const result of rows) {
    await (result.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
    expect(api.Copy).toHaveBeenLastCalledWith(ctx, { type: "text", text: result.Title })
  }
})
test("feature categories precede the non-selectable recommendation group", async () => {
  clipboard.mockResolvedValue("https://example.com")
  const results = await query("")
  expect(results.slice(0, 5).map(item => item.Title)).toEqual(["i18n:converters", "i18n:cron", "i18n:encoding", "i18n:formatters", "i18n:generators"])
  expect(results.slice(0, 5).every(item => !item.Group && item.GroupScore === 100)).toBe(true)
  expect(results.slice(5).every(item => item.Group === "recommended_group" && item.GroupScore === 0)).toBe(true)
  expect(results.some(item => item.Title === "i18n:url_encode" && item.SubTitle === "i18n:detected_url")).toBe(true)
  await (results[0].Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(api.ChangeQuery).toHaveBeenCalledWith(ctx, { QueryType: "input", QueryText: "kit converters " })
})
