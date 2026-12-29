import { uuid } from "./uuid"

test.each([4, 7] as const)("generates valid UUID v%i with the RFC variant", version => {
  const value = uuid(version)
  expect(value).toMatch(new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-${version}[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`))
  expect(uuid(version)).not.toBe(value)
})
test("UUID v7 contains the current Unix time in milliseconds", () => {
  const before = Date.now(), value = uuid(7), after = Date.now()
  const time = parseInt(value.replace(/-/g, "").slice(0, 12), 16)
  expect(time).toBeGreaterThanOrEqual(before)
  expect(time).toBeLessThanOrEqual(after)
})
