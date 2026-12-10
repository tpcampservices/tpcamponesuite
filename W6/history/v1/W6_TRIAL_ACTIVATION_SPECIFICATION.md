> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Trial Activation Specification (MD-25)

| | Standard trial | Founding Users trial |
|---|---|---|
| Duration | 30 days | 6 months |
| Apps | All five | All five |
| Allowances | Starter | Growth: 300 catalogue records, 50 projects, 10 contracts, 75 invoices and 500 transactions a month, Split Sheets included |
| Eligibility | Registration | **Manual approval**, 250 places |
| Separate from paid purchases | Yes | Yes |

The deadline of 3 Jan 2027, 11:59 PM AST and the launch target of 4 Jan 2027 are unchanged. Multi-device use is not advertised.

## Trial clock
- The trial starts only at the **first successful desktop activation**, which Codex owns and reports. Registration, application, Founding Users registration, approval, download, installation and failed activations do not start it.
- Idempotency key: (trial ID, first activation). Repeated activations, updates, reinstallations and changes to the device clock never reset or extend the trial. Expiry = the authoritative activation time + duration, calculated on the server.

## Website states
Registered → Under review (Founding Users) → Approved, pending activation → Active trial → Expired. When offline activation data has not synced yet, the site shows the **last verified status and its timestamp** and never estimates a date.

## Gap vs current code (verified)
`campaign.core.ts` sets the offer by registration time, and a database trigger sets eligibility. There is no approval state, no capacity limit and no activation fields. The required changes are listed in the preflight.
