import { beforeEach, expect, it, vi } from "vitest";
const USER = "11111111-1111-4111-8111-111111111111";
const WS = "aaaaaaaa-1111-4111-8111-111111111111";
const mocks = vi.hoisted(() => ({
  legacy: vi.fn(), scoped: vi.fn(), auth: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (config: unknown) => config }));
vi.mock("./sso.server", () => ({ childAppAuth: mocks.auth, entitlementFor: mocks.legacy }));
vi.mock("./sso-entitlement.server", () => ({
  workspaceEntitlementFor: mocks.scoped,
  ScopedEntitlementError: class extends Error { code = "no_entitlement"; httpStatus = 403; },
}));
const { Route } = await import("../routes/api/public/sso/entitlement");
const handler = (Route as unknown as { server: { handlers: { POST: (ctx: { request: Request }) => Promise<Response> } } }).server.handlers.POST;
const payload = { user_id: USER, workspace_id: WS, app_slug: "catalog" };
async function call(body: unknown) {
  return handler({ request: new Request("https://example.test/api/public/sso/entitlement", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }) });
}
beforeEach(() => {
  vi.clearAllMocks(); mocks.auth.mockReturnValue({ ok: true });
  mocks.legacy.mockResolvedValue({ userId: USER, status: "active", planId: "growth", hasAccess: true, oldField: "retained" });
  mocks.scoped.mockResolvedValue({ entitlement_version: 2, workspace_id: WS, planId: "growth" });
});
it("legacy response and resolver are unchanged even when app_slug is supplied", async () => {
  const r = await call({ user_id: USER, app_slug: "catalog" });
  expect(await r.json()).toEqual({ userId: USER, status: "active", planId: "growth", hasAccess: true, oldField: "retained" });
  expect(mocks.legacy).toHaveBeenCalledExactlyOnceWith(USER);
  expect(mocks.scoped).not.toHaveBeenCalled(); expect(mocks.auth).toHaveBeenCalledWith(expect.any(Request), undefined);
  expect(r.headers.get("cache-control")).toBe("no-store");
});
it("dispatches v2 only to the requested scope and binds authentication to the app", async () => {
  const r = await call(payload);
  expect(await r.json()).toMatchObject({ entitlement_version: 2, workspace_id: WS });
  expect(mocks.scoped).toHaveBeenCalledExactlyOnceWith(USER, WS, "catalog");
  expect(mocks.legacy).not.toHaveBeenCalled();
  expect(mocks.auth).toHaveBeenCalledWith(expect.any(Request), "catalog");
});
it.each([null, 123, "", "not-a-uuid"])("supplied invalid workspace %s never becomes legacy", async (workspace_id) => {
  const r = await call({ ...payload, workspace_id }); expect(r.status).toBe(400);
  expect(mocks.legacy).not.toHaveBeenCalled(); expect(mocks.scoped).not.toHaveBeenCalled();
});
it.each([undefined, null, "bogus", 123])("missing/invalid app %s cannot bypass authorization", async (app_slug) => {
  const r = await call({ ...payload, app_slug }); expect(r.status).toBe(400);
  expect(mocks.scoped).not.toHaveBeenCalled(); expect(mocks.legacy).not.toHaveBeenCalled();
});
it("invalid user is denied", async () => {
  expect((await call({ ...payload, user_id: "not-a-uuid" })).status).toBe(400);
  expect(mocks.scoped).not.toHaveBeenCalled();
});
it.each([null, [], 1])("malformed JSON shape %s is denied", async (body) => {
  expect((await call(body)).status).toBe(400); expect(mocks.legacy).not.toHaveBeenCalled();
});
it("unauthenticated caller cannot resolve customer data", async () => {
  mocks.auth.mockReturnValue({ ok: false, reason: "unauthorized" });
  expect((await call(payload)).status).toBe(401); expect(mocks.scoped).not.toHaveBeenCalled();
});
it("app mismatch cannot resolve customer data", async () => {
  mocks.auth.mockReturnValue({ ok: false, reason: "app_mismatch" });
  expect((await call(payload)).status).toBe(401); expect(mocks.scoped).not.toHaveBeenCalled();
});
it("internal exceptions are sanitized and fail closed", async () => {
  mocks.scoped.mockRejectedValue(new Error("private database detail"));
  const r = await call(payload); expect(r.status).toBe(503);
  expect(await r.json()).toEqual({ error: "service_unavailable" });
  expect(r.headers.get("cache-control")).toBe("no-store");
});