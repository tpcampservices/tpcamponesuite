import { beforeEach, describe, expect, it, vi } from "vitest";
import { APPS } from "./apps";
import { validatedLaunchTheme, withLaunchTheme } from "./launch-theme.core";

const USER = "11111111-1111-4111-8111-111111111111";
const WS = "aaaaaaaa-1111-4111-8111-111111111111";
const TICKET = "original-ticket_0123456789";
const invalid = [undefined, null, "", "LIGHT", "Dark", "system", " light ", "blue", "light&ticket=stolen", "https://evil.test", "//evil.test", "<script>", 1, true, [], { theme: "light" }];

describe("presentation-only launch URL decoration", () => {
  it.each(["light", "dark"])("accepts exact %s", (theme) => {
    expect(validatedLaunchTheme(theme)).toBe(theme);
  });
  it.each(invalid)("omits invalid/missing input %j without changing the URL", (value) => {
    const url = `https://catalog.tpcamponesuite.app/sso?ticket=${TICKET}`;
    expect(validatedLaunchTheme(value)).toBeUndefined();
    expect(withLaunchTheme(url, value)).toBe(url);
  });
  it.each(APPS)("preserves $key destination and ticket for both themes", (app) => {
    const original = `${app.url}/sso?ticket=${TICKET}`;
    for (const theme of ["light", "dark"]) {
      const result = new URL(withLaunchTheme(original, theme));
      expect(result.origin).toBe(app.url);
      expect(result.pathname).toBe("/sso");
      expect(result.searchParams.getAll("ticket")).toEqual([TICKET]);
      expect(result.searchParams.getAll("theme")).toEqual([theme]);
      // Existing ticket-only consumers ignore theme and still see the same credential.
      expect(new URLSearchParams(result.search).get("ticket")).toBe(TICKET);
    }
    expect(withLaunchTheme(original, undefined)).toBe(original);
  });
  it("preserves unrelated query values and fragment; never duplicates theme", () => {
    const original = "https://catalog.tpcamponesuite.app/sso?ticket=a%2Bb%26c&redirect=%2Fdashboard&theme=dark#section";
    const result = new URL(withLaunchTheme(original, "light"));
    expect(result.searchParams.get("ticket")).toBe("a+b&c");
    expect(result.searchParams.get("redirect")).toBe("/dashboard");
    expect(result.searchParams.getAll("theme")).toEqual(["light"]);
    expect(result.hash).toBe("#section");
  });
});

type Input = { appSlug?: string; workspaceId?: string; theme?: unknown };
type Data = { appSlug: string; workspaceId: string | null; theme?: "light" | "dark" };
type Result = { url: string | null; reason: string | null };
const mocks = vi.hoisted(() => ({
  legacy: vi.fn(), scoped: vi.fn(), eligible: vi.fn(), mint: vi.fn(),
  middleware: vi.fn(),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: mocks.middleware }));
vi.mock("@tanstack/react-start", () => ({
  // Execute the actual wrapper validator and handler without RPC or live database writes.
  createServerFn: () => ({
    middleware: (middleware: unknown[]) => ({
      inputValidator: (validate: (input: Input) => Data) => ({
        handler: (handle: (ctx: { data: Data; context: { userId: string } }) => Promise<Result>) =>
          Object.assign((input: Input) => handle({ data: validate(input), context: { userId: USER } }), { middleware }),
      }),
    }),
  }),
}));
vi.mock("./workspace.server", () => ({
  resolveAppAuthorization: mocks.legacy,
  resolveWorkspaceAppAuthorization: mocks.scoped,
}));
vi.mock("./sso.server", () => ({ mintTicket: mocks.mint, workspaceSsoEligible: mocks.eligible }));
const { createAppLaunch } = await import("./sso.functions");
const launch = createAppLaunch as unknown as ((input: Input) => Promise<Result>) & { middleware: unknown[] };

beforeEach(() => {
  vi.resetAllMocks();
  const authz = { authorized: true, workspaceId: WS, accessLevel: "manage", reason: null };
  mocks.legacy.mockResolvedValue(authz);
  mocks.scoped.mockResolvedValue(authz);
  mocks.eligible.mockResolvedValue(true);
  mocks.mint.mockImplementation(async (_user, slug) => ({ url: `${APPS.find(app => app.key === slug)?.url}/sso?ticket=${TICKET}` }));
});

describe("createAppLaunch backward compatibility and security boundary", () => {
  it("retains authentication middleware", () => {
    expect(launch.middleware).toEqual([mocks.middleware]);
  });
  it.each(APPS)("forwards both themes for $key after unchanged authorization and minting", async (app) => {
    for (const theme of ["light", "dark"]) {
      const result = await launch({ appSlug: app.key, theme });
      expect(result).toEqual({ url: `${app.url}/sso?ticket=${TICKET}&theme=${theme}`, reason: null });
      expect(mocks.legacy).toHaveBeenLastCalledWith(USER, app.key);
      expect(mocks.eligible).toHaveBeenLastCalledWith(WS);
      expect(mocks.mint).toHaveBeenLastCalledWith(USER, app.key, WS);
    }
    expect(mocks.scoped).not.toHaveBeenCalled();
  });
  it.each(invalid)("invalid/missing %j retains original legacy launch", async (theme) => {
    expect(await launch({ appSlug: "catalog", theme })).toEqual({ url: `https://catalog.tpcamponesuite.app/sso?ticket=${TICKET}`, reason: null });
    expect(mocks.mint).toHaveBeenCalledExactlyOnceWith(USER, "catalog", WS);
  });
  it("explicit workspace remains exact and theme never reaches authorization or minting", async () => {
    await launch({ appSlug: "catalog", workspaceId: WS, theme: "light" });
    expect(mocks.scoped).toHaveBeenCalledExactlyOnceWith(USER, WS, "catalog");
    expect(mocks.legacy).not.toHaveBeenCalled();
    expect(mocks.mint).toHaveBeenCalledExactlyOnceWith(USER, "catalog", WS);
  });
  it("theme cannot bypass denied authorization", async () => {
    mocks.legacy.mockResolvedValue({ authorized: false, accessLevel: "no_access", reason: "no_entitlement" });
    expect(await launch({ appSlug: "catalog", theme: "light" })).toEqual({ url: null, reason: "no_access" });
    expect(mocks.mint).not.toHaveBeenCalled();
  });
  it("theme cannot bypass the rollout gate", async () => {
    mocks.eligible.mockResolvedValue(false);
    expect(await launch({ appSlug: "catalog", theme: "dark" })).toEqual({ url: null, reason: "app_not_permitted" });
    expect(mocks.mint).not.toHaveBeenCalled();
  });
  it("theme cannot bypass workspace mismatch", async () => {
    mocks.scoped.mockResolvedValue({ authorized: true, accessLevel: "manage", workspaceId: "bbbbbbbb-2222-4222-8222-222222222222" });
    expect(await launch({ appSlug: "catalog", workspaceId: WS, theme: "light" })).toEqual({ url: null, reason: "no_access" });
    expect(mocks.mint).not.toHaveBeenCalled();
  });
  it("theme cannot bypass malformed workspace input", async () => {
    expect(await launch({ appSlug: "catalog", workspaceId: "bad", theme: "dark" })).toEqual({ url: null, reason: "no_access" });
    expect(mocks.scoped).not.toHaveBeenCalled();
    expect(mocks.legacy).not.toHaveBeenCalled();
    expect(mocks.mint).not.toHaveBeenCalled();
  });
});