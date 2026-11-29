# Errors

All errors extend `StashError` and have a string `code`.

| class                 | code           | when                                                  |
|-----------------------|----------------|-------------------------------------------------------|
| `ValidationError`     | `E_VALIDATION` | a document breaks the schema                          |
| `NotFoundError`       | `E_NOT_FOUND`  | `patch()` on an `_id` that does not exist             |
| `StashNotOpenError`   | `E_NOT_OPEN`   | a data method is used before `open()`                 |
| `LimitError`          | `E_LIMIT`      | `insert()` when `limits.maxDocs` has been reached     |
| `StashError`          | `E_CONFIG`, `E_QUERY`, `E_EVENT` | bad constructor arguments, unknown operator, unknown event |

Import them from the package:

```js
const { ValidationError, NotFoundError } = require('stashdb');
```

## ValidationError

`error.message` is always the fixed text `Document failed validation`.
The details are in `error.issues`, an array of `{ field, message }`:

```js
[{ field: 'price', message: 'price must be number' }]
```

One issue is listed per invalid field.

## NotFoundError

`error.id` holds the id that was requested.
