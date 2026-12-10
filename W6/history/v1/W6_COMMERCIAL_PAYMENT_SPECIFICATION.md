> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Commercial Payment Specification (MD-22, MD-23)

## Gateway matrix
| | PayPal | WAM |
|---|---|---|
| Currency | USD only | TTD only |
| Environment | Sandbox (merchant `48DA77MMJZAWJ`, webhook `5SY84867680102613`) | Staging. Merchant identity unverified. Seeded inactive (DEF-22) |
| Verification | Independent GET of the order or capture, plus webhook signature verification | SDK status lookup, plus signed webhook and exact amount match |
| Status | Technically ready, but **new payments paused** (W6 §8 gates) | **Technically blocked**: intent creation returns HTTP 500 |
| UI | Super Admin test checkout only | Shown as "temporarily unavailable" |

Isolation rules: an order's `payment_provider`, environment, currency and merchant must all match the verified payment. Any mismatch fails closed (`provider_mismatch` or `amount_mismatch`). There is no cross-currency total.

## Website flow
1. Choose a package (public: Starter) and a billing period, monthly or annual.
2. Show both prices, for example USD 50.00 / TTD 340.00, and the payment method. A gateway that is unavailable is shown as unavailable, never as working.
3. Create the order on the server with the immutable quote. The browser never supplies the amount, currency, workspace or role.
4. Hand off to the provider, return to the site, and verify the payment independently on the server.
5. Order status page: *Awaiting payment → Payment verifying → Payment received → Licence being prepared (manual) → Licence issued → Delivered*. The site never says "activated" when the payment completes.
6. Renewal is manual: a new one-time order. There is no recurring billing.
7. Expired licence page: read-only access and export information, from Codex.

## Unified architecture dependency
New desktop orders use the `v2_unified` model (Migration 0021 RC2) once it is authorised. Until then, the interim fail-closed hold from W6.2F stays in place (`PAYPAL_DESKTOP_RECONCILIATION_READY = false`). The DEF-01 to DEF-22 requirements are retained. Legacy rows stay `v1_legacy`/`legacy_untracked` and are excluded from v2 totals.
