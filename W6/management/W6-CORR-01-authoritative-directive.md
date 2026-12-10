# TP-CAMP OneSuite
## W6-CORR-01 — Final Commercial Corrective Implementation Directive

**Management status:** APPROVED  
**Approved decisions:** MD-01 through MD-32  
**Development mode:** Restricted Build mode  
**Primary engineering priority:** W6.2H.0-RC2  
**Shared database migration:** NOT AUTHORISED  
**Production deployment:** NOT AUTHORISED  
**New payment attempts:** NOT AUTHORISED

---

## 1. Executive Management Directive

Management has reviewed the nine W6 commercial documentation files and the associated read-only implementation preflight.

Management conditionally accepts the documentation, subject to the corrections and implementation requirements contained in this directive.

The identified commercial conflicts C-1 through C-4 have now received management decisions.

Do not request additional management decisions on these resolved commercial policy matters.

Restore the authoritative management decision register, correct the development roadmap and approval gates, and continue the previously authorised W6.2H.0-RC2 reconstruction without further delay.

Do not restart the W6 development programme.

Do not substitute another planning exercise for the authorised RC2 reconstruction.

---

## 2. Authoritative Management Decision Register

Replace incomplete, grouped or incorrectly attributed decision entries in `W6_MASTER_MANAGEMENT_DECISION_REGISTER.md` with the following authoritative wording.

### Financial Architecture

MD-01 — Financial database architecture: Unified provider-neutral architecture.

MD-02 — Partial refund policy: Administrative review without automatic licence revocation.

MD-03 — Authority to release financial holds: Super Admin only, with mandatory audit record.

MD-04 — PayPal and WAM development sequence: Continue PayPal independently while WAM is blocked.

MD-05 — PayPal REVERSED webhook registration: Not yet verified — inspect and configure before testing.

MD-06 — Historical payment records: Preserve existing records and isolate new financial logic.

MD-07 — Sandbox licence issuance: Test licences only, isolated from production.

MD-08 — Financial register access: Super Admin only initially.

MD-09 — Database migration testing: Require isolated PostgreSQL testing before shared database changes.

MD-10 — Licence fulfilment authorisation: Manual approval after verified payment initially.

### Controlled Implementation

MD-11 — Release candidate preservation: Authorise restricted Build mode.

MD-12 — Migration 0021 execution: Require separate final approval.

MD-13 — Application compatibility: Verify and prepare application changes before migration.

MD-14 — Historical payment records: Preserve legacy classification and exclude from v2 totals.

MD-15 — PayPal sandbox testing: Resume only after migration and deployment verification.

MD-16 — Codex licensing bridge: Keep signing disabled during payment verification.

### Release Candidate Recovery

MD-17 — Release candidate recovery: Authorise controlled RC2 reconstruction.

MD-18 — Artifact preservation: Durable repository storage and downloadable backup.

MD-19 — Development checkpoints: Preserve artifacts immediately after creation.

MD-20 — Previous verification evidence: Require fresh execution of all acceptance tests.

MD-21 — Release candidate approval: Review actual executable files before migration approval.

### Commercial Payment and Licensing Policy

MD-22 — Dual payment gateways: Approve PayPal USD and WAM TTD.

MD-23 — TTD pricing policy: Fixed rate 6.80.

MD-24 — Initial licence issuance: Manual initially.

MD-25 — Trial commencement: First successful desktop activation.

### Commercial Corrective Decisions

MD-26 — Founding Users approval and capacity: Manual approval, maximum 250 approved participants, waitlist additional applicants.

MD-27 — Immutable commercial quotes: Versioned pricing and immutable quotes for all new desktop purchase orders.

MD-28 — Fixed exchange rate configuration: Versioned pricing policy with initial rate 6.80; future changes require audited management approval.

MD-29 — Professional Support pricing: Retain US$85 monthly and US$500 annually.

MD-30 — Onboarding service pricing: One-time US$100 / TT$680 onboarding fee.

MD-31 — Existing Founding Users registrations: Preserve registrations and review existing eligibility without automatically granting licences.

MD-32 — Commercial development sequence: Continue RC2 as priority; prepare Founding Users and pricing changes separately.

### Register requirements

Record every decision individually.

Do not group MD-07 through MD-10 or MD-12 through MD-21.

Do not substitute technical findings for management decisions.

Maintain separate fields for:

- Decision ID.
- Approved wording.
- Management approval status.
- Implementation status.
- Verification status.
- Responsible development environment.
- Outstanding dependencies.
- Relevant approval gate.

All 32 decisions are approved.

An approved decision does not mean that its implementation has been completed or verified.

MD-16 remains binding. No actual licence signing is authorised during payment verification. Synthetic signing fixtures may be used only in authorised isolated tests.

---

## 3. Correct All Nine W6 Documents

Update and version the existing documents in the durable `W6/` documentation location:

1. W6_MASTER_MANAGEMENT_DECISION_REGISTER.md
2. W6_COMMERCIAL_PAYMENT_SPECIFICATION.md
3. W6_FIXED_TTD_PRICING_POLICY.md
4. W6_MANUAL_LICENCE_FULFILMENT_SPECIFICATION.md
5. W6_TRIAL_ACTIVATION_SPECIFICATION.md
6. W6_LOVABLE_CODEX_INTEGRATION_CONTRACT.md
7. W6_COMMERCIAL_IMPLEMENTATION_PREFLIGHT.md
8. W6_UPDATED_DEVELOPMENT_ROADMAP.md
9. W6_MANAGEMENT_APPROVAL_GATES.md

Preserve the previous document versions or their revision history.

Record the corrections made to each document.

Remove the statement that MD-12 through MD-21 are unavailable.

Correct the incorrect attribution of MD-04, MD-06 and MD-07 through MD-10.

Do not describe PayPal as technically accepted or fully operational. Successful capture and financial lifecycle verification remain outstanding.

Keep the Codex integration contract classified as v0.1 draft until verified against the actual desktop source code.

---

## 4. Resolution of Commercial Conflicts

### C-1 — Founding Users approval

Management decision: RESOLVED by MD-26 and MD-31.

Replace automatic promotional entitlement eligibility with a controlled manual approval architecture.

The implementation remains pending separate development approval.

### C-2 — Missing immutable quote fields

Management decision: RESOLVED by MD-27.

Prepare a versioned commercial quotation architecture for new desktop purchase orders.

Do not modify historical orders.

### C-3 — Hard-coded WAM exchange rate constraint

Management decision: RESOLVED by MD-28.

Prepare a versioned commercial pricing policy that preserves the approved initial rate of 6.80 without requiring future rate changes to rewrite historical quotes.

Do not remove existing WAM isolation safeguards prematurely.

### C-4 — Add-on pricing

Management decision: RESOLVED by MD-29 and MD-30.

Professional Support:

- USD 85 monthly.
- USD 500 annually.

Onboarding:

- USD 100 one-time.
- TTD 680 one-time at the current approved conversion rate.

Do not modify any other commercial prices.

Record all four conflicts as policy resolved, with implementation and verification pending.

---

## 5. Workstream A — RC2 Financial Reconstruction

**Priority: CRITICAL**

Continue the previously authorised W6.2H.0-RC2 development scope immediately.

Retain all original RC2 requirements, including DEF-01 through DEF-22 and the outstanding W6.2H.0 preflight requirements.

Required work:

1. Establish durable artifact storage.
2. Verify the actual application baseline.
3. Reconstruct complete Migration 0021 RC2 SQL.
4. Preserve the SQL immediately.
5. Reconstruct complete rollback SQL.
6. Preserve the rollback SQL immediately.
7. Reconstruct all acceptance and concurrency test scripts.
8. Execute fresh isolated PostgreSQL verification.
9. Preserve actual execution evidence.
10. Verify complete schema restoration.
11. Complete application compatibility preflight.
12. Generate new SHA-256 checksums.
13. Generate and verify the downloadable RC2 archive.
14. Return the actual executable artifacts for management review.

The original RC1 artifacts remain unavailable and unverifiable.

Do not reuse RC1 checksums.

Do not report previously claimed test results as freshly verified RC2 results.

Do not request management to supply the missing original files.

Do not introduce Founding Users, general commercial pricing or trial activation schema changes into Migration 0021 merely for convenience.

Where RC2 requires immutable commercial order information, define and document the minimum necessary financial contract and its dependency on the separate commercial workstream.

If an additional schema dependency is essential to RC2 financial correctness, report it explicitly. Do not silently expand the approved migration scope.

### Mandatory RC2 deliverable

TP-CAMP-OneSuite_W6.2H.0-RC2.zip

The archive must contain the exact executable SQL, rollback SQL, test scripts, fixtures, schema dumps, verification logs, manifest and checksum register used during isolated verification.

Preserve the package in durable storage outside automatically executed migration directories.

Migration 0021 remains subject to separate management approval.

---

## 6. Workstream B — Founding Users Corrective Development

**Development reference:** W6.6-FU-01

Prepare a separate implementation-ready specification and isolated test plan for the Founding Users programme.

### Approved programme rules

- Maximum 250 approved participants.
- Manual approval by an authorised Super Admin.
- Six-month Growth Package promotional trial.
- Trial begins on first successful desktop activation.
- Registration does not start the trial.
- Approval does not start the trial.
- Download and installation do not start the trial.
- Existing registrations must be preserved.
- Additional applicants may be waitlisted.
- Promotional entitlement must remain separate from paid purchases.

### Required lifecycle

Support the following distinct states:

- Application received.
- Pending review.
- Approved, pending activation.
- Waitlisted.
- Rejected.
- Withdrawn.
- Active promotional trial.
- Expired promotional trial.

Distinguish application approval status from actual desktop licence or trial activation status.

### Capacity enforcement

The 250-place limit applies to approved participants, not total registrations.

Capacity enforcement must occur on the server and be transactionally safe.

Prevent concurrent approvals from exceeding the approved capacity.

Repeated approval requests must be idempotent.

Do not allow duplicate registrations to reserve multiple promotional places for the same approved participant.

Define the authoritative participant identity and duplicate review rules.

Do not automatically recycle places following trial expiry, withdrawal or administrative rejection of a previously approved participant without an explicitly defined and approved capacity policy.

### Existing registration preservation

Inspect existing registrations and record:

- Registration count.
- Unique applicant count where verifiable.
- Duplicate candidates.
- Existing automatic eligibility values.
- Existing communications already sent, where available.
- Any existing approval evidence.
- Any existing entitlement or activation evidence.

Preserve original registration timestamps, application details, consent evidence and eligibility history.

Prepare a controlled review transition for existing registrations.

Do not delete registrations.

Do not require existing applicants to register again.

Do not treat previous automatic eligibility as manual approval.

Do not silently revoke an already valid entitlement.

Any existing entitlement or approval evidence requiring special treatment must be reported for management review.

### Proposed administrative interface

Prepare the requirements for:

- Applicant review list.
- Individual application review.
- Approve action.
- Reject action.
- Waitlist action.
- Duplicate review.
- Approval audit history.
- Capacity dashboard.
- Activation status.
- Search and filtering.
- Approved participant export.
- Communication status.

All approval decisions must record the administrator, decision, timestamp and reason.

### HubSpot integration compatibility

Preserve the previously approved HubSpot CRM integration direction.

Prepare a status mapping between the authoritative OneSuite application lifecycle and HubSpot contact records.

Proposed CRM lifecycle information:

- Founding Users applicant.
- Pending review.
- Approved.
- Waitlisted.
- Rejected.
- Pending activation.
- Active promotional trial.
- Expired promotional trial.

OneSuite must remain authoritative for eligibility, capacity and promotional entitlement.

HubSpot must not independently approve participants, reserve places or generate licences.

Do not implement new CRM automation or send customer communications during this phase.

### Required verification

Prepare tests for:

- Approval of participant 249.
- Approval of participant 250.
- Attempted approval of participant 251.
- Concurrent approval of the final available place.
- Duplicate applicant approval.
- Repeated approval request.
- Unauthorised approval attempt.
- Existing registration preservation.
- Waitlist behaviour.
- Registration without activation.
- Approval without activation.
- Failed activation.
- Repeated activation.
- Promotional expiry.

Do not apply a Founding Users migration to the shared database under this authorisation.

---

## 7. Workstream C — Commercial Pricing and Immutable Quotes

**Development reference:** W6.4-PRICE-01

Prepare a separate commercial pricing implementation candidate.

### Authoritative desktop package prices

| Package | Monthly USD | Annual USD |
|---|---:|---:|
| Starter | 50.00 | 500.00 |
| Growth | 80.00 | 800.00 |
| Pro | 150.00 | 1,500.00 |
| Institutional | 500.00 | 5,000.00 |

### Authoritative additional service prices

| Service | Billing basis | USD |
|---|---|---:|
| Team Add | Monthly | 30.00 |
| Team Add | Annual | 300.00 |
| Professional Support | Monthly | 85.00 |
| Professional Support | Annual | 500.00 |
| Onboarding | One-time | 100.00 |

Retain the existing public visibility and sales restrictions for each commercial package.

Only Starter remains within the currently authorised self-service checkout scope.

Do not activate public checkout.

### Versioned pricing policy

Initial policy:

- Reference currency: USD.
- Local transaction currency: TTD.
- Initial fixed commercial conversion rate: 6.80.
- PayPal currency: USD.
- WAM currency: TTD.

Use exact decimal or integer minor-unit arithmetic.

Do not use live foreign exchange services.

Do not use uncontrolled floating-point arithmetic for payment amounts.

Prepare a pricing policy version identifier, effective timestamp, status and immutable administrative change history.

Future rate changes must require authenticated management approval.

A rate change must affect only subsequently created quotations.

Historical quotes and financial records must retain their original rate and amount.

### Immutable commercial quotation

Every new desktop purchase order must retain an authoritative quotation containing:

- Quote identifier.
- Customer identifier.
- Workspace identifier.
- Package identifier.
- Package version.
- Billing basis.
- Licence duration.
- Licensed user allowance.
- Device allowance.
- Applicable add-ons.
- Individual line-item prices.
- USD reference amount.
- Transaction currency.
- Applied exchange rate, where applicable.
- Pricing policy version.
- Final quoted amount in minor units.
- Quote creation timestamp.
- Applicable quote validity or expiry information, once defined.

Do not trust browser-supplied prices, entitlements, workspace identifiers or administrative roles.

The server must derive and validate all commercial terms.

After order creation, the financial quotation must not be edited.

If a customer changes package, duration, currency or add-ons, create a new authorised quote or order under the approved lifecycle.

Reconciliation must use the original immutable quotation, not the current price list.

### Existing WAM constraint

Inspect the existing Migration 0020 constraint that hard-codes the 6.80 exchange rate for WAM desktop test orders.

Prepare a safe future transition to versioned pricing.

Retain provider, currency, environment, merchant and historical isolation safeguards.

Do not weaken financial validation to make the exchange rate configurable.

Do not modify the existing constraint in the shared database.

### Onboarding classification

Classify Onboarding as a one-time service fee.

Remove its recurring monthly or annual classification from the proposed future commercial model.

Do not automatically add the fee to renewals.

Do not automatically charge it to existing customers.

Do not retrospectively modify historical onboarding orders.

Preserve the original USD 100 amount.

### Professional Support

Retain USD 85 monthly and USD 500 annually.

Do not normalise the annual discount to match other packages.

These prices are explicitly approved.

### Required verification

Prepare tests for:

- All approved USD package prices.
- All derived TTD package prices.
- Exact minor-unit conversion.
- Missing pricing policy.
- Invalid pricing policy.
- Unauthorised rate change.
- Authorised future rate version.
- Historical quote preservation.
- Quote modification rejection.
- Browser price tampering.
- Currency mismatch.
- Package version mismatch.
- Duplicate order submission.
- One-time onboarding classification.
- Renewal without automatic onboarding charges.
- Professional Support monthly and annual pricing.
- Legacy payment compatibility.

Prepare proposed schema changes and application compatibility requirements.

Migration 0022 remains a candidate identifier only. Confirm the actual migration inventory before assigning a final migration number.

Do not place executable commercial migrations in automatically executed migration directories.

---

## 8. Workstream D — Desktop Trial and Licensing Contract

**Development references:** W6.5 and W6.6

Retain the Lovable–Codex integration contract as v0.1 draft.

The desktop repository returned HTTP 404 during the previous Lovable inspection.

Do not claim that the desktop licensing architecture has been verified.

Prepare the questions and required field definitions for the separately authorised Codex read-only audit.

The integration contract must preserve:

- Manual initial licence issuance.
- One device per licensed user.
- Standard 30-day trial with Starter allowances.
- Six-month Founding Users trial with Growth allowances.
- First successful desktop activation as trial commencement.
- Manual renewal.
- Offline licence validation after activation.
- Expired licence read-only access.
- Export and backup permissions.
- Sandbox and production trust separation.
- Authoritative commercial entitlements.
- Idempotent activation reporting.
- Trial restart prevention.

Identify how authoritative activation time will be established and how offline operation, reinstallation and local clock manipulation will be handled.

Do not assume that a local device timestamp alone is authoritative.

Do not invent a verified activation mechanism before the Codex audit.

Keep actual licence signing disabled.

Do not generate signing keys or usable licence tokens.

---

## 9. Restore the Approved W6 Development Roadmap

Restore the following phase numbering:

### W6.2H.0-RC2
Controlled financial release candidate reconstruction, permanent preservation and isolated verification.

### W6.2H.1
Controlled Migration 0021 execution following separate management approval.

### W6.2H.2
Application compatibility implementation, integration and deployment verification.

### W6.2I
Controlled PayPal sandbox financial verification.

- Monthly USD 50 purchase.
- Annual USD 500 purchase.
- Financial lifecycle and refund verification.

### W6.3
WAM TTD payment gateway recovery and verification.

### W6.4
Commercial checkout, versioned pricing and immutable quotes.

### W6.5
Codex licensing bridge and manual licence issuance.

### W6.6
Customer portal, Founding Users and trial activation.

### W6.7
Financial and licence administration.

### W6.8
Production commercial launch.

Do not move WAM to W6.5.

Do not reassign W6.3 to commercial pricing migration work.

Founding Users and pricing preparation may proceed independently of RC2 where no shared database mutation or active payment handler change is required.

RC2 remains the priority financial engineering workstream.

---

## 10. Correct Management Approval Gates

Maintain distinct approval gates for:

G1 — RC2 executable artifact acceptance.

G2 — Shared database Migration 0021 execution.

G3 — Application compatibility implementation and deployment.

G4 — PayPal webhook configuration and verification.

G5 — Controlled PayPal sandbox payment testing.

G6 — WAM controlled testing.

G7 — Commercial pricing, Founding Users and trial schema implementation.

G8 — Lovable–Codex integration contract acceptance.

G9 — Actual licence signing authorisation.

G10 — Public checkout and production payment activation.

G11 — Production deployment authorisation.

### Gate rules

- G1 requires the actual RC2 executable files and fresh isolated verification evidence.
- G2 requires G1 acceptance and explicit management approval.
- G3 requires coordinated database and application compatibility readiness and separate implementation approval.
- G4 requires verified webhook configuration and handler compatibility.
- G5 requires G1 through G4 and explicit sandbox testing approval.
- G6 requires WAM provider clarification, verified merchant configuration and an approved controlled staging test plan.
- G7 requires separately reviewed commercial implementation candidates and their applicable database dependencies.
- G8 requires actual desktop source verification.
- G9 requires explicit management authorisation to lift MD-16 and completion of the applicable licensing security review.
- G10 requires all relevant production readiness and payment provider acceptance conditions.
- G11 requires explicit deployment approval.

Do not create circular approval dependencies.

Do not require successful WAM staging transactions before authorising the controlled staging tests needed to obtain that evidence.

Do not treat the commercial approval of both gateways as technical acceptance of either gateway.

Do not allow an approval gate to become satisfied solely through documentation updates.

---

## 11. Payment Provider Restrictions

### PayPal

Preserve the existing sandbox REST application, merchant configuration, webhook registration and US Personal sandbox buyer.

Preserve the failed COMPLIANCE_VIOLATION transaction.

Verify the required webhook subscriptions through read-only inspection.

Specifically report the status of:

PAYMENT.CAPTURE.REVERSED

Do not change webhook configuration under this authorisation.

Do not initiate payments or captures.

Do not describe the previously suspected domestic compliance explanation as confirmed provider policy.

### WAM

WAM remains commercially approved and technically blocked.

Preserve the existing HTTP 500 diagnostic evidence.

Keep checkout disabled.

Keep unverified merchant configurations inactive.

Do not initiate additional payment requests.

Continue PayPal engineering independently of the WAM blocker.

---

## 12. Permanent Artifact Preservation

Use durable documentation and review directories outside automatically executed migration paths.

Suggested structure:

```text
W6/
  management/
  commercial/
  founding-users/
  licensing/
  preflight/
  roadmap/
  approval-gates/
```

Retain the separate RC2 artifact directory established under the previously approved reconstruction scope.

Do not reorganise existing files destructively.

Preserve version history and references.

Before committing any artifacts, verify that the storage location will not trigger automatic deployment or migration execution.

If safe durable storage cannot be established, stop the affected workstream and report the exact blocker.

---

## 13. Required Deliverables

### Management corrections

- Updated nine W6 documents.
- Complete MD-01 through MD-32 register.
- Commercial conflict resolution register.
- Document revision history.
- Corrected W6 roadmap.
- Corrected management approval gates.

### Founding Users preparation

- W6_FOUNDING_USERS_IMPLEMENTATION_SPEC.md
- W6_FOUNDING_USERS_CAPACITY_SPEC.md
- W6_FOUNDING_USERS_EXISTING_REGISTRATION_REVIEW.md
- W6_FOUNDING_USERS_HUBSPOT_STATUS_MAPPING.md
- W6_FOUNDING_USERS_ACCEPTANCE_TEST_PLAN.md

### Commercial pricing preparation

- W6_VERSIONED_PRICING_IMPLEMENTATION_SPEC.md
- W6_IMMUTABLE_QUOTE_SCHEMA_PROPOSAL.md
- W6_ADDON_BILLING_CLASSIFICATION.md
- W6_COMMERCIAL_MIGRATION_DEPENDENCY_REPORT.md
- W6_COMMERCIAL_PRICING_ACCEPTANCE_TEST_PLAN.md

### RC2 reconstruction

- Complete executable Migration 0021 RC2 SQL.
- Complete executable rollback SQL.
- All reconstructed verification scripts.
- Fresh isolated test evidence.
- Complete schema restoration evidence.
- DEF-01 through DEF-22 correction matrix.
- Application compatibility preflight.
- Durable release manifest.
- New SHA-256 checksum register.
- Actual downloadable RC2 archive.

Return actual durable file locations and verification status.

A management narrative alone is insufficient to satisfy the RC2 deliverable requirements.

---

## 14. Authorisation Boundaries

Management authorises:

- Correcting the W6 documentation.
- Restoring the authoritative decision register.
- Preparing separate Founding Users and pricing implementation specifications.
- Read-only source and configuration inspection.
- Preparation of commercial migration candidates outside active migration directories.
- Isolated verification using synthetic data.
- Continuation of the previously authorised RC2 reconstruction.

Management does not authorise:

- Shared database migration execution.
- Modification of active payment handlers.
- Modification of live Founding Users registrations.
- Automatic approval of existing applicants.
- Activation of public checkout.
- PayPal or WAM payment attempts.
- Credential changes.
- Webhook registration changes.
- Actual licence signing.
- Customer communications.
- Production deployment.
- Modification of historical financial records.
- Unapproved commercial pricing changes.

Do not interpret the approval of MD-26 through MD-32 as permission to deploy the corresponding functionality.

---

## 15. Execution Sequence

First, restore the complete management register and correct the roadmap.

Second, continue the already authorised RC2 reconstruction immediately.

Third, prepare the Founding Users and commercial pricing implementation candidates as separate workstreams.

Fourth, preserve all completed artifacts and report any outstanding technical dependencies.

Do not delay RC2 reconstruction while waiting for the Codex audit, WAM support response or commercial implementation candidate approval.

Do not return another general W6 planning proposal instead of executing the authorised RC2 work.

If RC2 cannot proceed because of a genuine technical limitation, identify the precise failed prerequisite, preserve all completed artifacts and provide a specific recovery action.

---

## 16. Final Reporting

Return separate status assessments for:

A. Management documentation corrections.

B. RC2 reconstruction and verification.

C. Founding Users implementation readiness.

D. Commercial pricing implementation readiness.

E. Codex integration readiness.

F. Payment provider readiness.

G. Outstanding approval gates.

Do not combine documentation completion with technical implementation completion.

If RC2 is fully reconstructed, preserved and verified, conclude:

W6.2H.0-RC2 — RELEASE CANDIDATE RECONSTRUCTED, PERMANENTLY PRESERVED AND VERIFIED — AWAITING MANAGEMENT APPROVAL.

Otherwise conclude:

W6.2H.0-RC2 — IMPLEMENTATION PREFLIGHT BLOCKED — AWAITING MANAGEMENT REVIEW.

For the commercial corrective workstream, conclude:

W6-CORR-01 — MANAGEMENT DECISIONS MD-01 THROUGH MD-32 APPROVED — COMMERCIAL IMPLEMENTATION CANDIDATES SUBJECT TO SEPARATE APPROVAL.

End of management directive.

Proceed with the authorised work now.