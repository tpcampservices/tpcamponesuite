> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Commercial Implementation Preflight (read-only)

V = verified in source/config this session · P = proposed

| # | Area | Finding |
|---|---|---|
| 1 | Packages and prices | V: `src/lib/plans.ts`. Starter 50/500, Growth 80/800, Pro 150/1500, Institutional 500/5000. Add-ons: Team Add 30/300, Professional Support 85/500, Onboarding 100/100 (USD) |
| 2 | USD/TTD calculation | V: integer BigInt conversion in `wam-checkout.core.ts`. Rate from `integration_settings.WAM_USD_TTD_RATE`, fails closed. Quote checks show TT$340 / TT$3,400 |
| 3 | Gateway selection | V: one USD/TTD checkout UI. PayPal sandbox for Super Admins only. WAM shown as unavailable |
| 4 | Order creation | V: `plan_orders`, server-created. Public checkout limited to Starter (`assertPlanCheckoutAllowed`) |
| 5 | Payment verification | V: PayPal independent GET plus signature verification. WAM status plus signed webhook. Desktop captures are paused by the W6.2F hold |
| 6 | Cloud activation | V: `applyPaidOrder` → `apply_paid_order_atomic`, used only for `legacy_cloud` |
| 7 | Desktop purchases | V: `purchase_kind = desktop_test`. Records go only to `record_*_desktop_purchase_atomic`, with access dates forced to null and status `pending_fulfilment` |
| 8 | Trial registration | V: Founding Users and consultation server functions with database-set timestamps and offer |
| 9 | Founding Users eligibility | V: automatic, set by trigger. **No manual approval, no 250-place limit** (conflict C-1) |
| 10 | Licence fulfilment | V: no table or queue exists. P: `desktop_licence_fulfilments` in RC2 |
| 11 | Activation fields | V: none |
| 12 | Admin controls | V: Super Admin role in `user_roles`/`has_role`, plus Founding Users and consultation lists |
| 13 | Lovable changes needed (P) | Quote fields and lock trigger. Pricing-policy table and audit. Order status page. Licence queue. Founding Users approval and capacity. Trial status display. Contract endpoint. Lift the W6.2F hold only after 0021 |
| 14 | Codex dependencies | Signing service, the activation and trial report, contract transport, sync of device and expiry state |
| 15 | Database changes (P, **not applied**) | Migration 0021 RC2, plus 0022: quote fields, pricing policy, Founding Users approval and capacity, trial and activation sync |

Active payment handlers were not modified and no migration was written to `drizzle/`. Conflicts C-1 to C-4 are in the decision register.
