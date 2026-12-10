# Roadmap

## Phase W2 — Desktop commercial website
- [x] Record recoverable source checkpoint and identify production dependencies.
- [x] Redevelop marketing pages, pricing presentation, downloads and protected account demonstration.
- [x] Verify routes, pricing, responsive themes, regression tests and deliver screenshots/report.
- [ ] Replace mockups and finalise descriptions from the Codex desktop handover package (awaiting package).
- [ ] Management review; no backend redevelopment or publication.

## Stage 2 — OneSuite launch theme forwarding
- [x] Forward the active local theme only on already-authorized app launch URLs.
- [x] Verify valid/invalid/missing themes, five destinations, unchanged access guards, and full regression suite (526/526).
- [x] Report results and limitations for approval; no publishing or child-app changes. Signed-in launch URLs verified; child redirects intercepted before ticket redemption.

## Stage 1 — OneSuite dual-theme foundation
- [x] Add local theme preference, flash-free startup, and navigation switches.
- [x] Add light tokens while preserving the dark palette and existing layouts.
- [x] Verify desktop/mobile themes and persistence; report styling exceptions.

## Stage D1A
- [x] Implement read-only workspace-scoped entitlement v2 with unchanged legacy refresh.
- [x] Verify mocked security/isolation tests, full suite, managed checks, and report; no publish or child-app changes.

- [x] Make dashboard presentation workspace-aware for ordinary team members.
- [x] Keep all displayed plan, role, seat, and per-app results scoped to one resolver-selected workspace.
- [x] Preserve Owner billing, payment, entitlement, seat, SSO, and authorization behavior.
- [x] Validate the live Owner and Staff scenarios and report multi-workspace limitations.

## HubSpot Phase 3
- [x] Queue table, triggers, processor endpoint, hourly backstop, backoff, backfill, admin controls (auto-sync flag OFF)
- [ ] Live tests A–J with controlled accounts (needs Super Admin to turn automation on and publish)

- [x] Registration feed: per-app dev/prod credentials + safeguards, 18 tests
- [ ] Registration feed credentials: values not created (awaiting approval to create/share with Catalog & Split Sheets)

- [x] Contract Builder server-side plan check (6 actions, 106 new tests) — deep-scan re-check pending, not published

- [x] Invitation email abuse fix: plan revised and approved
- [x] Invitation fix implemented and verified (deep code scan from Security view still to run)

## PayWise Phase 1 (sandbox)
- [x] Hide PayPal checkout, PayWise notify/callback, success/error pages, diagnostics, tests
- [ ] PAYWISE_SUBSCRIPTION_KEY, PAYWISE_BUSINESS_API_KEY, PAYWISE_IP_ADDRESS values (user to provide)
- [ ] Publish so live URLs respond (awaiting approval)

## WAM Phase 2E-2B
- [x] Sanitized payment-intent error diagnostics + leak tests
- [ ] Publish to capture next failure (awaiting approval)

## W6.3A — WAM TTD desktop test recovery
- [x] Review official guidance, current source, historical diagnostics and live schema.
- [x] Isolate new Starter TTD test purchases and pending desktop fulfilment; preserve PayPal and historical orders.
- [x] Verify SDK request serialization, local webhook rejection, pricing, isolation and 563 regression tests; build OK.
- [ ] Independently confirm credential portal provenance (management unconfirmed); staging SDK initialised, test-prefix key present, read-only lookup returned 404.
- [ ] Provider intent/checkout/confirmation/signed delivery: monthly 34000-cent staging request returned INTERNAL_ERROR HTTP 500, request req_19412149-46fd-42f7-9dba-6335b0667bd9. Await WAM trace; no further intents or transactions.
- [ ] Production pricing and Codex licensing handover approval; no public payments or production deployment.
- W6.2C: PayPal sandbox desktop checkout built; awaiting manual sandbox buyer approval for live capture/webhook/refund tests.

## W6.2F — PayPal webhook hardening
- [x] Review official events and deployed recording/status RPCs; preserve failed TT transaction and existing credentials.
- [x] Implement shared event routing, signature input rejection, independently verified failure handling and conservative financial-event review; pause new captures/recording until atomic safeguards are authorised.
- [x] Verify regression suite and local endpoint; deliver management report and separate migration proposal. Sandbox capture/recording hold remains until atomic safeguards are approved.
- [ ] Approve atomic adverse-event/refund-state migration and existing-credential provider-read approach (management decision).
- [ ] Approve deployment separately and verify corrected intended endpoint before creating/approving a new US-buyer USD 50 monthly test.
- [ ] Verify genuine signed completion, atomic duplicate/out-of-order handling and zero access activation before any annual test (awaiting prior approvals and US Personal sandbox buyer).

## W6-CORR-01 — restricted corrective work
- [ ] Correct/version the nine W6 documents and preserve the MD-01–MD-32 directive.
- [ ] Reconstruct RC2 SQL, rollback, fixtures and isolated acceptance/concurrency verification; preserve new checksums and downloadable backup.
- [ ] Prepare separate Founding Users and commercial pricing candidates; no shared migrations or active-handler edits.
- [ ] Report application compatibility, provider status and approval gates without claiming deployment readiness.
- [ ] Shared migration, application deployment, payment tests and signing await separate management approval.
