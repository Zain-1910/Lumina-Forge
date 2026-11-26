# Testing report

## Second surgical pass

- Baseline and final smoke: `/` 200, `/api/slots` 200, `/api/health` 503 (`schema: outdated`), `/admin/login` 200, `/full` 200.
- Final `/api/health`: `paymentCheck: misconfigured`; final `/api/slots`: `filled: null`, `state: unknown`; homepage shows the unavailable message and no fake zero.
- `npm run build`: passed.
- `npm run lint`: passed with the existing `<img>` warnings in `success/page.tsx` and `SiteHeader.tsx`.
- `npm test`: passed, 25 tests; includes strict payment amount/payee/status checks, mocked model failure cases, confirmation decision policy, and SQL cleanup-policy assertions.
- Live database is at schema version 2; this pass expects schema version 3. The guarded live-slot and missing-key scripts stopped at their version preflight before creating rows or objects.
- No `ZZTEST` rows or storage objects were created in this pass. The live cleanup and route integration proofs remain pending application of the v3 schema and a final smoke run against that migrated database.
- The local environment has no configured Gemini API key. Model-list/image-input diagnostics and payment screenshot fixtures were not run.

## Cleanup call-site audit

- Cleanup is invoked from `/api/register` at the start of a validated registration and from the authenticated admin cleanup button.
- Page render, `/api/slots`, and `/api/health` do not call cleanup.
- `register_team()` no longer calls cleanup; its capacity query excludes expired unfinished rows using the same rule as `get_slot_info()`.
- Other team deletions are limited to registration rollback, user cancellation/payment mismatch cleanup of that registration's unfinished row, and an explicit permanent-delete action in the admin table.
