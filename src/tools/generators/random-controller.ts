import type { Context, PublicAPI, Result, ResultAction, WoxImage } from "@wox-launcher/wox-plugin"
import { allLocales } from "@faker-js/faker"
import { generatorCategories } from "./catalog"
import { CustomGenerator, defaultRandomSettings, generateValue, localeCodes, parseRandomSettings, RandomSettings, renderTemplate } from "./random-core"
import { openCustomWindow } from "./custom-window"
import { isWebUrl, openUrl } from "../../platform/open-url"
import type { InterfaceLocale } from "../../presentation/result-order"
import { localized } from "../../presentation/result-order"

const stateKey = "random_data_state"
const t = (key: string) => `i18n:${key}`
const fold = (value: string) => value.toLocaleLowerCase().trim()

export class RandomController {
  private state = defaultRandomSettings()
  private defaultAction = "copy"
  private samples = new Map<string, string>()
  private availability = new Map<string, boolean>()
  private writes: Promise<void> = Promise.resolve()
  constructor(private api: PublicAPI, private icon: WoxImage, private actionIcon: WoxImage) {}
  get locale(): string { return this.state.locale }

  async init(ctx: Context): Promise<void> {
    let saved = ""
    try { saved = await this.api.GetSetting(ctx, stateKey); this.state = parseRandomSettings(saved) } catch { this.state = defaultRandomSettings() }
    if (!saved) {
      try { const initial = await this.api.GetTranslation(ctx, "random_default_locale"); if (localeCodes.includes(initial)) this.state.locale = initial } catch { /* use English */ }
    }
    try { this.defaultAction = await this.api.GetSetting(ctx, "random_default_action") || "copy" } catch { this.defaultAction = "copy" }
    await this.api.OnSettingChanged(ctx, (_ctx, key, value) => {
      if (key === stateKey) { this.state = parseRandomSettings(value); this.samples.clear() }
      if (key === "random_default_action") this.defaultAction = value
    })
  }
  private async notify(ctx: Context, key: string): Promise<void> { await this.api.Notify(ctx, await this.api.GetTranslation(ctx, key)) }
  private save(ctx: Context, update: (state: RandomSettings) => RandomSettings): Promise<void> {
    const operation = this.writes.then(async () => {
      const next = update(this.state)
      const result = await this.api.SetSetting(ctx, { Key: stateKey, Value: JSON.stringify(next) })
      if (!result.Success) throw new Error("Settings write failed")
      this.state = next
      this.samples.clear()
    })
    this.writes = operation.catch(() => undefined)
    return operation
  }
  private link(keyword: string, path: string): ResultAction {
    return { Name: t("open"), Icon: this.actionIcon, PreventHideAfterAction: true, Action: async ctx => { await this.api.ChangeQuery(ctx, { QueryType: "input", QueryText: `${keyword} random ${path}` }) } }
  }
  private editAction(initial?: CustomGenerator): ResultAction {
    return { Name: t(initial ? "random_edit" : "random_create"), Icon: this.actionIcon, Action: async ctx => {
      await openCustomWindow(this.api, ctx, this.state.locale, initial, async item => {
        await this.save(ctx, state => ({ ...state, custom: [...state.custom.filter(old => old.id !== item.id), item] }))
      })
    } }
  }
  private sample(id: string): string {
    const cached = this.samples.get(id)
    if (cached !== undefined) return cached
    const custom = id.startsWith("custom:") ? this.state.custom.find(item => item.id === id.slice(7)) : undefined
    const value = custom ? renderTemplate(this.state.locale, custom.template) : generateValue(this.state.locale, id)
    this.samples.set(id, value)
    return value
  }
  private supports(id: string): boolean {
    const key = `${this.state.locale}:${id}`
    const cached = this.availability.get(key)
    if (cached !== undefined) return cached
    let supported = false
    try { supported = generateValue(this.state.locale, id) !== "" } catch { /* unavailable in this locale */ }
    this.availability.set(key, supported)
    return supported
  }
  private item(id: string): Result | null {
    const custom = id.startsWith("custom:") ? this.state.custom.find(item => item.id === id.slice(7)) : undefined
    const [category, method] = id.split(".")
    const builtin = generatorCategories.find(group => group.id === category)?.methods.find(item => item.id === method)
    if (!custom && !builtin) return null
    let value: string | undefined
    try { value = this.sample(id) } catch { if (!custom) return null }
    const pinned = this.state.pinned.includes(id)
    const togglePin: ResultAction = { Name: t(pinned ? "random_unpin" : "random_pin"), Icon: this.actionIcon, PreventHideAfterAction: true, Action: async ctx => {
      try { await this.save(ctx, state => ({ ...state, pinned: pinned ? state.pinned.filter(item => item !== id) : [...state.pinned.filter(item => item !== id), id] })); await this.api.RefreshQuery(ctx, { PreserveSelectedIndex: true }) }
      catch { await this.notify(ctx, "random_save_error") }
    } }
    const actions: ResultAction[] = value === undefined ? [togglePin] : [
      { Name: t("copy"), Icon: this.actionIcon, Action: async ctx => { await this.api.Copy(ctx, { type: "text", text: value }); this.samples.delete(id); await this.notify(ctx, "copied") } },
      { Name: t("random_paste"), Icon: this.actionIcon, Action: async ctx => {
        if (!this.api.Paste) { await this.notify(ctx, "random_paste_unavailable"); return }
        const result = await this.api.Paste(ctx, { type: "text", text: value })
        if (!result.Success) await this.notify(ctx, "random_paste_unavailable")
        else this.samples.delete(id)
      } },
      { Name: t("random_refresh"), Icon: this.actionIcon, PreventHideAfterAction: true, Action: async ctx => { this.samples.delete(id); await this.api.RefreshQuery(ctx, { PreserveSelectedIndex: true }) } },
      togglePin
    ]
    if (value !== undefined && isWebUrl(value)) actions.push({ Name: t("random_open_url"), Icon: this.actionIcon, Action: async ctx => { try { await openUrl(value) } catch { await this.notify(ctx, "random_open_failed") } } })
    if (value !== undefined && this.defaultAction === "paste" && this.api.Paste) [actions[0], actions[1]] = [actions[1], actions[0]]
    if (custom) {
      actions.push(this.editAction(custom))
      actions.push({ Type: "form", Name: t("random_delete"), Icon: this.actionIcon,
        Form: [{ Type: "checkbox", Value: { Key: "confirm", Label: t("random_confirm_delete"), DefaultValue: "false" }, DisabledInPlatforms: [], IsPlatformSpecific: false }],
        OnSubmit: async (ctx, form) => {
          if (form.Values.confirm !== "true") return
          try { await this.save(ctx, state => ({ ...state, custom: state.custom.filter(item => item.id !== custom.id), pinned: state.pinned.filter(item => item !== id) })); await this.api.RefreshQuery(ctx, { PreserveSelectedIndex: false }) }
          catch { await this.notify(ctx, "random_save_error") }
        }
      })
    }
    return {
      Title: custom ? custom.name : t(`random_method_${category}_${method}`), SubTitle: value === undefined ? t("random_data_unavailable") : value.length > 200 ? `${value.slice(0, 197)}…` : value,
      Icon: this.icon, IdentityKey: `random:${id}`, Restore: { Data: { id }, Dynamic: true, ExcludeFromHomepage: true },
      Tails: pinned ? [{ Type: "text", Text: t("random_pinned_badge") }] : undefined, Actions: actions
    }
  }
  restore(id: string): Result | null {
    const item = this.item(id)
    return item ? { ...item, Group: undefined, Tails: undefined } : null
  }
  async query(ctx: Context, keyword: string, suffix: string, uiLocale: InterfaceLocale = "en"): Promise<Result[]> {
    const search = fold(suffix)
    const localeSearch = /^(?:locale|locales|язык|локаль)(?:\s+(.*))?$/.exec(search)
    if (localeSearch) {
      return localeCodes.filter(code => {
        const locale = allLocales[code as keyof typeof allLocales]
        return fold(`${code} ${locale.metadata?.title || ""}`).includes(localeSearch[1] || "")
      }).map(code => {
        const locale = allLocales[code as keyof typeof allLocales]
        const name = locale.metadata?.title || code
        return { Title: name, SubTitle: code, Icon: this.icon, Tails: this.state.locale === code ? [{ Type: "text" as const, Text: localized(t("random_locale_selected"), uiLocale) }] : undefined,
          Actions: [{ Name: t("random_choose_locale"), Icon: this.actionIcon, PreventHideAfterAction: true, Action: async (actionCtx: Context) => {
            try { await this.save(actionCtx, state => ({ ...state, locale: code })); await this.api.ChangeQuery(actionCtx, { QueryType: "input", QueryText: `${keyword} random ` }) }
            catch { await this.notify(actionCtx, "random_save_error") }
          } }] }
      })
    }
    const actions: Result[] = [
      { Title: t("random_locale"), SubTitle: `${await this.api.GetTranslation(ctx, "random_current_locale")}: ${this.state.locale}`, Icon: this.icon, Actions: [this.link(keyword, "locale")] },
      { Title: t("random_create"), SubTitle: t("random_custom_help"), Icon: this.icon, Actions: [this.editAction()] }
    ]
    const pinnedItems = this.state.pinned.map(id => this.item(id)).filter((item): item is Result => item !== null)
    const customItems = this.state.custom.map(item => this.item(`custom:${item.id}`)).filter((item): item is Result => item !== null)
    if (!search) {
      const pinnedIds = new Set(this.state.pinned)
      const categories = generatorCategories.flatMap(group => {
        const available = group.methods.filter(method => this.supports(`${group.id}.${method.id}`))
        return available.length ? [{ Title: t(`random_category_${group.id}`), SubTitle: `${localized(t("random_examples"), uiLocale)}: ${available.slice(0, 3).map(method => method[uiLocale]).join(", ")}`, Icon: this.icon, Actions: [this.link(keyword, group.id)] }] : []
      })
      return [...actions, ...pinnedItems, ...customItems.filter(item => !pinnedIds.has(item.IdentityKey!.slice(7))), ...categories]
    }
    const selected = generatorCategories.find(group => fold(group.id) === search || fold(group.en) === search || fold(group.ru) === search)
    const results: Result[] = []
    for (const group of generatorCategories) {
      for (const method of group.methods) {
        const id = `${group.id}.${method.id}`
        const searchable = fold(`${group.id} ${group.en} ${group.ru} ${method.id} ${method.en} ${method.ru}`)
        if ((selected && selected.id === group.id) || (!selected && search.split(/\s+/).every(token => searchable.includes(token)))) {
          const item = this.item(id)
          if (item) results.push(item)
        }
      }
    }
    const matchingCustom = customItems.filter(item => fold(`${item.Title} ${this.state.custom.find(c => item.IdentityKey === `random:custom:${c.id}`)?.template || ""}`).includes(search))
    return [...matchingCustom, ...results]
  }
}
