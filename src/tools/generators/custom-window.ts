import type { Context, PluginWindow, PublicAPI } from "@wox-launcher/wox-plugin"
import { createWoxView, woxViewNode } from "@wox-launcher/wox-plugin"
import { randomUUID } from "node:crypto"
import { CustomGenerator, LocaleDataUnavailableError, renderTemplate } from "./random-core"

export async function openCustomWindow(api: PublicAPI, ctx: Context, locale: string, initial: CustomGenerator | undefined, save: (item: CustomGenerator) => Promise<void>): Promise<void> {
  const keys = ["random_custom_title", "random_custom_name", "random_custom_template", "random_editor_intro", "random_save", "random_invalid_template", "random_name_required", "random_save_error", "random_saved", "random_name_hint", "random_template_hint", "random_preview_heading", "random_preview_empty", "random_cancel", "random_template_locale_error"]
  const [title, nameLabel, templateLabel, intro, saveLabel, invalidMessage, nameMessage, errorMessage, savedMessage, nameHint, templateHint, previewHeading, previewEmpty, cancelLabel, localeMessage] = await Promise.all(keys.map(key => api.GetTranslation(ctx, key)))
  let name = initial?.name || "", template = initial?.template || "", preview = "", error = ""
  const state: { window?: PluginWindow } = {}
  const updatePreview = () => {
    preview = ""; error = ""
    if (!template.trim()) return
    try { preview = renderTemplate(locale, template) }
    catch (reason) { error = reason instanceof LocaleDataUnavailableError ? localeMessage : invalidMessage }
  }
  updatePreview()
  const view = createWoxView({
    onError: () => { void api.Notify(ctx, errorMessage) },
    render: session => woxViewNode("form", {
      style: { gap: 0, flex: 1 },
      onSubmit: async (values: unknown) => {
        if (values && typeof values === "object") {
          if ("name" in values && typeof values.name === "string") name = values.name
          if ("template" in values && typeof values.template === "string") template = values.template
        }
        if (!name.trim()) { error = nameMessage; session.invalidate(); return }
        try { renderTemplate(locale, template) } catch (reason) { error = reason instanceof LocaleDataUnavailableError ? localeMessage : invalidMessage; session.invalidate(); return }
        try {
          await save({ id: initial?.id || randomUUID(), name: name.trim(), template })
          await state.window?.Close(ctx, {})
          await api.Notify(ctx, savedMessage)
        } catch { error = errorMessage; session.invalidate() }
      }
    }, [
      woxViewNode("scroll", { style: { flex: 1 } }, [woxViewNode("column", { style: { padding: 20, gap: 8 } }, [
        woxViewNode("text", { text: title, style: { fontSize: "$fontTitle", fontWeight: "semibold" } }),
        woxViewNode("text", { text: intro, style: { opacity: 0.8 } }),
        woxViewNode("divider"),
        woxViewNode("text", { text: nameLabel, style: { fontWeight: "semibold" } }),
        woxViewNode("text-field", { name: "name", label: nameLabel, value: name, maxLines: 1, autofocus: true, onChange: (value: string) => { name = value } }, undefined, "custom-name"),
        woxViewNode("text", { text: nameHint, style: { fontSize: "$fontSm", opacity: 0.65 } }),
        woxViewNode("text", { text: templateLabel, style: { fontWeight: "semibold" } }),
        woxViewNode("text-field", { name: "template", label: templateLabel, value: template, maxLines: 6, changeDebounce: 250, style: { minHeight: 100, fontFamily: "monospace" }, onChange: (value: string) => { template = value; updatePreview(); session.invalidate() } }, undefined, "custom-template"),
        woxViewNode("text", { text: templateHint, style: { fontSize: "$fontSm", opacity: 0.65 } }),
        woxViewNode("divider"),
        woxViewNode("text", { text: previewHeading, style: { fontWeight: "semibold" } }),
        woxViewNode("text", { text: preview || (error ? "" : previewEmpty), style: { fontFamily: preview ? "monospace" : "ui", opacity: preview ? 1 : 0.65 } }, undefined, "custom-preview"),
        woxViewNode("text", { text: error }, undefined, "custom-error")
      ])]),
      woxViewNode("row", { style: { padding: { horizontal: 20, vertical: 12 }, gap: 10, justifyContent: "end" } }, [
        woxViewNode("button", { label: cancelLabel, variant: "secondary", onPress: async () => { await state.window?.Close(ctx, {}) } }),
        woxViewNode("submit", { label: saveLabel, variant: "primary" })
      ])
    ])
  })
  try {
    const result = await api.CreateWindow(ctx, { Window: { Title: title, Presentation: "window", Width: 820, Height: 600, MinWidth: 480, MinHeight: 400, Resizable: true }, ...view.asWindow() })
    if (!result.Success || !result.Window) throw new Error("Window unavailable")
    state.window = result.Window
    if (!(await state.window.Show(ctx, { Activate: true })).Success) throw new Error("Window unavailable")
  } catch { await api.Notify(ctx, errorMessage) }
}
