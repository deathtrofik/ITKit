import type { Context, PublicAPI } from "@wox-launcher/wox-plugin"

export const systemTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
export function validTimezone(zone: string): boolean {
  try { new Intl.DateTimeFormat("en", { timeZone: zone }).format(0); return true } catch { return false }
}
export function timezoneOptions(): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
  const all = intl.supportedValuesOf?.("timeZone") || []
  return [...new Set(["UTC", systemTimezone(), ...all])].sort((a, b) => a.localeCompare(b, "en"))
}
export class CronTimezone {
  private preference = ""
  get selected(): string { return this.preference }
  get current(): string { return this.preference || systemTimezone() }
  async init(api: PublicAPI, ctx: Context): Promise<void> {
    try { const saved = await api.GetSetting(ctx, "cron_timezone"); if (saved && validTimezone(saved)) this.preference = saved } catch { /* use the system zone */ }
    await api.OnSettingChanged(ctx, (_ctx, key, value) => { if (key === "cron_timezone") this.preference = value && validTimezone(value) ? value : "" })
  }
  async set(api: PublicAPI, ctx: Context, value: string): Promise<void> {
    if (value && !validTimezone(value)) throw new Error("Invalid timezone")
    const result = await api.SetSetting(ctx, { Key: "cron_timezone", Value: value })
    if (!result.Success) throw new Error("Could not save timezone")
    this.preference = value
  }
}
