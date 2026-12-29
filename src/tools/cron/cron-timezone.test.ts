import type { Context, PublicAPI } from "@wox-launcher/wox-plugin"
import { CronTimezone, systemTimezone, timezoneOptions } from "./cron-timezone"

test("persists a selected timezone and can return to the system timezone", async () => {
  let saved = "America/New_York"
  const api = {
    GetSetting: jest.fn(async () => saved),
    OnSettingChanged: jest.fn(),
    SetSetting: jest.fn(async (_ctx, option: { Value: string }) => { saved = option.Value; return { Success: true } })
  }
  const timezone = new CronTimezone()
  await timezone.init(api as unknown as PublicAPI, {} as Context)
  expect(timezone.current).toBe("America/New_York")
  await timezone.set(api as unknown as PublicAPI, {} as Context, "UTC")
  expect(timezone.current).toBe("UTC")
  const reloaded = new CronTimezone()
  await reloaded.init(api as unknown as PublicAPI, {} as Context)
  expect(reloaded.current).toBe("UTC")
  await reloaded.set(api as unknown as PublicAPI, {} as Context, "")
  expect(reloaded.current).toBe(systemTimezone())
  await expect(reloaded.set(api as unknown as PublicAPI, {} as Context, "Invalid/Zone")).rejects.toThrow()
  expect(timezoneOptions()).toContain("America/New_York")
})
