import { decodeJwt } from "./jwt"
const segment = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
const token = `${segment({ alg: "HS256", typ: "JWT" })}.${segment({ sub: "Иван", exp: 1 })}.c2ln`

test("decodes JWT header and payload", () => {
  expect(JSON.parse(decodeJwt(`Bearer ${token}`))).toEqual({ header: { alg: "HS256", typ: "JWT" }, payload: { sub: "Иван", exp: 1 } })
  expect(JSON.parse(decodeJwt(`${segment({ alg: "none" })}.${segment({ sub: "x" })}.`)).payload.sub).toBe("x")
  const bigPayload = Buffer.from('{"id":900719925474099312345}').toString("base64url")
  expect(decodeJwt(`${segment({ alg: "none" })}.${bigPayload}.`)).toContain('"id": 900719925474099312345')
})
test("rejects malformed, encrypted, non-object and noncanonical tokens", () => {
  for (const input of ["a.b", "a.b.c.d.e", `${segment([])}.${segment({})}.`, `${segment({})}.${segment(2)}.`, `${segment({})}.${segment({})}.@@@`, `${segment({})}.${segment({})}.A`]) {
    expect(() => decodeJwt(input)).toThrow()
  }
})
