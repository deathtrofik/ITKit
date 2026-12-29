import type { Context, PublicAPI } from "@wox-launcher/wox-plugin"
import { openCustomWindow } from "./custom-window"

type Node = { type: string, key?: string, props: Record<string, unknown>, children?: Node[] }
const flatten = (node: Node): Node[] => [node, ...(node.children || []).flatMap(flatten)]
let mockRoot: Node
const mockInvalidate = jest.fn()
jest.mock("@wox-launcher/wox-plugin", () => ({
  woxViewNode: (type: string, props: object, children?: Node[], key?: string) => ({ type, props, children, key }),
  createWoxView: ({ render }: { render: (session: object) => Node }) => ({
    asWindow: () => {
      const session = { invalidate: () => { mockInvalidate(); mockRoot = render(session) } }
      mockRoot = render(session)
      return { Content: { Type: "woxview", Data: "test" } }
    }
  })
}))
test("previews and validates templates before saving", async () => {
  const close = jest.fn().mockResolvedValue({ Success: true })
  const api = { GetTranslation: jest.fn(async (_ctx, key) => key), CreateWindow: jest.fn().mockResolvedValue({ Success: true, Window: { Show: jest.fn().mockResolvedValue({ Success: true }), Close: close } }), Notify: jest.fn() }
  const save = jest.fn()
  await openCustomWindow(api as unknown as PublicAPI, {} as Context, "en", undefined, save)
  const nodes = flatten(mockRoot)
  expect(nodes.find(node => node.key === "custom-name")?.props.placeholder).toBeUndefined()
  expect(nodes.find(node => node.key === "custom-template")?.props.placeholder).toBeUndefined()
  expect(nodes.some(node => node.type === "text" && node.props.text === "random_template_hint")).toBe(true)
  const submit = mockRoot.props.onSubmit as (values: object) => Promise<void>
  await submit({ name: "Numbers", template: "{{bad.method}}" })
  expect(save).not.toHaveBeenCalled()
  expect(mockInvalidate).toHaveBeenCalled()
  await submit({ name: "Numbers", template: '{{number.int({"min":5,"max":10})}}' })
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: "Numbers", template: '{{number.int({"min":5,"max":10})}}' }))
  expect(close).toHaveBeenCalled()
})
test("preview updates as the template changes and reports invalid or unavailable data", async () => {
  const api = {
    GetTranslation: jest.fn(async (_ctx, key) => key),
    CreateWindow: jest.fn().mockResolvedValue({ Success: true, Window: { Show: jest.fn().mockResolvedValue({ Success: true }) } }), Notify: jest.fn()
  }
  await openCustomWindow(api as unknown as PublicAPI, {} as Context, "ru", undefined, jest.fn())
  const node = (key: string) => flatten(mockRoot).find(item => item.key === key)!
  const change = (value: string) => (node("custom-template").props.onChange as (value: string) => void)(value)
  expect(node("custom-preview").props.text).toBe("random_preview_empty")
  change('{{number.int({"min":5,"max":5})}}')
  expect(node("custom-preview").props.text).toBe("5")
  change("{{bad.method}}")
  expect(node("custom-error").props.text).toBe("random_invalid_template")
  change("{{food.vegetable}}")
  expect(node("custom-error").props.text).toBe("random_template_locale_error")
  change("")
  expect(node("custom-error").props.text).toBe("")
  expect(node("custom-preview").props.text).toBe("random_preview_empty")
  expect(flatten(mockRoot).filter(item => item.type === "button")).toHaveLength(1)
})
