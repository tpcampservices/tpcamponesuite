> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Fixed TTD Pricing Policy (MD-23)

## Rule
- Pricing policy version: `TTD-FIXED-2026-12-v1`. Rate: **6.80**, an exact decimal stored as numeric(…,4). Never a float.
- The TTD amount in cents equals round-half-up(USD cents × 68000 / 10000). This is already implemented with BigInt integer arithmetic in `src/lib/wam-checkout.core.ts` (`usdToCents`, which rejects more than 2 decimals, and the TTD conversion).
- The rate source today is `integration_settings.WAM_USD_TTD_RATE`. If it is missing, checkout stops. There is no code fallback. MD-23 confirms 6.80.
- There is no live foreign-exchange dependency, and none may be added.

## Derived price table (USD from `src/lib/plans.ts`, unchanged)
| Package | Monthly USD | Monthly TTD | Annual USD | Annual TTD | Public? |
|---|---|---|---|---|---|
| Starter | 50.00 | **340.00** | 500.00 | **3,400.00** | Self-service |
| Growth | 80.00 | 544.00 | 800.00 | 5,440.00 | Hidden. Never disclose (Founding Users package) |
| Pro | 150.00 | 1,020.00 | 1,500.00 | 10,200.00 | "Let's talk" only |
| Institutional | 500.00 | 3,400.00 | 5,000.00 | 34,000.00 | "Let's connect" only |
| Team Add | 30.00 | 204.00 | 300.00 | 2,040.00 | Add-on |
| Professional Support | 85.00 | 578.00 | 500.00 | 3,400.00 | Add-on (see C-4) |
| Onboarding | 100.00 | 680.00 | 100.00 | 680.00 | Add-on |

Only Starter is approved for public checkout. The other rows are reference calculations, not an authorisation to sell.

## Immutable quote (persist on every new order)
`package_id`, `package_version`, `billing_period`, `usd_reference_cents`, `conversion_rate` (null for USD), `transaction_currency`, `quoted_amount_cents`, `pricing_policy_version`, `quoted_at`. Once set, these fields are locked by a trigger. Recovery and reconciliation compare against the quote and never recompute it.

## Rate changes
A rate change happens only through a Super Admin management action. It writes a new policy version and an append-only audit record. Existing orders keep their quote.
