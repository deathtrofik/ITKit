import type { Result } from "@wox-launcher/wox-plugin"
import { localized, sortResults } from "./result-order"

test.each(["ru", "en"] as const)("catalog actions stay first while other results follow %s collation", locale => {
  const titles = ["i18n:random_category_person", "i18n:random_create", "i18n:random_category_food", "i18n:random_locale", "i18n:random_category_book"]
  const results = titles.map(Title => ({ Title })) as Result[]
  const ordered = sortResults(results, locale)
  expect(ordered.slice(0, 2).map(item => item.Title)).toEqual(["i18n:random_locale", "i18n:random_create"])
  const actual = ordered.slice(2).map(item => localized(item.Title, locale))
  expect(actual).toEqual([...actual].sort(new Intl.Collator(locale, { sensitivity: "base", numeric: true }).compare))
  expect(ordered.map(item => item.Score)).toEqual([5, 4, 3, 2, 1])
})
