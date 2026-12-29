import type { Context, Plugin, PublicAPI, Query, QueryResponse, Result, ResultAction, WoxImage } from "@wox-launcher/wox-plugin"
import { readClipboard } from "./platform/clipboard"
import { formatJson } from "./tools/converters/json"
import { openJsonWindow } from "./tools/converters/json-window"
import { uuid } from "./tools/generators/uuid"
import { groups, tools } from "./catalog"
import { RandomController } from "./tools/generators/random-controller"
import { generateValue, localeCodes, renderTemplate } from "./tools/generators/random-core"
import { generatorCategories } from "./tools/generators/catalog"
import { getInterfaceLocale, localized, sortResults, InterfaceLocale } from "./presentation/result-order"
import { transform, transforms, Transform } from "./tools/converters/transforms"
import { openTransformWindow } from "./tools/converters/transform-window"
import { recommend } from "./tools/converters/recommendations"
import { transformPreview } from "./presentation/transform-preview"
import { analyzeCron, CronAnalysis } from "./tools/cron/cron-core"
import { cronPreview } from "./tools/cron/cron-view"
import { openCronWindow } from "./tools/cron/cron-window"
import { CronTimezone } from "./tools/cron/cron-timezone"

const icon: WoxImage = { ImageType: "relative", ImageData: "images/app.svg" }
const actionIcon: WoxImage = { ImageType: "svg", ImageData: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="var(--wox-theme-icon-color)" stroke-width="2"><path d="M13 2 4 14h7l-1 8 10-12h-7z"/></svg>' }
let api: PublicAPI
let random: RandomController
let cronTimezone: CronTimezone
let currentUuid: { version: 4 | 7, value: string } | undefined
const text = (key: string) => `i18n:${key}`

async function translate(ctx: Context, key: string): Promise<string> { return api.GetTranslation(ctx, key) }
async function notify(ctx: Context, key: string): Promise<void> { await api.Notify(ctx, await translate(ctx, key)) }
function navigate(keyword: string, path: string): ResultAction {
  return { Name: text("open"), Icon: actionIcon, PreventHideAfterAction: true, Action: async ctx => { if (/uuid v[47]$/.test(path)) currentUuid = undefined; await api.ChangeQuery(ctx, { QueryType: "input", QueryText: `${keyword} ${path} ` }) } }
}
function row(title: string, subtitle: string, actions: ResultAction[]): Result { return { Title: text(title), SubTitle: text(subtitle), Icon: icon, Actions: actions } }
function formAction(defaultValue: string): ResultAction {
  return { Name: text("enter_json"), Icon: actionIcon, Action: async ctx => { await openJsonWindow(api, ctx, defaultValue) } }
}
function isJson(value: string | null): boolean { if (!value?.trim()) return false; try { JSON.parse(value); return true } catch { return false } }
async function jsonRow(input: string | null): Promise<Result> {
  const valid = isJson(input)
  const actions: ResultAction[] = valid ? [{
    Name: text("format_copy"), Icon: actionIcon,
    Action: async ctx => {
      const latest = await readClipboard()
      if (isJson(latest)) { await api.Copy(ctx, { type: "text", text: formatJson(latest!) }); await notify(ctx, "copied") }
      else { await openJsonWindow(api, ctx, latest || "") }
    }
  }, formAction("")] : [formAction(input || "")]
  return row("json_format", valid ? "json_ready" : "json_enter", actions)
}
function transformRow(tool: Transform, manual: boolean): Result {
  const action: ResultAction = { Name: text("transform_copy"), Icon: actionIcon, Action: async ctx => {
    const clipboard = manual ? null : await readClipboard()
    if (clipboard?.trim()) {
      try { const output = await transform(tool, clipboard); await api.Copy(ctx, { type: "text", text: output }); await notify(ctx, "copied"); return } catch { /* open editor for correction */ }
    }
    await openTransformWindow(api, ctx, tool, clipboard || "")
  } }
  const input: ResultAction = { Name: text("transform_enter"), Icon: actionIcon, Action: async ctx => { await openTransformWindow(api, ctx, tool, "") } }
  return row(tool.title, "transform_desc", [action, input])
}
async function previewRow(tool: Transform, clipboard: string | null, manual: boolean, locale: InterfaceLocale): Promise<Result> {
  const result = tool.id === "json" ? await jsonRow(manual ? null : clipboard) : transformRow(tool, manual)
  const input = manual ? null : clipboard
  const inputType = tool.input === "text" ? localized(text("transform_input_text"), locale) : tool.input
  let preview: ReturnType<typeof transformPreview>
  if (!input?.trim()) preview = transformPreview(tool, localized(text("preview_empty"), locale).replace("{input}", inputType), locale, { error: true })
  else if (input.length > 100_000) preview = transformPreview(tool, localized(text("preview_too_large"), locale), locale, { error: true })
  else {
    try {
      const output = await transform(tool, input)
      const scalar = tool.id === "yaml-json" && typeof JSON.parse(output) === "string"
      preview = transformPreview(tool, output.slice(0, 20_000), locale, { unchanged: tool.id === "url-decode" && output === input, scalar, truncated: output.length > 20_000 })
    } catch { preview = transformPreview(tool, localized(text("preview_invalid"), locale).replace("{input}", inputType), locale, { error: true }) }
  }
  return { ...result, SubTitle: text(`tool_desc_${tool.id.replace(/-/g, "_")}`), Preview: preview }
}
function cronRow(input: string | null, locale: InterfaceLocale, readLatest: boolean): Result {
  let analysis: CronAnalysis | null = null
  try { if (input) analysis = analyzeCron(input, locale, new Date(), cronTimezone.current) } catch { /* offer manual entry */ }
  return {
    Title: text("cron_analyze"), SubTitle: analysis?.description || text("cron_analyze_desc"), Icon: icon, Preview: cronPreview(analysis, locale),
    Actions: [{ Name: text("cron_open"), Icon: actionIcon, Action: async ctx => { await openCronWindow(api, ctx, locale, readLatest ? await readClipboard() || "" : input || "", false, cronTimezone.selected, value => cronTimezone.set(api, ctx, value)) } }]
  }
}
function cronBuilderRow(input: string | null, locale: InterfaceLocale): Result {
  return { ...row("cron_builder", "cron_builder_desc", [{ Name: text("cron_open"), Icon: actionIcon, Action: async ctx => { await openCronWindow(api, ctx, locale, input || "", true, cronTimezone.selected, value => cronTimezone.set(api, ctx, value)) } }]), Preview: cronPreview(null, locale) }
}
function uuidResults(version: 4 | 7): Result[] {
  if (!currentUuid || currentUuid.version !== version) currentUuid = { version, value: uuid(version) }
  const value = currentUuid.value
  const compact = value.replace(/-/g, "")
  const variants = [
    { key: "variant_lower", output: value },
    { key: "variant_lower_single", output: `'${value}'` },
    { key: "variant_lower_double", output: `"${value}"` },
    { key: "variant_upper", output: value.toUpperCase() },
    { key: "variant_upper_single", output: `'${value.toUpperCase()}'` },
    { key: "variant_upper_double", output: `"${value.toUpperCase()}"` },
    { key: "variant_compact_lower", output: compact },
    { key: "variant_compact_lower_single", output: `'${compact}'` },
    { key: "variant_compact_lower_double", output: `"${compact}"` },
    { key: "variant_compact_upper", output: compact.toUpperCase() },
    { key: "variant_compact_upper_single", output: `'${compact.toUpperCase()}'` },
    { key: "variant_compact_upper_double", output: `"${compact.toUpperCase()}"` }
  ]
  const results: Result[] = variants.map(({ key, output }) => ({
    Title: output, SubTitle: text(key), Icon: icon,
    Actions: [{ Name: text("copy"), Icon: actionIcon, Action: async ctx => { await api.Copy(ctx, { type: "text", text: output }); await notify(ctx, "copied") } }]
  }))
  results.push({ Title: text("regenerate"), SubTitle: `UUID v${version}`, Icon: icon, Score: 90, Actions: [{ Name: text("regenerate"), Icon: actionIcon, PreventHideAfterAction: true, Action: async ctx => { currentUuid = { version, value: uuid(version) }; await api.RefreshQuery(ctx, { PreserveSelectedIndex: false }) } }] })
  return results
}

export const plugin: Plugin = {
  init: async (ctx, params) => {
    api = params.API
    random = new RandomController(api, icon, actionIcon)
    await random.init(ctx)
    cronTimezone = new CronTimezone()
    await cronTimezone.init(api, ctx)
    const schema = (properties: Record<string, unknown>, required: string[]) => ({ type: "object", properties, required, additionalProperties: false })
    const annotations = { ReadOnly: true, Destructive: false, Idempotent: true, RequiresUI: false }
    await api.RegisterPluginTool(ctx, {
      Tool: { Name: "format_json", Description: text("tool_json"), InputSchema: schema({ input: { type: "string" } }, ["input"]), OutputSchema: schema({ output: { type: "string" } }, ["output"]), Annotations: annotations },
      Handler: async (_ctx, option) => { try { return { Output: { output: formatJson(String(option.Arguments.input)) } } } catch { return { Error: { Code: "INVALID_JSON", Message: "Invalid JSON" } } } }
    })
    await api.RegisterPluginTool(ctx, {
      Tool: { Name: "generate_uuid", Description: text("tool_uuid"), InputSchema: schema({ version: { type: "integer", enum: [4, 7] } }, ["version"]), OutputSchema: schema({ uuid: { type: "string" } }, ["uuid"]), Annotations: { ...annotations, Idempotent: false } },
      Handler: async (_ctx, option) => ({ Output: { uuid: uuid(option.Arguments.version as 4 | 7) } })
    })
    await api.RegisterPluginTool(ctx, {
      Tool: { Name: "generate_random_data", Description: text("tool_random"), InputSchema: schema({ id: { type: "string", enum: generatorCategories.flatMap(group => group.methods.map(method => `${group.id}.${method.id}`)) }, locale: { type: "string", enum: localeCodes } }, ["id"]), OutputSchema: schema({ value: { type: "string" } }, ["value"]), Annotations: { ...annotations, Idempotent: false } },
      Handler: async (_ctx, option) => {
        try { return { Output: { value: generateValue(String(option.Arguments.locale || random.locale), String(option.Arguments.id)) } } }
        catch { return { Error: { Code: "GENERATION_FAILED", Message: "Unable to generate data" } } }
      }
    })
    await api.RegisterPluginTool(ctx, {
      Tool: { Name: "render_random_template", Description: text("tool_random_template"), InputSchema: schema({ template: { type: "string", maxLength: 4000 }, locale: { type: "string", enum: localeCodes } }, ["template"]), OutputSchema: schema({ value: { type: "string" } }, ["value"]), Annotations: { ...annotations, Idempotent: false } },
      Handler: async (_ctx, option) => {
        try { return { Output: { value: renderTemplate(String(option.Arguments.locale || random.locale), String(option.Arguments.template)) } } }
        catch { return { Error: { Code: "INVALID_TEMPLATE", Message: "Invalid template" } } }
      }
    })
  },
  query: async (ctx: Context, query: Query): Promise<QueryResponse> => {
    const uiLocale = await getInterfaceLocale(api, ctx)
    const finish = (results: Result[]): QueryResponse => ({ Results: sortResults(results, uiLocale) })
    const keyword = query.TriggerKeyword || "kit"
    const search = (query.Search || "").trim().toLowerCase()
    const tokens = search.split(/\s+/).filter(Boolean)
    const has = (words: readonly string[]) => words.some(word => tokens.some(token => token.length > 1 && word.startsWith(token)))
    if (tokens.length === 1 && tokens[0].length > 1) {
      const partialGroups = groups.filter(group => group.aliases.some(alias => alias.startsWith(tokens[0]) && alias !== tokens[0]))
      const exactGroup = groups.some(group => group.aliases.includes(tokens[0]))
      if (partialGroups.length && !exactGroup) return finish(partialGroups.map(group => row(group.title, group.description, [navigate(keyword, group.id)])))
    }
    const cronIndex = tokens.findIndex(token => token.length > 1 && ["cron", "крон"].some(alias => alias.startsWith(token)))
    if (cronIndex >= 0) {
      const suffix = (query.Search || "").trim().split(/\s+/).slice(cronIndex + 1).join(" ")
      const command = suffix.toLowerCase()
      const matchesCommand = (aliases: string[]) => command.length > 1 && aliases.some(alias => alias.startsWith(command))
      const builder = matchesCommand(["builder", "build", "конструктор", "создать"])
      const analyze = matchesCommand(["analyze", "parse", "разобрать", "анализ"])
      const fromQuery = suffix && !builder && !analyze ? suffix : null
      const clipboard = fromQuery || await readClipboard()
      if (builder) return finish([cronBuilderRow(clipboard, uiLocale)])
      if (fromQuery || analyze) return finish([cronRow(clipboard, uiLocale, !fromQuery)])
      return finish([cronRow(clipboard, uiLocale, true), cronBuilderRow(clipboard, uiLocale)])
    }
    const transformGroups = groups.filter(group => group.id !== "generators" && group.id !== "cron" && has(group.aliases))
    const generators = has(groups.find(group => group.id === "generators")!.aliases)
    const generator = has(tools[1].aliases)
    const randomIndex = tokens.findIndex(token => token.length > 1 && ["random", "рандом", "случайные", "случайный"].some(alias => alias.startsWith(token)))
    const v4 = tokens.includes("v4") || tokens.includes("4")
    const v7 = tokens.includes("v7") || tokens.includes("7")
    if (randomIndex >= 0) return finish(await random.query(ctx, keyword, tokens.slice(randomIndex + 1).join(" "), uiLocale))
    if ((generator || generators) && (v4 || v7)) return finish(uuidResults(v7 ? 7 : 4))
    if (generator) return finish([row("uuid_v4", "uuid_v4_desc", [navigate(keyword, "generators uuid v4")]), row("uuid_v7", "uuid_v7_desc", [navigate(keyword, "generators uuid v7")])])
    const categoryTokens = groups.flatMap(group => group.aliases)
    const terms = tokens.filter(token => token !== "input" && !categoryTokens.some(alias => token.length > 1 && alias.startsWith(token)))
    const candidates = transforms.filter(tool => (!transformGroups.length || transformGroups.some(group => group.id === tool.group)) && terms.every(term => tool.aliases.some(alias => alias.startsWith(term))))
    if ((transformGroups.length || terms.length) && candidates.length) {
      const manual = tokens.includes("input")
      const clipboard = manual ? null : await readClipboard()
      return finish(await Promise.all(candidates.map(tool => previewRow(tool, clipboard, manual, uiLocale))))
    }
    if (transformGroups.length) return finish([])
    if (generators) return finish([row("uuid", "uuid_desc", [navigate(keyword, "generators uuid")]), row("random_data", "random_data_desc", [navigate(keyword, "random")])])
    if (search) return finish([])
    const clipboard = await readClipboard()
    const categories = sortResults(groups.map(group => row(group.title, group.description, [navigate(keyword, group.id)])), uiLocale)
      .map(result => ({ ...result, GroupScore: 100 }))
    const found = await recommend(clipboard)
    const recommended: Result[] = await Promise.all(found.map(async item => {
      const tool = transforms.find(candidate => candidate.id === item.id)!
      const result = await previewRow(tool, clipboard, false, uiLocale)
      return { ...result, SubTitle: text(`detected_${item.kind}`) }
    }))
    if (clipboard) {
      try { analyzeCron(clipboard, uiLocale, new Date(), cronTimezone.current); recommended.push(cronRow(clipboard, uiLocale, true)) } catch { /* clipboard is not a supported cron expression */ }
    }
    const groupLabel = await translate(ctx, "recommended_group")
    return { Results: [...categories, ...sortResults(recommended, uiLocale).map(result => ({ ...result, Group: groupLabel, GroupScore: 0 }))] }
  },
  restoreQueryResult: async (_ctx, request) => typeof request.Data?.id === "string" ? random.restore(request.Data.id) : null
}
