> W6-CORR-01 · Version 2 · Approved policy MD-01–MD-32. Implementation and verification are separate. Restricted reconstruction/preparation only; no shared migrations, active-handler changes, payments, signing, communications or deployment.

# W6 Fixed TTD Pricing Policy

MD-23/28: initial USD→TTD fixed rate 6.80. No live FX. Store integer minor units and exact rational rate; round-half-up per line using `(usd_minor * 680 + 50) // 100`. Sum converted line items to final quote; document this rounding policy. A new policy version requires live authenticated Super Admin management approval and immutable audit, affects only later quotes, never edits old quotes. Policy identifier, effective timestamp and retirement status are proposed fields, not installed.

| Product | Monthly USD / TTD | Annual USD / TTD |
|---|---:|---:|
| Starter | 50 / 340 | 500 / 3400 |
| Growth (internal only) | 80 / 544 | 800 / 5440 |
| Pro | 150 / 1020 | 1500 / 10200 |
| Institutional | 500 / 3400 | 5000 / 34000 |
| Team Add | 30 / 204 | 300 / 2040 |
| Professional Support | 85 / 578 | 500 / 3400 |

Onboarding is ONE-TIME USD 100 / TTD 680, not monthly/annual; not automatically on renewals. Professional Support's annual discount is deliberate (MD-29). No other prices change. Internal Growth pricing is not public copy.

Existing 0020 WAM isolation fixes 6.80 and 34000/340000 minor units. RC2 retains these restrictions. A later commercial candidate must add a version-aware branch for new quotes without weakening provider/environment/currency/merchant/workspace/legacy isolation. Never reinterpret older orders at a new rate.
