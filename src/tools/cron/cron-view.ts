import type { WoxPreview, WoxViewNode, WoxViewTree } from "@wox-launcher/wox-plugin"
import { localized, InterfaceLocale } from "../../presentation/result-order"
import type { CronAnalysis } from "./cron-core"

export const t = (key: string, locale: InterfaceLocale) => localized(`i18n:${key}`, locale)
export function cronContent(analysis: CronAnalysis, locale: InterfaceLocale): WoxViewNode[] {
  const dateFormat = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: analysis.timezone, timeZoneName: "short" })
  return [
    { type: "text", props: { text: analysis.description, style: { fontWeight: "semibold", fontSize: "$fontLg" } } },
    { type: "text", props: { text: `${t("cron_timezone", locale)}: ${analysis.timezone}`, style: { fontSize: "$fontSm", opacity: 0.8 } } },
    { type: "text", props: { text: t("cron_fields", locale), style: { fontWeight: "semibold" } } },
    { type: "table", props: { columns: [{ key: "field", label: t("cron_column_field", locale) }, { key: "value", label: t("cron_column_value", locale) }], rows: analysis.fields.map(field => ({ key: field.key, cells: [t(`cron_field_${field.key}`, locale), field.value] })) } },
    { type: "text", props: { text: t("cron_next", locale), style: { fontWeight: "semibold" } } },
    ...analysis.next.length ? analysis.next.map((date, index): WoxViewNode => ({ type: "text", key: `next-${index}`, props: { text: dateFormat.format(date), style: { fontFamily: "monospace" } } })) : [{ type: "text" as const, props: { text: t("cron_no_next", locale) } }]
  ]
}
export function cronPreview(analysis: CronAnalysis | null, locale: InterfaceLocale): WoxPreview {
  const children: WoxViewNode[] = analysis ? cronContent(analysis, locale) : [
    { type: "text", props: { text: t("cron_preview_invalid", locale) } },
    { type: "text", props: { text: t("cron_examples", locale), style: { opacity: 0.8 } } }
  ]
  const tree: WoxViewTree = { version: 1, root: { type: "scroll", props: { style: { flex: 1 } }, children: [{ type: "column", props: { style: { padding: 16, gap: 10 } }, children }] } }
  return { PreviewType: "woxview", PreviewData: JSON.stringify(tree) }
}
