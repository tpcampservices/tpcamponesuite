> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Updated Development Roadmap

1. **W6.2H.0-RC2**: rebuild Migration 0021 and its rollback, acceptance and concurrency tests. Collect fresh evidence and SHA-256 checksums, store durably and archive, then send to the management gate. *Status: authorised, **not yet run**. The RC1 artifacts remain unavailable and their checksums are not reused.*
2. **W6.2H**: apply 0021 to the shared database (separate approval), then the application compatibility changes and deployment (separate approval).
3. **W6.2J**: PayPal webhook subscriptions verified (MD-05 `REVERSED`), then a controlled sandbox purchase with the US Personal buyer: USD 50 monthly, then annual.
4. **W6.3**: Migration 0022 (quote and pricing policy, Founding Users approval and 250-place limit, trial sync), order status page, licence fulfilment queue.
5. **W6.4**: Lovable ↔ Codex contract v1.0 agreed, staging issuance with signing still disabled until MD-16 is lifted.
6. **W6.5**: WAM, after the provider explains the error, the merchant is verified and staging intent and verification succeed.
7. **Launch**: production credentials, public checkout and production signing, each through a separate gate.
