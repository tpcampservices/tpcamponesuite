> W6-CORR-01 · Version 2 · Approved policy MD-01–MD-32. Implementation and verification are separate. Restricted reconstruction/preparation only; no shared migrations, active-handler changes, payments, signing, communications or deployment.

# W6 Lovable–Codex Integration Contract — v0.1 DRAFT

Not source-verified: previous desktop repository inspection returned HTTP 404. No verified signing, activation or offline enforcement architecture is claimed. Requires separately authorised Codex read-only audit (G8). MD-16 remains binding, including sandbox actual signing.

| Field group | Authority | Required contract fields |
|---|---|---|
| Customer/workspace/order/quote/approval | OneSuite | stable IDs, package/policy versions, original amounts, currency, line items, duration, user/device allowances, audited approval, financial version |
| Signing and licence evidence | Codex (unverified) | request ID, contract version, trust domain, licence ID, public evidence hash, receipt; no private key in website |
| Activation reporting | To verify with Codex | stable event ID, licence/trial/participant/device IDs, authoritative first activation time, attestation/proof, server received time, replay protection |
| Offline state | Codex (to verify) | offline validity, reinstallation binding, clock rollback handling, read-only expiry, export/backup permissions, last verification time |

Audit questions: Where is trusted activation time established? How are offline first activations confirmed without trusting local clock? How does reinstall avoid trial restart? How are device moves authorised? What is the authenticated report transport and idempotency contract? Which code enforces one device per user, trial allowances, expiry/read-only mode, backup/export? How are sandbox/staging signing roots separated from production? What immutable issuance receipts exist?

Proposed server-to-server transport/authentication is undecided, not fabricated as existing. Manual renewal; standard Starter and Founding Growth trial terms as approved. Repeated reporting must be idempotent; last verified data displayed if offline synchronisation is incomplete.
