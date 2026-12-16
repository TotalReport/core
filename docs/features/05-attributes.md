# Feature: Attributes

Launches, tests, and artifacts can each carry **attributes**: custom `key=value` labels used to search and group those entities (environment, browser, suite, owner, and so on).

Each entity type has its **own** attribute set. They are not shared. A launch `attr` filter only matches launch attributes, a test filter only matches test attributes, and an artifact filter only matches artifact attributes (see [`08-artifacts.md`](./08-artifacts.md)). A label on a parent test does not make that test's artifacts match an artifact search, and the reverse is also true.

An attribute always has a **value**. The **key** may be omitted; a value-only attribute is the tag analog (`smoke`, `nightly`).

## Shape

```
{ "key": "env", "value": "prod" }   // key=value
{ "value": "smoke" }               // tag analog
```

- `key` optional, 1–256 characters when present
- `value` required, 1–256 characters
- Duplicate `(key, value)` pairs on the same entity are stored once
- Same key with different values is allowed (`browser=chrome` and `browser=firefox`)

## API

Set attributes on create. PATCH with `attributes` **replaces** the full set; `[]` clears them.

Search with repeated `attr` query params. Each value is `key=value` or a bare `value`. Multiple params are **AND-ed** (the entity must have every listed attribute).

```
GET /v1/launches?attr=env=prod&attr=nightly
GET /v1/tests?attr=owner=qa
GET /v1/test-artifacts?typeId=tinybench&attr=bench=parse
```

`env=prod` does not match a keyless `prod` tag, and `nightly` does not match `schedule=nightly`.
