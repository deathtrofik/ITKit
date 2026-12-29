import { execFile } from "node:child_process"
import { isWebUrl, openUrl } from "./open-url"

jest.mock("node:child_process", () => ({ execFile: jest.fn((_command, _args, _options, callback) => callback(null)) }))
test("opens only HTTP(S) links without invoking a shell", async () => {
  expect(isWebUrl("https://example.com/a?x=1&y=2")).toBe(true)
  expect(isWebUrl("javascript:alert(1)")).toBe(false)
  expect(isWebUrl("file:///tmp/test")).toBe(false)
  await expect(openUrl("https://example.com/a?x=1&y=2")).resolves.toBeUndefined()
  const call = jest.mocked(execFile).mock.calls[0]
  expect(call[1]).toContain("https://example.com/a?x=1&y=2")
  expect(call[2]).toMatchObject({ timeout: 5000, windowsHide: true })
  await expect(openUrl("javascript:alert(1)")).rejects.toThrow()
  expect(execFile).toHaveBeenCalledTimes(1)
})
