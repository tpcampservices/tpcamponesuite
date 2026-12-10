> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Master Management Decision Register

Source note: MD-01–MD-10 come from the W6.2G.1 register, MD-11 from the W6.2H.0 recovery authorisation. MD-12–MD-21 were issued in management documents that are not in the files available to Lovable. Their full wording is therefore **not reproduced here**, so no text is made up. Management should supply the approved wording and it will be added verbatim. Lovable records the topics it can trace from the reports.

| ID | Decision | Status | Source |
|---|---|---|---|
| MD-01 | Provider-neutral unified financial core, not `paypal_*`-only | Approved | W6.2G.1 |
| MD-02 | Partial-refund licence policy: administrative review, no automatic revocation | Approved | W6.2G.1 |
| MD-03 | Hold release authority: Super Admin only, with an immutable decision record | Approved | W6.2G.1 |
| MD-04 | WAM escalation of the HTTP 500 on payment-intent creation | Open externally | W6.2G.1 |
| MD-05 | Subscribe the webhook to `PAYMENT.CAPTURE.REVERSED` | **Not verified (Dashboard action)** | W6.2G.1 |
| MD-06 | US Personal sandbox buyer for cross-border USD testing | Account retained (W6 §8) | W6.2G.1 |
| MD-07 – MD-10 | Ledger, isolation, legacy classification and rollback decisions from W6.2G.1 | Approved | W6.2G.1 |
| MD-11 | Restricted Build mode to recover the RC1 artifacts. Outcome: recovery impossible, so RC2 reconstruction was proposed | Executed | W6.2H.0 |
| MD-12 – MD-21 | Includes MD-16 (Codex signing disabled during payment verification) and the RC2 authorisation | **Wording to be supplied by management** | Not available |
| **MD-22** | Dual gateways: PayPal = USD, WAM = TTD, each fully isolated, both feeding the unified architecture. WAM is approved commercially but not accepted technically | **Approved** | W6 |
| **MD-23** | Fixed rate USD 1.00 = TTD 6.80, integer minor units, immutable quotes, versioned pricing policy, changes only by audited management administration | **Approved** | W6 |
| **MD-24** | Manual initial licence issuance through a 10-step sequence. No automatic licence, entitlement or cloud access. Automatic issuance is deferred | **Approved** | W6 |
| **MD-25** | Trial starts at the first successful desktop activation only. It is idempotent and never restarts. Standard trial: 30 days, Starter. Founding Users: 6 months, Growth, manual approval, 250 places | **Approved** | W6 |

## Conflicts found (not resolved, awaiting decision)
- C-1 (MD-25): the Founding Users intake records eligibility automatically through a database trigger. No manual approval state and no 250-place limit exist in the code.
- C-2 (MD-23): orders do not store a package version, pricing policy version or quote timestamp separate from `created_at`. `exchange_rate` is stored only for WAM orders.
- C-3 (MD-23): migration 0020's isolation constraint hard-codes `exchange_rate = 6.80` for WAM desktop test orders. A future rate change would need a migration. That is consistent with immutability, but it should be recorded as policy-coupled.
- C-4 (pricing data): the Professional Support add-on is USD 85 per month but USD 500 per year, and Onboarding is USD 100 for both periods. These are existing prices and were **not changed**. Management should confirm they are intended.
