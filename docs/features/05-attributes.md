# Feature: Attributes

Launches and tests can carry **attributes**: custom `key=value` labels used to search and group runs (environment, browser, suite, owner, and so on).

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
```

`env=prod` does not match a keyless `prod` tag, and `nightly` does not match `schedule=nightly`.
