# Phase W2 source checkpoint

Recoverable pre-redevelopment revision: `8e1f1098f00e50fb7cd4d826b5b606a2bcedbf54`.
Working tree was clean before edits. Individual files can be recovered with `git restore --source=8e1f1098f00e50fb7cd4d826b5b606a2bcedbf54 <path>` without rewriting history.

## Proposed scope before changes
No schema migration or RLS changes. No production database writes or credential changes.
Affected files: public homepage, shared site header/footer, pricing presentation, root metadata; new desktop marketing content/components, applications, solutions, downloads, resources, support, trial, software-licence information and protected customer-account presentation. Existing operational routes, auth guards, pricing catalogue, quotes, payment handlers and SSO remain unchanged.
Production dependencies: shared header is also used by existing authenticated pages; pricing calls existing quotes and staging availability; global root loads HubSpot; operational routes are still reachable directly. Do not activate payments or desktop licensing. Publication changes the shared production site and is withheld.
Acceptance: all public routes and five product pages render; dark/light and mobile/tablet/desktop layouts; pricing values and interactive quote totals unchanged; downloads disabled with unknown metadata; trial registration cannot issue a licence; account demonstration is clearly synthetic and protected; full existing unit suite and typecheck; code diff verifies no server/payment/schema edits.
