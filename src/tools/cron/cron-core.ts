import { CronExpressionParser } from "cron-parser"
import type { InterfaceLocale } from "../../presentation/result-order"
import { describeOnce, describeRecurring } from "./cron-description"
import { systemTimezone, validTimezone } from "./cron-timezone"

// luxon is a runtime dependency; this is the small API surface needed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DateTime } = require("luxon") as { DateTime: { fromObject: (values: Record<string, number>, options: { zone: string }) => { isValid: boolean, year: number, month: number, day: number, hour: number, minute: number, second: number, getPossibleOffsets: () => unknown[], toJSDate: () => Date } } }

export type CronField = { key: string, value: string }
export type CronAnalysis = { expression: string, fields: CronField[], description: string, next: Date[], timezone: string, oneTime: boolean }
const macros: Record<string, string> = { "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *", "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *" }
const keys = ["minute", "hour", "day", "month", "weekday"]
const onceKeys = ["second", "minute", "hour", "day", "month", "weekday", "year"]

export function analyzeCron(input: string, locale: InterfaceLocale, now = new Date(), timezone = systemTimezone()): CronAnalysis {
  const expression = input.trim().replace(/\s+/g, " ")
  if (!expression || expression.length > 120 || !Number.isFinite(now.getTime()) || !validTimezone(timezone)) throw new Error("Invalid cron or timezone")
  const expanded = macros[expression.toLowerCase()] || expression
  const parts = expanded.split(" ")
  if (parts.length === 7) {
    const [sec, min, hour, day, month, weekday, year] = parts
    if (![sec, min, hour, day, month, year].every(value => /^\d+$/.test(value)) || weekday !== "?") throw new Error("Unsupported Quartz expression")
    const [s, m, h, d, mo, y] = [sec, min, hour, day, month, year].map(Number)
    if (y < 1970 || y > 2099 || mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || m > 59 || s > 59) throw new Error("Invalid date")
    const wall = DateTime.fromObject({ year: y, month: mo, day: d, hour: h, minute: m, second: s }, { zone: timezone })
    if (!wall.isValid || wall.year !== y || wall.month !== mo || wall.day !== d || wall.hour !== h || wall.minute !== m || wall.second !== s) throw new Error("Invalid or nonexistent local time")
    if (wall.getPossibleOffsets().length !== 1) throw new Error("Ambiguous local time")
    const date = wall.toJSDate()
    const description = describeOnce(y, mo, d, h, m, s, locale)
    return { expression, fields: parts.map((value, i) => ({ key: onceKeys[i], value })), description, next: date > now ? [date] : [], timezone, oneTime: true }
  }
  if (parts.length !== 5 || parts.some(part => !/^[a-z0-9*,/-]+$/i.test(part)) || parts.some(part => /(?:^|[^a-z])[hlw](?:$|[^a-z])/i.test(part))) throw new Error("Unsupported cron expression")
  const schedule = CronExpressionParser.parse(expanded, { currentDate: now, tz: timezone })
  const description = describeRecurring(parts, locale)
  const next = schedule.take(5).map(value => value.toDate())
  return { expression, fields: parts.map((value, i) => ({ key: keys[i], value })), description, next, timezone, oneTime: false }
}
