import type { Context, PublicAPI } from "@wox-launcher/wox-plugin"
import { openTransformWindow } from "./transform-window"
import { transforms } from "./transforms"

type Node = { type: string, props: Record<string, unknown>, children?: Node[] }
let mockRoot: Node
const mockInvalidate = jest.fn()
jest.mock("@wox-launcher/wox-plugin", () => ({
  woxViewNode: (type: string, props: object, children?: Node[]) => ({ type, props, children }),
  createWoxView: ({ render }: { render: (session: object) => Node }) => ({
    asWindow: () => { mockRoot = render({ invalidate: mockInvalidate }); return { Content: { Type: "woxview", Data: "test" } } }
  })
}))
test("keeps invalid data in the editor and copies valid conversion", async () => {
  const close = jest.fn().mockResolvedValue({ Success: true })
  const api = { GetTranslation: jest.fn(async (_ctx, key) => key), CreateWindow: jest.fn().mockResolvedValue({ Success: true, Window: { Show: jest.fn().mockResolvedValue({ Success: true }), Close: close } }), Copy: jest.fn(), Notify: jest.fn() }
  await openTransformWindow(api as unknown as PublicAPI, {} as Context, transforms.find(item => item.id === "yaml-json")!, "bad: [")
  expect(mockRoot.children!.find(node => node.type === "text-field")!.props.value).toBe("bad: [")
  const submit = mockRoot.props.onSubmit as (values: object) => Promise<void>
  await submit({ input: "bad: [" })
  expect(api.Copy).not.toHaveBeenCalled()
  expect(mockInvalidate).toHaveBeenCalled()
  await submit({ input: "name: Иван" })
  expect(api.Copy).toHaveBeenCalledWith(expect.anything(), { type: "text", text: '{\n  "name": "Иван"\n}' })
  expect(close).toHaveBeenCalled()
})
