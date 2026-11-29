# Getting started

```js
const { Stash } = require('stashdb');

const books = new Stash('books', {
  schema: {
    title:  { type: 'string', required: true },
    pages:  { type: 'number', required: true, min: 1 },
    tags:   { type: 'array' }
  },
  limits: { maxDocs: 1000 }
});

await books.open();                       // required before any other call

const doc = await books.insert({ title: 'Dune', pages: 412 });
console.log(doc._id);                     // 1

const { docs, total } = await books.query({ where: { pages: { $gt: 300 } } });
```

## Constructor

`new Stash(name, options)`

- `name` (string, required) - the stash name. Available afterwards as `stash.name`.
- `options.schema` - object mapping field name to a rule `{ type, required, min }`.
  Supported types: `'string'`, `'number'`, `'boolean'`, `'array'`.
  `min` applies to numbers only. Fields that are not listed in the schema are stored without checks.
- `options.limits.maxDocs` - maximum number of documents. Inserting beyond it rejects with `LimitError`.

## Opening

A stash must be opened with `await stash.open()` before use. Calling any data method on a stash
that has not been opened rejects with `StashNotOpenError`. `subscribe()` may be called at any time.

## Documents

Every stored document gets three managed fields:

| field         | description                         |
|---------------|-------------------------------------|
| `_id`         | auto-incrementing integer, from 1   |
| `_createdAt`  | ISO timestamp                       |
| `_updatedAt`  | ISO timestamp, refreshed on patch   |

Documents returned by stashdb are copies; changing them does not change the stored data.
