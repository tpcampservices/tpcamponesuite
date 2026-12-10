> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Lovable ↔ Codex Integration Contract — v0.1 (draft)

## Field ownership
| Field | Owner | Other side |
|---|---|---|
| customer, workspace_id, order_id, quote (all fields) | Lovable | Read |
| payment and financial state, fulfilment approval | Lovable | Read |
| `issuance_request` {request_id, order_id, package_id, package_version, period, duration, allowances, licensed_users, device_limit, trust_domain: sandbox\|staging\|production} | Lovable | Codex consumes |
| licence_id, signed licence, signature key ID | **Codex** | Lovable stores only the ID and evidence hash |
| first_activation_at, trial_started_at, trial_expires_at | **Codex** | Lovable displays the last synced value and sync time |
| device bindings, expiry enforcement, offline validation, read-only mode, export or backup | **Codex** | None |
| trial type and Founding Users approval | Lovable | Codex enforces |

## Rules
- No private signing key ever reaches the website, the browser or source control. Production signing is disabled (MD-16).
- A sandbox or staging trust domain can never produce a production licence (constraint from DEF-16).
- Requests are idempotent by `request_id`. Responses carry `contract_version`.
- Transport (proposed): a signed server-to-server API. The endpoint, authentication and receipt format are **to be agreed with Codex**. The desktop repository could not be reached (404), so nothing here has been checked against the Codex code.
