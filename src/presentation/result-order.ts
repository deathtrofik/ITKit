import type { Context, PublicAPI, Result } from "@wox-launcher/wox-plugin"
import manifest from "../../plugin.json"

export type InterfaceLocale = "ru" | "en"

export async function getInterfaceLocale(api: PublicAPI, ctx: Context): Promise<InterfaceLocale> {
  try { return await api.GetTranslation(ctx, "ui_sort_locale") === "ru" ? "ru" : "en" } catch { return "en" }
}

export function localized(text: string | undefined, locale: InterfaceLocale): string {
  if (!text) return ""
  if (!text.startsWith("i18n:")) return text
  const translations: Record<string, string> = manifest.I18n[locale === "ru" ? "ru_RU" : "en_US"]
  return translations[text.slice(5)] ?? text.slice(5)
}

export function sortResults(results: Result[], locale: InterfaceLocale): Result[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
  const first = ["i18n:random_locale", "i18n:random_create"]
  const priority = (item: Result) => { const index = first.indexOf(item.Title); return index < 0 ? first.length : index }
  const sorted = [...results].sort((a, b) => priority(a) - priority(b) || collator.compare(localized(a.Title, locale), localized(b.Title, locale)) ||
    collator.compare(localized(a.SubTitle, locale), localized(b.SubTitle, locale)) ||
    collator.compare(a.IdentityKey || "", b.IdentityKey || ""))
  // Wox sorts equal scores by title length; distinct scores retain the locale-aware order.
  return sorted.map((result, index) => ({
    ...result, Group: undefined, GroupScore: undefined, Score: sorted.length - index,
    Tails: result.Tails?.map(tail => tail.Text?.startsWith("i18n:") ? { ...tail, Text: localized(tail.Text, locale) } : tail)
  }))
}
