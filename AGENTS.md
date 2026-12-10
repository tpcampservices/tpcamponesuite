<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- OneSuite themes use semantic CSS tokens with a dark fallback and a local-only root theme provider plus pre-paint initialization; keep theme state independent of auth/SSO so presentation cannot affect access.
- Launch theme forwarding decorates only an already-authorized URL with an exact validated theme query value; never store presentation preferences in SSO tickets or assertions, so access remains independent of theme.
- Unit tests use the standalone Vitest configuration without the app's RPC transform so mocked tests execute real server-function validators and handlers rather than generated network stubs.
- PayWise: inbound notify/callback only log to paywise_events (unique channel+dedupe_key); activation must re-verify via GET /payments/status server-side — payloads are unsigned.
- Registration Identity (public.registration_identities, one row per workspace) is written only via server functions after an Owner/Administrator role check on the server-resolved workspace; not a splits.* permission, because it is OneSuite admin data.
- Paid-order activation: every provider (PayPal, WAM, PayWise) goes through applyPaidOrder() with a VerifiedPayment planned by src/lib/paid-order.core.ts; the order's payment_provider must match the payment's provider, so one provider's metadata is never recorded as another's.

- WAM checkout: USD stays the authoritative price; TTD amount/rate are locked on plan_orders at creation from integration_settings WAM_USD_TTD_RATE (no code fallback; missing rate fails closed). Why: an existing order must never be re-priced.
- WAM webhook uses synchronous signature/status/exact-match reconciliation before 2xx; desktop test purchases use record_wam_desktop_purchase_atomic, never cloud activation. Why: payment confirmation must not grant legacy access.
- Payment finalisation uses atomic provider/purpose-specific RPCs; stale WAM claims may be reclaimed and recovery always re-verifies provider status. Why: interruptions must never duplicate fulfilment or grant partial access.
- WAM card checkout is refused unless WAM is in staging and the caller is a Super Admin; the WAM intent idempotency key is the order id. Why: no customer charge before approval, and retries can never create a second chargeable payment.

- Workspaces carry a `workspace_type` classification (customer, managed_client, demo, internal, integration_test); it is metadata only and must never grant access, billing or permissions. Why: classification must not become a hidden authorization path.
- Additional workspaces are created only via provision_additional_workspace_atomic (service-role only, called by provisionAdditionalWorkspace after a live Super Admin check) with sso_eligible=false; untargeted legacy SSO skips non-eligible workspaces and entitlements cover only their exact linked workspace (NULL never). Why: a secondary workspace must not be reachable through untargeted SSO until workspace-bound tickets exist.
- Ordinary team-admin mutations (invite create/resend, role, status, app access, permission overrides) require workspaces.status = active via workspace-lifecycle.core; listing and cancelling invitations stay available as recovery. Payments are always recorded but never change workspace status. Why: a suspended/archived workspace must not be administered or reactivated by side effect.
- SSO tickets are workspace-bound: every new ticket stores a verified workspace_id; redemption and scoped live authorization evaluate exactly that workspace (no fallback), and launches require workspaces.sso_eligible = true as the rollout gate. Assertion entitlement claims come only from the authorized workspace. Why: a user's subscription or access in one workspace must never open another.
- Scoped entitlement v2 opts into strict read-only workspace resolver mode; all existing callers retain default refresh behavior. Why: customer subscription checks must reuse authorization without mutating subscription records or inheriting Super Admin subscription overrides.
- Desktop marketing data and mockups live in client-safe desktop-marketing.ts and components/desktop; keep them separate from launch/entitlement registries so marketing never grants access.
- Desktop account presentation uses the existing authenticated layout and only synthetic desktop values until authorised services exist; retain legacy operations and billing paths for recovery.
- Public self-service checkout is Starter only; Growth/Pro/Institutional order creation passes assertPlanCheckoutAllowed (Super Admin or an existing paid order on that plan). Why: hiding UI is not access control, and existing renewals must keep working.
- Founding User and consultation records are inserted only by public server functions (zod-validated, service role); timestamps, campaign id and offer eligibility are set by DB triggers; only Super Admins read them. Why: promotional eligibility must not trust the browser clock or input.

- WAM desktop test orders carry server-owned purchase_kind, workspace and staging markers; a database constraint prohibits cloud access dates and the service-only recording RPC leaves fulfilment pending. Why: no desktop signing/fulfilment contract is authorised.
- PayPal desktop test purchases (sandbox, Super Admin only) go through paypal-desktop.* and the service-only record_paypal_desktop_purchase_atomic / mark_paypal_desktop_order_atomic RPCs after independent GET-order verification; never applyPaidOrder. Why: desktop payments must stay pending fulfilment and never grant cloud access.
- PayPal desktop reconciliation remains fail-closed until an approved atomic adverse-event ledger exists; use one shared event classifier, independently verify failures, and retain refunds/reversals/disputes for review without rewriting them as full refunds. Why: current status RPCs cannot safely represent or atomically guard these events.

- Review-only financial candidates live under releases/ and W6/, outside drizzle/migrations and supabase/migrations; never import them into app code or automatic deployment paths, so isolated reconstruction cannot mutate the shared database.
