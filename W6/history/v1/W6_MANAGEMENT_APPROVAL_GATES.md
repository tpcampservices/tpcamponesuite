> TP-CAMP OneSuite — W6 Final Commercial Decisions · Prepared 9 Dec 2026 · Baseline commit 45533c8 · Documentation only: not a migration path, not executed.

# W6 Management Approval Gates

| Gate | Requires | State |
|---|---|---|
| G1 RC2 acceptance | Full RC2 package and evidence | Open (RC2 not yet produced) |
| G2 Apply 0021 to the shared database | G1 | Closed |
| G3 Deploy compatibility code | G2 | Closed |
| G4 Webhook subscriptions verified | Dashboard evidence for `REVERSED` | Closed |
| G5 Controlled PayPal sandbox payment | G1–G4 | Closed |
| G6 WAM controlled testing | Provider explanation, merchant verified, intent and verification succeed | Closed |
| G7 Migration 0022 (commercial and trial) | Conflicts C-1 to C-4 decided | Closed |
| G8 Codex contract v1.0 | Codex review | Closed |
| G9 Production signing (lift MD-16) | G8, security review | Closed |
| G10 Public checkout or production payments | All of the above | Closed |
| G11 Production deployment | Explicit approval | Closed |
