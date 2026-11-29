# What's new in stashdb 2.0

2.0 contains breaking changes. Summary of what differs from 1.x:

| 1.x                                         | 2.0                                                         |
|---------------------------------------------|-------------------------------------------------------------|
| `const { createStore } = require('stashdb')`| `const { Stash } = require('stashdb')`                      |
| `createStore({ name, schema, maxItems })`   | `new Stash(name, { schema, limits: { maxDocs } })`          |
| usable immediately                          | must `await stash.open()` first                             |
| all methods synchronous                     | all data methods return Promises                            |
| documents have `id`                         | documents have `_id`, `_createdAt`, `_updatedAt`            |
| schema: `{ price: 'number' }`               | schema: `{ price: { type: 'number', required: true } }`     |
| fields were all required                    | fields are optional unless `required: true`                 |
| `add(doc)` returns the new id               | `insert(doc)` resolves to the whole stored document         |
| `get(id)`                                   | `getById(id)`                                               |
| `find(filter, opts)` returns an array       | `query(query)` resolves to `{ docs, total }`                |
| filter may be a predicate function          | operator objects only (`$gt`, `$lt`, ...)                   |
| `opts.sortBy`, `opts.order`                 | `orderBy: [{ field, direction }]`                           |
| `opts.skip`, `opts.limit`                   | `offset`, `limit`                                           |
| `all()`                                     | removed; use `query({})`                                    |
| `count(filter)` returns a number            | `count(where)` resolves to a number                         |
| `update(id, changes)`, null if missing      | `patch(id, changes)`, rejects with `NotFoundError`          |
| `remove(id)` returns true/false             | `delete(id)` resolves to `{ deleted: boolean }`             |
| `on('change', (type, doc) => ...)`          | `subscribe('change', ({ action, doc }) => ...)`             |
| type is `'add'`, `'update'`, `'remove'`     | action is `'insert'`, `'patch'`, `'delete'`                 |
| `on()` has no way to stop listening         | `subscribe()` returns an unsubscribe function               |
| errors are plain `Error`, message holds text| `ValidationError` with `issues`; see errors.md              |
| capacity error message ends in "is full"    | `LimitError`, code `E_LIMIT`                                |

Migration note: stashdb 1.x remains available as `stashdb@1.4.0` and the two versions share no state.
