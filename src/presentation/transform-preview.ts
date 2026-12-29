import type { WoxPreview, WoxViewNode, WoxViewTree } from "@wox-launcher/wox-plugin"
import { InterfaceLocale, localized } from "./result-order"
import { Transform } from "../tools/converters/transforms"

const labels = (key: string, locale: InterfaceLocale) => localized(`i18n:${key}`, locale)
const languages: Record<string, string> = {
  json: "json", yaml: "yaml", html: "html", css: "css", javascript: "javascript", typescript: "typescript", markdown: "markdown",
  "json-yaml": "yaml", "yaml-json": "json", "jwt-decode": "json"
}

export function transformPreview(tool: Transform, content: string, locale: InterfaceLocale, options: { error?: boolean, unchanged?: boolean, scalar?: boolean, truncated?: boolean } = {}): WoxPreview {
  const language = options.error ? undefined : languages[tool.id]
  const children: WoxViewNode[] = [
    { type: "text", props: { text: `${labels(options.error ? "preview_input_heading" : "preview_result_heading", locale)}${language ? ` · ${language.toUpperCase()}` : ""}`, style: { fontWeight: "semibold", fontSize: "$fontLg" } } },
    { type: "divider" }
  ]
  if (options.unchanged) children.push({ type: "text", props: { text: labels("preview_unchanged", locale), style: { fontSize: "$fontSm", opacity: 0.8 } } })
  if (options.scalar) children.push({ type: "text", props: { text: labels("preview_yaml_scalar", locale), style: { fontSize: "$fontSm", opacity: 0.8 } } })
  if (language) children.push({ type: "code", props: { code: content, language, style: { fontFamily: "monospace" } } })
  else children.push({ type: "text", props: { text: content, selectable: true, style: { fontFamily: options.error ? "ui" : "monospace" } } })
  if (options.truncated) children.push({ type: "text", props: { text: labels("preview_truncated", locale), style: { fontSize: "$fontSm", opacity: 0.8 } } })
  const tree: WoxViewTree = { version: 1, root: { type: "scroll", props: { style: { flex: 1 } }, children: [{ type: "column", props: { style: { padding: 16, gap: 12 } }, children }] } }
  return { PreviewType: "woxview", PreviewData: JSON.stringify(tree) }
}
