import type { Context, PublicAPI } from "@wox-launcher/wox-plugin"
import { openJsonWindow } from "./json-window"

type Node = { type: string, props: Record<string, unknown>, children?: Node[] }
let mockRoot: Node
const mockInvalidate = jest.fn()
jest.mock("@wox-launcher/wox-plugin", () => ({
  woxViewNode: (type: string, props: object, children?: Node[]) => ({ type, props, children }),
  createWoxView: ({ render }: { render: (session: object) => Node }) => ({
    asWindow: () => { mockRoot = render({ invalidate: mockInvalidate }); return { Content: { Type: "woxview", Data: "test" } } }
  })
}))

test("large JSON editor keeps invalid input and copies only validated JSON", async () => {
  const close = jest.fn().mockResolvedValue({ Success: true })
  const show = jest.fn().mockResolvedValue({ Success: true })
  const api = {
    GetTranslation: jest.fn(async (_ctx, key) => key),
    CreateWindow: jest.fn().mockResolvedValue({ Success: true, Window: { Show: show, Close: close } }),
    Copy: jest.fn(), Notify: jest.fn()
  }
  const ctx = {} as Context
  await openJsonWindow(api as unknown as PublicAPI, ctx, "{broken}")
  expect(api.CreateWindow.mock.calls[0][1].Window).toMatchObject({ Width: 800, Height: 620, Resizable: true })
  const field = mockRoot.children!.find(node => node.type === "text-field")!
  expect(field.props.value).toBe("{broken}")
  const submit = mockRoot.props.onSubmit as (values: object) => Promise<void>
  await submit({ json: "{broken}" })
  expect(api.Copy).not.toHaveBeenCalled()
  expect(close).not.toHaveBeenCalled()
  expect(mockInvalidate).toHaveBeenCalled()
  await submit({ json: '{"x":1}' })
  expect(api.Copy).toHaveBeenCalledWith(ctx, { type: "text", text: '{\n  "x": 1\n}' })
  expect(close).toHaveBeenCalled()
})
