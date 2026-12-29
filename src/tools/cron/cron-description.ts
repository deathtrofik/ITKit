import cronstrue from "cronstrue/i18n"
import type { InterfaceLocale } from "../../presentation/result-order"

function clock(hour: number, minute: number, second = 0): string {
  return [hour, minute, ...(second ? [second] : [])].map(part => String(part).padStart(2, "0")).join(":")
}
export function describeOnce(year: number, month: number, day: number, hour: number, minute: number, second: number, locale: InterfaceLocale): string {
  const date = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day)))
  return locale === "ru" ? `Один раз — ${date} в ${clock(hour, minute, second)}` : `Once — ${date} at ${clock(hour, minute, second)}`
}
const ruWeekdays = ["воскресеньям", "понедельникам", "вторникам", "средам", "четвергам", "пятницам", "субботам"]
const enWeekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const weekdayNames: Record<string, number> = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 }
export function describeRecurring(parts: string[], locale: InterfaceLocale): string {
  const [minute, hour, day, month, weekday] = parts
  const opts = { locale, use24HourTimeFormat: true, throwExceptionOnParseError: true }
  const describe = (source: string) => cronstrue.toString(source, opts)
  if (day !== "*" && weekday !== "*") {
    const week = weekday.toUpperCase()
    const index = /^\d$/.test(week) ? Number(week) % 7 : weekdayNames[week]
    if (/^\d+$/.test(hour) && /^\d+$/.test(minute) && /^\d+$/.test(day) && month === "*" && (index !== undefined || ["1-5", "MON-FRI"].includes(week))) {
      const time = clock(Number(hour), Number(minute))
      const dayName = index === undefined ? (locale === "ru" ? "по будням" : "on weekdays") : (locale === "ru" ? `по ${ruWeekdays[index]}` : `every ${enWeekdays[index]}`)
      return locale === "ru" ? `В ${time} ${Number(day)}-го числа каждого месяца или ${dayName}` : `At ${time} on day ${Number(day)} of each month or ${dayName}`
    }
    return `${describe(`${minute} ${hour} ${day} ${month} *`)} ${locale === "ru" ? "ИЛИ" : "OR"} ${describe(`${minute} ${hour} * ${month} ${weekday}`)}`
  }
  if (/^\d+$/.test(hour) && /^\d+$/.test(minute)) {
    const time = clock(Number(hour), Number(minute))
    const inTime = locale === "ru" ? `в ${time}` : `at ${time}`
    const week = weekday.toUpperCase()
    if (day === "*" && month === "*" && week === "*") return locale === "ru" ? `Каждый день ${inTime}` : `Every day ${inTime}`
    if (day === "*" && month === "*" && ["1-5", "MON-FRI"].includes(week)) return locale === "ru" ? `По будням ${inTime}` : `On weekdays ${inTime}`
    if (day === "*" && month === "*" && ["0,6", "6,0", "6,7", "7,6", "SAT,SUN", "SUN,SAT"].includes(week)) return locale === "ru" ? `По выходным ${inTime}` : `On weekends ${inTime}`
    if (day === "*" && month === "*") {
      const dayIndex = /^\d$/.test(week) ? Number(week) % 7 : weekdayNames[week]
      if (dayIndex !== undefined && dayIndex >= 0 && dayIndex <= 6) return locale === "ru" ? `По ${ruWeekdays[dayIndex]} ${inTime}` : `Every ${enWeekdays[dayIndex]} ${inTime}`
    }
    if (/^\d+$/.test(day) && week === "*" && month === "*") return locale === "ru" ? `Каждый месяц, ${Number(day)}-го числа ${inTime}` : `On day ${Number(day)} of every month ${inTime}`
    if (/^\d+$/.test(day) && /^\d+$/.test(month) && week === "*") {
      const date = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, Number(month) - 1, Number(day))))
      return locale === "ru" ? `Каждый год ${date} ${inTime}` : `Every year on ${date} ${inTime}`
    }
  }
  return describe(parts.join(" "))
}
