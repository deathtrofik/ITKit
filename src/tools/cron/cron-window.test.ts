import type { Context, PublicAPI } from "@wox-launcher/wox-plugin"
import { openCronWindow } from "./cron-window"

type Node = { type: string, key?: string, props: Record<string, unknown>, children?: Node[] }
const flatten = (node: Node): Node[] => [node, ...(node.children || []).flatMap(flatten)]
let mockRoot: Node
jest.mock("@wox-launcher/wox-plugin", () => ({
  woxViewNode: (type: string, props: object, children?: Node[], key?: string) => ({ type, props, children, key }),
  createWoxView: ({ render }: { render: (session: object) => Node }) => ({
    asWindow: () => { const session = { invalidate: () => { mockRoot = render(session) } }; mockRoot = render(session); return { Content: { Type: "woxview", Data: "test" } } }
  })
}))
const fixture = () => {
  const close = jest.fn().mockResolvedValue({ Success: true })
  const api = { GetThemeColors: jest.fn().mockResolvedValue({ Accent: "#fade80", AccentText: "#000000", Border: "#345678", SecondaryText: "#ddeeff" }), CreateWindow: jest.fn().mockResolvedValue({ Success: true, Window: { Show: jest.fn().mockResolvedValue({ Success: true }), Close: close } }), Copy: jest.fn(), Notify: jest.fn() }
  return { api, close }
}
test("builder generates a single fixed Quartz expression and validates before copying", async () => {
  const { api, close } = fixture()
  await openCronWindow(api as unknown as PublicAPI, {} as Context, "en", "", true)
  const button = flatten(mockRoot).find(node => node.type === "button" && node.props.label === "Once")!
  ;(button.props.onPress as () => void)()
  expect(flatten(mockRoot).find(node => node.key === "cron-year")).toBeDefined()
  const submit = mockRoot.props.onSubmit as (values: object) => Promise<void>
  await submit({ minute: "99", hour: "9", day: "15", month: "6", year: "2027" })
  expect(api.Copy).not.toHaveBeenCalled()
  await submit({ minute: "30", hour: "9", day: "15", month: "6", year: "2027" })
  expect(api.Copy).toHaveBeenCalledWith(expect.anything(), { type: "text", text: "0 30 9 15 6 ? 2027" })
  expect(close).toHaveBeenCalled()
})
test("manual entry preserves input and refuses invalid expressions", async () => {
  const { api } = fixture()
  await openCronWindow(api as unknown as PublicAPI, {} as Context, "ru", "not cron", false)
  expect(flatten(mockRoot).find(node => node.key === "cron-input")?.props.value).toBe("not cron")
  const submit = mockRoot.props.onSubmit as (values: object) => Promise<void>
  await submit({ expression: "99 * * * *" })
  expect(api.Copy).not.toHaveBeenCalled()
  await submit({ expression: "0 9 * * 1-5" })
  expect(api.Copy).toHaveBeenCalledWith(expect.anything(), { type: "text", text: "0 9 * * 1-5" })
})
test("builder preserves seconds of an existing one-time expression", async () => {
  const { api } = fixture()
  await openCronWindow(api as unknown as PublicAPI, {} as Context, "en", "15 30 9 15 6 ? 2027", true)
  expect(flatten(mockRoot).find(node => node.key === "cron-second")?.props.value).toBe("15")
  const submit = mockRoot.props.onSubmit as (values: object) => Promise<void>
  await submit({ second: "15", minute: "30", hour: "9", day: "15", month: "6", year: "2027" })
  expect(api.Copy).toHaveBeenCalledWith(expect.anything(), { type: "text", text: "15 30 9 15 6 ? 2027" })
})
test("shows and handles Enter and Escape shortcuts", async () => {
  const { api, close } = fixture()
  await openCronWindow(api as unknown as PublicAPI, {} as Context, "en", "0 9 * * 1-5", false)
  const buttons = flatten(mockRoot)
  expect(buttons.find(node => node.key === "cron-submit-key")?.props).toMatchObject({ text: "Enter", style: expect.objectContaining({ backgroundColor: "#fade80", color: "#000000" }) })
  expect(buttons.find(node => node.key === "cron-cancel-key")?.props).toMatchObject({ text: "Esc", style: expect.objectContaining({ borderColor: "#345678" }) })
  expect(buttons.some(node => node.type === "submit" && node.props.label === "Copy expression")).toBe(true)
  expect(buttons.some(node => node.type === "button" && node.props.label === "Cancel")).toBe(true)
  const shortcuts = mockRoot.props.shortcuts as { key: string, onPress: () => Promise<void> }[]
  await shortcuts.find(shortcut => shortcut.key === "Enter")!.onPress()
  expect(api.Copy).toHaveBeenCalledWith(expect.anything(), { type: "text", text: "0 9 * * 1-5" })
  await shortcuts.find(shortcut => shortcut.key === "Escape")!.onPress()
  expect(close).toHaveBeenCalledTimes(2)
})
test("templates fill editable custom fields without fixing the schedule", async () => {
  const { api } = fixture()
  await openCronWindow(api as unknown as PublicAPI, {} as Context, "en", "", true)
  expect(flatten(mockRoot).some(node => node.props?.text === "Common templates")).toBe(true)
  expect(flatten(mockRoot).some(node => node.props?.text === "Custom schedule")).toBe(true)
  ;(flatten(mockRoot).find(node => node.type === "button" && node.props?.label === "Daily")!.props.onPress as () => void)()
  expect(flatten(mockRoot).find(node => node.key === "cron-expression")?.props.text).toBe("0 9 * * *")
  ;(flatten(mockRoot).find(node => node.key === "cron-weekday")!.props.onChange as (value: string) => void)("1-5")
  expect(flatten(mockRoot).find(node => node.key === "cron-expression")?.props.text).toBe("0 9 * * 1-5")
  expect(flatten(mockRoot).some(node => node.props?.text === "On weekdays at 09:00")).toBe(true)
})
test("timezone selection updates the schedule and invokes persistence", async () => {
  const { api } = fixture()
  const save = jest.fn().mockResolvedValue(undefined)
  await openCronWindow(api as unknown as PublicAPI, {} as Context, "en", "0 9 * * 1-5", false, "UTC", save)
  const select = flatten(mockRoot).find(node => node.key === "cron-timezone")!
  expect(select.props.value).toBe("UTC")
  await (select.props.onChange as (value: string) => Promise<void>)("America/New_York")
  expect(save).toHaveBeenCalledWith("America/New_York")
  expect(flatten(mockRoot).some(node => typeof node.props?.text === "string" && node.props.text.includes("America/New_York"))).toBe(true)
})
