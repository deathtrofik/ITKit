import { execFile } from "node:child_process"

function run(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => execFile(command, args, { encoding: "utf8", timeout: 1000, maxBuffer: 1024 * 1024, windowsHide: true }, (error, stdout) => error ? reject(error) : resolve(stdout)))
}

export async function readClipboard(): Promise<string | null> {
  const choices: [string, string[]][] = process.platform === "win32"
    ? [["powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-Clipboard -Raw -TextFormatType UnicodeText"]]]
    : process.platform === "darwin" ? [["pbpaste", []]]
      : process.env.WAYLAND_DISPLAY ? [["wl-paste", ["--no-newline"]], ["xclip", ["-selection", "clipboard", "-o"]], ["xsel", ["--clipboard", "--output"]]]
        : [["xclip", ["-selection", "clipboard", "-o"]], ["xsel", ["--clipboard", "--output"]], ["wl-paste", ["--no-newline"]]]
  for (const [command, args] of choices) { try { return await run(command, args) } catch { /* try next backend */ } }
  return null
}
