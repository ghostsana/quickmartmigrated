# QuickMart — stashdb 1.4.0 to 2.0.0 migration report

## Summary

QuickMart has been migrated from the local `stashdb@1.4.0` package to `stashdb@2.0.0`.

- The app now constructs `Stash` instances and opens all stores before using them.
- All stash data operations are awaited.
- Old predicate-function filters have been replaced with the documented query operators.
- Old event listeners have been replaced with `subscribe('change', handler)`.
- Internal `_id` values are translated back to the existing HTTP API's `id` field. The managed timestamps are kept internal so the current API response format remains unchanged.
- Existing HTTP routes and front-end response shapes have been preserved.

## Files changed

| File | Main changes |
|---|---|
| `package.json` | Dependency switched to `file:./vendor/stashdb-2.0.0`. |
| `src/db.js` | `createStore` replaced with `new Stash`; schema rules use `{ type, required, min }`; product capacity moved to `limits.maxDocs`; added `openAll()`. |
| `src/utils/doc.js` | New helper converts stashdb documents (`_id`) to the existing QuickMart API shape (`id`) and hides managed timestamps. |
| `src/models/products.js` | Migrated insert/get/query/count-equivalent/patch/delete operations; query operators replace predicate filters; pagination and sorting use `offset`, `limit`, and `orderBy`. |
| `src/models/customers.js` | Migrated search, lookup, duplicate-email query, and insert to async v2 methods. |
| `src/models/orders.js` | Migrated order lookup, filtering, insert, stock updates, and cancellation to async v2 methods. |
| `src/services/activity.js` | `store.on()` replaced by `store.subscribe()`; event object `{ action, doc }` is mapped to the existing activity feed labels. |
| `src/services/inventory.js` | Reports now await v2 queries and lookups. |
| `src/routes/products.js` | Route handlers await asynchronous model functions. |
| `src/routes/customers.js` | Route handlers await asynchronous model functions. |
| `src/routes/orders.js` | Route handlers await asynchronous model functions. |
| `src/routes/reports.js` | Report handlers await asynchronous report functions. |
| `src/app.js` | Opens stores before seeding; attaches activity listeners after seed data is loaded. |
| `src/utils/errors.js` | Handles v2 `ValidationError` (`issues`) and `LimitError` (`E_LIMIT`). |
| `seed/seed.js` | Seed operations migrated to async `insert`, `getById`, and `patch`. |

## Files intentionally not changed

- `src/router.js`: it already awaits route handlers.
- `src/config.js`, `src/utils/http.js`, `src/utils/format.js`
- `server.js`
- `public/` front-end files
- `tests/api.test.js`: existing tests were used to verify compatibility.
- `docs/` and the bundled vendor implementations.

## Important compatibility decision

stashdb 2.0 documents use `_id`, `_createdAt`, and `_updatedAt`. QuickMart's existing API and tests expect `id` and do not expect timestamps. The new `src/utils/doc.js` helper preserves that external contract while the database uses the v2 document format internally.

## Verification

Command executed:

```bash
npm test
```

Result: **38 tests passed, 0 failed.**

## Run the project

From the `quickmart` folder:

```bash
npm install
npm test
npm start
```

The project requires Node.js 18 or newer, as stated in the supplied stashdb 2.0 documentation.
