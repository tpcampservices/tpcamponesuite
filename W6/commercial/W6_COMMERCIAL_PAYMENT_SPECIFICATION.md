> W6-CORR-01 · Version 2 · Approved policy MD-01–MD-32. Implementation and verification are separate. Restricted reconstruction/preparation only; no shared migrations, active-handler changes, payments, signing, communications or deployment.

# W6 Commercial Payment Specification

PayPal USD and WAM TTD are commercially approved; neither is technically accepted for public production payments. PayPal capture and full financial lifecycle verification remain outstanding. WAM remains blocked by reported HTTP 500 and unverified merchant identity; keep checkout disabled and unverified merchant inactive. No new provider calls under this directive.

Only Starter self-service checkout is within scope; public checkout is not activated. Growth stays hidden as a separately purchasable public tier; Pro uses consultation and Institutional contact sales. Prices are fixed-term, one-time; renewal is a fresh voluntary order, never auto-renewal.

The server resolves customer/workspace and authorisation, selects immutable package/pricing versions and derives line items, amount and entitlements. Provider, currency, environment, merchant, order and capture correlation must all match independently verified status. Original quote governs reconciliation, never the current price list.

Separate states: quote → order → payment verification → ledger recording → reconciliation → financial eligibility → manual Super Admin fulfilment approval → signing request (disabled) → issuance evidence → delivery → verified activation. Payment completion is neither licence issuance nor activation. Adverse events create auditable review, not automatic offline revocation.

C-1–C-4 are policy resolved; implementation/verification pending separately. Do not modify legacy orders, cloud entitlements or active handlers. See commercial candidates for quote/version and one-time onboarding requirements.
