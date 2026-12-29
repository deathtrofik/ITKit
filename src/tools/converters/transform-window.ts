import type { Context, PluginWindow, PublicAPI } from "@wox-launcher/wox-plugin"
import { createWoxView, woxViewNode } from "@wox-launcher/wox-plugin"
import { transform, Transform } from "./transforms"

export async function openTransformWindow(api: PublicAPI, ctx: Context, tool: Transform, initial: string): Promise<void> {
  const [title, hint, inputLabel, submitLabel, invalidMessage, failureMessage, copiedMessage] = await Promise.all([tool.title, "transform_window_hint", "transform_input", "transform_copy", "transform_invalid", "json_window_failure", "copied"].map(key => api.GetTranslation(ctx, key)))
  const inputType = tool.input === "text" ? await api.GetTranslation(ctx, "transform_input_text") : tool.input
  let draft = initial, error = ""
  const state: { window?: PluginWindow } = {}
  const view = createWoxView({
    onError: () => { void api.Notify(ctx, failureMessage) },
    render: session => woxViewNode("form", {
      style: { padding: 20, gap: 12, flex: 1 },
      onSubmit: async (values: unknown) => {
        if (values && typeof values === "object" && "input" in values && typeof values.input === "string") draft = values.input
        let output: string
        try { output = await transform(tool, draft) } catch { error = invalidMessage; session.invalidate(); return }
        try { await api.Copy(ctx, { type: "text", text: output }); await state.window?.Close(ctx, {}); await api.Notify(ctx, copiedMessage) }
        catch { error = failureMessage; session.invalidate() }
      }
    }, [
      woxViewNode("text", { text: `${hint} (${inputType})` }),
      woxViewNode("text-field", { name: "input", label: inputLabel, value: draft, autofocus: true, maxLines: 24, style: { flex: 1, minHeight: 300, fontFamily: "monospace" }, onChange: (value: string) => { draft = value } }, undefined, "transform-input"),
      woxViewNode("text", { text: error }, undefined, "transform-error"),
      woxViewNode("submit", { label: submitLabel, variant: "primary" })
    ])
  })
  try {
    const result = await api.CreateWindow(ctx, { Window: { Title: title, Presentation: "window", Width: 800, Height: 620, MinWidth: 480, MinHeight: 400, Resizable: true }, ...view.asWindow() })
    if (!result.Success || !result.Window) throw new Error("Window unavailable")
    state.window = result.Window
    if (!(await state.window.Show(ctx, { Activate: true })).Success) throw new Error("Window unavailable")
  } catch { await api.Notify(ctx, failureMessage) }
}
