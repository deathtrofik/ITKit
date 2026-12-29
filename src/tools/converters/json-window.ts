import type { Context, PluginWindow, PublicAPI } from "@wox-launcher/wox-plugin"
import { createWoxView, woxViewNode } from "@wox-launcher/wox-plugin"
import { formatJson } from "./json"

export async function openJsonWindow(api: PublicAPI, ctx: Context, initialValue: string): Promise<void> {
  const keys = ["json_window_title", "json_window_hint", "json_input", "format_copy", "json_window_invalid", "json_window_failure", "copied"] as const
  const translated = await Promise.all(keys.map(key => api.GetTranslation(ctx, key)))
  const [title, hint, inputLabel, submitLabel, invalidMessage, failureMessage, copiedMessage] = translated
  let draft = initialValue
  let error = ""
  const state: { window?: PluginWindow } = {}
  const view = createWoxView({
    onError: () => { void api.Notify(ctx, failureMessage) },
    render: session => woxViewNode("form", {
      style: { padding: 20, gap: 12, flex: 1 },
      onSubmit: async (values: unknown) => {
        if (values && typeof values === "object" && "json" in values && typeof values.json === "string") draft = values.json
        let formatted: string
        try { formatted = formatJson(draft) }
        catch { error = invalidMessage; session.invalidate(); return }
        try {
          await api.Copy(ctx, { type: "text", text: formatted })
          await state.window?.Close(ctx, {})
          await api.Notify(ctx, copiedMessage)
        } catch { error = failureMessage; session.invalidate() }
      }
    }, [
      woxViewNode("text", { text: hint }),
      woxViewNode("text-field", { name: "json", label: inputLabel, value: draft, autofocus: true, maxLines: 24, style: { flex: 1, minHeight: 300, fontFamily: "monospace" }, onChange: (value: string) => { draft = value } }, undefined, "json-input"),
      woxViewNode("text", { text: error }, undefined, "json-error"),
      woxViewNode("submit", { label: submitLabel, variant: "primary" })
    ])
  })
  try {
    const result = await api.CreateWindow(ctx, { Window: { Title: title, Presentation: "window", Width: 800, Height: 620, MinWidth: 480, MinHeight: 400, Resizable: true }, ...view.asWindow() })
    if (!result.Success || !result.Window) { await api.Notify(ctx, failureMessage); return }
    state.window = result.Window
    const shown = await state.window.Show(ctx, { Activate: true })
    if (!shown.Success) await api.Notify(ctx, failureMessage)
  } catch { await api.Notify(ctx, failureMessage) }
}
