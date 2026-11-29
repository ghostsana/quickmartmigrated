# API reference - class Stash

All methods below return Promises unless stated otherwise.

## open()
Opens the stash. Resolves to the stash.

## insert(data)
Validates `data` against the schema and stores it. Resolves to the stored document, including
`_id`, `_createdAt` and `_updatedAt`.
Rejects with `ValidationError` or `LimitError`.

## getById(id)
Resolves to the document with that `_id`, or `null` if there is none. `id` may be a number or a numeric string.

## query(query)
Resolves to `{ docs, total }`.

`query` is an object, every key optional:

- `where` - object. Each key is a field name.
  - A plain value means equality: `{ status: 'placed' }`
  - An operator object compares: `{ price: { $gte: 100, $lte: 500 } }`
  - Operators: `$eq`, `$ne`, `$gt`, `$gte`, `$lt`, `$lte`, `$in` (value must be an array).
  - All conditions must match (AND).
  - Functions are NOT accepted as a filter.
- `orderBy` - array of `{ field, direction }` where direction is `'asc'` (default) or `'desc'`.
  Earlier entries take priority. Sorting is stable.
- `offset` - number of matching documents to skip.
- `limit` - maximum number of documents to return.

`docs` is the page of documents after `offset`/`limit`. `total` is the number of documents that matched
`where`, ignoring `offset` and `limit`.

Field names in `where` and `orderBy` are the stored field names, so the identifier is `_id`.

## count(where)
Resolves to the number of documents matching `where` (same syntax as in `query`). `where` may be omitted.

## patch(id, changes)
Merges `changes` into the document. Only the supplied fields are validated.
`_id` and `_createdAt` cannot be changed; `_updatedAt` is refreshed.
Resolves to the updated document.
Rejects with `NotFoundError` if no document has that `_id`, or `ValidationError`.

## delete(id)
Resolves to `{ deleted: true }` if a document was removed, `{ deleted: false }` if the id did not exist.
It does not reject for a missing id.

## subscribe(event, handler)
Synchronous. Registers a listener and returns a function that removes it.

The only event is `'change'`. The handler is called with ONE argument:

```js
{ action: 'insert' | 'patch' | 'delete', doc }
```

`doc` is a copy of the document (for `delete`, the document as it was before removal).
Handlers run synchronously, right after the change is applied.

## name
String. The name given to the constructor.
