import { createFileRoute } from "@tanstack/react-router";

/**
 * Authoritative entitlement lookup for child apps.
 * POST { user_id } with header x-tpcamp-key. Child apps call this on their own
 * server (never from the browser) whenever they need the current plan, access
 * status and limit allowances for a signed-in OneSuite user.
 */
export const Route = createFileRoute("/api/public/sso/entitlement")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { childAppAuth, entitlementFor } = await import("@/lib/sso.server");
        // Discover scope without trusting it; authenticate before any resolver or customer read.
        // A per-app-only key must work for v2 without first requiring the legacy suite key.
        const candidate = await request.clone().json().catch(() => null) as { workspace_id?: unknown; app_slug?: unknown } | null;
        const { isAppSlug: validApp } = await import("@/lib/apps");
        const scopedApp = candidate && Object.prototype.hasOwnProperty.call(candidate, "workspace_id") &&
          typeof candidate.app_slug === "string" && validApp(candidate.app_slug) ? candidate.app_slug : undefined;
        const auth = childAppAuth(request, scopedApp);
        if (!auth.ok) {
          return auth.reason === "not_configured"
            ? Response.json({ error: "sso_key_not_configured" }, { status: 503 })
            : Response.json({ error: "unauthorized" }, { status: 401 });
        }

        let body: { user_id?: unknown; workspace_id?: unknown; app_slug?: unknown };
        try {
          body = (await request.json()) as typeof body;
          if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid_body");
        } catch {
          return Response.json({ error: "invalid_body" }, { status: 400 });
        }

        const userId = typeof body.user_id === "string" ? body.user_id : "";
        if (!/^[0-9a-f-]{36}$/i.test(userId)) {
          return Response.json({ error: "invalid_user_id" }, { status: 400 });
        }

        if (Object.prototype.hasOwnProperty.call(body, "workspace_id")) {
          const { isWorkspaceId } = await import("@/lib/sso-scope.core");
          const { isAppSlug } = await import("@/lib/apps");
          if (typeof body.workspace_id !== "string" || !isWorkspaceId(body.workspace_id))
            return Response.json({ error: "invalid_workspace_id" }, { status: 400 });
          if (!isWorkspaceId(userId))
            return Response.json({ error: "invalid_user_id" }, { status: 400 });
          if (typeof body.app_slug !== "string" || !isAppSlug(body.app_slug))
            return Response.json({ error: "invalid_app_slug" }, { status: 400 });
          const scopedAuth = childAppAuth(request, body.app_slug);
          if (!scopedAuth.ok)
            return Response.json({ error: scopedAuth.reason ?? "unauthorized" }, { status: scopedAuth.reason === "not_configured" ? 503 : 401 });
          const { workspaceEntitlementFor, ScopedEntitlementError } = await import("@/lib/sso-entitlement.server");
          try {
            const result = await workspaceEntitlementFor(userId, body.workspace_id, body.app_slug);
            return Response.json(result, { headers: { "Cache-Control": "no-store" } });
          } catch (error) {
            return Response.json({ error: error instanceof ScopedEntitlementError ? error.code : "service_unavailable" }, {
              status: error instanceof ScopedEntitlementError ? error.httpStatus : 503,
              headers: { "Cache-Control": "no-store" },
            });
          }
        }

        // Legacy resolver, refresh side effects, and success response remain exactly unchanged.
        const entitlement = await entitlementFor(userId);
        return Response.json(entitlement, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
