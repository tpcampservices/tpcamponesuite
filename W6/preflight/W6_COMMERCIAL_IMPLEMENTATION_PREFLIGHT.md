> W6-CORR-01 · Version 2 · Approved policy MD-01–MD-32. Implementation and verification are separate. Restricted reconstruction/preparation only; no shared migrations, active-handler changes, payments, signing, communications or deployment.

# W6 Commercial Implementation Preflight

Read-only source baseline and live counts must be checked separately from isolated SQL. Current plan prices and commercial restrictions are in plans.ts; active PayPal hold remains fail-closed. Migrations currently end at 0020. No shared 0021, licence or financial ledger tables were observed in this review. Founding registration read-only count is 0, distinct normalised emails 0, automatically eligible 0. No existing applicant evidence can be inferred from zero rows; communications external to these tables are unverified.

C-1: manual approval/250 approved participants (MD-26/31). C-2: immutable versioned quotes (MD-27). C-3: prospective versioned rates with original 6.80 retained (MD-28). C-4: support 85/500 and onboarding 100 one-time (MD-29/30). ALL policy resolved, implementation/verification pending.

Minimum RC2 financial contract: existing Starter/no-add-ons desktop_test order, fixed monthly/yearly amounts (PayPal USD 5000/50000, WAM TTD 34000/340000), workspace/customer, provider/environment and immutable quoted amount/currency. General pricing policy, line-item/version fields and FU/trial tables are separate W6.4/W6.6 dependencies, not inserted into 0021. RC2 must reject anything outside its test contract.

Affected future application files: paypal-desktop core/server/functions and webhook; wam reconciliation/server/webhook; paid-order guard; new server-only reconciliation/admin functions. No edits authorised now. Current old RPCs must not silently process v2 orders; exact source call-site inventory accompanies RC2 preflight. Do not lift the reconciliation hold until G1–G4 and deployment verification. W6.2H.1/H.2 need coordinated schema and caller readiness.

Storage check: review SQL lives releases/W6.2H.0-RC2/sql, documents W6/; Drizzle points at drizzle/migrations, no app imports of review artifacts. Nothing placed in either active migration path. Candidate migration 0022 is a tentative identifier; recheck inventory before final assignment.
