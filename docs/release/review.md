# LeCodes test review

Reviewed the local workspace and [PR #3](https://github.com/pichotiner/lecodes/pull/3) on 2026-11-29.

## Test results

- `npx -y -p lecodes-cli lecodes test`: **11 passed, 0 failed**.
- `npx -y -p typescript@5 tsc --noEmit`: passed.
- `node --test tests/dims-cache.test.mjs`: **2 passed** after the cache fix.
- The non-failing `MaxListenersExceededWarning` came from the LeCodes CLI starting local test backends, not from application code.

## Findings

1. **Fixed — Cached links bypassed the new recognition rules.** [`server/dims.server.ts`](../../server/dims.server.ts) now reuses only drafts with the current rules version and overwrites stale entries on successful recognition. The [cache regression test](../../tests/dims-cache.test.mjs) covers old and unversioned entries.
2. **Fixed — AR could use an old measurement.** [`src/ar/fitScene.ts`](../../src/ar/fitScene.ts) clears the stored opening when a measurement starts. “Done” is no longer blocked: pressed during an unfinished measurement, it cancels that measurement and opens the result without an opening, so the old one is never used ([PR #6](https://github.com/pichotiner/lecodes/pull/6)). Not yet verified on a real phone.
3. **Open — The suite doesn't verify live recognition or phone AR.** Successful recognition uses [canned responses](../../tests/recognition-responses.json), and the [fallback flow](../../tests/recognition-fallback.flow.json) checks manual entry when recognition fails. Run the [30-listing accuracy check](recognition.md) and verify the remeasurement case on a real phone before release.
