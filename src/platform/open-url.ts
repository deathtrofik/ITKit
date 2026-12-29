import { execFile } from "node:child_process"

export function isWebUrl(value: string): boolean {
  try { const url = new URL(value); return url.protocol === "http:" || url.protocol === "https:" } catch { return false }
}
export function openUrl(value: string): Promise<void> {
  if (!isWebUrl(value)) return Promise.reject(new Error("Unsupported URL"))
  const command = process.platform === "win32" ? "rundll32.exe" : process.platform === "darwin" ? "open" : "xdg-open"
  const args = process.platform === "win32" ? ["url.dll,FileProtocolHandler", value] : [value]
  return new Promise((resolve, reject) => execFile(command, args, { timeout: 5000, windowsHide: true }, error => error ? reject(error) : resolve()))
}
