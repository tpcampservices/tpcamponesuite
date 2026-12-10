> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Manual Licence Fulfilment Specification (MD-24)

## Sequence (enforced on the server, each step audited)
1. Verify with the provider → 2. Record the financial event or movement → 3. Reconcile → 4. Set `financially_eligible` → 5. Super Admin approval (with an immutable decision record) → 6. Issuance request, derived only from the order quote and package → 7. Issuance through the Codex process (**signing disabled under MD-16**) → 8. Issuance evidence → 9. Delivery authorised → 10. Delivery and, where available, activation recorded.

A payment never automatically creates a licence, a desktop entitlement or legacy cloud access, and never extends cloud access. Package, duration, allowances, users and devices are read-only during issuance. Devices = licensed users (one device per user).

## Super Admin queue `/admin/licence-fulfilment` (proposed, not built)
| State | Shows | Actions |
|---|---|---|
| Payment pending | Order, quote, customer, provider reference | None |
| Payment failed | Provider error and debug ID | Close |
| Payment verified | Capture ID, amount and currency | Run reconciliation |
| Financial review required | Discrepancy or ledger difference | Investigate |
| Financial hold | Reason, who placed it, when | Release (Super Admin, only when the balance covers the full amount) |
| Awaiting fulfilment approval | Package, period, users and devices | Approve or reject |
| Approved for issuance | Approval record | Generate request |
| Licence issued | Licence ID, issuance evidence hash | Authorise delivery |
| Delivery authorised | Delivery channel | Mark delivered |
| Licence delivered | Delivery evidence | None |
| Activation confirmed (if verifiable) | First activation date (from Codex) | None |
| Post-issuance financial exception | Refund, reversal or dispute | Review. Revocation is **not** claimed for offline licences |

Earlier issuance evidence is append-only. Partial refunds and adverse events go to administrative review (MD-02).
