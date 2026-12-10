> W6-CORR-01 · Version 2 · Approved policy MD-01–MD-32. Implementation and verification are separate. Restricted reconstruction/preparation only; no shared migrations, active-handler changes, payments, signing, communications or deployment.

# W6 Management Approval Gates

| Gate | Exact approved scope | Status | Prerequisite |
|---|---|---|---|
| G1 | RC2 executable artifact acceptance. | Not accepted by this work | actual executable RC2 + fresh evidence |
| G2 | Shared database Migration 0021 execution. | Not accepted by this work | G1 accepted + explicit approval |
| G3 | Application compatibility implementation and deployment. | Not accepted by this work | coordinated schema/caller readiness + separate approval |
| G4 | PayPal webhook configuration and verification. | Not accepted by this work | read-only dashboard subscription verification + handler compatibility |
| G5 | Controlled PayPal sandbox payment testing. | Not accepted by this work | G1–G4 + explicit sandbox test approval |
| G6 | WAM controlled testing. | Not accepted by this work | provider clarification + verified merchant + approved controlled test plan (not prior successful test) |
| G7 | Commercial pricing, Founding Users and trial schema implementation. | Not accepted by this work | separate commercial/FU/trial candidates + schema dependencies |
| G8 | Lovable–Codex integration contract acceptance. | Not accepted by this work | actual desktop source audit |
| G9 | Actual licence signing authorisation. | Not accepted by this work | explicit lift of MD-16 + licensing security review |
| G10 | Public checkout and production payment activation. | Not accepted by this work | all relevant production/provider readiness |
| G11 | Production deployment authorisation. | Not accepted by this work | explicit production deployment approval |

Commercial approval does not equal gateway acceptance. Documentation alone satisfies no technical gate. Do not create circular WAM test dependencies.
