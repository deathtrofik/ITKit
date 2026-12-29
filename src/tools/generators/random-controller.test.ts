import type { Context, ExecuteResultAction, FormResultAction, PublicAPI, WoxImage } from "@wox-launcher/wox-plugin"
import { RandomController } from "./random-controller"
import { openCustomWindow } from "./custom-window"

jest.mock("./custom-window", () => ({ openCustomWindow: jest.fn() }))
const ctx = {} as Context
const icon: WoxImage = { ImageType: "svg", ImageData: "<svg/>" }
function fixture() {
  const settings = new Map<string, string>()
  const api = {
    GetSetting: jest.fn(async (_ctx, key: string) => settings.get(key) || ""),
    SetSetting: jest.fn(async (_ctx, option: { Key: string; Value: string }) => { settings.set(option.Key, option.Value); return { Success: true } }),
    OnSettingChanged: jest.fn(), GetTranslation: jest.fn(async (_ctx, key: string) => key),
    Copy: jest.fn(), Paste: jest.fn(async () => ({ Success: true })), Notify: jest.fn(), RefreshQuery: jest.fn(), ChangeQuery: jest.fn()
  }
  const controller = new RandomController(api as unknown as PublicAPI, icon, icon)
  return { api, controller, settings }
}
test("browses and searches generators in both languages and switches locale", async () => {
  const { api, controller, settings } = fixture()
  await controller.init(ctx)
  expect((await controller.query(ctx, "kit", "")).some(item => item.Title === "i18n:random_category_person")).toBe(true)
  expect((await controller.query(ctx, "kit", "person")).some(item => item.IdentityKey === "random:person.firstName")).toBe(true)
  expect((await controller.query(ctx, "kit", "имя")).some(item => item.IdentityKey === "random:person.firstName")).toBe(true)
  const ru = (await controller.query(ctx, "kit", "locale ru")).find(item => item.SubTitle === "ru")!
  await (ru.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(JSON.parse(settings.get("random_data_state")!).locale).toBe("ru")
  expect(api.ChangeQuery).toHaveBeenCalledWith(ctx, { QueryType: "input", QueryText: "kit random " })
})
test("defaults to Wox language until a data locale is saved", async () => {
  const { api, controller, settings } = fixture()
  api.GetTranslation.mockImplementation(async (_ctx, key: string) => key === "random_default_locale" ? "ru" : key)
  await controller.init(ctx)
  expect(controller.locale).toBe("ru")
  expect(settings.has("random_data_state")).toBe(false)
})
test("hides unavailable Faker data and retains editable custom generators", async () => {
  const { controller, settings } = fixture()
  settings.set("random_data_state", JSON.stringify({ locale: "ru", pinned: ["custom:food"], custom: [{ id: "food", name: "Food", template: "{{food.vegetable}}" }] }))
  await controller.init(ctx)
  const items = await controller.query(ctx, "kit", "", "ru")
  expect(items.some(item => item.Title === "i18n:random_category_food")).toBe(false)
  const custom = items.find(item => item.IdentityKey === "random:custom:food")!
  expect(custom.SubTitle).toBe("i18n:random_data_unavailable")
  expect(custom.Actions!.map(action => action.Name)).toEqual(expect.arrayContaining(["i18n:random_unpin", "i18n:random_edit"]))
  expect(await controller.query(ctx, "kit", "food")).toEqual(expect.arrayContaining([expect.objectContaining({ IdentityKey: "random:custom:food" })]))
})
test("copy uses the displayed sample and pins survive a reload", async () => {
  const { api, controller, settings } = fixture()
  await controller.init(ctx)
  const item = (await controller.query(ctx, "kit", "person")).find(result => result.IdentityKey === "random:person.firstName")!
  await (item.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(api.Copy).toHaveBeenCalledWith(ctx, { type: "text", text: item.SubTitle })
  await (item.Actions![3] as ExecuteResultAction).Action(ctx, {} as never)
  expect(JSON.parse(settings.get("random_data_state")!).pinned).toContain("person.firstName")
  const reloaded = new RandomController(api as unknown as PublicAPI, icon, icon)
  await reloaded.init(ctx)
  const pinned = await reloaded.query(ctx, "kit", "")
  expect(pinned.some(result => result.IdentityKey === "random:person.firstName")).toBe(true)
  expect(reloaded.restore("person.firstName")?.IdentityKey).toBe("random:person.firstName")
  expect(reloaded.restore("missing.item")).toBeNull()
})
test("the configured default action can paste the displayed value", async () => {
  const { api, controller, settings } = fixture()
  settings.set("random_default_action", "paste")
  await controller.init(ctx)
  const item = (await controller.query(ctx, "kit", "person")).find(result => result.IdentityKey === "random:person.firstName")!
  expect(item.Actions![0].Name).toBe("i18n:random_paste")
  await (item.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  expect(api.Paste).toHaveBeenCalledWith(ctx, { type: "text", text: item.SubTitle })
})
test("custom generators are saved, edited and deleted through Wox settings", async () => {
  const { api, controller, settings } = fixture()
  await controller.init(ctx)
  const create = (await controller.query(ctx, "kit", "")).find(result => result.Title === "i18n:random_create")!
  await (create.Actions![0] as ExecuteResultAction).Action(ctx, {} as never)
  const calls = jest.mocked(openCustomWindow).mock.calls
  const save = calls[calls.length - 1][4]
  await save({ id: "custom-id", name: "My name", template: "{{person.firstName}}" })
  const custom = (await controller.query(ctx, "kit", "")).find(result => result.IdentityKey === "random:custom:custom-id")!
  expect(custom.Title).toBe("My name")
  await (custom.Actions![4] as ExecuteResultAction).Action(ctx, {} as never)
  expect(calls[calls.length - 1][3]?.id).toBe("custom-id")
  await (custom.Actions![5] as FormResultAction).OnSubmit(ctx, { Values: { confirm: "true" } } as never)
  expect(JSON.parse(settings.get("random_data_state")!).custom).toEqual([])
  expect(api.RefreshQuery).toHaveBeenCalled()
})
