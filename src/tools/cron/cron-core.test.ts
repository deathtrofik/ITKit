import { analyzeCron } from "./cron-core"

test("describes a weekday schedule and returns five local runs", () => {
  const result = analyzeCron("0 9 * * 1-5", "ru", new Date(2026, 11, 26, 10))
  expect(result.description).toBe("По будням в 09:00")
  expect(result.fields.map(field => field.value)).toEqual(["0", "9", "*", "*", "1-5"])
  expect(result.next).toHaveLength(5)
  expect(result.next[0].getDay()).toBe(1)
  expect(result.next[0].getHours()).toBe(9)
  expect(result.timezone).toBeTruthy()
})
test("uses cron OR semantics when both day fields are restricted", () => {
  const result = analyzeCron("0 9 1 * 1", "en", new Date(2027, 0, 2))
  expect(result.description).toBe("At 09:00 on day 1 of each month or every Monday")
  expect(result.next[0].getDate()).toBe(4)
})
test("supports a single fixed Quartz date, including an expired date", () => {
  const expr = "0 30 9 15 6 ? 2027"
  const future = analyzeCron(expr, "en", new Date(2027, 0, 1))
  expect(future.oneTime).toBe(true)
  expect(future.next).toHaveLength(1)
  expect(future.next[0]).toEqual(new Date(2027, 5, 15, 9, 30))
  expect(analyzeCron(expr, "ru", new Date(2028, 0, 1)).next).toEqual([])
  expect(analyzeCron("0 0 9 31 12 ? 2026", "ru", new Date(2026, 0, 1), "UTC").description).toBe("Один раз — 31 декабря 2026 г. в 09:00")
})
test("uses the selected timezone for recurring and one-time schedules", () => {
  const now = new Date("2027-03-13T15:00:00Z")
  expect(analyzeCron("0 9 * * *", "en", now, "America/New_York").next[0].toISOString()).toBe("2027-03-14T13:00:00.000Z")
  expect(analyzeCron("0 9 * * *", "en", now, "UTC").next[0].toISOString()).toBe("2027-03-14T09:00:00.000Z")
  expect(analyzeCron("0 30 9 15 6 ? 2027", "en", now, "America/New_York").next[0].toISOString()).toBe("2027-06-15T13:30:00.000Z")
  expect(() => analyzeCron("0 30 2 14 3 ? 2027", "en", now, "America/New_York")).toThrow()
  expect(() => analyzeCron("0 30 1 7 11 ? 2027", "en", now, "America/New_York")).toThrow()
  expect(() => analyzeCron("0 9 * * *", "en", now, "Invalid/Zone")).toThrow()
})
test("describes common schedules naturally in both languages", () => {
  const now = new Date("2026-01-01T00:00:00Z")
  expect(analyzeCron("0 9 * * 1-5", "ru", now, "UTC").description).toBe("По будням в 09:00")
  expect(analyzeCron("0 9 * * 1-5", "en", now, "UTC").description).toBe("On weekdays at 09:00")
  expect(analyzeCron("0 9 31 12 *", "ru", now, "UTC").description).toBe("Каждый год 31 декабря в 09:00")
  expect(analyzeCron("0 9 * * 1", "ru", now, "UTC").description).toBe("По понедельникам в 09:00")
  expect(analyzeCron("0 9 1 * 1-5", "ru", now, "UTC").description).toBe("В 09:00 1-го числа каждого месяца или по будням")
  expect(analyzeCron("0 9 31 12 *", "en", now, "UTC").description).toBe("Every year on December 31 at 09:00")
  expect(analyzeCron("0 0 9 31 12 ? 2026", "en", now, "UTC").description).toBe("Once — December 31, 2026 at 09:00")
  expect(analyzeCron("*/5 * * * *", "en", now, "UTC").description).toBe("Every 5 minutes")
})
test("handles leap years, steps and macros", () => {
  expect(analyzeCron("0 0 29 2 *", "en", new Date(2025, 0, 1)).next[0].getFullYear()).toBe(2028)
  expect(analyzeCron("*/15 * * * *", "en", new Date(2027, 0, 1, 0, 1)).next[0].getMinutes()).toBe(15)
  expect(analyzeCron("@daily", "en", new Date(2027, 0, 1)).fields.map(field => field.value)).toEqual(["0", "0", "*", "*", "*"])
})
test("rejects invalid and unsupported dialects instead of guessing", () => {
  for (const expression of ["hello world", "60 0 * * *", "0 0 31 2 *", "0 0 1 1 * 2027", "0 0 9 30 2 ? 2027", "0 0 9 1 1 ? *", "0 0 9 1 1 * 2027", "0 0 9 1 1 ? 2100", "H * * * *", "0 0 L * *"]) expect(() => analyzeCron(expression, "en")).toThrow()
})
test("handles DST in the local zone when tested with New York time", () => {
  if (Intl.DateTimeFormat().resolvedOptions().timeZone !== "America/New_York") return
  const result = analyzeCron("0 9 * * *", "en", new Date("2027-03-13T15:00:00Z"))
  expect(result.next[0].toISOString()).toBe("2027-03-14T13:00:00.000Z")
  expect(() => analyzeCron("0 30 2 14 3 ? 2027", "en")).toThrow()
  expect(() => analyzeCron("0 30 1 7 11 ? 2027", "en")).toThrow()
})
