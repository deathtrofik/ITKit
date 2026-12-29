import type { Context, PluginWindow, PublicAPI, WoxViewElement } from "@wox-launcher/wox-plugin"
import { createWoxView, woxViewNode } from "@wox-launcher/wox-plugin"
import type { InterfaceLocale } from "../../presentation/result-order"
import { analyzeCron } from "./cron-core"
import { cronContent, t } from "./cron-view"
import { systemTimezone, timezoneOptions, validTimezone } from "./cron-timezone"

type Field = "second" | "minute" | "hour" | "day" | "month" | "weekday" | "year"
type Fields = Record<Field, string>
const defaultFields = (): Fields => ({ second: "0", minute: "0", hour: "9", day: "*", month: "*", weekday: "1-5", year: "" })
const fieldsToExpression = (fields: Fields, once: boolean) => once
  ? `${fields.second} ${fields.minute} ${fields.hour} ${fields.day} ${fields.month} ? ${fields.year}`
  : `${fields.minute} ${fields.hour} ${fields.day} ${fields.month} ${fields.weekday}`
function fromExpression(expression: string): { fields: Fields, once: boolean } {
  const parts = expression.trim().split(/\s+/)
  if (parts.length === 5) return { fields: { second: "0", minute: parts[0], hour: parts[1], day: parts[2], month: parts[3], weekday: parts[4], year: "" }, once: false }
  if (parts.length === 7 && parts[5] === "?") return { fields: { second: parts[0], minute: parts[1], hour: parts[2], day: parts[3], month: parts[4], weekday: "*", year: parts[6] }, once: true }
  try {
    const analysis = analyzeCron(expression, "en")
    if (!analysis.oneTime) return { fields: { ...defaultFields(), ...Object.fromEntries(analysis.fields.map(field => [field.key, field.value])) }, once: false }
  } catch { /* use the default preset */ }
  return { fields: defaultFields(), once: false }
}
export async function openCronWindow(api: PublicAPI, ctx: Context, locale: InterfaceLocale, initial: string, builder: boolean, initialTimezone = "", onTimezoneChange?: (zone: string) => Promise<void>): Promise<void> {
  let raw = initial, { fields, once } = fromExpression(initial), revision = 0, error = "", preference = initialTimezone, submitting = false
  let colors: Awaited<ReturnType<PublicAPI["GetThemeColors"]>> | undefined
  try { colors = await api.GetThemeColors(ctx, {}) } catch { /* use WoxView theme defaults */ }
  const zone = () => preference || systemTimezone()
  const zones = [...new Set([...timezoneOptions(), ...(initialTimezone && validTimezone(initialTimezone) ? [initialTimezone] : [])])]
  const state: { window?: PluginWindow } = {}
  const copyText = t("copied", locale)
  const presets = (which: string) => {
    once = which === "once"
    if (once) {
      const current = new Intl.DateTimeFormat("en-US", { timeZone: zone(), year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date())
      const get = (type: string) => Number(current.find(part => part.type === type)?.value)
      const date = new Date(Date.UTC(get("year"), get("month") - 1, get("day") + 1))
      fields = { second: "0", minute: "0", hour: "9", day: String(date.getUTCDate()), month: String(date.getUTCMonth() + 1), weekday: "*", year: String(date.getUTCFullYear()) }
    } else if (which === "minute") fields = { ...defaultFields(), minute: "*", hour: "*", weekday: "*" }
    else if (which === "daily") fields = { ...defaultFields(), weekday: "*" }
    else fields = defaultFields()
    revision++; error = ""
  }
  const view = createWoxView({
    onError: () => { void api.Notify(ctx, t("cron_window_error", locale)) },
    render: session => {
      const expression = builder ? fieldsToExpression(fields, once) : raw
      let analysis: ReturnType<typeof analyzeCron> | null = null
      try { analysis = analyzeCron(expression, locale, new Date(), zone()) } catch { /* show input guidance */ }
      const close = async () => { await state.window?.Close(ctx, {}) }
      const commit = async (values?: unknown) => {
        if (submitting) return
        if (values && typeof values === "object") {
          const data = values as Record<string, unknown>
          if (!builder && typeof data.expression === "string") raw = data.expression
          if (builder) for (const key of ["minute", "hour", "day", "month", ...(once ? ["second", "year"] : ["weekday"])] as Field[]) if (typeof data[key] === "string") fields[key] = data[key] as string
        }
        const output = builder ? fieldsToExpression(fields, once) : raw.trim().replace(/\s+/g, " ")
        try { analyzeCron(output, locale, new Date(), zone()) } catch { error = t("cron_invalid", locale); session.invalidate(); return }
        submitting = true
        try { await api.Copy(ctx, { type: "text", text: output }); await close(); await api.Notify(ctx, copyText) }
        catch { error = t("cron_window_error", locale); session.invalidate() }
        finally { submitting = false }
      }
      const items: WoxViewElement[] = [
        woxViewNode("text", { text: t(builder ? "cron_builder" : "cron_analyze", locale), style: { fontWeight: "semibold", fontSize: "$fontTitle" } }),
        woxViewNode("text", { text: t(builder ? "cron_builder_help" : "cron_input_help", locale), style: { opacity: 0.8 } }),
        woxViewNode("text", { text: t("cron_timezone", locale), style: { fontWeight: "semibold" } }),
        woxViewNode("select", { name: "timezone", value: preference || "__system__", options: [{ value: "__system__", label: `${t("cron_timezone_system", locale)} (${systemTimezone()})` }, ...zones.map(value => ({ value, label: value }))], onChange: async (value: string) => {
          const next = value === "__system__" ? "" : value
          if (next && !validTimezone(next)) return
          try { if (onTimezoneChange) await onTimezoneChange(next); preference = next; error = "" }
          catch { error = t("cron_timezone_save_error", locale) }
          session.invalidate()
        } }, undefined, "cron-timezone"),
        woxViewNode("divider")
      ]
      if (builder) {
        items.push(woxViewNode("text", { text: t("cron_templates_heading", locale), style: { fontWeight: "semibold", fontSize: "$fontLg" } }))
        items.push(woxViewNode("text", { text: t("cron_templates_help", locale), style: { fontSize: "$fontSm", opacity: 0.8 } }))
        items.push(woxViewNode("row", { style: { gap: 8 } }, ["minute", "daily", "weekdays", "once"].map(which => woxViewNode("button", { label: t(`cron_preset_${which}`, locale), variant: "outline", onPress: () => { presets(which); session.invalidate() } }))))
        items.push(woxViewNode("divider"))
        items.push(woxViewNode("text", { text: t("cron_custom_heading", locale), style: { fontWeight: "semibold", fontSize: "$fontLg" } }))
        items.push(woxViewNode("text", { text: t(once ? "cron_once_hint" : "cron_recurring_hint", locale), style: { fontSize: "$fontSm", opacity: 0.8 } }))
        const visible: Field[] = once ? ["second", "minute", "hour", "day", "month", "year"] : ["minute", "hour", "day", "month", "weekday"]
        items.push(woxViewNode("row", { style: { gap: 8 } }, visible.map(key => woxViewNode("column", { style: { flex: 1, gap: 6 } }, [
          woxViewNode("text", { text: t(`cron_field_${key}`, locale), style: { fontWeight: "semibold" } }),
          woxViewNode("text-field", { name: key, value: fields[key], revision, maxLines: 1, changeDebounce: 0, onChange: (value: string) => { fields = { ...fields, [key]: value }; error = ""; session.invalidate() }, onSubmit: async (value: string) => { if (typeof value === "string") fields = { ...fields, [key]: value }; await commit() } }, undefined, `cron-${key}`)
        ]))))
        items.push(woxViewNode("text", { text: expression, selectable: true, style: { fontFamily: "monospace", fontSize: "$fontLg" } }, undefined, "cron-expression"))
      } else {
        items.push(woxViewNode("text", { text: t("cron_expression", locale), style: { fontWeight: "semibold" } }))
        items.push(woxViewNode("text-field", { name: "expression", value: raw, autofocus: true, maxLines: 1, changeDebounce: 0, onChange: (value: string) => { raw = value; error = ""; session.invalidate() }, onSubmit: async (value: string) => { if (typeof value === "string") raw = value; await commit() } }, undefined, "cron-input"))
        items.push(woxViewNode("text", { text: t("cron_examples", locale), style: { fontSize: "$fontSm", opacity: 0.8 } }))
      }
      items.push(woxViewNode("divider"))
      if (analysis) items.push(...cronContent(analysis, locale) as unknown as WoxViewElement[])
      else items.push(woxViewNode("text", { text: t("cron_invalid", locale) }))
      if (error) items.push(woxViewNode("text", { text: error }))
      return woxViewNode("form", {
        style: { gap: 0, flex: 1 },
        shortcuts: [{ key: "Enter", onPress: commit }, { key: "Escape", onPress: close }],
        onSubmit: commit
      }, [
        woxViewNode("scroll", { style: { flex: 1 } }, [woxViewNode("column", { style: { padding: 20, gap: 10 } }, items)]),
        woxViewNode("row", { style: { padding: { horizontal: 20, vertical: 12 }, gap: 16, justifyContent: "end", alignItems: "center" } }, [
          woxViewNode("row", { style: { gap: 5, alignItems: "center" } }, [
            woxViewNode("button", { label: t("random_cancel", locale), variant: "text", onPress: close }),
            woxViewNode("text", { text: "Esc", style: { fontSize: "$fontSm", padding: { horizontal: 5, vertical: 2 }, borderRadius: 4, borderWidth: 1, borderColor: colors?.Border || "$accent", color: colors?.SecondaryText || "$text" } }, undefined, "cron-cancel-key")
          ]),
          woxViewNode("row", { style: { gap: 5, alignItems: "center" } }, [
            woxViewNode("submit", { label: t("cron_copy", locale), variant: "text" }),
            woxViewNode("text", { text: "Enter", style: { fontSize: "$fontSm", padding: { horizontal: 5, vertical: 2 }, borderRadius: 4, backgroundColor: colors?.Accent || "$accent", color: colors?.AccentText || "$text" } }, undefined, "cron-submit-key")
          ])
        ])
      ])
    }
  })
  try {
    const result = await api.CreateWindow(ctx, { Window: { Title: t(builder ? "cron_builder" : "cron_analyze", locale), Presentation: "window", Width: 860, Height: 700, MinWidth: 620, MinHeight: 420, Resizable: true }, ...view.asWindow() })
    if (!result.Success || !result.Window) throw new Error("Window unavailable")
    state.window = result.Window
    if (!(await state.window.Show(ctx, { Activate: true })).Success) throw new Error("Window unavailable")
  } catch { await api.Notify(ctx, t("cron_window_error", locale)) }
}
